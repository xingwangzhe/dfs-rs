import assert from "node:assert/strict";
import { createDfsGraph, dfsTraversal } from "@xingwangzhe/dfs-rs";
const n = Number(process.argv[2] ?? 50000);
if (!Number.isInteger(n) || n < 1 || n > 5000000) throw Error("size must be in [1,5000000]");
const o = Uint32Array.from({ length: n + 1 }, (_, i) => i * 4);
const a = Uint32Array.from({ length: n * 4 }, (_, i) => ((i >>> 2) + [1, 17, 211, 997][i % 4]) % n);
function js(s: number) {
  const seen = new Uint8Array(n),
    path = new Uint32Array(n),
    cursor = new Uint32Array(n),
    order = new Uint32Array(n);
  let top = 0,
    k = 0;
  function push(x: number) {
    seen[x] = 1;
    path[top] = x;
    cursor[top++] = o[x];
    order[k++] = x;
  }
  push(s);
  while (top) {
    const i = top - 1;
    if (cursor[i] === o[path[i] + 1]) {
      top--;
      continue;
    }
    const x = a[cursor[i]++];
    if (!seen[x]) push(x);
  }
  return order.subarray(0, k);
}
const init = performance.now(),
  g = createDfsGraph(o, a),
  initMs = performance.now() - init;
const methods = [js, (s: number) => dfsTraversal(o, a, s), (s: number) => g.traversal(s)],
  samples: number[][] = methods.map(() => []);
for (let t = 0; t < 18; t++) {
  const s = (t * 877) % n,
    expected = js(s);
  for (let k = 0; k < 3; k++) {
    const i = (k + t) % 3,
      start = performance.now(),
      result = methods[i](s),
      dt = performance.now() - start;
    assert.deepEqual(result, expected);
    if (t >= 3) samples[i].push(dt);
  }
}
console.log({ n, edges: a.length, initMs });
samples.forEach((xs, i) => {
  xs.sort((a, b) => a - b);
  console.log(["js", "nativeOnce", "nativeReuse"][i], {
    runs: xs.length,
    minMs: xs[0],
    p50Ms: xs[7],
    maxMs: xs.at(-1),
  });
});
