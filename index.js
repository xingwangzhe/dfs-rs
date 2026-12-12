import { createRequire } from "node:module";
import { existsSync } from "node:fs";

const require = createRequire(import.meta.url);
const { platform, arch } = process;
const libc =
  platform === "linux" &&
  (process.report?.getReport()?.header?.glibcVersionRuntime ? "gnu" : "musl");
const target = [platform, arch, libc || (platform === "win32" && "msvc")].filter(Boolean).join("-");
const file = "./dfs-rs." + target + ".node";
const binding = require(
  existsSync(new URL(file, import.meta.url)) ? file : "@xingwangzhe/dfs-rs-" + target,
);
export const { createDfsGraph, dfsTraversal, connectedComponents } = binding;
