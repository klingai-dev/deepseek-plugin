import { PREFIX, views } from "../app/catalog.js";

export const APP_NODE = "kling-app-result";

function toolName(name) {
  if (typeof name !== "string" || !name.startsWith(PREFIX)) return undefined;
  const tool = name.slice(PREFIX.length);
  return views.has(tool) ? tool : undefined;
}

// Tool rows are inside the host's process disclosure. Publish a separate
// turn-level node so a completed interactive result remains reachable on replay.
export const appNode = {
  kind: APP_NODE,
  target: "chat",
  match: {
    "tool/call": ({ data }) => toolName(data.name) ? { id: data.callId, role: "start" } : null,
    "tool/result": (event) => event.surfaceOp === "append"
      ? { id: event.data.message.source.callId, role: "update" } : null,
    "tool/ptc-dispatch": ({ data }) => toolName(data.name)
      ? { id: data.subCallId, role: "start" } : null,
  },
  start(_context, { event }) {
    const data = event.data;
    const tool = toolName(data.name);
    if (event.type === "tool/call") return { tool, call: { argsRaw: data.arguments } };
    return { tool, call: { argsRaw: JSON.stringify(data.arguments) }, content: data.content,
      isError: data.isError, seq: event.seq };
  },
  update({ state }, { event }) {
    if (event.type !== "tool/result") return state;
    return { ...state, content: event.data.message.content, isError: event.data.message.isError, seq: event.seq };
  },
  buildViewNode({ id, key, state, start }) {
    if (!state?.tool || !Array.isArray(state.content) || state.isError || !start) return null;
    return { id, key, kind: APP_NODE, target: "chat", groupTree: "turn", visibility: "visible",
      location: start.location, anchorSeq: state.seq, data: state };
  },
};
