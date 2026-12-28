import {
  isCalendarNotePath,
  MAX_PLUGIN_TEXT_SORTER_BLURBS,
  type PluginActivationContext,
  type PluginTextSorterRequest,
  type PluginTextSorterResult,
  type PluginTextSorterTarget,
} from "@denote/plugin-sdk";
import { Assignments } from "./assignments";
import { buildCategories, type Destination } from "./categories";
import { captureTexts, formatInbox, lineEndingOf, parseInbox } from "./inbox";
import { parseSettings, type SorterSettings } from "./settings";
import { sortBlurbs } from "./sorter";

export async function activateTextSorter(
  context: PluginActivationContext,
): Promise<void> {
  const { textSorter } = context.capabilities;
  if (!textSorter) {
    throw new Error("Text Sorter needs the Text sorter permission.");
  }
  const settings = parseSettings(await context.settings.getAll());
  const assignments = await Assignments.load(context.storage);
  context.subscriptions.add(
    textSorter.register({
      id: `${context.pluginId}.inbox`,
      title: "Text Sorter",
      notePath: settings.inboxNote,
      sort: (request) => sortInbox(request, settings, assignments),
    }),
  );
}

export async function sortInbox(
  request: PluginTextSorterRequest,
  settings: SorterSettings,
  assignments: Assignments,
): Promise<PluginTextSorterResult> {
  const { edit } = request;
  const categories = buildCategories(settings, request.notes, request.folders);
  const sort = (text: string) => {
    const { blurbs } = parseInbox(text);
    if (blurbs.length > MAX_PLUGIN_TEXT_SORTER_BLURBS) {
      throw new Error(
        `The inbox can hold up to ${MAX_PLUGIN_TEXT_SORTER_BLURBS} texts. File or remove some first.`,
      );
    }
    return sortBlurbs(blurbs, categories, assignments.entries, settings.strictness);
  };
  let source = request.source;
  const inbox = parseInbox(source);
  const rewrite = (texts: readonly string[]) =>
    formatInbox(inbox.frontmatter, texts, lineEndingOf(source));

  if (edit && "blurbId" in edit && !inbox.blurbs.some(({ id }) => id === edit.blurbId)) {
    throw new Error("This text changed or left the inbox. Try again.");
  }
  if (edit?.type === "capture") {
    source = rewrite([
      ...inbox.blurbs.map(({ text }) => text),
      ...captureTexts(edit.text),
    ]);
  } else if (edit?.type === "remove") {
    source = rewrite(
      inbox.blurbs.filter(({ id }) => id !== edit.blurbId).map(({ text }) => text),
    );
  } else if (edit?.type === "assign") {
    const { category, subcategory } = edit;
    await assignments.set(
      edit.blurbId,
      category === null ? null : { category, subcategory },
    );
  } else if (edit?.type === "arrange") {
    source = rewrite(sort(source).map(({ text }) => text));
  }

  const taken = new Set(request.notes.map(({ path }) => path.toLowerCase()));
  return {
    source,
    blurbs: sort(source).map(({ destination, ...blurb }) => ({
      ...blurb,
      target: destination && target(destination, blurb.text, taken),
    })),
    categories: categories.map(({ name, subcategories }) => ({
      name,
      subcategories: subcategories.map((subcategory) => subcategory.name),
    })),
    notices:
      categories.length === 0
        ? ["The vault has no folders to use as categories. Create one, or use the category list in the plugin settings."]
        : [],
  };
}

function target(
  destination: Destination,
  text: string,
  taken: ReadonlySet<string>,
): PluginTextSorterTarget | null {
  if (destination.note !== undefined) {
    return { path: destination.note, create: false };
  }
  const name = noteNameFor(text);
  for (let copy = 1; copy <= 1000; copy += 1) {
    const path = `${destination.folder}/${name}${copy === 1 ? "" : ` ${copy}`}.md`;
    if (!taken.has(path.toLowerCase())) {
      return isCalendarNotePath(path) ? { path, create: true } : null;
    }
  }
  return null;
}

/** A file name from the first words of the text, safe on every platform. */
export function noteNameFor(text: string): string {
  const words = text
    .replace(/[^\p{L}\p{M}\p{N}'’-]+/gu, " ")
    .trim()
    .split(" ")
    .filter((word) => /[\p{L}\p{N}]/u.test(word));
  let name = "";
  for (const word of words.slice(0, 8)) {
    const next = name === "" ? [...word].slice(0, 40).join("") : `${name} ${word}`;
    if (next.length > 60) break;
    name = next;
  }
  const reserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name);
  return name === "" || reserved ? "Sorted text" : name;
}
