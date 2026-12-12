// src/index.ts
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
var require2 = createRequire(import.meta.url);
var { platform, arch } = process;
var libc = platform === "linux" && (process.report?.getReport()?.header?.glibcVersionRuntime ? "gnu" : "musl");
var target = [platform, arch, libc || platform === "win32" && "msvc"].filter(Boolean).join("-");
var file = "./dfs-rs." + target + ".node";
var binding = require2(existsSync(new URL(file, import.meta.url)) ? file : "@xingwangzhe/dfs-rs-" + target);
var { createDfsGraph, dfsTraversal, connectedComponents } = binding;
export {
  connectedComponents,
  createDfsGraph,
  dfsTraversal
};
