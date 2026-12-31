// Creates a release: one version number for all apps, a changelog entry, a commit and a tag.
// Usage: npm run release -- patch|minor|major|current [--dry-run]
//   current = tag the version already in package.json (used for the first release)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

// Highest value of each part before it rolls over: 1.0.100 -> 1.1.0 and 1.10.x -> 2.0.0
const MAX_PATCH = 100;
const MAX_MINOR = 10;

const APPS = ["apps/frontend", "apps/admin", "apps/backend"];
const PACKAGE_FILES = ["package.json", ...APPS.map((app) => `${app}/package.json`)];
const FILES = [...PACKAGE_FILES, "package-lock.json", "CHANGELOG.md"];

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const fail = (message) => {
  console.error(`Release stopped: ${message}`);
  process.exit(1);
};
const readText = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const type = args.find((arg) => !arg.startsWith("--"));
if (!["patch", "minor", "major", "current"].includes(type)) {
  fail("choose patch, minor, major or current. Example: npm run release -- patch");
}

const current = JSON.parse(readText("package.json")).version;
const [major, minor, patch] = current.split(".").map(Number);
const nextMajor = `${major + 1}.0.0`;
const nextMinor = minor < MAX_MINOR ? `${major}.${minor + 1}.0` : nextMajor;
const nextPatch = patch < MAX_PATCH ? `${major}.${minor}.${patch + 1}` : nextMinor;
const version = { current, patch: nextPatch, minor: nextMinor, major: nextMajor }[type];
const tag = `v${version}`;

if (git("tag", "--list", tag)) fail(`${tag} already exists.`);
if (!dryRun) {
  if (git("branch", "--show-current") !== "main") fail("switch to the main branch first.");
  if (git("status", "--porcelain")) fail("commit or undo your changes first.");
  git("fetch", "--quiet", "--tags", "origin", "main");
  if (Number(git("rev-list", "--count", "HEAD..origin/main")) > 0) fail("run git pull first.");
  if (git("tag", "--list", tag)) fail(`${tag} already exists.`);
}

// Release notes: text under "Unreleased", or commit titles since the last release if it is empty
const changelog = readText("CHANGELOG.md");
const match = changelog.match(/^## Unreleased\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
if (!match) fail('CHANGELOG.md needs a "## Unreleased" heading.');
let notes = match[1].trim();
if (!notes) {
  const lastTag = git("tag", "--list", "v*", "--sort=-v:refname").split("\n")[0];
  const commits = git("log", "--no-merges", "--format=- %s", lastTag ? `${lastTag}..HEAD` : "HEAD");
  if (!commits) fail("nothing has changed since the last release.");
  notes = commits;
}

const now = new Date();
const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((part) => String(part).padStart(2, "0"))
  .join("-");

console.log(`${current} -> ${version}\n\n${notes}\n`);
if (dryRun) {
  console.log("Dry run: nothing was changed.");
  process.exit(0);
}

for (const file of PACKAGE_FILES) {
  const text = readText(file);
  writeFileSync(file, text.replace(/("version":\s*")[^"]+"/, (_, start) => `${start}${version}"`));
}
const lock = JSON.parse(readText("package-lock.json"));
lock.version = version;
for (const key of ["", ...APPS]) lock.packages[key].version = version;
writeFileSync("package-lock.json", `${JSON.stringify(lock, null, 2)}\n`);
writeFileSync(
  "CHANGELOG.md",
  changelog.replace(match[0], () => `## Unreleased\n\n## ${version} - ${date}\n\n${notes}\n\n`).trimEnd() + "\n"
);

git("add", ...FILES);
git("commit", "--quiet", "-m", `Release ${tag}`);
git("tag", "-a", tag, "-m", `Release ${tag}`);
console.log(`Created ${tag}. To publish it, run:\n  git push --follow-tags origin main`);
