# Text Sorter

## Purpose

Dump pieces of text into one note and forget about them. Text Sorter separates
them, gives each one a category and a sub-category, and puts similar texts next
to each other. It compares words with BM25, a ranking formula used by search
engines. It uses no AI model and no network, and the same texts always get the
same result.

## Enablement and permissions

This plugin is disabled by default. Enabling it asks for one permission:

- **Text sorter** adds the Text Sorter panel. Denote gives the plugin the text
  of the inbox note, the names of your folders, and the path, title, and first
  4 KiB of your Markdown notes. Denote itself writes the inbox note and files a
  text into another note, only after you press a button in the panel.

The plugin has no network, clipboard, or process access.

## Usage

### Dump text

Open **Text Sorter** in the activity rail, type or paste in **New text**, and
press **Add** or Command+Enter (Ctrl+Enter on Windows and Linux). Denote adds
the text to the inbox note, `Text inbox.md` by default, with a `---` line
between texts. The first text creates the note.

You can also write in the inbox note yourself. Put a line with `---` between two
texts. A `---` line inside a fenced code block stays part of the text. Dumped
text that contains `---` lines becomes several texts.

### Read the result

The panel lists the texts by category and sub-category. **Matched** shows the
words that decided it. A text that matches nothing stays in **Unsorted**, unless
it is close to a text that has a category; then it joins that one.

Pick another category under a text to correct it. The choice stays with the text
until you edit it, and its words help to sort later texts. **Automatic** takes
the choice back.

**Arrange note** rewrites the inbox note in the order of the panel. It changes
the order of the texts, not their content.

### File texts into the vault

When a category belongs to a folder of your vault, a text shows where it can go:

- **Add to** a note appends the text to that existing note.
- **New note in** a folder creates a note there, named after the first words of the
  text. It never replaces a note.

The text then leaves the inbox. **File all** does this for every text that has a
place. A text without a matching folder or note stays in the inbox.

## Settings

- **Inbox note**: the note that collects your text. Default `Text inbox.md`.
- **Main categories**: the category list, the top-level folders of the vault, or
  both. A folder and a listed category with the same name are one category.
- **Category list**: comma-separated names. To-do lists, Finance, Home, Life, and
  Work come with their own words and sub-categories, in English. Another name
  starts with only its own words and learns from the texts you put there.
- **Sub-categories**: the built-in list, the subfolders or the notes of the
  category's folder, subfolders and notes together, or none.
- **Skipped folders**: folders that are never used as categories.
- **Matching**: how many matching words a text needs. Use **Strict** to leave more
  in Unsorted and **Loose** to leave less.

To sort into the folders and notes you already have, set **Main categories** to
**Vault folders** and **Sub-categories** to **Subfolders and notes**.

## Disable behavior

Disabling removes the panel and the package code. The inbox note and every filed
text stay as they are. The settings and the categories you picked stay until you
choose **Delete saved data** for the plugin.

## Troubleshooting

- **A text is in the wrong category.** Pick the right one under the text. Check
  the matched words: a folder with many notes knows many words.
- **Too much is unsorted.** Set **Matching** to **Loose**, or put a few texts in
  the right category by hand.
- **A category has no sub-categories.** Subfolders and notes come from the
  top-level folder with the category's name. Create that folder, or use the
  built-in list.
- **There is no button to file a text.** Its category has no folder in the vault.
- **A choice is gone.** Editing a text makes it a new text. Pick the category again.
- **The panel says the inbox is too large.** It handles up to 1,000 texts and
  1 MiB. File or remove some texts.
