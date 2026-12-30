import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fs.realpathSync.native(fileURLToPath(new URL("../", import.meta.url)));
const files = [
  "plugin.json", "mcp_config.json", "package.json", "package-lock.json",
  "LICENSE", "THIRD_PARTY_NOTICES.md", "README.md",
];
const directories = ["assets", "dist", "scripts", "skills", "src"];
const excluded = new Set([
  ".git", "tests", ".github", "CHANGELOG.md", "STATUS.md", ".memory", ".tmp", "node_modules",
]);

function contains(parent, child) {
  const relative = path.relative(parent, child);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep);
}

// Resolve junctions in existing ancestors even on the first install.
function resolveTarget(target) {
  let ancestor = target;
  while (!fs.lstatSync(ancestor, { throwIfNoEntry: false })) {
    const parent = path.dirname(ancestor);
    if (parent === ancestor) throw new Error(`Cannot resolve target: ${target}`);
    ancestor = parent;
  }
  return path.resolve(fs.realpathSync.native(ancestor), path.relative(ancestor, target));
}

function checkTarget(target, pruneGit) {
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink()) throw new Error(`Refusing symlink target: ${target}`);
  if (stat && !stat.isDirectory()) throw new Error(`Not a directory: ${target}`);
  for (const dir of [target, resolveTarget(target)]) {
    if (contains(root, dir) || contains(dir, root)) {
      throw new Error(`Target and repository must not overlap: ${dir}`);
    }
  }
  const entries = [...files, ...directories, "node_modules"];
  if (pruneGit) entries.push(".git");
  for (const name of entries) {
    const entry = path.join(target, name);
    if (fs.lstatSync(entry, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error(`Refusing symlink in target: ${entry}`);
    }
  }
}

function sync() {
  const { values } = parseArgs({
    options: {
      target: { type: "string", default: path.join(os.homedir(), ".gemini", "config", "plugins", "agy-whip-codex") },
      "skip-tests": { type: "boolean" },
      "skip-build": { type: "boolean" },
      "install-deps": { type: "boolean" },
      "prune-git": { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
  });
  if (!values.target.trim()) throw new Error("--target requires a directory");
  const target = path.resolve(values.target);
  const dryRun = values["dry-run"];
  checkTarget(target, values["prune-git"]);
  console.log(`${dryRun ? "[dry-run] " : ""}Syncing plugin to ${target}`);

  function run(command, args, cwd = root) {
    console.log([command, ...args].join(" "));
    if (dryRun) return;
    const options = { cwd, stdio: "inherit", windowsHide: true };
    if (command === "npm" && process.platform === "win32") {
      execFileSync("cmd.exe", ["/d", "/s", "/c", "npm.cmd", ...args], options);
    } else {
      execFileSync(command, args, options);
    }
  }

  if (!values["skip-tests"]) {
    for (const dir of ["src", "scripts"]) {
      for (const name of fs.readdirSync(path.join(root, dir))) {
        if (name.endsWith(".mjs")) run(process.execPath, ["--check", path.join(dir, name)]);
      }
    }
    run(process.execPath, ["--test"]);
  }
  if (!values["skip-build"]) {
    run("npm", ["run", "build:ui"]);
    if (!dryRun && !fs.statSync(path.join(root, "dist", "monitor.html"), { throwIfNoEntry: false })?.isFile()) {
      throw new Error("Build did not produce dist/monitor.html");
    }
  }

  // Validate the entire input list before replacing any installed files.
  const skipDist = values["skip-build"] && !fs.existsSync(path.join(root, "dist"));
  if (skipDist) console.warn("No source dist/ with --skip-build, leaving target dist/ unchanged.");
  const entries = [...files, ...directories].filter((name) => name !== "dist" || !skipDist);
  for (const name of entries) {
    if (dryRun && name === "dist" && !values["skip-build"]) continue;
    const stat = fs.lstatSync(path.join(root, name));
    if (directories.includes(name) ? !stat.isDirectory() : !stat.isFile()) {
      throw new Error(`Invalid source entry: ${name}`);
    }
  }
  if (!dryRun) checkTarget(target, values["prune-git"]);
  const lock = path.join(target, "package-lock.json");
  const install = values["install-deps"] || !fs.existsSync(path.join(target, "node_modules")) ||
    !fs.existsSync(lock) || !fs.readFileSync(lock).equals(fs.readFileSync(path.join(root, "package-lock.json")));

  if (!dryRun) fs.mkdirSync(target, { recursive: true });
  for (const name of entries) {
    const source = path.join(root, name);
    const destination = path.join(target, name);
    console.log(`${directories.includes(name) ? "Mirror" : "Copy"} ${name}`);
    if (dryRun) continue;
    fs.rmSync(destination, { recursive: directories.includes(name), force: true });
    fs.cpSync(source, destination, {
      recursive: true,
      filter(entry) {
        if (excluded.has(path.basename(entry))) return false;
        if (fs.lstatSync(entry).isSymbolicLink()) throw new Error(`Refusing source symlink: ${entry}`);
        return true;
      },
    });
  }

  if (install) run("npm", ["ci", "--omit=dev", "--no-audit", "--no-fund"], target);
  const git = path.join(target, ".git");
  const legacy = fs.lstatSync(git, { throwIfNoEntry: false });
  if (legacy?.isDirectory() && values["prune-git"]) {
    console.log("Remove legacy .git directory");
    if (!dryRun) fs.rmSync(git, { recursive: true });
  } else if (legacy) {
    console.warn("Kept target .git. Use --prune-git to remove a legacy clone's .git directory.");
  }
}

try {
  sync();
} catch (error) {
  console.error(`Sync failed: ${error.message}`);
  process.exitCode = 1;
}
