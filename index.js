import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { registerAppHost } from "./app/host.js";

export const name = "kling-ai-deepseek-harness";
export const inject = ["skills"];

export function apply(ctx) {
  const disposers = [];
  ctx.inject(["connection", "tools", "agents", "mcpResources"], registerAppHost);
  for (const name of ["kling-ai", "kling-ai-generate-image", "kling-ai-generate-video"]) {
    const path = fileURLToPath(new URL(`./skills/${name}/SKILL.md`, import.meta.url));
    const source = readFileSync(path, "utf8");
    const [, description, content] = source.match(/^---\nname: [^\n]+\ndescription: ([^\n]+)\n---\n\s*([\s\S]+)$/u);
    disposers.push(ctx.skills.register({
      name,
      description,
      source: "bundled",
      content,
      path,
      resourceBase: { kind: "directory", path: dirname(path) },
    }));
  }
  return () => disposers.forEach((dispose) => dispose());
}
