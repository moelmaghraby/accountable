// First-run setup shared by npm run dev, test and seed: checks Node and uv,
// installs npm packages when needed, and syncs the Python environment.
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "./proc.mjs";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function mtime(path) {
  return existsSync(path) ? statSync(path).mtimeMs : 0;
}

function checkNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 24) {
    console.error(`Accountable needs Node 24 or later. You have ${process.versions.node}.`);
    process.exit(1);
  }
}

function checkUv() {
  if (run("uv", ["--version"], { stdio: "ignore" }) !== 0) {
    console.error(
      "Accountable needs uv to run its backend. Install it from https://docs.astral.sh/uv/ and try again.",
    );
    process.exit(1);
  }
}

function npmInstallIfNeeded() {
  const installed = mtime(join(root, "node_modules", ".package-lock.json"));
  const wanted = Math.max(
    mtime(join(root, "package-lock.json")),
    mtime(join(root, "package.json")),
    mtime(join(root, "frontend", "package.json")),
  );
  if (installed && installed >= wanted) return;
  console.log("Installing npm packages...");
  if (run("npm", ["install", "--no-audit", "--no-fund"], { cwd: root }) !== 0) {
    console.error("npm install failed.");
    process.exit(1);
  }
}

function uvSync() {
  if (run("uv", ["sync", "--frozen", "--quiet"], { cwd: root }) !== 0) {
    console.error("uv sync failed.");
    process.exit(1);
  }
}

export function setup() {
  checkNode();
  checkUv();
  npmInstallIfNeeded();
  uvSync();
}
