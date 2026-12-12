import { readFileSync, copyFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
interface Manifest { napi: {targets: string[]}; name: string; version: string; main: string; files: string[]; optionalDependencies: Record<string,string> }
const pkg = (dir: string): Manifest => JSON.parse(readFileSync(dir + "/package.json", "utf8"));
const root = pkg(".");
assert.equal(root.napi.targets.length, 14);
assert.equal(Object.keys(root.optionalDependencies).length, 14);
const dirs = [];
for (const [name, v] of Object.entries(root.optionalDependencies)) {
  const abi = name.slice(root.name.length + 1),
    dir = "npm/" + abi,
    p = pkg(dir);
  assert.equal(name, p.name);
  assert.equal(v, p.version);
  assert.equal(v, root.version);
  assert.equal(p.main, abi === "wasm32-wasi" ? "dfs-rs.wasi.cjs" : "dfs-rs." + abi + ".node");
  for (const file of p.files) {
    assert.ok(statSync(file).size > 0);
    copyFileSync(file, dir + "/" + file);
  }
  dirs.push(dir);
}
for (const dir of [...dirs, "."]) {
  const packs = Object.values<{filename: string; size: number; integrity: string; files: {path: string}[]}>(JSON.parse(
    execFileSync("npm", ["pack", "./" + dir, "--ignore-scripts", "--json"], { encoding: "utf8" }),
  ));
  assert.equal(packs.length, 1);
  const [packed] = packs;
  assert.ok(pkg(dir).files.every((f) => packed.files.some((item: {path:string}) => item.path === f)));
  console.log(packed.filename, packed.size, packed.integrity);
}
