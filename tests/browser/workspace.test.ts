import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { cricket, entry as gitReviewer, gitFixture, tournament } from "../gitFixture.ts";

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

async function open(t: TestContext, width = 1440, acceptDownloads = true) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, acceptDownloads,
  });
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
  const overflow = await page.locator("body, main, .topbar, .save-confirmation, .tabs, .diff, .detail, .artifact, .progress, .review-context, .decision, dialog[open]").evaluateAll(
    elements => elements.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName)
  );
  assert.deepEqual(overflow, []);
}

async function apply(page: Page) {
  await button(page, "Apply").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

test("first visit links the built-in example to its PR and describes the decision without entering an answer", async t => {
  const page = await open(t);
  const link = page.getByRole("link", { name: /demo PR #1 on GitHub/ });
  assert.equal(await link.getAttribute("href"), "https://github.com/Thejas663/specreplay/pull/1");
  assert.equal(await link.getAttribute("rel"), "noopener noreferrer");
  assert.match(await page.locator(".dataset").innerText(), /Built-in example/);
  const why = page.locator(".review-context");
  assert.equal(await decision(page).getAttribute("aria-describedby"), await why.getAttribute("id"));
  assert.match(await why.innerText(), /R2 changed outside the quoted text.*Decide whether this test still applies/);
  assert.match(await why.innerText(), /Example question.*Does R2 support T2’s refund expectation for tournament bookings\?/s);
  assert.doesNotMatch(await page.locator(".diff").innerText(), /refund/i);
  assert.match(await page.locator(".artifact-body > p").innerText(), /Expect success and a full refund/);
  assert.equal(await page.locator(".evidence .exact").innerText(), "Quote still matches");
  assert.equal(await decision(page).inputValue(), "Pending");
  await button(page, "Add note").click();
  assert.equal(await note(page).inputValue(), "");
  const file = await download(page, true, "cricket-net-bookings");
  assert.deepEqual(JSON.parse(file.text).decisions, []);
  await resume(page, file.path);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.locator(".example-label, .example-question").count(), 0);
  assert.equal(await page.locator(".review-context").count(), 1);
});

test("edits replace the example guidance even when the original proposal is typed back", async t => {
  const page = await open(t, 390);
  for (const text of [twelve, tournament.requirements[1]!.text]) {
    await button(page, "Edit").click();
    await page.getByLabel(/Proposed text/).fill(text);
    await apply(page);
    assert.equal(await page.locator(".example-label, .example-question").count(), 0);
    assert.match(await page.locator(".review-context").innerText(), text === twelve ? /no longer contains/ : /changed outside/);
  }
  await button(page, "More requirement actions").click();
  await button(page, "Remove from proposal").click();
  await apply(page);
  assert.match(await page.locator(".review-context").innerText(), /removes R2/);
  await button(page, "Reset example").click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset example" }).click();
  assert.equal(await page.locator(".example-question").count(), 1);
});

test("identical imports stay distinct from the example and mixed guidance follows each visible artifact", async t => {
  const page = await open(t);
  await importComparison(page, cricket, tournament.requirements);
  assert.equal(await page.locator(".example-label, .example-question").count(), 0);
  const citations = (quotes: string[]) => quotes.map(quote => ({ requirementId: "R2", quote }));
  await importComparison(page, {
    requirements: [{ id: "R2", text: "Open on Monday" }],
    artifacts: [
      { kind: "test", id: "T2", text: "Check day.", evidence: citations(["Open", "Monday"]) },
      { kind: "spec", id: "S2", text: "Weekdays.", evidence: citations(["Open"]) },
    ],
  }, [{ id: "R2", text: "Open on Tuesday" }]);
  const why = page.locator(".review-context");
  assert.equal(await why.count(), 2);
  assert.match(await page.getByRole("article", { name: "T2" }).innerText(), /matches 1 of 2 quotes/);
  assert.match(await page.getByRole("article", { name: "S2" }).innerText(), /changed outside.*specification/);
  await page.getByLabel("Filter artifact type").selectOption("test");
  assert.match(await why.innerText(), /matches 1 of 2 quotes/);
  await button(page, "Existing issues 0").click();
  assert.equal(await why.count(), 0);
  assert.match(await page.locator(".empty-links").innerText(), /No previous citation issues/);
});

test("a clarification is reviewed and unresolved while an update is separate follow-up", async t => {
  const page = await open(t);
  await decision(page).selectOption("Needs clarification");
  assert.match(await overall(page).innerText(), /1 of 1.*reviewed.*1 unresolved.*1 clarification needed/s);
  assert.match(await page.locator(".decision-feedback").innerText(), /counts as reviewed.*remains unresolved/);
  assert.equal(await page.locator(".example-question").count(), 0);
  assert.equal(await note(page).count(), 0);
  await decision(page).selectOption("Update needed");
  assert.match(await overall(page).innerText(), /Review complete.*1 update to make/s);
  assert.match(await page.locator(".decision-feedback").innerText(), /follow-up work/);
  await decision(page).selectOption("Still valid");
  assert.equal(await page.locator(".decision-feedback").count(), 0);
  assert.doesNotMatch(await overall(page).innerText(), /unresolved/);
});

test("mobile completion keeps the outstanding update visible even with T2 collapsed", async t => {
  const page = await open(t, 390);
  await decision(page).selectOption("Update needed");
  await button(page, /T2 Test case Update needed/).click();
  const progress = overall(page);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await progress.getByText("Review complete").isVisible());
    assert.ok(await progress.getByText("1 update to make").isVisible());
    await noOverflow(page);
  }
  await button(page, /T2 Test case Update needed/).click();
  await decision(page).selectOption("Still valid");
  assert.equal(await progress.getByText("1 update to make").count(), 0);
});

test("keyboard users can skip to the review and recover from a type filter with no matches", async t => {
  const page = await open(t);
  await page.keyboard.press("Tab");
  assert.ok(await button(page, "Skip to review").evaluate(el => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.ok(await page.locator("main").evaluate(el => el === document.activeElement));
  await page.keyboard.press("Tab");
  assert.ok(await button(page, "Change review 1").evaluate(el => el === document.activeElement));
  const filter = page.getByLabel("Filter artifact type");
  await filter.selectOption("spec");
  assert.equal(await page.locator(".review-context, .decision").count(), 0);
  await button(page, "Show all types").press("Enter");
  assert.equal(await filter.inputValue(), "all");
  assert.ok(await filter.evaluate(el => el === document.activeElement));
  assert.equal(await decision(page).inputValue(), "Pending");
  await importComparison(page, { ...cricket, artifacts: [] }, tournament.requirements);
  assert.match(await page.locator(".empty-links").innerText(), /Check for missing links/);
  assert.equal(await page.locator(".review-context, .decision").count(), 0);
  await button(page, /^R1/).click();
  assert.doesNotMatch(await page.locator(".empty-links").innerText(), /Check for missing links/);
});

test("example actions, citation guidance and decisions fit from narrow phones through desktop", async t => {
  const page = await open(t);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await noOverflow(page);
    assert.ok(await page.getByRole("link", { name: /demo PR #1/ }).isVisible());
    assert.ok(await page.locator(".example-question").isVisible());
    const select = await decision(page).boundingBox();
    assert.ok(select && select.x >= 0 && select.x + select.width <= width);
    if (width === 390) assert.ok(select.y + select.height <= 844);
  }
  await clarify(page);
  await noOverflow(page);
});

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
  assert.equal(await page.getByRole("navigation", { name: "Issue pages" }).count(), 0);
  assert.match(await page.getByRole("article", { name: "T3" }).innerText(), /Quote mismatch/);
  assert.match(await page.getByRole("article", { name: "T4" }).innerText(), /Unknown requirement/);
  await button(page, "View rule").click();
  assert.equal(await page.locator("h1").innerText(), "Requirement R3");
});

test("a full-text fallback keeps both sources, evidence and decisions independently reviewable", async t => {
  const page = await open(t);
  const oldText = "a!".repeat(2000);
  const newText = "b?".repeat(2000);
  await importComparison(page, {
    requirements: [{ id: "R2", text: oldText }],
    artifacts: [{ id: "T2", kind: "test", text: "Check text.", evidence: [{ requirementId: "R2", quote: "a!" }] }],
  }, [{ id: "R2", text: newText }]);
  assert.match(await page.getByRole("note").innerText(), /Both versions are shown in full/);
  assert.equal(await page.locator(".previous p").textContent(), oldText);
  assert.equal(await page.locator(".proposed p").textContent(), newText);
  assert.equal(await page.locator(".diff ins, .diff del").count(), 0);
  assert.equal(await page.locator(".mismatch").innerText(), "Quote mismatch");
  await decision(page).selectOption("Still valid");
  assert.equal(await page.locator(".mismatch").innerText(), "Quote mismatch");
  assert.match(await overall(page).innerText(), /Review complete/);
  await noOverflow(page);
});

function issueFixture(count: number) {
  const requirements = Array.from({ length: 100 }, (_, i) => ({ id: "R" + i, text: "Rule " + i }));
  const artifacts = Array.from({ length: count }, (_, i) => ({
    id: "T" + String(i).padStart(3, "0"), kind: "test", text: "Booking " + i,
    evidence: Array.from({ length: 10 }, () => ({
      requirementId: i === count - 1 ? "Missing" : "R" + Math.floor(i / 2), quote: "Missing passage " + i,
    })),
  }));
  return { requirements, artifacts };
}

test("historical pages support keyboard navigation and complete exports despite filters", async t => {
  const page = await open(t);
  const previous = issueFixture(200);
  const proposal = previous.requirements.map(r => ({ ...r, text: r.text + " revised" }));
  await importComparison(page, previous, proposal);
  await decision(page, "R0/T000").selectOption("Update needed");
  await page.getByLabel("Search requirements").fill("Rule 1");
  await button(page, "Existing issues 2000").click();
  const pageNumber = page.getByLabel("Issue page", { exact: true });
  const next = button(page, "Next issue page");
  const back = button(page, "Previous issue page");
  assert.equal(await back.getAttribute("aria-disabled"), "true");
  assert.equal(await page.locator(".issues .evidence").count(), 40);
  assert.equal(await page.locator(".issues article").count(), 4);
  await next.press("Enter");
  assert.match(await page.locator(".issue-pages").innerText(), /41–80 of 2000 issues/);
  assert.ok(await next.evaluate(el => document.activeElement === el));
  await back.press("Space");
  assert.equal(await pageNumber.inputValue(), "0");
  await pageNumber.selectOption({ label: "50 of 50" });
  assert.equal(await next.getAttribute("aria-disabled"), "true");
  assert.match(await page.locator(".issue-pages").innerText(), /1961–2000 of 2000 issues/);
  const unknown = page.getByRole("article", { name: "T199" });
  assert.equal(await unknown.getByText("Unknown requirement").count(), 10);
  assert.equal(await unknown.locator("..").getByRole("button", { name: "View rule" }).count(), 0);
  const report = (await download(page, false)).text;
  const historical = report.split("## Existing citation issues")[1]!;
  assert.equal(historical.match(/ · Citation \d+ · /g)?.length, 2000);
  assert.match(historical, /T000.*Citation 1 · Quote mismatch/);
  assert.match(historical, /T199.*Citation 10 · Unknown requirement/);
  assert.match(report, /Update the test/);
  const saved = JSON.parse((await download(page, true)).text);
  assert.deepEqual(saved.input, { previous, nextRequirements: proposal });
  assert.equal(saved.decisions[0].decision, "Update needed");
  await button(page, "View rule").first().click();
  assert.equal(await page.locator("h1").innerText(), "Requirement R98");
});

test("mobile issue pages reset on replacement and disappear for an empty history", async t => {
  const page = await open(t, 320);
  const previous = issueFixture(9);
  await importComparison(page, previous, previous.requirements);
  await button(page, "Existing issues 90").tap();
  await button(page, "Next issue page").tap();
  await noOverflow(page);
  assert.match(await page.locator(".issue-pages").innerText(), /41–80/);
  const replacement = issueFixture(6);
  await importComparison(page, replacement, replacement.requirements);
  await button(page, "Existing issues 60").tap();
  assert.match(await page.locator(".issue-pages").innerText(), /1–40/);
  await importComparison(page, issueFixture(0), replacement.requirements);
  await button(page, "Existing issues 0").tap();
  assert.match(await page.locator(".empty-links").innerText(), /No previous citation issues/);
  assert.equal(await page.locator(".issue-pages").count(), 0);
  await noOverflow(page);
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

for (const width of [1440, 390]) {
  test(`search stays outside Clear review and returns after Escape at ${width}px`, async t => {
    const page = await open(t, width);
    await clarify(page);
    await note(page).press("End");
    await page.keyboard.type("/review");
    assert.equal(await note(page).inputValue(), refund + "/review");
    const trigger = button(page, "Clear decision and note for R2/T2");
    if (width < 600) await trigger.tap();
    else await trigger.press("Enter");
    const clear = page.getByRole("dialog", { name: "Clear review?" });
    await clear.waitFor();
    await page.keyboard.press("/");
    assert.equal(await page.locator("dialog[open]").count(), 1);
    assert.ok(await clear.isVisible());
    assert.ok(await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll("[id]"), el => el.id);
      return ids.length === new Set(ids).size;
    }));
    await page.keyboard.press("Tab");
    assert.ok(await clear.evaluate(el => el.contains(document.activeElement)));
    await page.keyboard.press("Escape");
    await clear.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(el => el === document.activeElement));
    assert.equal(await decision(page).inputValue(), "Needs clarification");
    assert.equal(await note(page).inputValue(), refund + "/review");
    assert.ok(await protectedOnExit(page));
    await page.keyboard.press("/");
    const search = page.getByRole("textbox", { name: "Search requirements" });
    await search.waitFor();
    assert.ok(await search.evaluate(el => el === document.activeElement));
    await page.keyboard.type("/");
    assert.equal(await search.inputValue(), "/");
  });
}

test("import, reset and edit dialogs and the drawer restore focus after touch activation", async t => {
  const page = await open(t, 390);
  await clarify(page);
  for (const name of ["Import JSON", "Reset example", "Edit", "Requirements"]) {
    const trigger = button(page, name);
    await trigger.tap();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    if (name === "Edit") {
      const area = page.getByLabel(/Proposed text/);
      const original = await area.inputValue();
      await area.press("/");
      const edited = await area.inputValue();
      assert.equal(edited.length, original.length + 1);
      assert.equal(edited.replace("/", ""), original);
      await area.press("Backspace");
    }
    await button(page, "Close dialog").focus();
    await page.keyboard.press("/");
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(el => el === document.activeElement));
  }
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

const refund = "Does the refund apply to tournament bookings?";
const twelve = "Allow cancellation at least 12 hours before practice. Tournament bookings are exempt.";

function decision(page: Page, pair = "R2/T2") {
  return page.getByRole("combobox", { name: "Reviewer decision for " + pair });
}

function note(page: Page) {
  return page.getByRole("textbox", { name: "Reviewer note for R2/T2" });
}

function overall(page: Page) {
  return page.getByRole("region", { name: "Overall review progress" });
}

async function clarify(page: Page) {
  await decision(page).selectOption("Needs clarification");
  await button(page, "Add note").click();
  await note(page).fill(refund);
  assert.equal(await page.locator(".evidence .exact").innerText(), "Quote still matches");
  assert.match(await overall(page).innerText(), /1 unresolved/);
}

async function download(page: Page, json: boolean, slug = "cricket-net-bookings") {
  await button(page, "Export").click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button(page, json ? "Save review JSON" : "Export Markdown report").click(),
  ]);
  assert.equal(file.suggestedFilename(), slug + "-review." + (json ? "json" : "md"));
  const path = await file.path();
  return { path, text: await readFile(path, "utf8") };
}

async function resume(page: Page, path: string) {
  await button(page, "Import JSON").click();
  await button(page, "Saved review").click();
  await page.locator("dialog input").setInputFiles(path);
  await button(page, "Resume review").click();
}

function protectedOnExit(page: Page) {
  return page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
}

async function verifyPendingTournament(t: TestContext, path: string, name: string, slug: string, input: unknown) {
  const page = await open(t);
  await resume(page, path);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.locator(".dataset span").innerText(), name);
  await button(page, "Changed 1").click();
  assert.equal(await page.locator("h1").innerText(), "Requirement R2");
  assert.equal(await page.locator(".title .status").innerText(), "Changed");
  assert.equal(await page.getByRole("article").count(), 1);
  assert.equal(await page.getByRole("article", { name: "T2" }).count(), 1);
  assert.equal(await decision(page).inputValue(), "Pending");
  assert.equal(await page.locator(".evidence .exact").innerText(), "Quote still matches");
  await button(page, "Existing issues 2").click();
  assert.match(await page.getByRole("article", { name: "T3" }).innerText(), /Quote mismatch/);
  assert.match(await page.getByRole("article", { name: "T4" }).innerText(), /Unknown requirement/);
  await button(page, "Change review 1").click();
  await clarify(page);
  const saved = JSON.parse((await download(page, true, slug)).text);
  assert.equal(saved.version, 1);
  assert.deepEqual(saved.input, input);
  assert.equal(saved.decisions.length, 1);
  const entry = saved.decisions[0];
  assert.deepEqual([entry.requirementId, entry.artifactId, entry.decision, entry.note],
    ["R2", "T2", "Needs clarification", refund]);
}

test("resume a CLI review, inspect the tournament evidence and export a human decision", async t => {
  const dir = await mkdtemp(join(tmpdir(), "specreplay browser "));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "pending review.json");
  execFileSync(process.execPath, ["scripts/cli.ts", "review", "--previous", "examples/cricket.json",
    "--next", "examples/tournament-requirements.json", "--format", "review-json",
    "--name", "CLI tournament", "--output", path]);
  const pending = JSON.parse(await readFile(path, "utf8"));
  await verifyPendingTournament(t, path, "CLI tournament", "cli-tournament", pending.input);
});

test("resume a Git review with the base citations even when the proposal removes its artifacts", async t => {
  const { cwd, trace, commit } = gitFixture(t);
  const base = commit(cricket);
  const head = commit({ ...tournament, artifacts: [] });
  const path = join(cwd, "pending review.json");
  execFileSync(process.execPath, [gitReviewer, "--base", base, "--head", head, "--trace", trace,
    "--review-json", path], { cwd });
  await verifyPendingTournament(t, path, trace, "traces-cricket",
    { previous: cricket, nextRequirements: tournament.requirements });
});

test("download a complete tournament review, resume from disk and invalidate only T2 at 12 hours", async t => {
  const page = await open(t);
  await button(page, /^R2/).click();
  await clarify(page);
  await page.getByLabel("Filter artifact type").selectOption("spec");
  assert.equal(await page.locator("article").count(), 0);
  const report = await download(page, false);
  assert.match(report.text, /Test case `T2`.*Quote still matches.*Needs clarification/s);
  assert.ok(report.text.includes(refund));
  assert.match(report.text, /Existing citation issues.*`T3`.*`T4`/s);
  assert.ok(await protectedOnExit(page));
  const json = await download(page, true);
  assert.equal(JSON.parse(json.text).version, 1);
  assert.ok(await protectedOnExit(page));
  await button(page, "I saved the file").click();
  assert.ok(!await protectedOnExit(page));

  await button(page, "Reset example").click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset example" }).click();
  assert.equal(await decision(page).inputValue(), "Pending");
  await resume(page, json.path);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await decision(page).inputValue(), "Needs clarification");
  assert.equal(await note(page).inputValue(), refund);
  assert.equal(await page.locator(".evidence .exact").innerText(), "Quote still matches");

  await button(page, /^R1/).click();
  await button(page, "Edit").click();
  await page.getByLabel(/Proposed text/).fill("Reject overlapping bookings for all cricket nets.");
  await apply(page);
  await decision(page, "R1/S1").selectOption("Still valid");
  await decision(page, "R1/T1").selectOption("Update needed");
  await button(page, /^R2/).click();
  assert.equal(await note(page).inputValue(), refund);
  await button(page, /T2 Test case Needs clarification/).click();
  await button(page, "Edit").click();
  await page.getByLabel(/Proposed text/).fill(twelve);
  assert.match(await page.getByRole("alert").innerText(), /clear the decisions and notes for R2/);
  await button(page, "Apply and clear review").click();
  assert.equal(await decision(page).inputValue(), "Pending");
  assert.equal(await note(page).count(), 0);
  assert.match(await page.locator(".stale").innerText(), /previous decision and note were cleared/);
  assert.equal(await page.locator(".mismatch").innerText(), "Quote mismatch");
  assert.ok(!(await download(page, true)).text.includes(refund));
  assert.match(await overall(page).innerText(), /2 of 3.*1 unresolved.*1 pending.*1 update.*0 clarifications/s);
  await button(page, /^R1/).click();
  assert.equal(await decision(page, "R1/S1").inputValue(), "Still valid");
  assert.equal(await decision(page, "R1/T1").inputValue(), "Update needed");
});

test("a denied JSON download keeps the real reload warning and unsaved note", async t => {
  const page = await open(t, 1440, false);
  await clarify(page);
  await button(page, "Export").click();
  const [denied] = await Promise.all([
    page.waitForEvent("download"), button(page, "Save review JSON").click(),
  ]);
  assert.ok(await denied.failure());
  assert.ok(await protectedOnExit(page));
  const prompt = page.waitForEvent("dialog");
  await page.evaluate(() => { window.setTimeout(() => location.reload(), 0); });
  const dialog = await prompt;
  assert.equal(dialog.type(), "beforeunload");
  await dialog.dismiss();
  assert.equal(await note(page).inputValue(), refund);
  assert.ok(await protectedOnExit(page));
});

test("an unconfirmed or dismissed JSON download still protects reset, replacement and exit", async t => {
  const page = await open(t, 390);
  await clarify(page);
  const file = await download(page, true);
  assert.ok(await protectedOnExit(page));
  await noOverflow(page);
  await button(page, "Dismiss save confirmation").tap();
  assert.ok(await protectedOnExit(page));
  await button(page, "Reset example").tap();
  await button(page, "Cancel").tap();
  await resume(page, file.path);
  await button(page, "Replace review").waitFor();
  assert.match(await page.getByRole("dialog").innerText(), /Unsaved work will be lost/);
  await button(page, "Cancel").tap();
  assert.equal(await note(page).inputValue(), refund);
  assert.ok(await protectedOnExit(page));
});

test("only a confirmed current JSON export clears protection and returns focus to Export", async t => {
  const page = await open(t);
  await clarify(page);
  const confirm = button(page, "I saved the file");
  await download(page, true);
  assert.ok(await confirm.isVisible());
  await note(page).fill("More recent edit");
  assert.equal(await confirm.count(), 0);
  await note(page).fill(refund);
  assert.equal(await confirm.count(), 0);
  assert.ok(await protectedOnExit(page));
  await download(page, false);
  assert.equal(await confirm.count(), 0);
  assert.ok(await protectedOnExit(page));
  await download(page, true);
  await page.keyboard.press("Tab");
  assert.ok(await confirm.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.ok(await button(page, "Export").evaluate(el => el === document.activeElement));
  assert.ok(!await protectedOnExit(page));
  await decision(page).selectOption("Update needed");
  assert.ok(await protectedOnExit(page));
  await download(page, true);
  await button(page, "Edit").click();
  await page.getByLabel(/Proposed text/).fill(twelve);
  await button(page, "Apply and clear review").click();
  assert.equal(await confirm.count(), 0);
  assert.ok(await protectedOnExit(page));
});

test("a failed download request never offers confirmation or clears protection", async t => {
  const page = await open(t);
  await clarify(page);
  await page.evaluate(() => { URL.createObjectURL = () => { throw new Error("Download unavailable"); }; });
  await button(page, "Export").click();
  await button(page, "Save review JSON").click();
  assert.match(await page.locator(".announcer").innerText(), /Could not start/);
  assert.equal(await button(page, "I saved the file").count(), 0);
  assert.ok(await protectedOnExit(page));
});

async function importComparison(page: Page, previous: unknown, proposal: unknown) {
  await button(page, "Import JSON").click();
  const inputs = page.locator("dialog input");
  const upload = (data: unknown) => ({
    name: "Cricket net bookings.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
  });
  await inputs.first().setInputFiles(upload(previous));
  await inputs.last().setInputFiles(upload(proposal));
  await page.locator("dialog button[type=submit]").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

async function multilineReview(page: Page, proposal: string) {
  const quote = "Allow cancellation.\r\nGive notice.";
  await importComparison(page, {
    requirements: [{ id: "R2", text: quote }],
    artifacts: [{ id: "T2", kind: "test", text: "Cancel.", evidence: [{ requirementId: "R2", quote }] }],
  }, [{ id: "R2", text: proposal }]);
}

test("unchanged and appended multiline proposals preserve cited CRLF text through JSON resume", async t => {
  const page = await open(t);
  const original = "Allow cancellation.\r\nGive notice.\nExtra.";
  await multilineReview(page, original);
  await clarify(page);
  await button(page, "Edit").click();
  await apply(page);
  assert.equal(await note(page).inputValue(), refund);
  assert.equal(JSON.parse((await download(page, true)).text).input.nextRequirements[0].text, original);
  await button(page, "Edit").click();
  const area = page.getByLabel(/Proposed text/);
  await area.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length, el.value.length));
  await page.keyboard.type(" More.");
  await button(page, "Apply and clear review").click();
  assert.equal(await decision(page).inputValue(), "Pending");
  assert.equal(await page.locator(".evidence-top span").last().innerText(), "Quote still matches");
  const saved = await download(page, true);
  assert.equal(JSON.parse(saved.text).input.nextRequirements[0].text, original + " More.");
  const reopened = await open(t);
  await resume(reopened, saved.path);
  await reopened.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await download(reopened, true)).text, saved.text);
  await button(reopened, "Edit").click();
  const resumedArea = reopened.getByLabel(/Proposed text/);
  await resumedArea.fill((await resumedArea.inputValue()).replace("Give", "Require"));
  await apply(reopened);
  assert.equal(await reopened.locator(".mismatch").innerText(), "Quote mismatch");
});

test("removing the first repeated line keeps the second line's original separator", async t => {
  const page = await open(t, 390);
  await multilineReview(page, "Same\r\nSame\nEnd");
  await button(page, "Edit").click();
  const area = page.getByLabel(/Proposed text/);
  await area.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 5));
  await area.press("Backspace");
  await apply(page);
  const saved = await download(page, true);
  assert.equal(JSON.parse(saved.text).input.nextRequirements[0].text, "Same\nEnd");
});

test("the proposal counter and validation count both characters in each stored CRLF", async t => {
  const page = await open(t);
  await multilineReview(page, "a\r\n" + "b".repeat(3997));
  await button(page, "Edit").click();
  const area = page.getByLabel(/Proposed text/);
  await area.fill((await area.inputValue()) + "c");
  assert.equal(await page.locator(".limit").innerText(), "4,001 / 4,000");
  await button(page, "Apply").click();
  assert.match(await page.getByRole("alert").innerText(), /4000/);
  assert.ok(await area.isVisible());
});

test("editing, navigation, filtering, collapse and confirmed clearing preserve independent evidence", async t => {
  const page = await open(t);
  await clarify(page);
  await decision(page).selectOption("Still valid");
  await note(page).fill("Confirmed by owner.");
  assert.match(await overall(page).innerText(), /Review complete/);
  await button(page, /T2 Test case Still valid/).click();
  await button(page, /T2 Test case Still valid/).click();
  assert.equal(await note(page).inputValue(), "Confirmed by owner.");
  const search = page.getByRole("textbox", { name: "Search requirements" });
  await search.fill("overlap");
  assert.equal(await decision(page).count(), 0);
  assert.match(await overall(page).innerText(), /1 of 1.*Review complete/s);
  await search.fill("");
  await button(page, "Changed 1").click();
  await button(page, /Existing issues 2/).click();
  assert.equal(await page.locator(".decision").count(), 0);
  await button(page, /Change review 1/).click();
  assert.equal(await decision(page).inputValue(), "Still valid");
  await button(page, /Clear decision/).click();
  await page.keyboard.press("Escape");
  assert.equal(await note(page).inputValue(), "Confirmed by owner.");
  await button(page, /Clear decision/).click();
  await button(page, "Clear review").click();
  assert.equal(await decision(page).inputValue(), "Pending");
  assert.equal(await note(page).count(), 0);
  assert.equal(await page.locator(".exact").innerText(), "Quote still matches");
  assert.match(await overall(page).innerText(), /0 of 1.*1 unresolved.*1 pending/s);
});

test("malformed, incompatible and inconsistent reviews and cancelled replacements keep unsaved work", async t => {
  const page = await open(t);
  await clarify(page);
  const { path, text } = await download(page, true);
  await note(page).fill("Unsaved draft");
  await button(page, "Reset example").click();
  await button(page, "Cancel").click();
  await button(page, "Import JSON").click();
  await button(page, "Saved review").click();
  const input = page.locator("dialog input");
  const file = JSON.parse(text);
  for (const [contents, expected] of [
    ["{", /invalid JSON/],
    [JSON.stringify({ ...file, version: 9 }), /Unsupported review version/],
    [JSON.stringify({ ...file, status: "exact_quote" }), /Invalid review/],
    [JSON.stringify({ ...file, decisions: [...file.decisions, ...file.decisions] }), /Duplicate review entry/],
  ] as const) {
    await input.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from(contents) });
    await button(page, "Resume review").click();
    assert.match(await page.getByRole("alert").innerText(), expected);
  }
  await input.setInputFiles(path);
  await button(page, "Resume review").click();
  await button(page, "Cancel").click();
  assert.equal(await note(page).inputValue(), "Unsaved draft");
  assert.ok(await protectedOnExit(page));
  await resume(page, path);
  await button(page, "Replace review").click();
  assert.equal(await note(page).inputValue(), refund);
  assert.ok(!await protectedOnExit(page));
});

test("invalid UTF-8 in any import field leaves the live review and exit warning intact", async t => {
  const page = await open(t);
  await clarify(page);
  const requirements = [{ id: "R", text: "Café" }];
  const previous = { requirements, artifacts: [] };
  const saved = { version: 1, name: "Café", input: { previous, nextRequirements: [] }, decisions: [] };
  const upload = (data: unknown, bad: boolean) => ({
    name: "review.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data), bad ? "latin1" : "utf8"),
  });
  for (const field of ["Previous trace", "Proposed requirements", "Saved review"]) {
    await button(page, "Import JSON").click();
    if (field === "Saved review") {
      await button(page, "Saved review").click();
      await page.locator("dialog input").setInputFiles(upload(saved, true));
    } else {
      await page.locator("dialog input[name=previous]").setInputFiles(upload(previous, field === "Previous trace"));
      await page.locator("dialog input[name=next]").setInputFiles(upload(requirements, field === "Proposed requirements"));
    }
    await page.locator("dialog button[type=submit]").click();
    assert.match(await page.getByRole("alert").innerText(), new RegExp(field + ".*invalid UTF-8.*review.json.*UTF-8"));
    await button(page, "Cancel").click();
    assert.equal(await decision(page).inputValue(), "Needs clarification");
    assert.equal(await note(page).inputValue(), refund);
    assert.ok(await protectedOnExit(page));
  }
});

test("a new pair of files invalidates the changed artifact and retains matching decisions", async t => {
  const page = await open(t);
  await clarify(page);
  const data = JSON.parse((await download(page, true)).text).input;
  data.previous.artifacts[2].evidence.push(data.previous.artifacts[2].evidence[0]);
  data.previous.artifacts.push({ ...data.previous.artifacts[2], id: "T5" });
  async function replace() {
    await button(page, "Import JSON").click();
    for (const [field, value] of [["previous", data.previous], ["next", data.nextRequirements]]) {
      await page.locator(`dialog input[name=${field}]`).setInputFiles({
        name: "trace.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(value)),
      });
    }
    await page.locator("dialog button[type=submit]").click();
    await button(page, "Replace review").click();
  }
  await replace();
  assert.equal(await page.locator("blockquote").count(), 4);
  assert.match(await overall(page).innerText(), /0 of 2/);
  assert.equal(await decision(page).inputValue(), "Pending");
  await decision(page).selectOption("Update needed");
  await decision(page, "R2/T5").selectOption("Still valid");
  data.previous.artifacts[2].text = "Edited refund test";
  await replace();
  assert.equal(await decision(page).inputValue(), "Pending");
  assert.equal(await decision(page, "R2/T5").inputValue(), "Still valid");
  assert.match(await overall(page).innerText(), /1 of 2/);
  assert.equal(await page.locator(".stale").count(), 1);
});

test("empty review exports, completed work and pending notes protect page exit", async t => {
  const page = await open(t);
  assert.ok(!await protectedOnExit(page));
  await button(page, "Add note").click();
  await note(page).fill("Draft");
  assert.ok(await protectedOnExit(page));
  await decision(page).selectOption("Update needed");
  assert.match(await overall(page).innerText(), /Review complete.*1 update/s);
  await button(page, "More requirement actions").click();
  await button(page, "Restore original").click();
  await button(page, "Apply and clear review").click();
  assert.match(await overall(page).innerText(), /No affected pairs/);
  assert.equal(await page.locator(".decision").count(), 0);
  assert.match((await download(page, false)).text, /No requirement changes\./);
  assert.deepEqual(JSON.parse((await download(page, true)).text).decisions, []);
});

test("mobile keyboard input keeps focus and scroll, and the export menu supports Escape and re-import", async t => {
  const page = await open(t, 390);
  await decision(page).selectOption("Needs clarification");
  await button(page, "Add note").tap();
  const area = note(page);
  assert.ok(await area.evaluate(el => el === document.activeElement));
  await area.scrollIntoViewIfNeeded();
  const top = await page.locator("main").evaluate(el => el.scrollTop);
  assert.ok(top > 0);
  await page.keyboard.type("Refund / booking? <img src=x>");
  assert.equal(await area.inputValue(), "Refund / booking? <img src=x>");
  assert.ok(await area.evaluate(el => el === document.activeElement));
  assert.equal(await page.locator("main").evaluate(el => el.scrollTop), top);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await noOverflow(page);
  const trigger = button(page, "Export");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  assert.ok(await trigger.evaluate(el => el === document.activeElement));
  const json = await download(page, true);
  await decision(page).selectOption("Still valid");
  await resume(page, json.path);
  await noOverflow(page);
  await button(page, "Replace review").tap();
  assert.equal(await area.inputValue(), "Refund / booking? <img src=x>");
  assert.equal(await page.locator("main img").count(), 0);
  assert.equal(await decision(page).inputValue(), "Needs clarification");
  assert.match((await download(page, false)).text, /Refund \/ booking\? &lt;img src=x&gt;/);
  await noOverflow(page);
});
