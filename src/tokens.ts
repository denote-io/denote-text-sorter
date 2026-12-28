/** Marks a Markdown checkbox, which no word in a text can produce. */
export const CHECKBOX_TOKEN = "[checkbox]";

const STOP_WORDS = new Set(
  (
    "a about after again all also am an and any are as at be because been before being but by can could did do does " +
    "doing done down for from get got had has have he her here him his how i if in into is it its just like me more " +
    "most my new no not now of off on one only or other our out over s she should so some such t than that the their " +
    "them then there these they this those through to today tomorrow too under until up us very was we were what when " +
    "where which while who why will with would you your need want re ve ll d m next week"
  ).split(" "),
);

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  if (/^\s*[-*+]\s+\[[ xX]\]\s/m.test(text)) tokens.push(CHECKBOX_TOKEN);
  const plain = text
    .replace(/https?:\/\/(?:www\.)?([^\s/)?#]+)[^\s)]*/gi, " $1 ")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
  for (const word of plain.match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (STOP_WORDS.has(word) || (word.length < 2 && /[a-z0-9]/.test(word))) {
      continue;
    }
    if (/^\d+$/.test(word)) continue;
    tokens.push(stem(word));
  }
  return tokens;
}

/** Folds plurals and common English endings so "invoices" meets "invoice". */
export function stem(word: string): string {
  if (!/^[a-z]+$/.test(word) || word.length < 4) return word;
  let result = word;
  if (/(?:ss|x|ch|sh|z)es$/.test(result)) result = result.slice(0, -2);
  else if (result.endsWith("ies") && result.length > 4) result = `${result.slice(0, -3)}y`;
  else if (/[^su]s$/.test(result)) result = result.slice(0, -1);
  for (const ending of ["ing", "ed"]) {
    const base = result.slice(0, -ending.length);
    if (result.endsWith(ending) && base.length >= 3 && /[aeiouy]/.test(base)) {
      result = /([bdgmnprt])\1$/.test(base) ? base.slice(0, -1) : base;
      break;
    }
  }
  return result.length > 4 && result.endsWith("e") ? result.slice(0, -1) : result;
}
