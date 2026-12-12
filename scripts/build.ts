import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync } from "node:fs";
const host = execFileSync("rustc", ["-vV"], { encoding: "utf8" })
  .match(/^host: (.+)$/m)?.[1]
  .trim();
if (!host) throw Error("Cannot identify rustc host");
const target = process.argv[2] ?? host;
const targets: Record<string,string> = {
  "x86_64-unknown-linux-gnu": "linux-x64-gnu",
  "x86_64-unknown-linux-musl": "linux-x64-musl",
  "aarch64-unknown-linux-gnu": "linux-arm64-gnu",
  "x86_64-apple-darwin": "darwin-x64",
  "aarch64-apple-darwin": "darwin-arm64",
  "armv7-unknown-linux-gnueabihf": "linux-arm-gnueabihf",
  "aarch64-unknown-linux-musl": "linux-arm64-musl",
  "x86_64-unknown-freebsd": "freebsd-x64",
  "aarch64-pc-windows-msvc": "win32-arm64-msvc",
  "i686-pc-windows-msvc": "win32-ia32-msvc",
  "x86_64-pc-windows-msvc": "win32-x64-msvc",
};
const suffix = targets[target];
if (!suffix) throw Error("Unsupported target: " + target);
const env: NodeJS.ProcessEnv = { ...process.env };
if (target.endsWith("-musl")) {
  const key = "CARGO_TARGET_" + target.toUpperCase().replaceAll("-", "_");
  if (host !== target && !env[key + "_LINKER"]) {
    throw Error("Build on Alpine or set a complete musl linker with libgcc_s (see CI.yml)");
  }
  env[key + "_RUSTFLAGS"] = "-C target-feature=-crt-static";
}
const lib = target.includes("windows")
  ? "dfs_rs.dll"
  : target.includes("apple")
    ? "libdfs_rs.dylib"
    : "libdfs_rs.so";
execFileSync(
  "cargo",
  ["build", "--locked", "--release", ...(target === host ? [] : ["--target", target])],
  { env, stdio: "inherit" },
);
const output = JSON.parse(readFileSync("npm/" + suffix + "/package.json", "utf8")).main;
copyFileSync(
  (env.CARGO_TARGET_DIR || "target") +
    "/" +
    (target === host ? "" : target + "/") +
    "release/" +
    lib,
  output,
);
console.log(output);
