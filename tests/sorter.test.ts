import { describe, expect, it } from "vitest";
import { startSorter } from "./fakeHost";

const DUMP = [
  "Pay the electricity bill before Friday, invoice 2231",
  "- [ ] call the school\n- [ ] book the car wash",
  "Kitchen tap is leaking again, need a plumber",
  "Flight to Lisbon lands at 9, hotel near the airport",
  "Standup notes: agenda for the client kickoff meeting",
  "Buy milk, eggs and bread",
  "The API deploy failed, check the server log and the database",
  "Move 200 euro to the savings account, monthly budget is tight",
  "Dentist appointment moved to Tuesday",
  "Invoice for the internet subscription is overdue, pay it",
  "Zxqv blorp",
];

const labels = (result: Awaited<ReturnType<Awaited<ReturnType<typeof startSorter>>["sort"]>>) =>
  Object.fromEntries(
    result.blurbs.map(({ text, category, subcategory }) => [
      text.slice(0, 14),
      category && `${category} / ${subcategory}`,
    ]),
  );

describe("built-in categories", () => {
  it("labels everyday text with a category and sub-category", async () => {
    const sorter = await startSorter();
    let result = await sorter.sort();
    for (const text of DUMP) result = await sorter.sort({ type: "capture", text });
    expect(labels(result)).toEqual({
      "- [ ] call the": "To-do lists / Calls and messages",
      "Buy milk, eggs": "To-do lists / Shopping",
      "Pay the electr": "Finance / Bills and invoices",
      "Invoice for th": "Finance / Bills and invoices",
      "Move 200 euro ": "Finance / Budget and savings",
      "Kitchen tap is": "Home / Repairs",
      "Dentist appoin": "Life / Health",
      "Flight to Lisb": "Life / Travel",
      "Standup notes:": "Work / Meetings",
      "The API deploy": "Work / Engineering",
      "Zxqv blorp": null,
    });
  });

  it("puts groups in category order and similar text side by side", async () => {
    const sorter = await startSorter({}, { source: DUMP.join("\n\n---\n\n") });
    const order = (await sorter.sort()).blurbs.map(({ text }) => text.slice(0, 7));
    expect(order.indexOf("Invoice")).toBe(order.indexOf("Pay the") + 1);
    expect(order.indexOf("Buy mil")).toBeLessThan(order.indexOf("Pay the"));
    expect(order.at(-1)).toBe("Zxqv bl");
  });

  it("gives the same result every time", async () => {
    const options = { source: DUMP.join("\n\n---\n\n") };
    const first = await (await startSorter({}, options)).sort();
    const second = await (await startSorter({}, options)).sort();
    expect(second).toEqual(first);
  });

  it("explains a match with the words the user wrote", async () => {
    const sorter = await startSorter({}, { source: "Two Invoices are overdue" });
    expect((await sorter.sort()).blurbs[0].terms.slice().sort()).toEqual(["invoices", "overdue"]);
  });

  it("asks for more evidence when matching is strict", async () => {
    const source = "Something about a hotel";
    const category = async (strictness: string) =>
      (await (await startSorter({ strictness }, { source })).sort()).blurbs[0].category;
    expect(await category("normal")).toBe("Life");
    expect(await category("strict")).toBeNull();
  });

  it("places unknown words next to a similar text that has a category", async () => {
    const sorter = await startSorter({}, {
      source: "Zanzibar flight and hotel\n\n---\n\nZanzibar spice",
    });
    const spice = (await sorter.sort()).blurbs.find(({ text }) => text === "Zanzibar spice");
    expect(spice).toMatchObject({ category: "Life", subcategory: "Travel", terms: ["zanzibar"] });
  });
});

describe("chosen categories", () => {
  it("keeps the choice, learns from it, and can go back to automatic", async () => {
    const sorter = await startSorter({ categories: "Finance, Sailing" }, {
      source: "Trim the jib and the spinnaker\n\n---\n\nSpinnaker halyard is worn",
    });
    const before = await sorter.sort();
    expect(before.blurbs.map(({ category }) => category)).toEqual([null, null]);
    const { id } = before.blurbs[0];
    const after = await sorter.sort({
      type: "assign", blurbId: id, category: "Sailing", subcategory: null,
    });
    expect(after.blurbs.map(({ category, assigned }) => [category, assigned])).toEqual([
      ["Sailing", true],
      ["Sailing", false],
    ]);
    const restarted = await startSorter({ categories: "Finance, Sailing" }, { source: sorter.source() }, sorter.stored);
    expect((await restarted.sort()).blurbs[0]).toMatchObject({ category: "Sailing", assigned: true });
    const reset = await sorter.sort({ type: "assign", blurbId: id, category: null, subcategory: null });
    expect(reset.blurbs.every(({ category }) => category === null)).toBe(true);
  });

  it("rejects an edit for text that is gone", async () => {
    const sorter = await startSorter({}, { source: "Buy milk" });
    await expect(sorter.sort({ type: "remove", blurbId: "gone" })).rejects.toThrow("Try again");
  });
});

const VAULT = {
  folders: ["Finance", "Finance/Taxes", "Garden", "Garden/Roses", "templates", ".hidden"],
  notes: [
    { path: "Finance/Taxes/2026.md", title: "2026", excerpt: "vat declaration accountant" },
    { path: "Finance/Rent.md", title: "Rent", excerpt: "landlord transfer every month" },
    { path: "Garden/Roses/Pruning.md", title: "Pruning", excerpt: "cut the rose stems in winter" },
    { path: "Garden/Tomatoes.md", title: "Tomatoes", excerpt: "seedlings and fertilizer" },
    { path: "templates/Rose.md", title: "Rose", excerpt: "rose rose rose" },
  ],
};

describe("vault categories", () => {
  it("uses folders and subfolders, and proposes a new note there", async () => {
    const sorter = await startSorter(
      { categorySource: "folders", subcategorySource: "folders", skippedFolders: "templates" },
      { ...VAULT, source: "Rose stems: cut them low\n\n---\n\nAsk the accountant about the VAT declaration" },
    );
    const result = await sorter.sort();
    expect(result.categories).toEqual([
      { name: "Finance", subcategories: ["Taxes"] },
      { name: "Garden", subcategories: ["Roses"] },
    ]);
    expect(result.blurbs.map(({ category, subcategory, target }) => [category, subcategory, target])).toEqual([
      ["Finance", "Taxes", { path: "Finance/Taxes/Ask the accountant about the VAT declaration.md", create: true }],
      ["Garden", "Roses", { path: "Garden/Roses/Rose stems cut them low.md", create: true }],
    ]);
  });

  it("uses existing notes as sub-categories and targets them", async () => {
    const sorter = await startSorter(
      { categorySource: "folders", subcategorySource: "notes" },
      { ...VAULT, source: "Tomatoes need fertilizer" },
    );
    const result = await sorter.sort();
    expect(result.categories[1].subcategories).toEqual(["Roses/Pruning", "Tomatoes"]);
    expect(result.blurbs[0]).toMatchObject({
      category: "Garden", subcategory: "Tomatoes",
      target: { path: "Garden/Tomatoes.md", create: false },
    });
  });

  it("offers subfolders and direct notes together", async () => {
    const sorter = await startSorter({ categorySource: "folders", subcategorySource: "both" }, VAULT);
    expect((await sorter.sort()).categories).toEqual([
      { name: "Finance", subcategories: ["Taxes", "Rent"] },
      { name: "Garden", subcategories: ["Roses", "Tomatoes"] },
    ]);
  });

  it("merges the category list with folders of the same name", async () => {
    const sorter = await startSorter({ categorySource: "both", categories: "finance, Work" }, VAULT);
    const result = await sorter.sort({ type: "capture", text: "Ask about the tax refund" });
    expect(result.categories.map(({ name }) => name)).toEqual(["finance", "Work", "Garden"]);
    expect(result.blurbs[0].target).toEqual({
      path: "Finance/Taxes/Ask about the tax refund.md", create: true,
    });
  });

  it("does not send an errand to a folder over one everyday word", async () => {
    const sorter = await startSorter({ categorySource: "folders", subcategorySource: "both" }, {
      ...VAULT, source: "- [ ] pick up the parcel\n- [ ] return library books",
    });
    expect((await sorter.sort()).blurbs[0].category).toBeNull();
  });

  it("never overwrites a note that has the same name", async () => {
    const sorter = await startSorter({ subcategorySource: "none", categories: "Finance" }, {
      folders: ["Finance"],
      notes: [{ path: "Finance/pay invoice.md", title: "x", excerpt: "" }],
      source: "Pay invoice",
    });
    expect((await sorter.sort()).blurbs[0].target).toEqual({ path: "Finance/Pay invoice 2.md", create: true });
  });

  it("says so when the vault has no usable folder", async () => {
    const sorter = await startSorter({ categorySource: "folders" }, { source: "Buy milk" });
    const result = await sorter.sort();
    expect(result.blurbs[0].category).toBeNull();
    expect(result.notices).toHaveLength(1);
  });
});
