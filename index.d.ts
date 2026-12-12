export interface Components {
  count: number;
  labels: Uint32Array;
  sizes: Uint32Array;
}
export interface DfsGraph {
  traversal(start: number): Uint32Array;
  connectedComponents(): Components;
}
export declare function createDfsGraph(offsets: Uint32Array, neighbors: Uint32Array): DfsGraph;
export declare function dfsTraversal(
  offsets: Uint32Array,
  neighbors: Uint32Array,
  start: number,
): Uint32Array;
export declare function connectedComponents(
  offsets: Uint32Array,
  neighbors: Uint32Array,
): Components;
