import assert from "node:assert/strict";
import { chromium, type Locator, type Page } from "playwright";
import { preview } from "vite";
import { wordDiff } from "../web/diff.ts";

const warmups = 3;
const runs = 25;
const long = "Check the booking. ".repeat(208);
const difficult = ["a!".repeat(2000), "b?".repeat(2000)] as const;
const cases = [
  ["Short", "Cancel 24 hours ahead.", "Cancel 12 hours ahead."],
  ["Append", long, long + "Tournament bookings are exempt."],
  ["Repeated", "Book, book! ".repeat(300), "Book, book! ".repeat(299) + "Book later."],
  ["Unrelated", "Book a net. ".repeat(333) + "Now.", "Send mail! ".repeat(363) + "Always."],
  ["Unicode", "予約 🏏\r\nಕನ್ನಡ\nCafé", "予約 🏏\r\nಕನ್ನಡ\nCafé ouvert"],
  ["Whitespace", "A B\r\nC", "A  B\nC"],
  ["Punctuation", ...difficult],
] as const;

function summarize(name: string, samples: number[]) {
  const sorted = samples.slice(warmups).sort((a, b) => a - b);
  assert.equal(sorted.length, runs);
  const percentile = (p: number) => sorted[Math.ceil(p * runs) - 1]!.toFixed(4);
  console.log(`${name}  median ${percentile(.5)} ms  p95 ${percentile(.95)} ms`);
}

function measureDiffs() {
  for (const [label, before, after] of cases) {
    const times = [];
    for (let i = 0; i < warmups + runs; i++) {
      const start = performance.now();
      const parts = wordDiff(before, after);
      times.push(performance.now() - start);
      assert.equal(parts.filter(p => !p.added).map(p => p.value).join(""), before);
      assert.equal(parts.filter(p => !p.removed).map(p => p.value).join(""), after);
    }
    summarize(`${label} (${before.length}/${after.length})`, times);
  }
}

async function importFiles(page: Page, previous: unknown, next: unknown) {
  const file = (data: unknown) => ({
    name: "benchmark.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
  });
  await page.getByRole("button", { name: "Import JSON" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[name=previous]").setInputFiles(file(previous));
  await dialog.locator("input[name=next]").setInputFiles(file(next));
  await dialog.locator("button[type=submit]").click();
  await dialog.waitFor({ state: "hidden" });
}

// Time the page's click dispatch through a paint opportunity, outside Playwright's
// locator resolution and actionability waits. Reset to the same view between runs.
async function measureView(name: string, open: Locator, reset: Locator, ready: Locator) {
  const times = [];
  for (let i = 0; i < warmups + runs; i++) {
    times.push(await open.evaluate((button: HTMLButtonElement) => new Promise<number>(resolve => {
      const start = performance.now();
      button.click();
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - start)));
    })));
    await ready.waitFor();
    await reset.click();
  }
  summarize(name, times);
}

async function measureBrowser() {
  const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
  try {
    const browser = await chromium.launch();
    try {
      console.log(`Chromium ${browser.version()} · 1440 × 900 · production preview`);
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(server.resolvedUrls!.local[0]!);
      await page.getByRole("heading", { name: "Requirement R2" }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      const button = (name: RegExp) => page.getByRole("button", { name });
      const requirements = [{ id: "R1", text: "Start" }, { id: "R2", text: difficult[0] }];
      await importFiles(page, { requirements, artifacts: [] }, [
        { id: "R1", text: "Start here" }, { id: "R2", text: difficult[1] },
      ]);
      await measureView("Select punctuation diff", button(/^R2 /), button(/^R1 /),
        page.getByRole("heading", { name: "Requirement R2" }));

      const rules = Array.from({ length: 100 }, (_, i) => ({ id: "R" + i, text: `Confirm booking for court ${i}.` }));
      const artifacts = Array.from({ length: 200 }, (_, i) => ({
        id: "T" + i, kind: "test", text: `Check ten courts for day ${i}.`,
        evidence: Array.from({ length: 10 }, (_, j) => ({
          requirementId: "R" + ((i * 10 + j) % 100), quote: "Confirm by phone.",
        })),
      }));
      await importFiles(page, { requirements: rules, artifacts }, rules);
      await measureView("Open 2,000 issues", button(/^Existing issues 2000$/), button(/^Change review 0$/),
        page.locator(".issues article").first());
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

console.log(`Node ${process.version} · ${process.platform}/${process.arch} · ${warmups} warm-ups + ${runs} measured per case`);
measureDiffs();
await measureBrowser();
