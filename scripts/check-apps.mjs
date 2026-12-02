import assert from "node:assert/strict";
import { registerAppHost } from "../app/host.js";
import { allowsTool, PREFIX, ROUTE, SERVER, views } from "../app/catalog.js";

const calls = [];
const agent = { session: { id: "session-a" } };
let route;
let settled;
let missing = false;
const ctx = {
  connection: { fetch: { register(value) { route = value; } } },
  agents: { get: (session) => session === agent.session.id ? agent : undefined },
  on(event, handler) { assert.equal(event, "tools/result"); settled = handler; },
  tools: { async execute({ calls: [call], agent: actualAgent, signal }) {
    assert.equal(actualAgent, agent);
    assert.ok(signal instanceof AbortSignal);
    const args = JSON.parse(call.arguments);
    calls.push({ name: call.name, args });
    let value = { content: [{ type: "text", text: "tool response" }] };
    if (call.name === "read_mcp_resource") {
      assert.equal(args.server, SERVER);
      value = { contents: missing ? [] : [{ uri: args.uri, text: "<p>Kling</p>", mimeType: "text/html;profile=mcp-app",
        _meta: { ui: { csp: { resourceDomains: ["https://*.klingai.com", "*; script-src *"] } } } }] };
    }
    return { results: [{ result: { value } }] };
  } },
};
registerAppHost(ctx);
assert.equal(route.path, ROUTE);
const request = (tool, payload) => route.fetch(new Request(
  `https://localhost${ROUTE}?session=session-a&tool=${tool}`, payload === undefined ? {} : {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
  }
));
for (const [name, uri] of views) {
  const result = await request(name);
  assert.equal(result.status, 200);
  assert.equal(await result.text(), "<p>Kling</p>");
  assert.equal(calls.at(-1).args.uri, uri);
  const policy = result.headers.get("content-security-policy");
  assert.match(policy, /^sandbox allow-scripts;/u);
  assert.ok(policy.includes("https://*.klingai.com"));
  assert.doesNotMatch(policy, /allow-same-origin|script-src \*/u);
}
assert.equal((await request("query_tasks")).status, 404);
missing = true;
assert.equal((await request("text_to_image")).status, 502);
settled({ agent, callId: "one", name: PREFIX + "text_to_image" }, { value: { structuredContent: { generationId: "one" } } });
const payload = { method: "result", params: { callId: "one" } };
assert.deepEqual(await (await request("text_to_image", payload)).json(), { generationId: "one" });
assert.equal(await (await request("text_to_video", payload)).json(), null);
const args = { generationId: "one" };
assert.equal((await request("text_to_image", { method: "tools/call", params: { name: "query_tasks", arguments: args } })).status, 200);
assert.deepEqual(calls.at(-1), { name: PREFIX + "query_tasks", args });
const previous = calls.length;
assert.equal((await request("text_to_image", { method: "tools/call", params: { name: "text_to_video" } })).status, 403);
assert.equal((await request("element_list", { method: "resources/read", params: { uri: "file:///private" } })).status, 403);
assert.equal(calls.length, previous);
assert.equal(allowsTool("element_create", "file_upload"), true);
console.log("Kling App resource, CSP, scoped result, and tool dispatch checks passed.");

const { appNode } = await import("../src/app-node.js");
const start = { event: { type: "tool/call", data: { name: PREFIX + "text_to_image", callId: "one", arguments: "{}" } },
  location: { kind: "step" } };
const resultEvent = { type: "tool/result", seq: 8, surfaceOp: "append",
  data: { message: { source: { callId: "one" }, content: [{ type: "text", text: "done" }] } } };
assert.deepEqual(appNode.match["tool/call"](start.event), { id: "one", role: "start" });
assert.deepEqual(appNode.match["tool/result"](resultEvent), { id: "one", role: "update" });
assert.equal(appNode.match["tool/result"]({ ...resultEvent, surfaceOp: "replace" }), null);
const state = appNode.update({ state: appNode.start({}, start) }, { event: resultEvent });
const context = { start, state, id: "one", key: "one" };
assert.equal(appNode.buildViewNode(context).groupTree, "turn");
assert.equal(appNode.buildViewNode({ ...context, state: { ...state, isError: true } }), null);
const nested = { type: "tool/ptc-dispatch", seq: 9, data: { subCallId: "sub-one", name: PREFIX + "element_list",
  arguments: {}, content: resultEvent.data.message.content } };
assert.equal(appNode.match[nested.type](nested).id, "sub-one");
assert.equal(appNode.buildViewNode({ ...context, state: appNode.start({}, { event: nested }) }).data.tool, "element_list");
