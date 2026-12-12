import { readFileSync, copyFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
interface Manifest { name: string; version: string; main: string; files: string[]; optionalDependencies: Record<string,string> }
const pkg = (dir: string): Manifest => JSON.parse(readFileSync(dir + "/package.json", "utf8"));
const root = pkg(".");
const dirs = [];
for (const [name, v] of Object.entries(root.optionalDependencies)) {
  const abi = name.slice(root.name.length + 1),
    dir = "npm/" + abi,
    p = pkg(dir);
  assert.equal(name, p.name);
  assert.equal(v, p.version);
  assert.equal(v, root.version);
  assert.equal(p.main, "dfs-rs." + abi + ".node");
  assert.ok(statSync(p.main).size > 0);
  copyFileSync(p.main, dir + "/" + p.main);
  dirs.push(dir);
}
for (const dir of [...dirs, "."]) {
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "./" + dir, "--ignore-scripts", "--json"], { encoding: "utf8" }),
  );
  assert.ok(pkg(dir).files.every((f) => packed.files.some((item: {path:string}) => item.path === f)));
  console.log(packed.filename, packed.size, packed.integrity);
}
