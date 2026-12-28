export interface Blurb {
  id: string;
  text: string;
}

export interface Inbox {
  frontmatter: string;
  blurbs: Blurb[];
}

const SEPARATOR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const YAML_LINE = /^(?:\s*#.*|\s*|[^\s:#-][^:]*:(?:\s.*)?|\s*-\s.*|\s+.*)$/;

/** Splits a note at separator lines. Separators inside fenced code stay text. */
export function parseInbox(source: string): Inbox {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const bodyStart = frontmatterEnd(lines);
  const texts: string[] = [];
  let current: string[] = [];
  let fence: string | null = null;
  const flush = () => {
    const text = trimBlankLines(current);
    if (text !== "") texts.push(text);
    current = [];
  };
  for (const line of lines.slice(bodyStart)) {
    if (fence === null && SEPARATOR.test(line)) {
      flush();
      continue;
    }
    fence = nextFence(fence, line);
    current.push(line);
  }
  flush();
  return {
    frontmatter: lines.slice(0, bodyStart).join("\n"),
    blurbs: withIds(texts),
  };
}

export function formatInbox(
  frontmatter: string,
  texts: readonly string[],
  lineEnding: "\n" | "\r\n" = "\n",
): string {
  const body = texts.join("\n\n---\n\n");
  const parts = [frontmatter, body].filter((part) => part !== "");
  return parts.length === 0
    ? ""
    : `${parts.join("\n\n")}\n`.replace(/\n/g, lineEnding);
}

/** Turns dumped text into blurbs, closing a code fence that was left open. */
export function captureTexts(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let fence: string | null = null;
  for (const line of lines) fence = nextFence(fence, line);
  if (fence !== null) lines.push(fence);
  // A leading separator would otherwise read as frontmatter.
  return parseInbox(`\n${lines.join("\n")}`).blurbs.map((blurb) => blurb.text);
}

export function lineEndingOf(source: string): "\n" | "\r\n" {
  return source.includes("\r\n") ? "\r\n" : "\n";
}

function nextFence(open: string | null, line: string): string | null {
  const match = FENCE.exec(line);
  if (!match) return open;
  const [, marker, rest] = match;
  if (open === null) {
    return marker[0] === "`" && rest.includes("`") ? null : marker;
  }
  const closes =
    marker[0] === open[0] && marker.length >= open.length && rest.trim() === "";
  return closes ? null : open;
}

function frontmatterEnd(lines: readonly string[]): number {
  if (lines[0]?.trimEnd() !== "---") return 0;
  const end = lines.findIndex(
    (line, index) => index > 0 && line.trimEnd() === "---",
  );
  const inner = lines.slice(1, end);
  return end > 1 &&
    inner.every((line) => YAML_LINE.test(line)) &&
    /^[^\s:#-][^:]*:(?:\s|$)/.test(inner[0])
    ? end + 1
    : 0;
}

function trimBlankLines(lines: readonly string[]): string {
  return lines.join("\n").replace(/^(?:[ \t]*\n)+/, "").trimEnd();
}

/** IDs come from the text, so they survive reordering and restarts. */
function withIds(texts: readonly string[]): Blurb[] {
  const seen = new Map<string, number>();
  return texts.map((text) => {
    const hash = textHash(text);
    const count = (seen.get(hash) ?? 0) + 1;
    seen.set(hash, count);
    return { id: count === 1 ? hash : `${hash}-${count}`, text };
  });
}

/** 64-bit FNV-1a over UTF-16 code units. */
function textHash(text: string): string {
  let hash = 0xcbf29ce484222325n;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= BigInt(text.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}
