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

test("built manifest keeps Google Meet access optional", async () => {
  const manifest = JSON.parse(await readFile(new URL("../dist/manifest.json", import.meta.url), "utf8"));

  assert.ok(manifest.permissions.includes("scripting"));
  assert.ok(!manifest.host_permissions.includes("https://meet.google.com/*"));
  assert.deepEqual(manifest.optional_host_permissions, ["https://meet.google.com/*", "https://*.zoom.us/*"]);

  await assert.doesNotReject(
    readFile(new URL("../dist/integrations/meet-main.js", import.meta.url), "utf8"),
  );
  await assert.doesNotReject(
    readFile(new URL("../dist/integrations/meet-isolated.js", import.meta.url), "utf8"),
  );
  await assert.doesNotReject(
    readFile(new URL("../dist/integrations/meet-join.js", import.meta.url), "utf8"),
  );
});

test("bootstrap CSS is fail-closed until an unlocked state is verified", async () => {
  const css = await readFile(new URL("../dist/content/whatsapp.css", import.meta.url), "utf8");

  assert.match(css, /:root:not\(\[data-perde-state="unlocked"\]\)::before/);
  assert.match(css, /z-index:\s*2147483646/);
  assert.match(css, /pointer-events:\s*auto/);
});

test("Zoom remains optional and the installable package includes all Zoom scripts and popup controls", async () => {
  const manifest = JSON.parse(await readFile(new URL("../dist/manifest.json", import.meta.url), "utf8"));
  assert.ok(manifest.optional_host_permissions.includes("https://*.zoom.us/*"));
  assert.ok(!manifest.host_permissions.some((host) => host.includes("zoom.us")));
  assert.ok(!JSON.stringify(manifest.content_scripts).includes("zoom.us"));
  for (const file of ["integrations/zoom-main.js", "integrations/zoom-isolated.js", "integrations/zoom-join.js",
    "background/zoom-integration.js", "background/zoom-diagnostics.js", "popup/zoom-panel.js"]) {
    await assert.doesNotReject(readFile(new URL("../dist/" + file, import.meta.url), "utf8"));
  }
  const html = await readFile(new URL("../dist/popup/popup.html", import.meta.url), "utf8");
  for (const id of ["zoomToggle", "zoomJoinToggle", "refreshZoomButton", "zoomTimingReport"])
    assert.ok(html.includes('id="' + id + '"'));
  assert.equal(manifest.version, "0.4.0");
});

