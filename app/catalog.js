export const SERVER = "Plugin-DeepSeek-kling-ai";
export const PREFIX = `mcp__${SERVER}__`;
export const ROUTE = "/api/kling/view";

// Harness registers tool views by exact wire name. These bindings mirror the
// domestic server's tools/list metadata; the HTML itself is read at runtime.
const work = "ui://kling/work-viewer.html";
export const views = new Map([
  ...["text_to_image", "image_to_image", "text_to_video", "image_to_video", "motion_control", "omni_ref_video"]
    .map((name) => [name, work]),
  ["element_list", "ui://kling/element-list.html"],
  ["element_get", "ui://kling/element-list.html"],
  ["element_create", "ui://kling/element-create.html"],
  ["motion_library_list", "ui://kling/motion-library.html"],
]);

export function allowsTool(view, tool) {
  switch (views.get(view)) {
    case work: return tool === "query_tasks";
    case "ui://kling/element-list.html": return ["element_list", "element_get"].includes(tool);
    case "ui://kling/element-create.html": return ["file_upload", "element_create", "element_get"].includes(tool);
    case "ui://kling/motion-library.html": return tool === "motion_library_list";
    default: return false;
  }
}
