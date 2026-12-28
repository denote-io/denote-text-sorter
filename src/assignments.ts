import type { PluginActivationContext } from "@denote/plugin-sdk";
import type { Assignment } from "./sorter";

export const ASSIGNMENTS_KEY = "assignments";
const MAX_ASSIGNMENTS = 2_000;

/** Categories the user picked, by blurb ID. The oldest choices are dropped first. */
export class Assignments {
  private constructor(
    private readonly storage: PluginActivationContext["storage"],
    readonly entries: Map<string, Assignment>,
  ) {}

  static async load(storage: PluginActivationContext["storage"]): Promise<Assignments> {
    const stored = await storage.get<unknown>(ASSIGNMENTS_KEY);
    const entries = new Map<string, Assignment>();
    for (const item of Array.isArray(stored) ? stored : []) {
      if (!Array.isArray(item)) continue;
      const [id, category, subcategory] = item as unknown[];
      if (typeof id === "string" && typeof category === "string") {
        entries.set(id, {
          category,
          subcategory: typeof subcategory === "string" ? subcategory : null,
        });
      }
    }
    return new Assignments(storage, entries);
  }

  async set(id: string, assignment: Assignment | null): Promise<void> {
    const next = new Map(this.entries);
    next.delete(id);
    if (assignment) next.set(id, assignment);
    const kept = [...next].slice(-MAX_ASSIGNMENTS);
    await this.storage.set(
      ASSIGNMENTS_KEY,
      kept.map(([key, value]) => [key, value.category, value.subcategory]),
    );
    this.entries.clear();
    for (const [key, value] of kept) this.entries.set(key, value);
  }
}
