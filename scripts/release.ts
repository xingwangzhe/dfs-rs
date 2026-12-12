// CI only. Resolve all names from the checked-out manifest; never pass relative
// "release/foo.tgz" to npm, where it can be interpreted as a GitHub shorthand.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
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
type DistVersion = { dist: { integrity: string; attestations?: { url?: string } } };
async function lookup(name: string): Promise<DistVersion | undefined> {
  const response = await fetch(registry + "/" + name.replace("/", "%2f") + "/" + root.version,
    { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (response.status === 404) return undefined;
  assert.ok(response.ok, name + " registry lookup failed: " + response.status);
  return await response.json() as DistVersion;
}
function verify(name: string, integrity: string, existing: DistVersion) {
  assert.equal(existing.dist.integrity, integrity, name + " already exists with different content");
  assert.ok(existing.dist.attestations?.url, name + " lacks provenance metadata");
}

for (const { name, archive, integrity } of packages) {
  const previous = await lookup(name);
  if (previous) {
    verify(name, integrity, previous);
    console.log("Verified existing", name, root.version);
    continue;
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    const result = spawnSync("npm", ["publish", archive, "--ignore-scripts", "--registry=" + registry,
      "--provenance", "--access", "public"], { encoding: "utf8", timeout: 200_000 });
    process.stdout.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    if (result.status === 0) break;
    const existing = await lookup(name);
    if (existing) { verify(name, integrity, existing); break; }
    if (attempt === 3 || !result.stderr?.includes("TLOG_CREATE_ENTRY_ERROR")) {
      throw result.error ?? new Error("Trusted publish failed: " + name);
    }
    await new Promise(resolveDelay => setTimeout(resolveDelay, attempt * 5_000));
  }
  // A successful npm publish is authoritative; public registry edges can take
  // minutes to expose new staged package names. Validate visible metadata here
  // and verify all tarballs/signatures separately after propagation.
  const available = await lookup(name);
  if (available?.dist.attestations?.url) verify(name, integrity, available);
  else console.log("Registry propagation pending", name, root.version);
}
