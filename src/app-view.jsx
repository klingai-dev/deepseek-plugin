import React, { useEffect, useRef, useState } from "react";
import { allowsTool, ROUTE, views } from "../app/catalog.js";

function promptText(content) {
  if (!Array.isArray(content) || content.some((part) => part.type !== "text" || typeof part.text !== "string")) {
    throw new Error("此宿主只支持文本消息");
  }
  return content.map((part) => part.text).join("\n");
}

export function AppView({ tool, sessionId, callId, block, sendPrompt, fallback }) {
  const mount = useRef(null);
  const latest = useRef({ block, sendPrompt });
  latest.current = { block, sendPrompt };
  const [state, setState] = useState("loading");
  useEffect(() => {
    const container = mount.current;
    const { block, sendPrompt } = latest.current;
    const frame = document.createElement("iframe");
    frame.title = "可灵 MCP App";
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    frame.style.cssText = "display:block;width:100%;height:320px;border:0";
    const endpoint = new URL(ROUTE.slice(1), document.baseURI);
    endpoint.searchParams.set("tool", tool);
    endpoint.searchParams.set("session", sessionId);
    const lifetime = new AbortController();
    const signal = lifetime.signal;
    let ready = false;
    let initialized = false;
    let modelContext;
    let loads = 0;
    const fail = () => {
      lifetime.abort();
      frame.remove();
      setState("fallback");
    };
    const timeout = setTimeout(fail, 35000);
    const post = (message) => {
      if (!signal.aborted) frame.contentWindow?.postMessage({ jsonrpc: "2.0", ...message }, "*");
    };
    const rpc = async (method, params) => {
      const response = await fetch(endpoint, { method: "POST", signal,
        headers: { "content-type": "application/json" }, body: JSON.stringify({ method, params }) });
      if (!response.ok) throw new Error("Harness 未能完成此可灵请求");
      return response.json();
    };
    const onMessage = async (event) => {
      if (signal.aborted || event.source !== frame.contentWindow || event.origin !== "null") return;
      const message = event.data;
      if (!message || message.jsonrpc !== "2.0" || typeof message.method !== "string") return;
      const { id, method, params = {} } = message;
      const answer = (result) => post({ id, result });
      try {
        if (method === "ui/initialize" && !initialized && id != null) {
          if (params.protocolVersion !== "2026-01-26") throw new Error("不支持的 MCP Apps 协议版本");
          initialized = true;
          answer({
            protocolVersion: "2026-01-26",
            hostInfo: { name: "DeepSeek Harness · Kling", version: "1.0.0" },
            hostCapabilities: { serverTools: {}, serverResources: {}, openLinks: {},
              message: sendPrompt ? { text: {} } : {},
              ...(sendPrompt ? { updateModelContext: { text: {}, structuredContent: {} } } : {}) },
            hostContext: { locale: navigator.language, platform: "desktop", displayMode: "inline",
              availableDisplayModes: ["inline"], theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
              toolInfo: { id: callId, tool: { name: tool, inputSchema: { type: "object" }, _meta: { ui: { resourceUri: views.get(tool) } } } } },
          });
        } else if (method === "ui/notifications/initialized" && initialized && !ready) {
          ready = true;
          clearTimeout(timeout);
          setState("ready");
          let args = {};
          try { args = JSON.parse(block.call?.argsRaw || "{}"); } catch { /* Older sessions may lack arguments. */ }
          post({ method: "ui/notifications/tool-input", params: { arguments: args } });
          const structuredContent = await rpc("result", { callId }).catch(() => null);
          post({ method: "ui/notifications/tool-result", params: {
            content: block.content.filter((part) => part.type === "text"), isError: !!block.isError,
            ...(structuredContent ? { structuredContent } : {}),
          } });
        } else if (!ready) {
          if (id != null) throw new Error("可灵应用尚未就绪");
        } else if (method === "ui/notifications/size-changed") {
          if (Number.isFinite(params.height)) frame.style.height = Math.max(100, Math.min(1000, params.height)) + "px";
        } else if (method === "tools/call" && allowsTool(tool, params.name)) {
          if (["element_create", "file_upload"].includes(params.name)
            && !window.confirm(`允许可灵应用调用 ${params.name}？\n${JSON.stringify(params.arguments ?? {})}`)) {
            answer({ isError: true, content: [{ type: "text", text: "用户取消了操作" }] });
          } else answer(await rpc(method, params));
        } else if (method === "resources/read") {
          answer(await rpc(method, params));
        } else if (method === "ui/update-model-context" && sendPrompt) {
          modelContext = params;
          answer({});
        } else if (method === "ui/message" && sendPrompt) {
          let text = promptText(params.content);
          if (modelContext) text += "\n\n" + JSON.stringify(modelContext);
          if (!text.trim() || !window.confirm(`发送到当前 Harness 对话？\n\n${text}`)) answer({ isError: true });
          else {
            const sent = await sendPrompt(text, signal);
            answer({ isError: !sent?.ok });
          }
        } else if (method === "ui/open-link") {
          const url = new URL(params.url);
          if (url.protocol !== "https:" || !window.confirm(`打开外部链接？\n${url.href}`)) answer({ isError: true });
          else {
            window.open(url.href, "_blank", "noopener,noreferrer");
            answer({});
          }
        } else if (method === "ping") answer({});
        else if (id != null) post({ id, error: { code: -32601, message: "宿主未提供此操作" } });
      } catch {
        if (id != null) post({ id, error: { code: -32603, message: "可灵应用请求未完成" } });
      }
    };
    window.addEventListener("message", onMessage);
    frame.onload = () => { if (++loads > 1) fail(); };
    frame.onerror = fail;
    setState("loading");
    frame.src = endpoint.href;
    container.appendChild(frame);
    return () => {
      clearTimeout(timeout);
      lifetime.abort();
      window.removeEventListener("message", onMessage);
      frame.remove();
    };
  }, [tool, sessionId, callId]);
  return <>{state !== "ready" && fallback}<div ref={mount} hidden={state !== "ready"} /></>;
}
