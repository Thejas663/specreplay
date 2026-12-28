import assert from "node:assert/strict";
import { once } from "node:events";
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = new URL("../../build/pages/", import.meta.url);
const base = "/specreplay/";
const types = new Map([
  [".js", "text/javascript"], [".css", "text/css"], [".svg", "image/svg+xml"], [".woff2", "font/woff2"],
]);

test("the Pages artifact contains only the workspace document and browser assets", async () => {
  const entries = await readdir(root, { withFileTypes: true });
  assert.deepEqual(entries.map(entry => entry.name).sort(), ["assets", "index.html"]);
  assert.ok(entries.every(entry => entry.name === "assets" ? entry.isDirectory() : entry.isFile()));
  const assets = await readdir(new URL("assets/", root), { withFileTypes: true });
  for (const asset of assets) {
    assert.ok(asset.isFile() && types.has(extname(asset.name)), asset.name);
  }
  assert.deepEqual(new Set(assets.map(asset => extname(asset.name))), new Set(types.keys()));
});

test("Pages scripts exclude React development diagnostics and local source paths", async () => {
  const checkout = fileURLToPath(new URL("../../", import.meta.url)).replaceAll("\\", "/");
  const assets = new URL("assets/", root);
  for (const name of await readdir(assets)) {
    if (!name.endsWith(".js")) continue;
    const script = await readFile(new URL(name, assets), "utf8");
    // Use boolean assertions so a failed check never prints the bundle or a private path.
    assert.ok(!script.includes("Download the React DevTools"), "React development build detected");
    assert.ok(!script.replaceAll("\\\\", "/").includes(checkout), "Local checkout path detected");
  }
});

test("Chromium loads and refreshes the production workspace with only /specreplay/ mounted", async t => {
  // Serve the built bytes directly. No Vite fallback or filesystem lookup from a request path.
  const files = new Map<string, { type: string; body: Buffer }>();
  files.set(base, { type: "text/html", body: await readFile(new URL("index.html", root)) });
  for (const name of await readdir(new URL("assets/", root))) {
    const type = types.get(extname(name));
    assert.ok(type);
    files.set(base + "assets/" + name, { type, body: await readFile(new URL("assets/" + name, root)) });
  }
  const served = new Set<string>();
  const server = createServer((req, res) => {
    const path = req.url ?? "";
    const file = files.get(path);
    if (!file || req.method !== "GET") return res.writeHead(404).end();
    served.add(path);
    res.writeHead(200, { "Content-Type": file.type, "Cache-Control": "no-store" }).end(file.body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const origin = `http://127.0.0.1:${address.port}`;
  assert.equal((await fetch(origin)).status, 404);

  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  const problems: string[] = [];
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && files.has(url.pathname)) return route.continue();
    problems.push("Unexpected request outside the built workspace");
    return route.abort();
  });
  const rule = page.getByRole("heading", { name: "Requirement R2" });
  assert.equal((await page.goto(origin + base))?.status(), 200);
  await rule.waitFor();
  assert.equal((await page.reload())?.status(), 200);
  await rule.waitFor();
  assert.equal(await page.locator(".evidence .exact").innerText(), "Quote still matches");
  assert.equal(await page.locator('meta[property="og:title"]').getAttribute("content"), await page.title());
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute("content"), "https://thejas663.github.io/specreplay/");

  // Headless browsers can skip the favicon and fonts outside the current text's Unicode ranges.
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  assert.ok(icon && files.get(icon)?.type === "image/svg+xml");
  assert.equal((await fetch(origin + icon)).status, 200);
  await page.evaluate(async () => { await Promise.all(Array.from(document.fonts, face => face.load())); });
  assert.deepEqual(served, new Set(files.keys()));
  assert.deepEqual(problems, []);
});
