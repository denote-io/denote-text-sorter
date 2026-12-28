import { describe, expect, it } from "vitest";
import { captureTexts, formatInbox, parseInbox } from "../src/inbox";
import { noteNameFor } from "../src/plugin";
import { parseSettings } from "../src/settings";
import { startSorter } from "./fakeHost";

const texts = (source: string) => parseInbox(source).blurbs.map(({ text }) => text);

describe("inbox note", () => {
  it("adds the separator between dumped texts", async () => {
    const sorter = await startSorter();
    await sorter.sort({ type: "capture", text: "  \nFirst\n\n" });
    expect(sorter.source()).toBe("First\n");
    await sorter.sort({ type: "capture", text: "Second\nline" });
    expect(sorter.source()).toBe("First\n\n---\n\nSecond\nline\n");
  });

  it("splits hand-written notes, also without blank lines around the separator", () => {
    expect(texts("One\n---\nTwo\n\n***\n\n---\n\nThree")).toEqual(["One", "Two", "Three"]);
  });

  it("keeps frontmatter and Windows line endings", async () => {
    const sorter = await startSorter({}, { source: "---\r\ntags: [inbox]\r\n---\r\n\r\nOne\r\n" });
    await sorter.sort({ type: "capture", text: "Two" });
    expect(sorter.source()).toBe("---\r\ntags: [inbox]\r\n---\r\n\r\nOne\r\n\r\n---\r\n\r\nTwo\r\n");
  });

  it("does not take a leading separator for frontmatter", () => {
    expect(texts("---\n\nCall Sam\n\n---\n\nTwo")).toEqual(["Call Sam", "Two"]);
    expect(captureTexts("---\nnote: a\n---\nb")).toEqual(["note: a", "b"]);
  });

  it("leaves separators inside code alone and closes an open fence", () => {
    expect(texts("```\na\n---\nb\n```\n\n---\n\nc")).toEqual(["```\na\n---\nb\n```", "c"]);
    const [open] = captureTexts("```js\nlet a;");
    expect(texts(formatInbox("", [open, "next"]))).toEqual(["```js\nlet a;\n```", "next"]);
  });

  it("gives equal texts different IDs", () => {
    const [first, second] = parseInbox("Same\n\n---\n\nSame").blurbs;
    expect(first.id).not.toBe(second.id);
  });

  it("removes one text and rewrites the note in sorted order on request", async () => {
    const sorter = await startSorter({}, { source: "Client meeting agenda\n\n---\n\nPay the invoice\n\n---\n\nBuy milk" });
    const { blurbs } = await sorter.sort({ type: "arrange" });
    expect(sorter.source()).toBe("Buy milk\n\n---\n\nPay the invoice\n\n---\n\nClient meeting agenda\n");
    await sorter.sort({ type: "remove", blurbId: blurbs[1].id });
    expect(texts(sorter.source())).toEqual(["Buy milk", "Client meeting agenda"]);
  });
});

it("refuses to grow past the text limit and leaves the note alone", async () => {
  const source = Array.from({ length: 1_000 }, (_, index) => `Text ${index}`).join("\n\n---\n\n");
  const sorter = await startSorter({}, { source });
  await expect(sorter.sort({ type: "capture", text: "One more" })).rejects.toThrow("up to 1000 texts");
  expect(sorter.source()).toBe(source);
});

describe("settings and names", () => {
  it("keeps the inbox inside the vault and Markdown", () => {
    expect(parseSettings({ inboxNote: " /Notes\\Dump " }).inboxNote).toBe("Notes/Dump.md");
    expect(() => parseSettings({ inboxNote: "../Dump.md" })).toThrow("inside the vault");
  });

  it("falls back for empty or unknown values", () => {
    const settings = parseSettings({ categories: " , ", categorySource: "other" });
    expect(settings.categories).toContain("Finance");
    expect(settings.categorySource).toBe("list");
  });

  it("makes file names that every platform accepts", () => {
    expect(noteNameFor("- [ ] Pay: rent / gas?\nmore")).toBe("Pay rent gas more");
    expect(noteNameFor("CON")).toBe("Sorted text");
    expect(noteNameFor("???")).toBe("Sorted text");
  });
});
