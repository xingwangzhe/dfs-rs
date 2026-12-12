// Run on Linux x64 glibc after packing, outside the checkout so self-resolution is impossible.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const {version} = JSON.parse(readFileSync("package.json","utf8"));
const cwd = mkdtempSync(resolve(tmpdir(), "dfs-consumer-"));
try {
  writeFileSync(resolve(cwd,"package.json"), JSON.stringify({private:true,type:"module"}));
  copyFileSync("test.ts",resolve(cwd,"test.ts"));
  const pins = ["", "linux-x64-gnu-"].map(s => resolve(`xingwangzhe-dfs-rs-${s}${version}.tgz`));
  execFileSync("npm", ["install","--offline","--ignore-scripts","--no-audit","--no-fund", ...pins], {cwd,stdio:"inherit"});
  for (const runtime of ["node","bun"]) {
    execFileSync(runtime, ["test.ts"], {cwd,stdio:"inherit"});
  }
  // Use a fresh tree: no local native addon can accidentally satisfy the test.
  const wasm = mkdtempSync(resolve(cwd, "wasi-"));
  writeFileSync(resolve(wasm, "package.json"), JSON.stringify({
    private: true,
    type: "module",
    dependencies: { "@xingwangzhe/dfs-rs": pathToFileURL(pins[0]).href },
    optionalDependencies: {
      "@xingwangzhe/dfs-rs-wasm32-wasi": pathToFileURL(resolve(`xingwangzhe-dfs-rs-wasm32-wasi-${version}.tgz`)).href,
    },
  }));
  copyFileSync("test.ts",resolve(wasm,"test.ts"));
  execFileSync("npm", ["install","--cpu=wasm32","--ignore-scripts","--no-audit","--no-fund"], {cwd:wasm,stdio:"inherit"});
  execFileSync("node", ["test.ts"], {cwd:wasm,stdio:"inherit",env:{...process.env,NAPI_RS_FORCE_WASI:"true"}});
} finally {
  rmSync(cwd,{recursive:true,force:true});
}
