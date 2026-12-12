// src/index.ts
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
var require2 = createRequire(import.meta.url);
function nativeTarget(platform, arch) {
  if (platform === "linux") {
    const report = process.report?.getReport();
    const libc = report?.header?.glibcVersionRuntime ? "gnu" : "musl";
    return arch === "arm" ? "linux-arm-" + libc + "eabihf" : "linux-" + arch + "-" + libc;
  }
  if (platform === "android" && arch === "arm")
    return "android-arm-eabi";
  return platform + "-" + arch + (platform === "win32" ? "-msvc" : "");
}
function load() {
  if (!["1", "true", "error"].includes(process.env.NAPI_RS_FORCE_WASI ?? "")) {
    const abi = nativeTarget(process.platform, process.arch);
    const file = "./dfs-rs." + abi + ".node";
    if (existsSync(new URL(file, import.meta.url)))
      return require2(file);
    let path;
    try {
      path = require2.resolve("@xingwangzhe/dfs-rs-" + abi);
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND")
        throw error;
    }
    if (path)
      return require2(path);
  }
  const wasi = "./dfs-rs.wasi.cjs";
  return require2(existsSync(new URL(wasi, import.meta.url)) ? wasi : "@xingwangzhe/dfs-rs-wasm32-wasi");
}
var { createDfsGraph, dfsTraversal, connectedComponents } = load();
export {
  connectedComponents,
  createDfsGraph,
  dfsTraversal
};
