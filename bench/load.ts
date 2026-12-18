import { runInNewContext } from "node:vm";
import { getEventListeners } from "node:events";
import { strict as assert } from "node:assert";
import { heapStats } from "bun:jsc";

const source = await Bun.file("extension/headlines.js").text();
let activeTimers = 0;
let pages: string[] = [];
let fail = false;
const { collectHeadlines, makeBrief } = runInNewContext(
  source + "\n({collectHeadlines,makeBrief})",
  {
    fetch: async (url) => {
      const index = Number(url.searchParams.get("c") || 0);
      if (fail && index === pages.length - 1) return new Response(null, { status: 503 });
      return new Response(pages[index]);
    },
    URL,
    URLSearchParams,
    AbortController,
    TypeError,
    SyntaxError,
    setTimeout: (...args) => {
      activeTimers++;
      return setTimeout(...args);
    },
    clearTimeout: (timer) => {
      activeTimers--;
      clearTimeout(timer);
    },
  },
);
for (const size of [100, 1000, 10000]) {
  pages = [];
  for (let i = 0; i < size; i += 250) {
    pages.push(
      JSON.stringify({
        items: Array.from({ length: Math.min(250, size - i) }, (_, j) => ({
          title: "Project " + ((i + j) % (size * 0.8)) + " &amp; updates — release 2.3",
          summary: { content: "a".repeat(1024) },
        })),
        continuation: i + 250 < size ? String(pages.length + 1) : undefined,
      }),
    );
  }
  const times = [];
  const snapshots = [];
  for (let i = 0; i < 66; ++i) {
    const stop = new AbortController();
    fail = i % 2 === 1;
    const start = performance.now();
    try {
      const result = await collectHeadlines(stop.signal, () => {});
      const brief = makeBrief(result.titles);
      times.push(performance.now() - start);
      assert.equal(fail, false);
      assert.equal(result.titles.length, size * 0.8);
      assert.ok(brief.prompt);
    } catch (error) {
      assert.ok(fail);
      assert.match(error.message, /503/);
    }
    assert.equal(getEventListeners(stop.signal, "abort").length, 0);
    assert.equal(activeTimers, 0);
    if ([15, 39, 65].includes(i)) {
      await Bun.sleep(0);
      Bun.gc(true);
      const { heapSize, objectCount } = heapStats();
      snapshots.push([heapSize, objectCount]);
    }
  }
  const latency = times.slice(2).sort((a, b) => a - b);
  console.log({
    size,
    p50: latency[15],
    p95: latency[29],
    titlesPerSecond: Math.round((1000 * size) / latency[15]),
    snapshots,
    maxRSS: process.resourceUsage().maxRSS,
  });
}
