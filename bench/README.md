# Performance and resource checks

## 0.2.0 Claude drafts

**The Claude flow has not been run on the live site.** Its selectors come from public code that targets claude.ai. Simulated pages in Chromium and Firefox cover a delayed editor, an editor replaced during upload, numbered lines rendered as a list, a restored draft, a signed-out visit and an attachment that never appears. Every case checks that Send was not pressed. The Firefox run exposed an empty paste because Firefox hides extension-owned clipboard data from the page. The helper now writes to the page's own clipboard object.

The helper has bounded waits and adds no listeners, observers, storage or processes. It waits one second for the editor to settle. A simulated draft took about 1.9 s in Chromium and 2.1 s in Firefox. An unconfirmed attachment is reported after about 20 s.

Three interleaved collector runs of 0.1.2 and 0.2.0 on Linux x64 with Bun 1.5.0 gave these median ranges. The differences are within run-to-run variation. This benchmark does not load the browser code.

| Titles | 0.1.2 (ms) | 0.2.0 (ms) |
| ---: | ---: | ---: |
| 100 | 0.181–0.183 | 0.178–0.180 |
| 1,000 | 1.000–1.213 | 0.991–1.241 |
| 10,000 | 9.070–9.310 | 9.075–9.249 |

Peak RSS was 175,412–177,988 KiB before and 174,824–178,496 KiB after. Timers and abort listeners returned to zero. The new code adds 1,058 bytes to the Chromium ZIP and 1,060 to the Firefox ZIP, for 8,599 and 8,684 bytes. Repeated builds matched. The profiling limitations below still apply.

## 0.1.2 ChatGPT composer

The current web editor can render without the old prompt ID. A Chromium fixture with that markup reproduced the false login error in 0.1.1 after 15 seconds. Both Chromium and Firefox now submit through that editor and the previous one. The tests also check that an unrelated Send button outside the composer is ignored and an existing draft survives. A live signed-in Vivaldi run confirmed inline submission and a completed response. Large uploads were verified with fixtures only.

The worker retains the existing bounded waits, tab listener cleanup and per-request lifetime. The additional checks for visible controls run only in the newly opened chat tab. In one run, simulated submission via the new editor took 200 ms in Chromium and 841 ms in Firefox. The Chromium and Firefox archives grew by 241 bytes each, to 7,541 and 7,624 bytes.

Collector code was unchanged. Before and after medians for 100, 1,000 and 10,000 titles were 0.27/0.28, 2.31/2.56 and 18.04/18.07 ms respectively. Peak RSS was about 176 MiB in both runs. The collector benchmark runs without the changed browser code and does not establish a browser speedup or regression. Timers and abort listeners again returned to zero. The profiling limitations below still apply.

## 0.1.1 reader startup

The new test opens the root URL and delays toolbar creation until after the content script runs. Version 0.1.0 timed out waiting for the star. The fix passed in Chromium and Firefox. A live Vivaldi check confirmed that the star rendered beside Settings after reloading the signed-in reader. No live headlines were submitted.

The startup observer also covers the root path and survives replacement of the body element. It disconnects when the reader appears or after 30 seconds. The packaged Chromium and Firefox builds grew by 9 and 8 bytes to 7,300 and 7,383 bytes. The collector, background worker, stylesheet and native comparison are unchanged.

On the same workstation, median collector times for 100, 1,000 and 10,000 items were 0.38, 2.44 and 19.21 ms before editing. Two runs after editing gave 0.31/0.27, 2.33/2.52 and 20.15/18.40 ms. The 10,000-item p95 varied from 27.78 ms before editing to 40.89 and 26.36 ms after editing in the identical collector. This harness does not load the reader UI. These variations are inconclusive. Peak process RSS was 169 MiB before and 169/167 MiB after rounding. Tracked timers and cancellation listeners returned to zero on every iteration. The browser profiling limitations below still apply.

## 0.1.0 baseline

The starting repository was empty. There is no earlier extension build for a regression comparison. Measurements below establish an initial baseline on a Windows x64 workstation using Bun 1.4.5. They exclude network latency and inference unless stated otherwise.

## Native comparison

Rust was the native candidate because the standard library provides a [preallocated HashSet](https://doc.rust-lang.org/std/collections/struct.HashSet.html#method.with_capacity) for single-pass deduplication. It requires a host installation and JSON transfer. Chrome's [native messaging protocol](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) starts a process per one-shot message. A resident host could amortize startup across requests but would add an idle process.

```sh
cargo build --manifest-path bench/Cargo.toml --locked --release
bun bench/compare.ts
```

Both paths receive the same already normalized strings, preserve order, compare lowercase keys and return identical arrays verified on every iteration. The optimized Rust process uses standard input and output with JSON. This models one-shot process and transfer costs without browser mediation or native messaging framing. The in-process version runs under Bun. This is a comparison of deployment choices for an occasional click, not a benchmark of the two languages in isolation.

31 timed samples after three warm-ups per workload, 20% duplicates. All times in milliseconds.

| Titles | Rust median / p95 | In-process median / p95 | Median saving |
| ---: | ---: | ---: | ---: |
| 100 | 54.96 / 71.53 | 0.029 / 0.096 | 54.93 |
| 1,000 | 58.02 / 74.09 | 0.174 / 0.205 | 57.85 |
| 10,000 | 59.10 / 67.50 | 1.523 / 3.062 | 57.58 |

The extension keeps the work inside the WebExtension scripts. That also avoids distributing a separately trusted native executable and registering a host on each OS.

## Collector and prompt construction

`bun bench/load.ts` runs the shipped code with pages of up to 250 records, 1 KiB dummy article bodies, escaped titles and 20% duplicates. Each size has 33 successes and 33 injected final-page HTTP 503 failures, alternating. Timings exclude two warm-up successes. They include response creation, JSON parsing, cleanup, normalization, deduplication and prompt construction. The process RSS high-water mark includes the harness, runtime and prebuilt fixture pages and is cumulative.

| Titles | Median / p95 (ms) | Titles/s at median | Peak RSS (MiB) | Last two post-GC object counts |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.267 / 0.380 | 374,813 | 35.0 | 5,492 → 5,493 |
| 1,000 | 2.379 / 3.223 | 420,415 | 52.3 | 5,500 → 5,503 |
| 10,000 | 18.051 / 25.721 | 553,980 | 169.2 | 5,544 → 5,546 |

Tracked request timers and cancellation listeners returned to zero after every run. The last two 10,000-item post-GC heap readings were 22,722,773 and 22,722,997 bytes. Post-GC counts describe retained objects, not total allocations. The release archives are 7,291 bytes for Chromium and 7,375 for Firefox.

## Browser and lifecycle coverage

- Chromium 149 and Firefox 148 loaded the packaged extension in disposable profiles. Tests covered two-page collection, opening the new chat, a 1,000-title upload, draft preservation, empty feeds and authentication failures. In one final run the first simulated submission took 282 ms and 985 ms respectively. Browser startup and real site response times are excluded. These are smoke checks, not comparative timing claims.
- At 320, 540, 565, 900 and 1,440 CSS pixels the fixture checks that the idle and submitted controls fit their parent and do not intersect siblings. The fixture uses the [reader toolbar structure](https://github.com/bazqux/bazqux-urweb/blob/master/main.ur) with simplified styles.
- A separate Vivaldi 8.3 profile with local test pages verified an inactive tab submission. Actual signed-in account interactions, current site markup and AI output quality were not exercised.
- The page owns the toolbar, resize observer and event handlers. A delayed mount observer disconnects on success or timeout. Fetches are sequential and cancellable. Page timers and signal listeners are released in finally blocks. The worker unregisters tab listeners on completion, close and timeout. Editor checks have bounded waits. Chat tabs intentionally stay open for the user. The extension creates no persistent sockets, files, worker pools or native processes. Packaging waits for 7-Zip and the test runner closes its browser contexts.
- The audit is incomplete for full browser heap and OS handle profiling, cumulative allocation counts, browser shutdown races, live services, other operating systems, package-manager installations and hardware beyond this workstation. No claim of zero leaks or universal performance is implied.
