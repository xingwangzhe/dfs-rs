import type * as BindingTypes from "../index.js";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";

const require = createRequire(import.meta.url);
function nativeTarget(platform: string, arch: string) {
  if (platform === "linux") {
    const report = process.report?.getReport() as { header?: { glibcVersionRuntime?: string } };
    const libc = report?.header?.glibcVersionRuntime ? "gnu" : "musl";
    return arch === "arm" ? "linux-arm-" + libc + "eabihf" : "linux-" + arch + "-" + libc;
  }
  if (platform === "android" && arch === "arm") return "android-arm-eabi";
  return platform + "-" + arch + (platform === "win32" ? "-msvc" : "");
}

function load(): typeof BindingTypes {
  if (!["1", "true", "error"].includes(process.env.NAPI_RS_FORCE_WASI ?? "")) {
    const abi = nativeTarget(process.platform, process.arch);
    const file = "./dfs-rs." + abi + ".node";
    if (existsSync(new URL(file, import.meta.url))) return require(file);
    let path: string | undefined;
    try {
      path = require.resolve("@xingwangzhe/dfs-rs-" + abi);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "MODULE_NOT_FOUND") throw error;
    }
    if (path) return require(path);
  }
  const wasi = "./dfs-rs.wasi.cjs";
  return require(existsSync(new URL(wasi, import.meta.url)) ? wasi : "@xingwangzhe/dfs-rs-wasm32-wasi");
}

export const { createDfsGraph, dfsTraversal, connectedComponents } = load();
