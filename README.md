# Text Sorter

Dump text into one note and have it sorted by topic. Text Sorter separates the
texts, labels each with a category and sub-category, and groups similar ones,
using BM25 and no AI model. Categories come from a list, or from the folders and
notes of the vault.

This is an optional [Denote](https://github.com/denote-io/denote) plugin. Its
user guide is [guide.md](guide.md); Denote shows the same guide in
**Settings → Plugins**.

## Status

The plugin needs the `text-sorter` capability of plugin SDK 0.5.0 and a Denote
version that supports it. Neither is released yet. Until then:

- `package.json` pins the latest released SDK. Link an SDK checkout that has the
  capability, as described below.
- `compatibility.minimumDenoteVersion` names the latest published Denote release,
  because development builds report that version. Raise it to the first release
  with the capability before publishing the plugin.

## Development

Use the Node.js version in `.node-version`.

```bash
npm ci
npm install --no-save --ignore-scripts ../denote-plugin-sdk   # until SDK 0.5.0 is released
npm run typecheck
npm test
npm run check     # manifest, guide, and import boundaries
npm run package   # build, verify, and write .plugin-artifacts/denote.text-sorter-<version>.tgz
```

`npm run dev` rebuilds `.plugin-dev/denote.text-sorter.tgz` on every change. Load
it in Denote Development from **Settings → Plugins → Load local plugin archive**.
Disable the local plugin before loading rebuilt bytes with the same ID.

## How it works

Denote draws the panel, writes the notes, and calls the plugin with the inbox
note, the vault's folders and note excerpts, and at most one edit. The plugin
returns the new inbox text and the sorted list.

- `src/inbox.ts` splits the note at separator lines, keeps frontmatter and code
  blocks whole, and derives each text's ID from its content.
- `src/tokens.ts` turns text into words: no accents, stop words, or plural and
  verb endings.
- `src/bm25.ts` is Okapi BM25 with `k1 = 1.2` and `b = 0.75`.
- `src/builtins.ts` holds the words of the built-in categories.
- `src/categories.ts` builds the categories from the list and the vault.
- `src/sorter.ts` assigns and groups the texts.
- `src/assignments.ts` stores the categories the user picked.

Every category is one BM25 document made of its words, its notes, and the texts
the user put there. A text is the query. The best category wins when its score
reaches the **Matching** threshold, and a second BM25 pass picks the
sub-category. The same formula between texts places leftovers next to a similar
text and orders each group. There is no randomness, clock, or locale involved.

## Release

Published versions are immutable. To release a change:

1. Bump `version` in both `plugin.json` and `package.json`.
2. Merge to `main` with CI passing.
3. Run the **Release** workflow. It builds, verifies, and publishes
   `denote.text-sorter-<version>.tgz` as the `v<version>` release asset.
4. Add or update the plugin's entry in Denote's catalog to the new release so
   the application offers it.

## License

[MIT](LICENSE).
