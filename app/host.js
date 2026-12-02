import { randomUUID } from "node:crypto";
import { allowsTool, PREFIX, ROUTE, SERVER, views } from "./catalog.js";

function cspSources(domains) {
  return (Array.isArray(domains) ? domains : []).filter((domain) =>
    typeof domain === "string" && /^https:\/\/(?:\*\.)?[a-z0-9.-]+(?::\d+)?$/iu.test(domain)
  ).join(" ");
}

function pageResponse(result, uri) {
  const item = result?.contents?.find((entry) =>
    entry.uri === uri && entry.mimeType === "text/html;profile=mcp-app"
  );
  if (typeof item?.text !== "string" && typeof item?.blob !== "string") throw new Error("Missing app resource");
  const csp = item._meta?.ui?.csp;
  const assets = cspSources(csp?.resourceDomains);
  const connect = cspSources(csp?.connectDomains);
  // Also enforce the sandbox on direct navigation to this authenticated route.
  const policy = [
    "sandbox allow-scripts", "default-src 'none'", "script-src 'unsafe-inline'",
    "style-src 'unsafe-inline'", `img-src data: blob: ${assets}`, `media-src blob: ${assets}`,
    `font-src data: ${assets}`, `connect-src ${connect || "'none'"}`,
    "frame-ancestors 'self'", "base-uri 'none'", "form-action 'none'",
  ].join("; ");
  return new Response(item.text ?? Buffer.from(item.blob, "base64"), { headers: {
    "content-type": "text/html; charset=utf-8", "content-security-policy": policy,
    "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "cache-control": "no-store",
  } });
}

export function registerAppHost(ctx) {
  // Older CLI profiles only expose the native result card.
  if (!ctx.connection.fetch?.register) return;
  const live = new Map();
  ctx.on("tools/result", (exec, result) => {
    if (!exec.agent || !views.has(exec.name.slice(PREFIX.length)) || !exec.name.startsWith(PREFIX)) return;
    if (result.isError || !result.value?.structuredContent) return;
    const key = JSON.stringify([exec.agent.session.id, exec.callId, exec.name]);
    live.set(key, result.value.structuredContent);
    if (live.size > 100) live.delete(live.keys().next().value);
  });

  ctx.connection.fetch.register({
    path: ROUTE, methods: ["GET", "POST"], requestBody: "buffered",
    async fetch(request) {
      const url = new URL(request.url);
      const view = url.searchParams.get("tool");
      const session = url.searchParams.get("session");
      const uri = views.get(view);
      if (!uri || !session) return new Response(null, { status: 404 });
      const agent = ctx.agents.get(session);
      const run = async (name, args) => {
        const { results } = await ctx.tools.execute({
          agent, signal: request.signal,
          calls: [{ type: "tool-call", id: randomUUID(), name, arguments: JSON.stringify(args) }],
        });
        const result = results[0].result;
        return result.isError ? { isError: true, content: result.content } : result.value;
      };
      try {
        if (request.method === "GET") {
          return pageResponse(await run("read_mcp_resource", { server: SERVER, uri }), uri);
        }
        if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
        const { method, params } = await request.json();
        let value;
        if (method === "result") {
          value = live.get(JSON.stringify([session, params.callId, PREFIX + view])) ?? null;
        } else if (!agent) {
          return new Response(null, { status: 409 });
        } else if (method === "tools/call" && allowsTool(view, params.name)) {
          value = await run(PREFIX + params.name, params.arguments ?? {});
        } else if (method === "resources/read" && views.get(view) === "ui://kling/work-viewer.html"
          && /^kling-thumbnail:\/\/media\/[\w=-]+$/u.test(params.uri)) {
          value = await run("read_mcp_resource", { server: SERVER, uri: params.uri });
        } else {
          return new Response(null, { status: 403 });
        }
        return Response.json(value, { headers: { "cache-control": "no-store" } });
      } catch {
        return new Response("可灵应用资源或工具暂时不可用", { status: 502 });
      }
    },
  });
}
