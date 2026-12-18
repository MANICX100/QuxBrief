import { strict as assert } from "node:assert";
import { join } from "node:path";

const host = join(
  import.meta.dir,
  "target/release/quxbrief-baseline" + (process.platform === "win32" ? ".exe" : ""),
);
for (const count of [100, 1000, 10000]) {
  const titles = Array.from(
    { length: count },
    (_, i) => "Project " + (i % (count * 0.8)) + " releases 3.2 — more updates",
  );
  const expected = titles.slice(0, count * 0.8);
  for (const native of [true, false]) {
    const times = [];
    for (let i = 0; i < 34; ++i) {
      const start = performance.now();
      let result;
      if (native) {
        const run = Bun.spawnSync([host], {
          stdin: Buffer.from(JSON.stringify(titles)),
          maxBuffer: 2 ** 24,
        });
        assert.equal(run.exitCode, 0);
        result = JSON.parse(run.stdout.toString());
      } else {
        const seen = new Set<string>();
        result = titles.filter((title) => {
          const key = title.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      const elapsed = performance.now() - start;
      assert.deepEqual(result, expected);
      if (i >= 3) times.push(elapsed);
    }
    times.sort((a, b) => a - b);
    console.log(count, native ? "native" : "in-process", "p50/p95 ms", times[15], times[29]);
  }
}
