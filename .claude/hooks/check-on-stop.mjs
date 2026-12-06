// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn.
// If a check fails, it blocks the stop and sends the failing checks back to Claude.
// It blocks only once: when Claude stops again (stop_hook_active), it lets Claude stop,
// so a check Claude can't fix never traps it in a loop.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const maxCharsPerCheck = 4000;

async function readStdin() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return text ? JSON.parse(text) : {};
}

/** Run a command and return its exit code and its stdout and stderr, interleaved. */
function capture(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, shell: process.platform === "win32" });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => resolve({ code, output }));
  });
}

function tail(text, maxChars) {
  return text.length > maxChars ? `[…]\n${text.slice(-maxChars)}` : text;
}

/** Keep only the output of the checks that failed, as listed at the end of check.mjs. */
function failedChecksOutput(output) {
  const plain = output.replace(/\x1b\[[0-9;]*m/g, "");
  const [body, failedList] = plain.split("\nThese checks failed:\n");
  if (!failedList) return tail(plain.trim(), maxCharsPerCheck);

  const failedNames = failedList.split("\n").filter((line) => line.startsWith("- "));
  const sections = body.split(/^=== (.+) ===$/m);
  const failedSections = [];
  for (let i = 1; i < sections.length; i += 2) {
    if (failedNames.includes(`- ${sections[i]}`)) {
      failedSections.push(
        `=== ${sections[i]} ===\n${tail(sections[i + 1].trim(), maxCharsPerCheck)}`,
      );
    }
  }
  return failedSections.join("\n\n");
}

const input = await readStdin();
if (input.stop_hook_active) process.exit(0);

const { code, output } = await capture("npm", ["run", "check:quick"]);
if (code === 0) process.exit(0);

const reason =
  "`npm run check:quick` failed. Fix what it found, then finish. " +
  "Don't weaken a rule to make it pass. This hook won't block a second time.\n\n" +
  failedChecksOutput(output);
console.log(JSON.stringify({ decision: "block", reason }));
