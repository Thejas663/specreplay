# Requirement comparison and issue navigation

Measured on 2026-12-26 with synthetic data. The most expensive 4,000-character replacement took 2.98 ms at the median after bounding the word diff. The first page of 2,000 historical issues took 11.5 ms to open at the median in Chromium.

## Method

The [benchmark script](../scripts/benchmark.ts) is identical at both revisions. The baseline, `45b6c8e`, adds only the harness to `1e37dd5`. The second run used `9d842ae` with the completed browser changes. Both used the same macOS arm64 machine, Node 24.12.0, npm 11.6.2, diff 8.0.4, Playwright 1.62.1 and headless Chromium 151.0.7922.34.

Run these commands in a separate clean copy of each revision with the matching Playwright Chromium installed.

```sh
npm ci --ignore-scripts
npm run build
node scripts/benchmark.ts
```

Each case had three discarded warm-ups and 25 measured runs. The median and p95 are observations 13 and 24 in ascending order. All times are milliseconds. The reduction column uses 100 × (before − after) / before for the median. A negative value means the measured median increased. These are local observations. Tests check correctness independently of timing.

## Pure word diff

Node timed each complete `wordDiff` call with `performance.now()`, including tokenization, the bounded search and any fallback construction. After each call the harness reconstructed and checked both inputs outside the timer. Lengths are JavaScript UTF-16 code units, previous / proposed.

| Case | Lengths | Median before | Median after | Reduction | p95 before | p95 after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Change 24 to 12 | 22 / 22 | 0.0078 | 0.0074 | 5.13% | 0.0161 | 0.0158 |
| Append tournament exception | 3,952 / 3,983 | 0.0693 | 0.0823 | −18.76% | 0.0953 | 0.1225 |
| Repeated words and punctuation | 3,600 / 3,599 | 0.0858 | 0.0928 | −8.16% | 0.0993 | 0.1063 |
| Mostly unrelated sentences | 4,000 / 4,000 | 183.1115 | 3.1873 | 98.26% | 196.1456 | 4.3677 |
| Multiline Unicode | 17 / 24 | 0.0030 | 0.0034 | −13.33% | 0.0030 | 0.0043 |
| Whitespace and line endings | 6 / 6 | 0.0048 | 0.0083 | −72.92% | 0.0062 | 0.0563 |
| `"a!".repeat(2000)` to `"b?".repeat(2000)` | 4,000 / 4,000 | 1342.5618 | 2.9787 | 99.78% | 1640.9518 | 3.1280 |

The five small edits kept word highlighting. Their median increases, where observed, were at most 0.013 ms. Relative changes at this scale are sensitive to measurement noise. For the two large replacements, `diffWordsWithSpace` stopped at an edit budget of 256 token insertions and deletions. The workspace shows both exact texts with an explanatory note and skips individual highlights. Additions and removals remain one-sided. The limit is deterministic and gives no wall-clock guarantee.

## Production browser interactions

Vite served the production build on loopback at a 1440 × 900 viewport. After loading fonts and importing the fixture, the page measured from button activation to the second animation frame, allowing a paint opportunity. This includes event handling, rendering and frame scheduling. It does not isolate CPU blocking or measure physical display completion. Playwright checked the destination and reset the view between samples outside the timed interval.

| Action | Median before | Median after | Reduction | p95 before | p95 after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Select the 4,000-character punctuation replacement | 1096.0 | 12.1 | 98.90% | 1121.1 | 13.6 |
| Open 2,000 historical issues | 1744.4 | 11.5 | 99.34% | 4009.7 | 14.2 |

The first case switches from a short rule to the punctuation replacement with no artifacts. The second switches from an unchanged review to **Existing issues**. It uses 100 requirements and 200 tests, each with ten mismatches spread across ten requirements. The baseline mounted all 2,000 citations at once. The new view mounts the first 40. Reading the entire list now requires navigating pages. The data, count and exports remain complete.

The browser comparison uses only the paired runs above. The earlier audit's exploratory timings used a different measurement procedure.
