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

Use stable Rust and Node. Run `node scripts/build.js`, then `node test.js` and `bun test.js`. A checkout can build directly without installing unpublished optional packages. The tests compare recursive JS traversal and undirected BFS against the native implementation and include a 100,000-node chain. `node benchmark.js 50000` compares typed-array JavaScript, one-shot native and reusable native on the same deterministic four-edge-per-node input. Three warm-up rounds precede 15 interleaved measured rounds. Validation is outside each timed call. No speedup is assumed.

The implementation uses CSR directly instead of converting to petgraph 0.8.3. Its row cursor model preserves recursive neighbor order without a per-edge frontier. Rust's built-in vectors suffice instead of adding fixedbitset 0.5.9. These are design choices, not benchmark findings.

## Distribution

CI.yml builds the six listed platform packages (Linux x64 glibc / musl, Linux arm64 glibc, macOS x64 / arm64, Windows x64 MSVC). Linux glibc builds target modern systems; older glibc hosts may need to compile locally. The ESM loader uses createRequire only to load the native binary.

Push and PR runs test and pack only. Download npm-tarballs and verify their hashes. First release: an authorized npm maintainer must publish the six platform tarballs first and the root tarball last. Configure npm trusted publishing for all seven existing packages, owner xingwangzhe, repo dfs-rs, workflow CI.yml. Later releases require updating Cargo.toml, Cargo.lock, the seven manifests and the exact optional dependency pins, then manually dispatching CI.yml on main with publish enabled. Never commit credentials.
