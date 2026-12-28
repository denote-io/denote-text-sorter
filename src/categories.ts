import type { PluginTextSorterNote } from "@denote/plugin-sdk";
import { findBuiltin } from "./builtins";
import type { SorterSettings } from "./settings";
import { tokenize } from "./tokens";

export interface Destination {
  /** Append to this note. */
  note?: string;
  /** Create a note in this folder. */
  folder?: string;
}

export interface Subcategory {
  name: string;
  tokens: string[];
  destination: Destination | null;
}

export interface Category {
  name: string;
  tokens: string[];
  destination: Destination | null;
  subcategories: Subcategory[];
}

const MAX_CATEGORIES = 256;
const MAX_SUBCATEGORIES = 256;
/** A name says more about a topic than one word of its text. */
const NAME_WEIGHT = 3;

/** Combines the category list with the vault, in a stable order. */
export function buildCategories(
  settings: SorterSettings,
  notes: readonly PluginTextSorterNote[],
  folders: readonly string[],
): Category[] {
  const vault = new Vault(settings, notes, folders);
  const names = new Map<string, string>();
  const add = (name: string) => {
    const key = (findBuiltin(name)?.name ?? name).toLowerCase();
    if (!names.has(key)) names.set(key, name);
  };
  if (settings.categorySource !== "folders") settings.categories.forEach(add);
  if (settings.categorySource !== "list") vault.topFolders.forEach(add);
  return [...names.values()]
    .slice(0, MAX_CATEGORIES)
    .map((name) => buildCategory(name, settings, vault));
}

function buildCategory(name: string, settings: SorterSettings, vault: Vault): Category {
  const builtin = findBuiltin(name);
  const folder = vault.topFolders.find(
    (candidate) =>
      candidate.toLowerCase() === name.toLowerCase() ||
      (builtin !== undefined && findBuiltin(candidate) === builtin),
  );
  const destination = folder === undefined ? null : { folder };
  const subcategories: Subcategory[] = [];
  const source = settings.subcategorySource;
  if (source === "list" && builtin) {
    for (const [title, words] of Object.entries(builtin.subcategories)) {
      const match = folder === undefined ? undefined : vault.child(folder, title);
      subcategories.push({
        name: title,
        tokens: [...nameTokens(title), ...tokenizeWords(words)],
        destination: match ?? destination,
      });
    }
  }
  if (folder !== undefined && (source === "folders" || source === "both")) {
    for (const path of vault.subfolders(folder)) {
      const title = baseName(path);
      subcategories.push({
        name: title,
        tokens: [...nameTokens(title), ...vault.tokensUnder(path)],
        destination: { folder: path },
      });
    }
  }
  if (folder !== undefined && (source === "notes" || source === "both")) {
    for (const note of vault.notesIn(folder, source === "notes")) {
      const title = noteName(note.path.slice(folder.length + 1));
      if (subcategories.some((entry) => sameName(entry.name, title))) continue;
      subcategories.push({
        name: title,
        tokens: vault.noteTokens(note),
        destination: { note: note.path },
      });
    }
  }
  const vocabulary = builtin
    ? [builtin.words, ...Object.values(builtin.subcategories)].flatMap(tokenizeWords)
    : [];
  return {
    name,
    tokens: [
      ...nameTokens(name),
      ...vocabulary,
      ...(folder === undefined ? [] : vault.tokensUnder(folder)),
    ],
    destination,
    subcategories: subcategories.slice(0, MAX_SUBCATEGORIES),
  };
}

class Vault {
  readonly topFolders: string[];
  private readonly folders: string[];
  private readonly notes: PluginTextSorterNote[];
  private readonly tokens = new Map<PluginTextSorterNote, string[]>();

  constructor(
    settings: SorterSettings,
    notes: readonly PluginTextSorterNote[],
    folders: readonly string[],
  ) {
    const skipped = (path: string) => {
      const key = path.toLowerCase();
      return (
        path.split("/").some((segment) => segment.startsWith(".")) ||
        settings.skippedFolders.some(
          (folder) => key === folder || key.startsWith(`${folder}/`),
        )
      );
    };
    this.folders = folders.filter((path) => !skipped(path)).sort(compare);
    this.topFolders = this.folders.filter((path) => !path.includes("/"));
    this.notes = notes
      .filter((note) => note.path !== settings.inboxNote && !skipped(note.path))
      .sort((left, right) => compare(left.path, right.path));
  }

  subfolders(folder: string): string[] {
    return this.folders.filter((path) => parentPath(path) === folder);
  }

  notesIn(folder: string, nested: boolean): PluginTextSorterNote[] {
    return this.notes.filter((note) =>
      nested
        ? note.path.startsWith(`${folder}/`)
        : parentPath(note.path) === folder,
    );
  }

  /** A subfolder or note with this name, so a built-in sub-category can use it. */
  child(folder: string, title: string): Destination | undefined {
    const subfolder = this.subfolders(folder).find((path) =>
      sameName(baseName(path), title),
    );
    if (subfolder !== undefined) return { folder: subfolder };
    const note = this.notesIn(folder, false).find((candidate) =>
      sameName(noteName(baseName(candidate.path)), title),
    );
    return note && { note: note.path };
  }

  tokensUnder(folder: string): string[] {
    return this.notesIn(folder, true).flatMap((note) => this.noteTokens(note));
  }

  noteTokens(note: PluginTextSorterNote): string[] {
    let tokens = this.tokens.get(note);
    if (!tokens) {
      const name = noteName(baseName(note.path));
      tokens = [
        ...nameTokens(name),
        ...(sameName(note.title, name) ? [] : nameTokens(note.title)),
        ...tokenize(note.excerpt),
      ];
      this.tokens.set(note, tokens);
    }
    return tokens;
  }
}

function nameTokens(name: string): string[] {
  const tokens = tokenize(name);
  return Array.from({ length: NAME_WEIGHT }, () => tokens).flat();
}

/** Vocabulary may hold marker tokens that the tokenizer would split. */
function tokenizeWords(words: string): string[] {
  return words
    .split(/\s+/)
    .flatMap((word) => (word.startsWith("[") ? [word] : tokenize(word)));
}

function sameName(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function parentPath(path: string): string {
  return path.split("/").slice(0, -1).join("/");
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function noteName(path: string): string {
  return path.replace(/\.(?:md|markdown)$/i, "");
}

/** Code-unit order, so results do not depend on the system language. */
function compare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
