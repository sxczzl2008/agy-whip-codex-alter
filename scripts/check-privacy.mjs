import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
const forbiddenDirectory = /(?:^|\/)(?:\.memory|\.tmp|boards|signals|plugin_data)\//i;
const forbiddenFile = /^(?:STATUS\.md|\.env.*|.*\.(?:pem|key|p12|pfx)|jobs\.json|settings\.json|rate-limits\.json)$/i;
const rules = [
  ["google-api-key", /AIza[A-Za-z0-9_-]{20,}/],
  ["secret-key", /\bsk-[A-Za-z0-9_-]{16,}/],
  ["github-token", /(?:gh[op]_|github_pat_)[A-Za-z0-9_]{16,}/],
  ["private-key", /-----BEGIN (?:[A-Z0-9-]+ )*PRIVATE KEY-----/],
  ["personal-email", /[A-Za-z0-9._%+-]+@(?:gmail|qq|163|126|outlook|hotmail)\.com\b/i],
];

function containsHomePath(line, isTest) {
  const homes = /(?:[A-Z]:[\\/]+Users[\\/]+|(?<![\w/])\/(?:Users|home)\/)([^\\/\s"'\x60,;:)\]}]+)/gi;
  for (const [, user] of line.matchAll(homes)) {
    if (/^(?:<user>|you|yourname|example|user)$/i.test(user)) continue;
    if (isTest && /^(?:alice|bob|test(?:user)?\d*|fixture|fake)$/i.test(user)) continue;
    return true;
  }
  return false;
}

let scanned = 0;
function report(file, line, rule) {
  console.error(`${file}:${line} [${rule}]`);
  process.exitCode = 1;
}

for (const file of tracked.split("\0")) {
  if (!file) continue;
  if (forbiddenDirectory.test(file) || forbiddenFile.test(path.posix.basename(file))) {
    report(file, 1, "forbidden-path");
  }
  const source = path.join(root, file);
  const stat = fs.lstatSync(source, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size > 2 * 1024 * 1024) continue;
  const bytes = fs.readFileSync(source);
  if (bytes.includes(0)) continue;
  scanned++;
  const lines = bytes.toString("utf8").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    for (const [rule, pattern] of rules) {
      if (pattern.test(line)) report(file, index + 1, rule);
    }
    if (containsHomePath(line, file.startsWith("tests/"))) report(file, index + 1, "home-path");
  }
}

if (!process.exitCode) console.log(`Privacy check passed: scanned ${scanned} tracked text files.`);
