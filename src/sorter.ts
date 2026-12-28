import type { Category, Destination, Subcategory } from "./categories";
import { Bm25 } from "./bm25";
import type { Blurb } from "./inbox";
import type { Strictness } from "./settings";
import { CHECKBOX_TOKEN, tokenize } from "./tokens";

export interface Assignment {
  category: string;
  subcategory: string | null;
}

export interface SortedBlurb extends Blurb {
  category: string | null;
  subcategory: string | null;
  assigned: boolean;
  terms: string[];
  destination: Destination | null;
}

interface Entry {
  blurb: Blurb;
  tokens: string[];
  category: Category | null;
  subcategory: Subcategory | null;
  assigned: boolean;
  terms: string[];
}

/** Least score, in clear matching words, that places a text in a category. */
const MINIMUM_WORDS: Record<Strictness, number> = {
  loose: 0.25,
  normal: 0.6,
  strict: 1.4,
};
/** Share of a text's own score that another text must reach to pass on its category. */
const NEIGHBOR_SHARE = 0.3;
const MAX_TERMS = 5;

/**
 * Labels every blurb and returns them grouped by category and sub-category,
 * with similar blurbs next to each other. The same input gives the same output.
 */
export function sortBlurbs(
  blurbs: readonly Blurb[],
  categories: readonly Category[],
  assignments: ReadonlyMap<string, Assignment>,
  strictness: Strictness,
): SortedBlurb[] {
  const entries = blurbs.map((blurb): Entry => {
    const assignment = assignments.get(blurb.id);
    const category = assignment
      ? (categories.find(({ name }) => name === assignment.category) ?? null)
      : null;
    return {
      blurb,
      tokens: tokenize(blurb.text),
      category,
      subcategory:
        category?.subcategories.find(
          ({ name }) => name === assignment?.subcategory,
        ) ?? null,
      assigned: category !== null,
      terms: [],
    };
  });
  const learned = entries.filter((entry) => entry.assigned);
  matchCategories(entries, categories, learned, MINIMUM_WORDS[strictness]);
  const similarity = new Similarity(entries, categories);
  followNeighbors(entries, similarity);
  return groupEntries(entries, categories, similarity).map((entry) => ({
    ...entry.blurb,
    category: entry.category?.name ?? null,
    subcategory: entry.subcategory?.name ?? null,
    assigned: entry.assigned,
    terms: displayTerms(entry),
    destination:
      entry.subcategory?.destination ?? entry.category?.destination ?? null,
  }));
}

function matchCategories(
  entries: readonly Entry[],
  categories: readonly Category[],
  learned: readonly Entry[],
  minimumWords: number,
): void {
  if (categories.length === 0) return;
  const main = new Bm25(
    categories.map((category) => [
      ...category.tokens,
      ...learned
        .filter((entry) => entry.category === category)
        .flatMap((entry) => entry.tokens),
    ]),
  );
  const minimum = minimumWords * main.distinctWeight;
  const sub = new Map<Category, Bm25>();
  const matchSubcategory = (entry: Entry, category: Category) => {
    if (category.subcategories.length === 0) return null;
    let index = sub.get(category);
    if (!index) {
      index = new Bm25(
        category.subcategories.map((subcategory) => [
          ...subcategory.tokens,
          ...learned
            .filter((other) => other.subcategory === subcategory)
            .flatMap((other) => other.tokens),
        ]),
      );
      sub.set(category, index);
    }
    return best(index, entry.tokens, category.subcategories.length);
  };
  for (const entry of entries) {
    if (entry.assigned) continue;
    const match = best(main, entry.tokens, categories.length);
    if (!match || match.score < minimum) continue;
    const category = categories[match.index];
    const detail = matchSubcategory(entry, category);
    entry.category = category;
    entry.subcategory = detail ? category.subcategories[detail.index] : null;
    entry.terms = match.terms;
  }
}

/** The first of equal scores wins, so the category order settles ties. */
function best(index: Bm25, tokens: readonly string[], count: number) {
  let winner: { index: number; score: number; terms: string[] } | null = null;
  for (let candidate = 0; candidate < count; candidate += 1) {
    const match = index.match(tokens, candidate);
    if (match.score > (winner?.score ?? 0)) winner = { index: candidate, ...match };
  }
  return winner;
}

/** An unmatched blurb joins the category of the most similar placed blurb. */
function followNeighbors(entries: readonly Entry[], similarity: Similarity): void {
  const placed = entries.flatMap((entry, index) => (entry.category ? [index] : []));
  for (const [index, entry] of entries.entries()) {
    if (entry.category) continue;
    let nearest = -1;
    let score = NEIGHBOR_SHARE;
    for (const other of placed) {
      const share = similarity.share(index, other);
      if (share > score) {
        nearest = other;
        score = share;
      }
    }
    if (nearest < 0) continue;
    entry.category = entries[nearest].category;
    entry.subcategory = entries[nearest].subcategory;
    entry.terms = similarity.terms(index, nearest);
  }
}

function groupEntries(
  entries: readonly Entry[],
  categories: readonly Category[],
  similarity: Similarity,
): Entry[] {
  const groups = new Map<string, number[]>();
  for (const [index, entry] of entries.entries()) {
    const main = entry.category
      ? categories.indexOf(entry.category)
      : categories.length;
    const sub =
      entry.category && entry.subcategory
        ? entry.category.subcategories.indexOf(entry.subcategory)
        : (entry.category?.subcategories.length ?? 0);
    const key = `${main}:${sub}`;
    groups.set(key, [...(groups.get(key) ?? []), index]);
  }
  return [...groups]
    .map(([key, members]) => ({ order: key.split(":").map(Number), members }))
    .sort(
      (left, right) =>
        left.order[0] - right.order[0] || left.order[1] - right.order[1],
    )
    .flatMap(({ members }) =>
      similarity.chain(members).map((index) => entries[index]),
    );
}

/** BM25 similarity between the blurbs themselves. */
class Similarity {
  private readonly index: Bm25;
  private readonly own: number[];

  constructor(
    private readonly entries: readonly Entry[],
    categories: readonly Category[],
  ) {
    // The category words tell common terms from rare ones when the inbox is short.
    this.index = new Bm25([
      ...entries.map((entry) => entry.tokens),
      ...categories.map((category) => category.tokens),
    ]);
    this.own = entries.map((entry, index) => this.index.match(entry.tokens, index).score);
  }

  /** How much of the blurb's own score the other blurb reaches, from 0 up. */
  share(index: number, other: number): number {
    return this.own[index] > 0
      ? this.index.match(this.entries[index].tokens, other).score / this.own[index]
      : 0;
  }

  terms(index: number, other: number): string[] {
    return this.index.match(this.entries[index].tokens, other).terms;
  }

  /** Starts at the first blurb and always continues with the most similar one. */
  chain(members: readonly number[]): number[] {
    const [first, ...rest] = members;
    const ordered = [first];
    while (rest.length > 0) {
      const last = ordered[ordered.length - 1];
      let next = 0;
      let score = -1;
      for (const [position, candidate] of rest.entries()) {
        const value = this.share(last, candidate) + this.share(candidate, last);
        if (value > score) {
          next = position;
          score = value;
        }
      }
      ordered.push(...rest.splice(next, 1));
    }
    return ordered;
  }
}

/** Shows words as the user wrote them instead of their stems. */
function displayTerms(entry: Entry): string[] {
  const words = entry.blurb.text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const shown: string[] = [];
  for (const term of entry.terms) {
    if (shown.length === MAX_TERMS) break;
    const word =
      term === CHECKBOX_TOKEN
        ? "checkbox"
        : words.find((candidate) => tokenize(candidate).includes(term));
    if (word && word.length <= 80) shown.push(word.toLowerCase());
  }
  return shown;
}
