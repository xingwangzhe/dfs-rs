import { createRequire } from "node:module";
import fs from "node:fs";
import assert from "node:assert/strict";
const req = createRequire(import.meta.url);
const raw = fs.readFileSync(process.argv[2]);
const v = new Uint32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
const n = v[0],
  o = v.subarray(1, n + 2),
  a = v.subarray(n + 2);
const bindings: (typeof import("../index.js"))[] = [req(process.argv[3]), req(process.argv[4])];
const graphs = bindings.map((m) => m.createDfsGraph(o, a));
const starts = Array.from({ length: 30 }, (_, i) => ((i + 4) * 997) % n);
const med = (xs: number[]) => xs.slice().sort((x, y) => x - y)[xs.length >> 1];
for (const op of ["dfs", "once", "first", "repeat"]) {
  const timings = [];
  for (let pair = -1; pair < 5; pair++) {
    const xs: number[][] = [[], []];
    for (const [i, s] of starts.entries()) {
      const results = [];
      for (const j of (pair + i) % 2 ? [0, 1] : [1, 0]) {
        const graph = op === "first" ? bindings[j].createDfsGraph(o, a) : graphs[j];
        const t = performance.now();
        const y = op === "dfs"
          ? graph.traversal(s)
          : op === "once" ? bindings[j].connectedComponents(o, a) : graph.connectedComponents();
        xs[j].push(performance.now() - t);
        results[j] = y;
      }
      assert.ok(("labels" in results[0] ? results[0].labels : results[0]).length > 0);
      assert.deepEqual(results[0], results[1]);
    }
    if (pair >= 0) timings.push(xs.map(med));
  }
  console.log({ op, timings, medianDelta: med(timings.map(([a, b]) => (100 * (a - b)) / a)) });
}
