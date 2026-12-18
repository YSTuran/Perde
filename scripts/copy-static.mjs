import { build } from "esbuild";
import { cp } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const publicDirectory = resolve(projectRoot, "public");
const outputDirectory = resolve(projectRoot, "dist");

await cp(publicDirectory, outputDirectory, { recursive: true });
// Chrome loads local ES modules. Package the numbering plan once for both callers.
await build({
  entryPoints: [resolve(projectRoot, "src/shared/chat-number.ts")],
  outfile: resolve(outputDirectory, "shared/chat-number.js"),
  bundle: true, format: "esm", target: "es2022", minify: true,
});
await build({
  entryPoints: [resolve(projectRoot, "src/content/language.ts")], outfile: resolve(outputDirectory, "content/language.js"),
  bundle: true, format: "iife", target: "chrome116",
});
await cp(resolve(projectRoot, "node_modules/libphonenumber-js/LICENSE"), resolve(outputDirectory, "shared/libphonenumber-LICENSE.txt"));

