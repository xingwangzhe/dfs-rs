# @xingwangzhe/dfs-rs

Iterative depth-first search over a compressed sparse row (CSR) graph. ESM for Node.js 20+ and Bun, with an ABI-stable Node-API 8 native addon. Keep optional dependencies enabled so the platform package is installed. No runtime JavaScript dependencies beyond the native package.

```js
import { createDfsGraph, dfsTraversal, connectedComponents } from '@xingwangzhe/dfs-rs'

const offsets = Uint32Array.of(0, 2, 3, 3, 3)
const neighbors = Uint32Array.of(1, 2, 2)
const graph = createDfsGraph(offsets, neighbors)
console.log(graph.traversal(0))            // Uint32Array [0, 1, 2]
console.log(graph.connectedComponents())   // count 2, labels [0, 0, 0, 1], sizes [3, 1]
console.log(dfsTraversal(offsets, neighbors, 2)) // [2] (directed)
console.log(connectedComponents(offsets, neighbors).count) // 2 (weak)
```

Vertex IDs range from 0 to n−1. The n+1 offsets start at zero, are nondecreasing and end at neighbors.length. Row i is neighbors.subarray(offsets[i],offsets[i+1]). Duplicate edges and loops are permitted. An empty graph has offsets [0], neighbors [], and no valid traversal start. Invalid rows and starts throw. Use ordinary, unshared arrays. Results are new arrays; the reusable graph copies and validates its inputs once.

- Traversal follows directed edges in the same preorder as recursive DFS, preserving row order even with cross edges. An explicit stack of row cursors avoids call-stack overflow. Time O(V+E), auxiliary space O(V). This is reachability, not shortest paths.
- Weak components ignore orientation. Union by size with path halving avoids a transpose. Labels are dense and ordered by smallest vertex; sizes[label] is the member count. Time O((V+E) α(V)), space O(V). These are not strongly connected components.
- Calls are synchronous. For very large graphs, run in a worker instead of blocking an event loop. This is a server/build utility, not a browser binding.

## Local verification

Use stable Rust (edition 2024), Node 24 for native TypeScript scripts and Bun 1.4.5. Consumers only need Node 20+ or Bun. Install the isolated TypeScript 7 toolchain with `bun install --cwd tooling --frozen-lockfile --ignore-scripts`, then run `bun run check`, `bun run build`, `node test.ts` and `bun test.ts`. Bun emits the checked-in ESM loader from `src/index.ts`; Cargo builds the native addon. CI checks the loader for drift and replays both runtimes against the packed Linux x64 GNU tarballs offline. A checkout can build directly without installing unpublished optional packages. The tests compare recursive JS traversal and undirected BFS against the native implementation and include a 100,000-node chain. `node benchmark.ts 50000` compares typed-array JavaScript, one-shot native and reusable native on the same deterministic four-edge-per-node input. Three warm-up rounds precede 15 interleaved measured rounds. Validation is outside each timed call. No speedup is assumed.

The implementation uses CSR directly instead of converting to petgraph 0.8.3. Its row cursor model preserves recursive neighbor order without a per-edge frontier. Rust's built-in vectors suffice instead of adding fixedbitset 0.5.9. These are design choices, not benchmark findings.

## Distribution

CI.yml builds the six listed platform packages (Linux x64 glibc / musl, Linux arm64 glibc, macOS x64 / arm64, Windows x64 MSVC). Linux glibc builds target modern systems; older glibc hosts may need to compile locally. The ESM loader uses createRequire only to load the native binary.

Push and PR runs test and pack only. Download npm-tarballs and verify their hashes. First release: an authorized npm maintainer must publish the six platform tarballs first and the root tarball last. Configure npm trusted publishing for all seven existing packages, owner xingwangzhe, repo dfs-rs, workflow CI.yml. Later releases require updating Cargo.toml, Cargo.lock, the seven manifests and the exact optional dependency pins, then manually dispatching CI.yml on main with publish enabled. Never commit credentials.

### CSR comparison on FriendLinks

A separate Rust-only harness at the pre-optimization baseline (cd2a94c) used the same 31,733 vertices and 67,224 undirected edges (134,448 row entries) as the FriendLinks fixture. Each of three release-mode runs rotated the method order over 30 starting vertices after three warmups. Each measured traversal visited 29,250 vertices. Timings below are medians of the three run medians, in microseconds, on one i7-1260P; no JS binding overhead is included.

| Operation | CSR cursor | petgraph 0.8.3 Csr + Dfs |
|---|---:|---:|
| Prepare from existing unsorted CSR | 89.2 | 2095.5 |
| Repeated traversal | 826.5 | 898.4 |
| Prepare + first traversal | 1015.9 | 2944.9 |

The cursor copies and validates the arrays for reuse. The petgraph adapter expands and sorts rows for `Csr::from_sorted_edges`, restoring isolated nodes. Its reachable sets matched but its order differed for all 30 starts, so it cannot replace recursive-order traversal as tested. The steady-state cursor medians ranged from 805.6 to 939.5 µs; petgraph ranged from 883.4 to 1012.9 µs. The intervals overlap. The stronger reason to avoid conversion is the different order and setup cost. This comparison is distinct from the synthetic JS benchmark above.

### Native A/B after the cursor comparison

The optimized traversal packs visited bits into u64 words, searches neighbor slices and skips exhausted return frames. On the same fixture, five paired rounds of 30 starts (one warmup round, alternating call order) verified identical preorders against cd2a94c. Reusing each graph, the median of paired reductions in round p50 latency was 18.5% for Node 26.15.0 (baseline p50 range 1.125–1.216 ms; new 0.916–1.012 ms) and 15.3% for Bun 1.4.5 (1.061–1.108 ms; new 0.902–0.919 ms). This measures traversal including the binding, not whole-site build speed.

To reproduce with local builds, run `node scripts/compare.ts graph.bin /absolute/base.node /absolute/candidate.node` or use Bun. The binary fixture is native-endian Uint32 words: vertex count, n+1 offsets, then neighbor IDs. The measured graph SHA-256 was `c558fd5148c5d11904ecf9cec013b7696af2bccd89283b0b02ba3c63de89e687`.
