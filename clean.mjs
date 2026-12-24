// Takes the lines out of a text that Claude Code signs it with. Only known lines at the very start or end go.
const LINES = [
  /^[_*]*(🤖 )?Generated (by|with) \[Claude Code\]\(https:\/\/claude\.(ai|com)\/[^\s)]*\)[_*.]*$/iu,
  /^_Requested by \*\*.*\*\* · \[project thread\]\(https:\/\/claude\.ai\/code\/[^\s)]*\)_$/iu,
  /^<!-- claude-projects-attribution:.*-->$/i,
  /^Claude-Session: https:\/\/claude\.ai\/code\/session_\w+$/i,
  /^Co-Authored-By: Claude\b.*<noreply@anthropic\.com>$/i,
];
const SESSION = /^https:\/\/claude\.ai\/code\/session_\w+$/i;
// Indented lines are code examples, so only the end is trimmed.
const known = (line) => LINES.some((re) => re.test(line.trimEnd()));
const blank = (line) => line.trim() === "";

/** Where the last line to remove starts, or -1. A bare session link counts only below a known line. */
function lastKnown(lines) {
  const at = lines.findLastIndex((line) => !blank(line));
  if (at < 0 || known(lines[at])) return at;
  if (!SESSION.test(lines[at].trimEnd())) return -1;
  const above = lines.slice(0, at).findLastIndex((line) => !blank(line));
  return above >= 0 && known(lines[above]) ? above : -1;
}

/** The text without those lines, or the very same text if it has none. */
export function clean(text) {
  const lines = text.split("\n");
  let atStart = false;
  let atEnd = false;
  for (;;) {
    const at = lastKnown(lines);
    if (at < 0) break;
    lines.length = at;
    atEnd = true;
    while (lines.length && blank(lines.at(-1))) lines.pop();
    // The rule drawn above the line goes with it; right below text it would be a heading.
    if (lines.at(-1)?.trim() === "---" && blank(lines.at(-2) ?? "")) lines.pop();
  }
  for (;;) {
    const start = lines.findIndex((line) => !blank(line));
    if (start < 0 || !known(lines[start])) break;
    lines.splice(0, start + 1);
    atStart = true;
    while (lines.length && blank(lines[0])) lines.shift();
  }
  if (!atStart && !atEnd) return text;
  const rest = lines.join("\n");
  return atEnd ? rest.trimEnd() : rest;
}
