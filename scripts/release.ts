// CI only. Resolve all names from the checked-out manifest; never pass relative
// "release/foo.tgz" to npm, where it can be interpreted as a GitHub shorthand.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const root = JSON.parse(readFileSync("package.json", "utf8"));
const names = [...Object.keys(root.optionalDependencies), root.name];
assert.equal(names.length, 15);
assert.equal(readdirSync("release").filter(p => p.endsWith(".tgz")).length, names.length);
const registry = "https://registry.npmjs.org";
const packages = names.map(name => {
  const archive = resolve("release", name.slice(1).replace("/", "-") + "-" + root.version + ".tgz");
  const manifest = JSON.parse(execFileSync("tar", ["-xOzf", archive, "package/package.json"], {encoding:"utf8"}));
  assert.equal(manifest.name, name);
  assert.equal(manifest.version, root.version);
  assert.deepEqual(manifest.repository, root.repository);
  if (name === root.name) assert.deepEqual(manifest.optionalDependencies, root.optionalDependencies);
  const integrity = "sha512-" + createHash("sha512").update(readFileSync(archive)).digest("base64");
  return { name, archive, integrity };
});
if (process.argv[2] !== "--publish") process.exit(0);
assert.equal(process.env.GITHUB_REPOSITORY, "xingwangzhe/dfs-rs");
assert.ok(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
for (const {name, archive, integrity} of packages) {
  const response = await fetch(registry + "/" + name.replace("/", "%2F") + "/" + root.version,
    {signal: AbortSignal.timeout(20000)});
  if (response.ok) {
    const existing = await response.json() as { dist: {integrity:string; attestations?:{url?:string}} };
    assert.equal(existing.dist.integrity, integrity, name + " already exists with different content");
    assert.ok(existing.dist.attestations?.url, name + " lacks provenance metadata");
    console.log("Verified existing", name, root.version);
    continue;
  }
  assert.equal(response.status, 404, name + " registry lookup failed");
  execFileSync("npm", ["publish", archive, "--ignore-scripts", "--registry=" + registry,
    "--provenance", "--access", "public"], {stdio:"inherit"});
}
