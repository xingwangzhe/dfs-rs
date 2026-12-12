// Run on Linux x64 glibc after packing, outside the checkout so self-resolution is impossible.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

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
} finally {
  rmSync(cwd,{recursive:true,force:true});
}
