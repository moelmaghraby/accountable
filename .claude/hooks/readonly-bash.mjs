// Claude Code PreToolUse hook for the reviewer subagent: lets Bash run only commands that read.
// It allows a short list of programs (and of git subcommands), each without its writing options,
// joined by pipes, && or ;. Anything else, including redirects to files and command substitution,
// is blocked. It is a guard against mistakes, not a sandbox.

const readOnlyPrograms = new Set([
  "cat",
  "cd",
  "cut",
  "diff",
  "echo",
  "find",
  "grep",
  "egrep",
  "head",
  "jq",
  "ls",
  "nl",
  "pwd",
  "rg",
  "sort",
  "stat",
  "tail",
  "tr",
  "wc",
]);
const readOnlyGitSubcommands = new Set([
  "blame",
  "branch",
  "cat-file",
  "describe",
  "diff",
  "diff-tree",
  "grep",
  "log",
  "ls-files",
  "ls-tree",
  "merge-base",
  "name-rev",
  "rev-list",
  "rev-parse",
  "shortlog",
  "show",
  "status",
]);
const listingBranchOptions = new Set([
  "-a",
  "-r",
  "-v",
  "-vv",
  "--all",
  "--remotes",
  "--list",
  "--show-current",
  "--verbose",
]);
const writingOptions = {
  find: /^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/,
  git: /^(--output|--open-files-in-pager|-O|--ext-diff)/,
  rg: /^(--pre|--hostname-bin)/,
  // Also catches -o inside a cluster of short options, such as -uo.
  sort: /^(-[^-]*o|--output|--compress-program)/,
};
const harmlessRedirects = /\s(?:\d?>\s*\/dev\/null|2>&1)/g;

async function readStdin() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return JSON.parse(text);
}

/** Split a command into segments of words, respecting quotes. Returns null on anything unsafe. */
function parseSegments(command) {
  const segments = [[]];
  let word = null;
  let quote = null;
  let escaped = false;
  const endWord = () => {
    if (word !== null) segments.at(-1).push(word);
    word = null;
  };
  for (const char of command.replace(harmlessRedirects, " ")) {
    if (escaped) {
      word += char;
      escaped = false;
    } else if (quote === "'") {
      if (char === "'") quote = null;
      else word += char;
    } else if (char === "\\") {
      // A backslash quotes the next character, as in the shell, so \' and \" don't fool the parser.
      escaped = true;
      word ??= "";
    } else if (quote === '"') {
      // The shell still runs $(...) and `...` inside double quotes.
      if (char === "$" || char === "`") return null;
      if (char === '"') quote = null;
      else word += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      word ??= "";
    } else if ("<>`$(){}".includes(char)) {
      return null;
    } else if ("|&;\n".includes(char)) {
      endWord();
      if (segments.at(-1).length) segments.push([]);
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word = (word ?? "") + char;
    }
  }
  if (quote || escaped) return null;
  endWord();
  return segments.filter((segment) => segment.length);
}

function gitSegmentReads(args) {
  while (args[0] === "--no-pager" || args[0] === "-C")
    args = args.slice(args[0] === "-C" ? 2 : 1);
  const [subcommand, ...rest] = args;
  if (!readOnlyGitSubcommands.has(subcommand)) return false;
  if (subcommand === "branch")
    return rest.every((arg) => listingBranchOptions.has(arg));
  return true;
}

function segmentReads([program, ...args]) {
  const isGit = program === "git";
  if (!isGit && !readOnlyPrograms.has(program)) return false;
  const writing = writingOptions[program];
  if (writing && args.some((arg) => writing.test(arg))) return false;
  return isGit ? gitSegmentReads(args) : true;
}

const { tool_input: toolInput = {} } = await readStdin();
const segments = parseSegments(toolInput.command ?? "");

if (!segments?.every(segmentReads)) {
  console.error(
    "Blocked: the reviewer only runs commands that read, such as git diff, git log, git show, " +
      "grep, ls and cat, without redirects or command substitution. Use the Read, Grep and Glob " +
      "tools, or a simpler read-only command.",
  );
  process.exit(2);
}
