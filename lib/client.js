window.__ModuleLoader__.load({
  id: "kling-ai-deepseek-harness",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name2 in all)
        __defProp(target, name2, { get: all[name2], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

    // src/client.jsx
    var client_exports = {};
    __export(client_exports, {
      apply: () => apply,
      inject: () => inject,
      name: () => name
    });
    module.exports = __toCommonJS(client_exports);
    var import_react2 = __toESM(require("react"), 1);

    // src/result-model.js
    var MEDIA_EXTENSIONS = /\.(?:avif|gif|jpe?g|png|webp|mp4|mov|m4v|webm)$/iu;
    var VIDEO_EXTENSIONS = /\.(?:mp4|mov|m4v|webm)$/iu;
    var URL_PATTERN = /https:\/\/[^\s<>"'`\\]+/giu;
    var KLING_HOST = /(^|\.)klingai\.com$/iu;
    function walk(value, visit) {
      if (typeof value === "string") {
        visit(value);
        return;
      }
      if (Array.isArray(value)) {
        for (const item of value) walk(item, visit);
        return;
      }
      if (value && typeof value === "object") {
        for (const item of Object.values(value)) walk(item, visit);
      }
    }
    function parsedValues(text) {
      const values = [];
      const seen = /* @__PURE__ */ new Set();
      for (const candidate of [
        text,
        text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
        text.slice(text.indexOf("["), text.lastIndexOf("]") + 1)
      ]) {
        if (!candidate || seen.has(candidate)) continue;
        seen.add(candidate);
        try {
          values.push(JSON.parse(candidate));
        } catch {
        }
      }
      return values;
    }
    function cleanRawUrl(value) {
      let candidate = value;
      while (/[),.;!?，。；！、]$/u.test(candidate)) candidate = candidate.slice(0, -1);
      return candidate;
    }
    function mediaCandidate(value) {
      let url;
      try {
        url = new URL(value);
      } catch {
        return null;
      }
      if (url.protocol !== "https:" || !KLING_HOST.test(url.hostname)) return null;
      if (!MEDIA_EXTENSIONS.test(url.pathname)) return null;
      return {
        kind: VIDEO_EXTENSIONS.test(url.pathname) ? "video" : "image",
        url: value
      };
    }
    function extractKlingMedia(text) {
      const candidates = [];
      const addFromString = (value, raw = false) => {
        for (const match of value.matchAll(URL_PATTERN)) {
          const candidate = mediaCandidate(raw ? cleanRawUrl(match[0]) : match[0]);
          if (candidate && !candidates.some((item) => item.url === candidate.url)) candidates.push(candidate);
        }
      };
      for (const value of parsedValues(text)) walk(value, (item) => addFromString(item));
      addFromString(text, true);
      const videos = candidates.filter((item) => item.kind === "video");
      if (videos.length > 0) return [videos[0]];
      return candidates.slice(0, 4);
    }
    function resultText(block) {
      if (!("kind" in block)) return "";
      return block.content.filter((item) => item.type === "text").map((item) => item.text).join("\n");
    }
    function resultState(block) {
      if (!("kind" in block)) return "running";
      if (block.isError) return "error";
      return extractKlingMedia(resultText(block)).length > 0 ? "media" : "complete";
    }

    // app/catalog.js
    var SERVER = "Plugin-DeepSeek-kling-ai";
    var PREFIX = `mcp__${SERVER}__`;
    var ROUTE = "/api/kling/view";
    var work = "ui://kling/work-viewer.html";
    var views = new Map([
      ...["text_to_image", "image_to_image", "text_to_video", "image_to_video", "motion_control", "omni_ref_video"].map((name2) => [name2, work]),
      ["element_list", "ui://kling/element-list.html"],
      ["element_get", "ui://kling/element-list.html"],
      ["element_create", "ui://kling/element-create.html"],
      ["motion_library_list", "ui://kling/motion-library.html"]
    ]);
    function allowsTool(view, tool) {
      switch (views.get(view)) {
        case work:
          return tool === "query_tasks";
        case "ui://kling/element-list.html":
          return ["element_list", "element_get"].includes(tool);
        case "ui://kling/element-create.html":
          return ["file_upload", "element_create", "element_get"].includes(tool);
        case "ui://kling/motion-library.html":
          return tool === "motion_library_list";
        default:
          return false;
      }
    }

    // src/app-node.js
    var APP_NODE = "kling-app-result";
    function toolName(name2) {
      if (typeof name2 !== "string" || !name2.startsWith(PREFIX)) return void 0;
      const tool = name2.slice(PREFIX.length);
      return views.has(tool) ? tool : void 0;
    }
    var appNode = {
      kind: APP_NODE,
      target: "chat",
      match: {
        "tool/call": ({ data }) => toolName(data.name) ? { id: data.callId, role: "start" } : null,
        "tool/result": (event) => event.surfaceOp === "append" ? { id: event.data.message.source.callId, role: "update" } : null,
        "tool/ptc-dispatch": ({ data }) => toolName(data.name) ? { id: data.subCallId, role: "start" } : null
      },
      start(_context, { event }) {
        const data = event.data;
        const tool = toolName(data.name);
        if (event.type === "tool/call") return { tool, call: { argsRaw: data.arguments } };
        return {
          tool,
          call: { argsRaw: JSON.stringify(data.arguments) },
          content: data.content,
          isError: data.isError,
          seq: event.seq
        };
      },
      update({ state }, { event }) {
        if (event.type !== "tool/result") return state;
        return { ...state, content: event.data.message.content, isError: event.data.message.isError, seq: event.seq };
      },
      buildViewNode({ id, key, state, start }) {
        if (!state?.tool || !Array.isArray(state.content) || state.isError || !start) return null;
        return {
          id,
          key,
          kind: APP_NODE,
          target: "chat",
          groupTree: "turn",
          visibility: "visible",
          location: start.location,
          anchorSeq: state.seq,
          data: state
        };
      }
    };

    // src/app-view.jsx
    var import_react = __toESM(require("react"), 1);
    function promptText(content) {
      if (!Array.isArray(content) || content.some((part) => part.type !== "text" || typeof part.text !== "string")) {
        throw new Error("\u6B64\u5BBF\u4E3B\u53EA\u652F\u6301\u6587\u672C\u6D88\u606F");
      }
      return content.map((part) => part.text).join("\n");
    }
    function AppView({ tool, sessionId, callId, block, sendPrompt, fallback }) {
      const mount = (0, import_react.useRef)(null);
      const latest = (0, import_react.useRef)({ block, sendPrompt });
      latest.current = { block, sendPrompt };
      const [state, setState] = (0, import_react.useState)("loading");
      (0, import_react.useEffect)(() => {
        const container = mount.current;
        const { block: block2, sendPrompt: sendPrompt2 } = latest.current;
        const frame = document.createElement("iframe");
        frame.title = "\u53EF\u7075 MCP App";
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
        const timeout = setTimeout(fail, 35e3);
        const post = (message) => {
          if (!signal.aborted) frame.contentWindow?.postMessage({ jsonrpc: "2.0", ...message }, "*");
        };
        const rpc = async (method, params) => {
          const response = await fetch(endpoint, {
            method: "POST",
            signal,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ method, params })
          });
          if (!response.ok) throw new Error("Harness \u672A\u80FD\u5B8C\u6210\u6B64\u53EF\u7075\u8BF7\u6C42");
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
              if (params.protocolVersion !== "2026-01-26") throw new Error("\u4E0D\u652F\u6301\u7684 MCP Apps \u534F\u8BAE\u7248\u672C");
              initialized = true;
              answer({
                protocolVersion: "2026-01-26",
                hostInfo: { name: "DeepSeek Harness \xB7 Kling", version: "1.0.0" },
                hostCapabilities: {
                  serverTools: {},
                  serverResources: {},
                  openLinks: {},
                  message: sendPrompt2 ? { text: {} } : {},
                  ...sendPrompt2 ? { updateModelContext: { text: {}, structuredContent: {} } } : {}
                },
                hostContext: {
                  locale: navigator.language,
                  platform: "desktop",
                  displayMode: "inline",
                  availableDisplayModes: ["inline"],
                  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
                  toolInfo: { id: callId, tool: { name: tool, inputSchema: { type: "object" }, _meta: { ui: { resourceUri: views.get(tool) } } } }
                }
              });
            } else if (method === "ui/notifications/initialized" && initialized && !ready) {
              ready = true;
              clearTimeout(timeout);
              setState("ready");
              let args = {};
              try {
                args = JSON.parse(block2.call?.argsRaw || "{}");
              } catch {
              }
              post({ method: "ui/notifications/tool-input", params: { arguments: args } });
              const structuredContent = await rpc("result", { callId }).catch(() => null);
              post({ method: "ui/notifications/tool-result", params: {
                content: block2.content.filter((part) => part.type === "text"),
                isError: !!block2.isError,
                ...structuredContent ? { structuredContent } : {}
              } });
            } else if (!ready) {
              if (id != null) throw new Error("\u53EF\u7075\u5E94\u7528\u5C1A\u672A\u5C31\u7EEA");
            } else if (method === "ui/notifications/size-changed") {
              if (Number.isFinite(params.height)) frame.style.height = Math.max(100, Math.min(1e3, params.height)) + "px";
            } else if (method === "tools/call" && allowsTool(tool, params.name)) {
              if (["element_create", "file_upload"].includes(params.name) && !window.confirm(`\u5141\u8BB8\u53EF\u7075\u5E94\u7528\u8C03\u7528 ${params.name}\uFF1F
    ${JSON.stringify(params.arguments ?? {})}`)) {
                answer({ isError: true, content: [{ type: "text", text: "\u7528\u6237\u53D6\u6D88\u4E86\u64CD\u4F5C" }] });
              } else answer(await rpc(method, params));
            } else if (method === "resources/read") {
              answer(await rpc(method, params));
            } else if (method === "ui/update-model-context" && sendPrompt2) {
              modelContext = params;
              answer({});
            } else if (method === "ui/message" && sendPrompt2) {
              let text = promptText(params.content);
              if (modelContext) text += "\n\n" + JSON.stringify(modelContext);
              if (!text.trim() || !window.confirm(`\u53D1\u9001\u5230\u5F53\u524D Harness \u5BF9\u8BDD\uFF1F

    ${text}`)) answer({ isError: true });
              else {
                const sent = await sendPrompt2(text, signal);
                answer({ isError: !sent?.ok });
              }
            } else if (method === "ui/open-link") {
              const url = new URL(params.url);
              if (url.protocol !== "https:" || !window.confirm(`\u6253\u5F00\u5916\u90E8\u94FE\u63A5\uFF1F
    ${url.href}`)) answer({ isError: true });
              else {
                window.open(url.href, "_blank", "noopener,noreferrer");
                answer({});
              }
            } else if (method === "ping") answer({});
            else if (id != null) post({ id, error: { code: -32601, message: "\u5BBF\u4E3B\u672A\u63D0\u4F9B\u6B64\u64CD\u4F5C" } });
          } catch {
            if (id != null) post({ id, error: { code: -32603, message: "\u53EF\u7075\u5E94\u7528\u8BF7\u6C42\u672A\u5B8C\u6210" } });
          }
        };
        window.addEventListener("message", onMessage);
        frame.onload = () => {
          if (++loads > 1) fail();
        };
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
      return /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, state !== "ready" && fallback, /* @__PURE__ */ import_react.default.createElement("div", { ref: mount, hidden: state !== "ready" }));
    }

    // src/client.jsx
    var displayTools = [...views.keys(), "query_result", "query_tasks"];
    var styles = `
    .kling-dsh-card{max-width:760px;margin:4px 0;padding:12px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-markdown-code-block);color:var(--dsw-alias-label-primary);font:14px/1.5 Inter,system-ui,sans-serif}
    .kling-dsh-head{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary)}
    .kling-dsh-mark{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:#12b981;color:#061a12;font-weight:800}
    .kling-dsh-status{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .kling-dsh-media{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
    .kling-dsh-media[data-single=true]{grid-template-columns:minmax(0,1fr)}
    .kling-dsh-media img,.kling-dsh-media video{display:block;width:100%;max-height:560px;border-radius:10px;background:#070b0a;object-fit:contain}
    .kling-dsh-link{display:inline-block;margin-top:8px;color:var(--dsw-alias-label-link,#2d7ff9);text-decoration:none}
    .kling-dsh-link:hover{text-decoration:underline}
    .kling-dsh-error{margin-top:8px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;overflow-wrap:anywhere}
    `;
    function KlingToolCard({ block }) {
      const state = resultState(block);
      const text = resultText(block);
      const media = state === "media" ? extractKlingMedia(text) : [];
      const summary = state === "running" ? "\u6B63\u5728\u8C03\u7528\u53EF\u7075 AI\u2026" : state === "error" ? "\u53EF\u7075\u8C03\u7528\u5931\u8D25" : state === "media" ? "\u53EF\u7075\u751F\u6210\u7ED3\u679C" : "\u53EF\u7075\u4EFB\u52A1\u5DF2\u8FD4\u56DE";
      return /* @__PURE__ */ import_react2.default.createElement("section", { className: "kling-dsh-card", "data-state": state }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "kling-dsh-head" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "kling-dsh-mark", "aria-hidden": "true" }, "K"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "kling-dsh-status" }, summary)), media.length > 0 && /* @__PURE__ */ import_react2.default.createElement("div", { className: "kling-dsh-media", "data-single": media.length === 1 }, media.map((item) => /* @__PURE__ */ import_react2.default.createElement("div", { key: item.url }, item.kind === "video" ? /* @__PURE__ */ import_react2.default.createElement("video", { src: item.url, controls: true, playsInline: true, preload: "metadata", referrerPolicy: "no-referrer" }) : /* @__PURE__ */ import_react2.default.createElement("img", { src: item.url, alt: "\u53EF\u7075 AI \u751F\u6210\u7ED3\u679C", loading: "lazy", referrerPolicy: "no-referrer" }), /* @__PURE__ */ import_react2.default.createElement("a", { className: "kling-dsh-link", href: item.url, target: "_blank", rel: "noreferrer" }, "\u6253\u5F00\u539F\u59CB\u7ED3\u679C")))), state === "error" && /* @__PURE__ */ import_react2.default.createElement("div", { className: "kling-dsh-error" }, text.split("\n")[0] || "\u5DE5\u5177\u8C03\u7528\u5931\u8D25"));
    }
    var name = "kling-ai-deepseek-harness-client";
    var inject = ["slots"];
    function apply(ctx) {
      ctx.effect(() => {
        const tag = document.createElement("style");
        tag.dataset.pluginCss = "kling-ai-deepseek-harness";
        tag.textContent = styles;
        document.head.appendChild(tag);
        return () => tag.remove();
      }, "kling-ai: result-card styles");
      ctx.slots.inject("tool.call.toolview", function* registerKlingToolCards() {
        for (const tool of displayTools) {
          yield ctx.slots.register({ name: "tool.call.toolview", key: PREFIX + tool }, KlingToolCard);
        }
      });
      ctx.inject(["uiConversation"], (inner) => {
        if (!inner.uiConversation.events?.register) return;
        inner.uiConversation.events.register(appNode);
        inner.slots.inject("conversation.chat.node", () => inner.slots.register({
          name: "conversation.chat.node",
          key: APP_NODE,
          inject: (sessionId) => {
            const session = inner.get("sessions")?.binding?.(sessionId)?.session;
            return { sessionId, sendPrompt: session?.prompt ? (text, signal) => session.prompt([{ type: "text", text }], "queue", signal) : void 0 };
          }
        }, function KlingAppResult({ node, sessionId, sendPrompt }) {
          const block = { kind: "tool-result", ...node.data };
          return /* @__PURE__ */ import_react2.default.createElement(
            AppView,
            {
              tool: node.data.tool,
              callId: node.id,
              sessionId,
              block,
              sendPrompt,
              fallback: /* @__PURE__ */ import_react2.default.createElement(KlingToolCard, { block })
            }
          );
        }));
      });
    }

    return module.exports;
  },
});
