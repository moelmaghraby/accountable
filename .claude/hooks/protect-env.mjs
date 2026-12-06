// Claude Code PreToolUse hook: blocks any edit to a file named .env, where your own keys live.
// It covers the file-editing tools exactly. For Bash it is a best effort: it blocks commands
// that name .env and write to it with a redirect or a file-changing command.
import { basename } from "node:path";

const editTools = ["Edit", "MultiEdit", "Write", "NotebookEdit"];
const namesEnvFile = /(?:^|[\s'"=/:])\.env(?=$|[\s'";|&)<>])/;
const redirectsToEnvFile = />>?\s*['"]?(?:\S*\/)?\.env(?=$|[\s'";|&)])/;
const changesFiles = /\b(?:tee|sed|perl|mv|cp|rm|truncate|touch|ln|dd|install|rsync|chmod)\b/;

async function readStdin() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return JSON.parse(text);
}

function editsEnvFile({ tool_name: tool, tool_input: toolInput = {} }) {
  if (editTools.includes(tool)) {
    const path = toolInput.file_path ?? toolInput.notebook_path ?? "";
    return basename(path) === ".env";
  }
  if (tool === "Bash") {
    const command = toolInput.command ?? "";
    return (
      redirectsToEnvFile.test(command) || (namesEnvFile.test(command) && changesFiles.test(command))
    );
  }
  return false;
}

if (editsEnvFile(await readStdin())) {
  console.error(
    "Blocked: .env holds the user's own keys, and this project doesn't let Claude edit it. " +
      "Tell the user what to change in .env and let them do it.",
  );
  process.exit(2);
}
