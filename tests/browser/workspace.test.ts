import assert from "node:assert/strict";
import { after, before, test, type TestContext } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";

let server: ViteDevServer;
let browser: Browser;
let url: string;

before(async () => {
  server = await createServer({ server: { host: "127.0.0.1", port: 0 }, cacheDir: "node_modules/.vite-tests" });
  await server.listen();
  url = server.resolvedUrls!.local[0]!;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(t: TestContext, width = 1440) {
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600 });
  const problems: string[] = [];
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("request", request => {
    if (new URL(request.url()).origin !== new URL(url).origin) problems.push("Unexpected network request");
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(problems, []);
  });
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.getByRole("heading", { name: "Requirement R2" }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

function button(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name, exact: typeof name === "string" });
}

async function noOverflow(page: Page) {
  const overflow = await page.locator("body, main, .topbar, .tabs, .diff, .detail, .artifact, dialog[open]").evaluateAll(
    elements => elements.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName)
  );
  assert.deepEqual(overflow, []);
}

async function apply(page: Page) {
  await button(page, "Apply").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

test("desktop comparison shows only the exception, T2, and two separate historical issues", async t => {
  const page = await open(t);
  await noOverflow(page);
  assert.equal(await page.locator("ins").innerText(), "Tournament bookings are exempt.");
  assert.equal(await page.locator("del").count(), 0);
  assert.equal(await page.getByRole("article").count(), 1);
  const testCase = page.getByRole("article", { name: "T2" });
  assert.match(await testCase.innerText(), /Needs review/);
  assert.match(await testCase.innerText(), /Quote still matches/);
  const previous = await page.locator(".previous").boundingBox();
  const proposed = await page.locator(".proposed").boundingBox();
  assert.equal(previous?.y, proposed?.y);
  await button(page, /Existing issues 2/).click();
  assert.match(await page.getByRole("article", { name: "T3" }).innerText(), /Quote mismatch/);
  assert.match(await page.getByRole("article", { name: "T4" }).innerText(), /Unknown requirement/);
  await button(page, "View rule").click();
  assert.equal(await page.locator("h1").innerText(), "Requirement R3");
});

test("the 12-hour replay, undo, empty filter, and reset update the rendered report", async t => {
  const page = await open(t);
  await button(page, "Edit").click();
  await page.getByRole("textbox", { name: /Proposed text/ }).fill("Allow cancellation at least 12 hours before practice.");
  await apply(page);
  assert.equal(await page.locator("del").innerText(), "24");
  assert.equal(await page.locator("ins").innerText(), "12");
  assert.equal(await page.locator(".mismatch").innerText(), "Quote mismatch");
  await button(page, "More requirement actions").click();
  await button(page, "Restore original").click();
  await apply(page);
  assert.equal(await button(page, /Change review 0/).count(), 1);
  assert.equal(await button(page, /Existing issues 2/).count(), 1);
  await button(page, "Changed 0").click();
  assert.equal(await page.locator("h1").innerText(), "No requirement changes");
  await button(page, "Reset example").click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset example" }).click();
  assert.equal(await page.locator(".exact").innerText(), "Quote still matches");
});

test("add, validate, remove and restore proposed rules with explicit confirmation", async t => {
  const page = await open(t);
  await button(page, "Add requirement").click();
  const id = page.getByRole("textbox", { name: "Requirement ID" });
  await id.fill("R1");
  await page.locator("textarea").fill("New rule.");
  await button(page, "Apply").click();
  assert.match(await page.getByRole("alert").innerText(), /already exists/);
  await id.fill("R4");
  await apply(page);
  assert.match(await page.locator(".empty-links").innerText(), /No tests/);
  await button(page, "More requirement actions").click();
  await button(page, "Remove from proposal").click();
  await apply(page);
  assert.equal(await button(page, /^R4/).count(), 0);
  await button(page, /^R1/).click();
  await button(page, "More requirement actions").click();
  await button(page, "Remove from proposal").click();
  await apply(page);
  assert.equal(await page.getByRole("article").count(), 2);
  await page.getByLabel("Filter artifact type").selectOption("spec");
  assert.equal(await page.getByRole("article").count(), 1);
  await button(page, /S1 Specification/).click();
  assert.equal(await page.locator("blockquote").count(), 0);
  await button(page, "Restore").click();
  await apply(page);
  assert.equal(await page.locator(".title .status").innerText(), "Unchanged");
});

test("keyboard search, focus return, Escape and draft protection", async t => {
  const page = await open(t);
  await page.keyboard.press("/");
  const search = page.getByRole("textbox", { name: "Search requirements" });
  assert.ok(await search.evaluate(el => el === document.activeElement));
  await page.keyboard.type("overlap");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("h1").innerText(), "Requirement R1");
  await button(page, "Edit").click();
  await page.keyboard.press("Escape");
  assert.ok(await button(page, "Edit").evaluate(el => el === document.activeElement));
  await button(page, "Edit").click();
  await page.locator("textarea").fill("Unsaved text");
  await page.keyboard.press("Escape");
  await button(page, "Keep editing").click();
  assert.equal(await page.locator("textarea").inputValue(), "Unsaved text");
  await button(page, "Cancel").click();
  await button(page, "Discard edits").click();
  assert.doesNotMatch(await page.locator(".proposed").innerText(), /Unsaved/);
});

test("invalid imports preserve the comparison until an empty proposal is accepted", async t => {
  const page = await open(t);
  await button(page, "Import JSON").click();
  const dialog = page.getByRole("dialog");
  const inputs = dialog.locator("input");
  const submit = dialog.getByRole("button", { name: "Import JSON" });
  await inputs.first().setInputFiles("examples/cricket.json");
  const upload = async (raw: string) => {
    await inputs.last().setInputFiles({ name: "next.json", mimeType: "application/json", buffer: Buffer.from(raw) });
    await submit.click();
  };
  await upload("{");
  assert.match(await page.getByRole("alert").innerText(), /invalid JSON/);
  await upload('[{"id":"A","text":"x"},{"id":"A","text":"y"}]');
  assert.match(await page.getByRole("alert").innerText(), /Duplicate requirement ID/);
  assert.equal(await page.locator("ins").innerText(), "Tournament bookings are exempt.");
  await upload("[]");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await button(page, "Changed 3").count(), 1);
  assert.equal(await button(page, /Change review 4/).count(), 1);
  assert.equal(await page.locator(".proposed p").innerText(), "Removed from proposal");
  assert.equal(await page.locator(".dataset").innerText(), "cricket.json");
});

test("mobile stacks the diff, opens the list and escapes back to the trigger", async t => {
  const page = await open(t, 390);
  await noOverflow(page);
  const previous = await page.locator(".previous").boundingBox();
  const proposed = await page.locator(".proposed").boundingBox();
  assert.ok(previous && proposed && proposed.y >= previous.y + previous.height - 1);
  const list = button(page, "Requirements");
  await list.click();
  await page.keyboard.press("Escape");
  assert.ok(await list.evaluate(el => el === document.activeElement));
  await list.click();
  await button(page, "Changed 1").click();
  await button(page, /^R2/).click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await button(page, "More requirement actions").tap();
  await page.locator("h1").tap();
  assert.equal(await button(page, "More requirement actions").getAttribute("aria-expanded"), "false");
  await button(page, "Edit").click();
  await noOverflow(page);
  await page.locator("textarea").fill("A".repeat(3940) + "<img src=x onerror=alert(1)>");
  await apply(page);
  assert.equal(await page.locator(".proposed img").count(), 0);
  assert.match(await page.locator(".proposed").innerText(), /<img src=x/);
  await noOverflow(page);
});

test("reset clears artifact filters and reopens collapsed evidence even on the same rule", async t => {
  const page = await open(t);
  await button(page, /T2 Test case/).click();
  assert.equal(await page.locator("blockquote").count(), 0);
  await button(page, "Reset example").click();
  assert.equal(await page.locator("blockquote").count(), 1);
  await page.getByLabel("Filter artifact type").selectOption("spec");
  assert.match(await page.locator(".empty-links").innerText(), /this type/);
  await button(page, "Reset example").click();
  assert.equal(await page.getByLabel("Filter artifact type").inputValue(), "all");
  assert.equal(await page.getByRole("article", { name: "T2" }).count(), 1);
});

test("imported text is inert, repeated links stay grouped and repaired issues remain historical", async t => {
  const page = await open(t, 390);
  const text = "<img src=x onerror=alert(1)>";
  const id = "R".repeat(64);
  const trace = {
    requirements: [{ id, text: "Reserve now." }],
    artifacts: [{
      id: "T".repeat(64), text, kind: "test",
      evidence: [{ requirementId: id, quote: "Reserve" }, { requirementId: id, quote: text }],
    }],
  };
  await button(page, "Import JSON").click();
  const files = page.locator("dialog input");
  const upload = (data: unknown) => ({
    name: "comparison.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
  });
  await files.first().setInputFiles(upload(trace));
  await files.last().setInputFiles(upload([{ id, text: "Reserve now. " + text }]));
  await page.locator("dialog button[type=submit]").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.getByRole("article").count(), 1);
  assert.equal(await page.locator("blockquote").count(), 2);
  assert.equal(await page.locator("main img").count(), 0);
  assert.equal(await page.locator("blockquote").last().innerText(), text);
  assert.equal(await page.locator(".exact").last().innerText(), "Quote now matches");
  await noOverflow(page);
  await button(page, /Existing issues 1/).click();
  assert.equal(await page.locator(".mismatch").innerText(), "Quote mismatch");
  assert.equal(await page.locator("blockquote").innerText(), text);
  await noOverflow(page);
});
