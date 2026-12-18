// Isolated development browser: never connects to the user's Chrome profile.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { resolve, join, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const repo = fileURLToPath(new URL("../../", import.meta.url));
export async function browserHarness(fixture, preload) {
  if (!globalThis.WebSocket) throw new Error("Browser smoke requires Node.js 22+ (native WebSocket).");
  const profile = await mkdtemp(join(tmpdir(), "perde-daily-ui-"));
  const output = await mkdtemp(join(tmpdir(), "perde-daily-artifacts-"));
  const root = resolve(repo, "dist");
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (path === "/fixture") { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(fixture); return; }
      const file = resolve(root, "." + decodeURIComponent(path)), rel = relative(root, file);
      if (rel.startsWith("..") || isAbsolute(rel)) { res.writeHead(403); res.end(); return; }
      res.setHeader("content-type", path.endsWith(".css") ? "text/css" : path.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8");
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((yes) => server.listen(0, "127.0.0.1", yes));
  const origin = "http://127.0.0.1:" + server.address().port;
  const executable = process.env.PERDE_CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const child = spawn(executable, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-background-networking",
    "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1", "--user-data-dir=" + profile, "about:blank"],
    { windowsHide: true, stdio: "ignore" });
  let launchError, socket, serial = 0;
  child.on("error", (error) => { launchError = error; });
  const pending = new Map(), errors = [];
  async function close() {
    try { if (socket?.readyState === 1) await call("Browser.close"); } catch {}
    socket?.close();
    if (child.exitCode === null) {
      await Promise.race([new Promise((done) => child.once("exit", done)), delay(2000)]);
      if (child.exitCode === null) child.kill();
    }
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
    // Only this function's mkdtemp profile can be removed.
    const rel = relative(resolve(tmpdir()), resolve(profile));
    if (!rel.startsWith("perde-daily-ui-") || rel.includes("/") || rel.includes("\\"))
      throw new Error("Unsafe temporary profile path");
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  function call(method, params = {}) {
    return new Promise((yes, no) => {
      const id = ++serial, timer = setTimeout(() => { pending.delete(id); no(new Error("CDP timeout: " + method)); }, 10000);
      pending.set(id, { yes, no, timer }); socket.send(JSON.stringify({ id, method, params }));
    });
  }
  try {
    let port;
    for (let i = 0; i < 100; i++) {
      if (launchError) throw launchError;
      try { port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; break; } catch {}
      await delay(100);
    }
    if (!port) throw new Error("Test Chrome did not start");
    const tabs = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
    socket = new WebSocket(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
    await new Promise((yes, no) => { socket.addEventListener("open", yes, { once: true }); socket.addEventListener("error", no, { once: true }); });
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.text + ": " + message.params.exceptionDetails.exception?.description);
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id); clearTimeout(request.timer);
      if (message.error) request.no(new Error(JSON.stringify(message.error))); else request.yes(message.result);
    });
    await call("Page.enable"); await call("Runtime.enable");
    const privacyStorageMock = `
      if (window.chrome && !window.chrome.i18n) window.chrome.i18n = { getUILanguage: () => "tr-TR" };
      if (window.chrome?.storage && !window.chrome.storage.local) {
        window.chrome.storage.local = { async get() { return {}; }, async set() {} };
      }`;
    await call("Page.addScriptToEvaluateOnNewDocument", { source: preload + "\n;" + privacyStorageMock });
    async function evaluate(expression) {
      const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    }
    async function waitFor(expression) {
      for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await delay(30); }
      throw new Error("Condition not met: " + expression);
    }
    return { origin, output, errors, call, evaluate, waitFor, close,
      async go(path) { await call("Page.navigate", { url: origin + path }); await waitFor("location.pathname === " + JSON.stringify(path) + " && document.readyState === 'complete'"); },
      async screenshot(name) {
        await mkdir(output, { recursive: true });
        const result = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
        const path = join(output, name + ".png"); await writeFile(path, Buffer.from(result.data, "base64")); return path;
      },
    };
  } catch (error) { await close(); throw error; }
}
