import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildAppServerArgs, findLocalCodexDesktopBinary, gitEnvironment, isValidCodexDesktopBinary,
  parseDisabledMcpServersEnv,
} from "../src/codex-runtime.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const configText = `
  [mcp_servers.foo]
[mcp_servers."bar.baz"]
[mcp_servers.'qux-1']
[mcp_servers.someXthing]
# [mcp_servers.comment]
`;

function temporaryDirectory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "whip-alter-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  return dir;
}

function write(file, contents = "fixture") {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
  return file;
}

test("unset and empty MCP lists disable nothing", (t) => {
  const old = process.env.CODEX_OVERSEER_DISABLE_MCP_SERVERS;
  delete process.env.CODEX_OVERSEER_DISABLE_MCP_SERVERS;
  t.after(() => {
    if (old !== undefined) process.env.CODEX_OVERSEER_DISABLE_MCP_SERVERS = old;
  });
  assert.deepEqual(parseDisabledMcpServersEnv(), []);
  assert.deepEqual(parseDisabledMcpServersEnv(""), []);
  assert.deepEqual(parseDisabledMcpServersEnv("   , ; "), []);
  assert.deepEqual(buildAppServerArgs({ configText }), ["app-server", "--stdio", "-c", "notify=[]"]);
});

test("MCP names are validated and deduplicated in first-seen order", () => {
  assert.deepEqual(parseDisabledMcpServersEnv(" foo,foo;bar.baz\t_A\nqux-1 bar.baz bad/name x=y a+b 'quoted' @ "), [
    "foo", "bar.baz", "_A", "qux-1",
  ]);
});

test("only exact configured MCP sections are disabled, including quoted names", () => {
  const disableMcpEnv = "foo,bar.baz;missing qux-1 some.thing comment foo";
  assert.deepEqual(buildAppServerArgs({ configText, disableMcpEnv }), [
    "app-server", "--stdio", "-c", "notify=[]",
    "-c", "mcp_servers.foo.enabled=false",
    "-c", "mcp_servers.bar.baz.enabled=false",
    "-c", "mcp_servers.qux-1.enabled=false",
  ]);
});

test("a nonempty Desktop executable works without companions", (t) => {
  const home = temporaryDirectory(t);
  const binary = write(path.join(home, "codex.exe"));
  assert.equal(isValidCodexDesktopBinary(binary), true);
  fs.truncateSync(binary);
  for (const invalid of [binary, home, "", null, 42, path.join(home, "missing")]) {
    assert.equal(isValidCodexDesktopBinary(invalid), false);
  }
});

test("Desktop prefers recent releases, then companions within two seconds", (t) => {
  const home = temporaryDirectory(t);
  const bin = path.join(home, "OpenAI", "Codex", "bin");
  const older = write(path.join(bin, "old", "codex.exe"));
  const newer = write(path.join(bin, "new", "codex.exe"));
  write(path.join(bin, "empty", "codex.exe"), "");
  write(path.join(bin, "old", "codex-code-mode-host.exe"), "");
  const find = () => findLocalCodexDesktopBinary({
    platform: "win32", configText: "", localAppData: home, codexHome: home,
  });
  const now = 1700000000;
  fs.utimesSync(newer, now, now);
  fs.utimesSync(older, now, now - 3);
  assert.equal(find(), newer);
  for (const gap of [0, 1, 2]) {
    fs.utimesSync(older, now, now - gap);
    assert.equal(find(), older);
  }
  write(path.join(bin, "new", "codex-command-runner.exe"));
  assert.equal(find(), newer);
  write(path.join(bin, "old", "codex-command-runner.exe"));
  assert.equal(find(), older);
});

test("Windows lookup honors explicit config, local installs, then plugin fallback", (t) => {
  const home = temporaryDirectory(t);
  const options = { platform: "win32", codexHome: home, localAppData: home };
  const configured = write(path.join(home, "chosen", "codex.exe"));
  const local = write(path.join(home, "OpenAI", "Codex", "bin", "local", "codex.exe"));
  const fallback = write(path.join(home, "plugins", ".plugin-appserver", "codex.exe"));
  write(path.join(home, "config.toml"), "CODEX_CLI_PATH = " + JSON.stringify(configured));
  assert.equal(findLocalCodexDesktopBinary({ ...options, platform: "linux" }), null);
  assert.equal(findLocalCodexDesktopBinary(options), configured);
  assert.equal(findLocalCodexDesktopBinary({ ...options, configText: `CODEX_CLI_PATH = '${configured}'` }), configured);
  assert.equal(findLocalCodexDesktopBinary({ ...options, configText: "" }), local);
  fs.truncateSync(configured);
  assert.equal(findLocalCodexDesktopBinary(options), local);
  fs.truncateSync(local);
  assert.equal(findLocalCodexDesktopBinary(options), fallback);
  fs.truncateSync(fallback);
  assert.equal(findLocalCodexDesktopBinary(options), null);
});

function sync(target, ...flags) {
  return spawnSync(process.execPath, [
    "scripts/sync-plugin.mjs", "--skip-tests", "--skip-build", "--target", target, ...flags,
  ], { cwd: root, encoding: "utf8", timeout: 15000, windowsHide: true });
}

test("sync mirrors runtime files, preserves installed deps and prunes .git only on request", (t) => {
  const target = temporaryDirectory(t);
  const stale = write(path.join(target, "src", "stale.mjs"));
  const marker = write(path.join(target, "node_modules", "marker"));
  fs.copyFileSync(path.join(root, "package-lock.json"), path.join(target, "package-lock.json"));
  const result = sync(target);
  assert.equal(result.status, 0, result.stderr);
  const expected = [
    "plugin.json", "mcp_config.json", "package.json", "package-lock.json", "LICENSE",
    "THIRD_PARTY_NOTICES.md", "README.md", "assets", "scripts", "skills", "src", "node_modules",
  ];
  if (fs.existsSync(path.join(root, "dist"))) expected.push("dist");
  assert.deepEqual(fs.readdirSync(target).sort(), expected.sort());
  assert.ok(!fs.existsSync(stale));
  assert.ok(fs.existsSync(marker));
  for (const file of ["scripts/sync-plugin.mjs", "src/codex-runtime.mjs", "skills/codex-overseer/SKILL.md", "assets/logo.svg"]) {
    assert.deepEqual(fs.readFileSync(path.join(target, file)), fs.readFileSync(path.join(root, file)));
  }

  const legacy = write(path.join(target, ".git", "HEAD"));
  assert.match(sync(target).stderr, /--prune-git/);
  assert.ok(fs.existsSync(legacy));
  const pruned = sync(target, "--prune-git");
  assert.equal(pruned.status, 0, pruned.stderr);
  assert.ok(!fs.existsSync(path.join(target, ".git")));
  assert.ok(fs.existsSync(marker));
});

test("dry run plans installs for missing or changed dependencies without writing", (t) => {
  const target = path.join(temporaryDirectory(t), "plugin");
  const plan = () => sync(target, "--dry-run").stdout;
  const ci = /npm ci --omit=dev --no-audit --no-fund/;
  assert.match(plan(), ci);
  assert.ok(!fs.existsSync(target));
  const lock = write(path.join(target, "package-lock.json"), "different");
  fs.mkdirSync(path.join(target, "node_modules"));
  assert.match(plan(), ci);
  assert.equal(fs.readFileSync(lock, "utf8"), "different");
  fs.copyFileSync(path.join(root, "package-lock.json"), lock);
  assert.doesNotMatch(plan(), ci);
  assert.match(sync(target, "--dry-run", "--install-deps").stdout, ci);
});

test("sync rejects overlapping paths, symlink targets and linked entries before copying", (t) => {
  const dir = temporaryDirectory(t);
  const target = path.join(dir, "plugin");
  const link = path.join(dir, "link");
  const type = process.platform === "win32" ? "junction" : "dir";
  fs.mkdirSync(target);
  fs.symlinkSync(root, link, type);
  for (const unsafe of [root, path.dirname(path.resolve(root)), path.join(root, "nested"), path.join(link, "nested")]) {
    assert.match(sync(unsafe, "--dry-run").stderr, /overlap/);
  }
  assert.match(sync(link, "--dry-run").stderr, /symlink/);
  fs.symlinkSync(dir, path.join(target, "src"), type);
  assert.match(sync(target, "--dry-run").stderr, /symlink/);
  assert.deepEqual(fs.readdirSync(target), ["src"]);
});

test("privacy guard scans tracked text, reports rule locations and never echoes secrets", (t) => {
  const cwd = temporaryDirectory(t);
  const options = { cwd, env: gitEnvironment(), encoding: "utf8", windowsHide: true, timeout: 10000 };
  const script = "scripts/check-privacy.mjs";
  const scan = () => spawnSync(process.execPath, [script], options);
  const git = (...args) => execFileSync("git", ["-c", "core.autocrlf=false", ...args], options);
  git("init", "-q");
  write(path.join(cwd, script), fs.readFileSync(path.join(root, script)));
  const token = "ghp_" + "x".repeat(36);
  write(path.join(cwd, "binary"), "\0" + token);
  write(path.join(cwd, "large"), token + " ".repeat(2 * 1024 * 1024));
  write(path.join(cwd, "guide.md"), "/Users/<user>/app /home/example/file C:\\Users\\you\\dir");
  git("add", "-f", ".");
  write(path.join(cwd, "untracked"), token);
  const clean = scan();
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stdout, /scanned 2 /);

  write(path.join(cwd, "boards", "state"), "\0");
  write(path.join(cwd, ".env.local"), "private");
  git("add", "-f", "boards", ".env.local");
  write(path.join(cwd, "guide.md"), [
    "header", token, "sk-" + "x".repeat(24), "AIza" + "x".repeat(35),
    "-----BEGIN " + "RSA PRIVATE KEY-----", "/home/" + "realperson/project",
    "private.user" + "@" + "gmail.com", "C:\\Users\\" + "realperson\\app", "/Users/" + "realperson",
  ].join("\n"));
  const hit = scan();
  assert.equal(hit.status, 1, hit.stderr);
  assert.ok(hit.stderr.includes("boards/state:1 [forbidden-path]"));
  assert.ok(hit.stderr.includes(".env.local:1 [forbidden-path]"));
  const rules = ["github-token", "secret-key", "google-api-key", "private-key", "home-path",
    "personal-email", "home-path", "home-path"];
  for (const [index, rule] of rules.entries()) {
    assert.ok(hit.stderr.includes(`guide.md:${index + 2} [${rule}]`), hit.stderr);
  }
  assert.ok(!hit.stderr.includes(token));
});
