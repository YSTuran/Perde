import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("built manifest registers the early WhatsApp protection", async () => {
  const manifest = JSON.parse(await readFile(new URL("../dist/manifest.json", import.meta.url), "utf8"));
  const whatsappScript = manifest.content_scripts.find((entry) =>
    entry.matches.includes("https://web.whatsapp.com/*"),
  );

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.background.type, "module");
  assert.equal(whatsappScript.run_at, "document_start");
  assert.deepEqual(whatsappScript.css, ["content/whatsapp.css"]);
  assert.deepEqual(whatsappScript.js, ["content/whatsapp.js"]);
});

test("bootstrap CSS is fail-closed until an unlocked state is verified", async () => {
  const css = await readFile(new URL("../dist/content/whatsapp.css", import.meta.url), "utf8");

  assert.match(css, /:root:not\(\[data-perde-state="unlocked"\]\)::before/);
  assert.match(css, /z-index:\s*2147483646/);
  assert.match(css, /pointer-events:\s*auto/);
});

