import assert from "node:assert/strict";
import { createDfsGraph, dfsTraversal, connectedComponents } from "@xingwangzhe/dfs-rs";
const u = (a: number | number[]) => typeof a === "number" ? new Uint32Array(a) : Uint32Array.from(a);
function check(rows: number[][]) {
  const n = rows.length,
    o = u(n + 1),
    a = u(rows.flat());
  const und = rows.map((xs) => xs.slice());
  rows.forEach((xs, i) => {
    o[i + 1] = o[i] + xs.length;
    for (const j of xs) und[j].push(i);
  });
  const graph = createDfsGraph(o, a);
  for (let start = 0; start < n; start++) {
    const vis = new Set<number>();
    function ref(x: number) {
      if (!vis.has(x)) {
        vis.add(x);
        rows[x].forEach(ref);
      }
    }
    ref(start);
    assert.deepEqual(dfsTraversal(o, a, start), u([...vis]));
    assert.deepEqual(graph.traversal(start), u([...vis]));
  }
  const labels = u(n).fill(0xffffffff),
    sizes: number[] = [];
  for (let i = 0; i < n; i++) {
    if (labels[i] !== 0xffffffff) continue;
    let q = [i];
    labels[i] = sizes.length;
    for (const j of q)
      for (const k of und[j])
        if (labels[k] === 0xffffffff) {
          labels[k] = sizes.length;
          q.push(k);
        }
    sizes.push(q.length);
  }
  const expected = { count: sizes.length, sizes: u(sizes), labels };
  assert.deepEqual(connectedComponents(o, a), expected);
  a.fill(0);
  o.fill(0);
  assert.deepEqual(graph.connectedComponents(), expected);
}
check([]);
check([[], [0], [], [2, 3, 3]]);
check([[1, 2], [2, 3], [], [0]]);
let seed = 922;
const rand = (n: number) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
for (let t = 0; t < 200; t++) {
  const n = 1 + rand(25);
  check(Array.from({ length: n }, () => Array.from({ length: rand(8) }, () => rand(n))));
}
for (const [o, a] of [
  [[], []],
  [[1], []],
  [[0, 2, 1], [0]],
  [[0, 1], [1]],
  [[0, 1], []],
]) {
  for (const f of [createDfsGraph, connectedComponents, dfsTraversal])
    assert.throws(() => f(u(o), u(a), 0));
}
for (const s of [0.3, -1, 1, Infinity, NaN, 2 ** 32])
  assert.throws(() => dfsTraversal(u([0, 0]), u([]), s));
const n = 100000,
  o = Uint32Array.from({ length: n + 1 }, (_, i) => Math.min(i, n - 1)),
  a = Uint32Array.from({ length: n - 1 }, (_, i) => i + 1);
const order = dfsTraversal(o, a, 0);
assert.equal(order.length, n);
assert.ok(order.every((v, i) => v === i));
console.log("OK: 203 graph oracles, malformed CSR/start, 100k chain");
// Bit boundaries, non-empty suspended rows and a back-edge crossing word 64.
for (const n of [63, 64, 65, 127, 128, 129]) {
  const rows = Array.from({ length: n }, (_, i) => [(i + 1) % n, n - 1, i, 0]);
  check(rows);
}
console.log("OK: 6 bit-boundary graphs at every start");
const cached = createDfsGraph(u([0, 1, 1, 1]), u([1]));
const first = cached.connectedComponents();
first.labels.fill(99);
first.sizes.fill(99);
assert.deepEqual(cached.connectedComponents(), { count: 2, labels: u([0, 0, 1]), sizes: u([2, 1]) });
