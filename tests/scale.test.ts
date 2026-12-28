import { expect, it } from "vitest";
import { startSorter } from "./fakeHost";

const TOPICS = ["invoice bank tax", "hotel flight beach", "deploy server bug", "sofa lamp paint", "milk bread eggs"];

it("sorts a full inbox against a large vault within a few seconds", async () => {
  const source = Array.from({ length: 1_000 }, (_, index) => `${TOPICS[index % 5]} item${index} detail${index % 37}`).join("\n\n---\n\n");
  const folders = Array.from({ length: 50 }, (_, index) => `Folder ${index}`);
  const notes = Array.from({ length: 5_000 }, (_, index) => ({
    path: `Folder ${index % 50}/Note ${index}.md`, title: `Note ${index}`, excerpt: `${TOPICS[index % 5]} word${index} `.repeat(8),
  }));
  const sorter = await startSorter({ categorySource: "both", subcategorySource: "notes" }, { source, folders, notes });
  const started = performance.now();
  const { blurbs } = await sorter.sort();
  expect(blurbs).toHaveLength(1_000);
  const elapsed = performance.now() - started;
  expect(elapsed).toBeLessThan(5_000);
});
