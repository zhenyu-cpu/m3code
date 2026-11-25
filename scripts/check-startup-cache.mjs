import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { _electron } from "playwright-core";

const repoRoot = NodePath.resolve(import.meta.dirname, "..");
const releaseDir = NodePath.join(repoRoot, "release-zip");
const archive = NodeFS.existsSync(releaseDir)
  ? NodeFS.readdirSync(releaseDir)
      .filter((name) => name.endsWith(".zip"))
      .map((name) => NodePath.join(releaseDir, name))
      .sort((a, b) => NodeFS.statSync(b).mtimeMs - NodeFS.statSync(a).mtimeMs)[0]
  : undefined;

if (!archive) {
  throw new Error("No portable desktop archive found in release-zip/.");
}

const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "m3code-startup-cache-"));
const appDir = NodePath.join(root, "app");
NodeFS.mkdirSync(appDir, { recursive: true });
NodeChildProcess.execFileSync("tar", ["-xf", archive, "-C", appDir], { stdio: "ignore" });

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

const executable = findExecutable(appDir);
if (!executable) {
  throw new Error(`No M3 Code executable found inside ${archive}.`);
}

const tmpDir = NodePath.join(root, "tmp");
NodeFS.mkdirSync(tmpDir, { recursive: true });

async function launch(run) {
  const dataHome = NodePath.join(root, `home-${run}`);
  const userDataDir = NodePath.join(root, `user-data-${run}`);
  NodeFS.mkdirSync(dataHome, { recursive: true });
  NodeFS.mkdirSync(userDataDir, { recursive: true });
  const env = {
    ...process.env,
    T3CODE_HOME: dataHome,
    TMPDIR: tmpDir,
    TEMP: tmpDir,
    TMP: tmpDir,
  };
  const start = performance.now();
  const app = await _electron.launch({
    executablePath: executable,
    args: [`--user-data-dir=${userDataDir}`],
    env,
    timeout: 60_000,
  });
  await app.firstWindow({ timeout: 60_000 });
  const ms = Math.round(performance.now() - start);
  await app.close();
  return ms;
}

try {
  const coldMs = await launch("cold");
  const warmA = await launch("warm-a");
  const warmB = await launch("warm-b");
  const warmMs = Math.min(warmA, warmB);
  console.log(
    `startup cache check: cold=${coldMs}ms warm=${warmMs}ms ratio=${(warmMs / coldMs).toFixed(2)}`,
  );
  if (warmMs > coldMs * 0.8) {
    throw new Error("Warm startup is not at least 20% faster than cold startup.");
  }
} finally {
  NodeFS.rmSync(root, { recursive: true, force: true });
}
