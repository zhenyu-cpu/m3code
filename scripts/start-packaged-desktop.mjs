import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const repoRoot = NodePath.resolve(import.meta.dirname, "..");
const releaseDir = NodePath.join(repoRoot, "release-zip");
const archives = NodeFS.existsSync(releaseDir)
  ? NodeFS.readdirSync(releaseDir)
      .filter((name) => name.endsWith(".zip"))
      .map((name) => NodePath.join(releaseDir, name))
      .sort((a, b) => NodeFS.statSync(b).mtimeMs - NodeFS.statSync(a).mtimeMs)
  : [];

if (archives.length === 0) {
  throw new Error(
    "No portable desktop archive found. Run `node scripts/build-desktop-artifact.ts --platform win --target zip --arch x64` first.",
  );
}

const unpackedDir = NodePath.join(releaseDir, ".unpacked");
NodeFS.mkdirSync(unpackedDir, { recursive: true });
NodeChildProcess.execFileSync("tar", ["-xf", archives[0], "-C", unpackedDir], {
  stdio: "ignore",
});

function findExecutable(dir) {
  for (const entry of NodeFS.readdirSync(dir, { withFileTypes: true })) {
    const path = NodePath.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = findExecutable(path);
      if (nested) return nested;
    } else if (entry.name.endsWith(".exe") && entry.name.includes("M3 Code")) {
      return path;
    }
  }
  return undefined;
}

const executable = findExecutable(unpackedDir);
if (!executable) {
  throw new Error(`No M3 Code executable found inside ${archives[0]}.`);
}

const child = NodeChildProcess.spawn(executable, process.argv.slice(2), {
  detached: true,
  stdio: "ignore",
});
child.unref();
console.log(`Launched ${executable} (pid ${child.pid}).`);
