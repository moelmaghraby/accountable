// Starting and stopping child processes the same way on Mac, Linux and Windows.
// Node built-in modules only, so this runs before anything is installed.
import { spawn, spawnSync } from "node:child_process";

export const isWindows = process.platform === "win32";

const colors = { api: "\x1b[36m", web: "\x1b[35m" };
const reset = "\x1b[0m";

function prefixLines(stream, label, target) {
  const color = colors[label] ?? "";
  let buffer = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    for (const line of lines) target.write(`${color}[${label}]${reset} ${line}\n`);
  });
  stream.on("end", () => {
    if (buffer) target.write(`${color}[${label}]${reset} ${buffer}\n`);
  });
}

/** Start a long-running process with labelled output. */
export function start(label, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdio: ["ignore", "pipe", "pipe"],
    // Its own process group, so stop() can end it and everything it started.
    detached: !isWindows,
    shell: isWindows,
    windowsHide: true,
  });
  prefixLines(child.stdout, label, process.stdout);
  prefixLines(child.stderr, label, process.stderr);
  return child;
}

/** Stop a process and all of its children. Resolves once it has exited. */
export function stop(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once("exit", () => resolve());
    if (isWindows) {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      return;
    }
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      return resolve();
    }
    const timer = setTimeout(() => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        // Already gone.
      }
    }, 5000);
    timer.unref();
  });
}

/** Run a command to completion with the terminal attached. Returns its exit code. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdio: options.stdio ?? "inherit",
    shell: isWindows,
  });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
}

/** Wait until a URL answers with a 2xx status, or give up after `timeoutMs`. */
export async function waitFor(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}
