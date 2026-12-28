import { isCalendarNotePath } from "@denote/plugin-sdk";

export type CategorySource = "list" | "folders" | "both";
export type SubcategorySource = "list" | "folders" | "notes" | "both" | "none";
export type Strictness = "loose" | "normal" | "strict";

export interface SorterSettings {
  inboxNote: string;
  categorySource: CategorySource;
  categories: string[];
  subcategorySource: SubcategorySource;
  skippedFolders: string[];
  strictness: Strictness;
}

export const DEFAULT_SETTINGS: SorterSettings = {
  inboxNote: "Text inbox.md",
  categorySource: "list",
  categories: ["To-do lists", "Finance", "Home", "Life", "Work"],
  subcategorySource: "list",
  skippedFolders: ["templates", "attachments"],
  strictness: "normal",
};

const MAX_CATEGORIES = 64;

export function parseSettings(values: Record<string, unknown>): SorterSettings {
  const entered =
    typeof values.inboxNote === "string" ? normalizePath(values.inboxNote) : "";
  const inbox = entered || DEFAULT_SETTINGS.inboxNote;
  const inboxNote = /\.(?:md|markdown)$/i.test(inbox) ? inbox : `${inbox}.md`;
  if (!isCalendarNotePath(inboxNote)) {
    throw new Error(
      `Inbox note must be a Markdown note inside the vault, such as ${DEFAULT_SETTINGS.inboxNote}.`,
    );
  }
  const categories = list(values.categories, DEFAULT_SETTINGS.categories);
  if (categories.length > MAX_CATEGORIES) {
    throw new Error(`Category list can name up to ${MAX_CATEGORIES} categories.`);
  }
  if (categories.some((name) => name.length > 100)) {
    throw new Error("Category names can have up to 100 characters.");
  }
  return {
    inboxNote,
    categorySource: option(values.categorySource, ["list", "folders", "both"], "list"),
    categories,
    subcategorySource: option(
      values.subcategorySource,
      ["list", "folders", "notes", "both", "none"],
      "list",
    ),
    skippedFolders: list(
      values.skippedFolders,
      typeof values.skippedFolders === "string" ? [] : DEFAULT_SETTINGS.skippedFolders,
    ).map((path) => normalizePath(path).toLowerCase()),
    strictness: option(values.strictness, ["loose", "normal", "strict"], "normal"),
  };
}

function option<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.find((candidate) => candidate === value) ?? fallback;
}

function list(value: unknown, fallback: readonly string[]): string[] {
  const names = new Map<string, string>();
  for (const part of typeof value === "string" ? value.split(/[,\n]/) : []) {
    const name = part.replace(/\p{C}/gu, "").trim();
    const key = name.toLowerCase();
    if (name !== "" && !names.has(key)) names.set(key, name);
  }
  return names.size > 0 ? [...names.values()] : [...fallback];
}

function normalizePath(value: string): string {
  return value
    .trim()
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment !== "" && segment !== ".")
    .join("/");
}
