# Performance and resource checks for 0.1.0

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
