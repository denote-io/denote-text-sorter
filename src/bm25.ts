const K1 = 1.2;
const B = 0.75;

export interface Bm25Match {
  score: number;
  /** Matched terms, strongest first. */
  terms: string[];
}

/** Okapi BM25 over a small in-memory collection. */
export class Bm25 {
  private readonly documents: { counts: Map<string, number>; length: number }[];
  private readonly frequency = new Map<string, number>();
  private readonly averageLength: number;

  constructor(documents: readonly (readonly string[])[]) {
    this.documents = documents.map((tokens) => ({
      counts: countTerms(tokens),
      length: tokens.length,
    }));
    for (const { counts } of this.documents) {
      for (const term of counts.keys()) {
        this.frequency.set(term, (this.frequency.get(term) ?? 0) + 1);
      }
    }
    const total = this.documents.reduce((sum, { length }) => sum + length, 0);
    this.averageLength = total / Math.max(1, this.documents.length) || 1;
  }

  /** The weight of a term that occurs in only one document. */
  get distinctWeight(): number {
    return this.weight(1);
  }

  private weight(count: number): number {
    return Math.log(1 + (this.documents.length - count + 0.5) / (count + 0.5));
  }

  match(query: readonly string[], index: number): Bm25Match {
    const { counts, length } = this.documents[index];
    const scored: [string, number][] = [];
    for (const term of new Set(query)) {
      const count = counts.get(term);
      if (!count) continue;
      const norm = K1 * (1 - B + (B * length) / this.averageLength);
      scored.push([term, (this.weight(this.frequency.get(term) ?? 0) * count * (K1 + 1)) / (count + norm)]);
    }
    scored.sort(
      ([leftTerm, left], [rightTerm, right]) =>
        right - left || (leftTerm < rightTerm ? -1 : 1),
    );
    return {
      score: scored.reduce((sum, [, score]) => sum + score, 0),
      terms: scored.map(([term]) => term),
    };
  }
}

function countTerms(tokens: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}
