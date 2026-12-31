# Arango Docs extension for Visual Studio Code

Editing support for the documentation in this repository:

- **Docs by Weight** view in the Explorer: the content folder in the order of the
  website navigation, i.e. sorted by the `weight` in the front matter
- Syntax highlighting for AQL, in `` ```aql `` code blocks and `.aql` files
- Correct highlighting of `` ```js ``, `` ```aql ``, `` ```curl ``, and
  `` ```openapi `` code blocks with front matter (generated examples)
- Highlighting, completion, and descriptions on hover for shortcodes, including
  values like icon names, image paths, tag labels, and RBAC endpoints
- Completion, descriptions on hover, and validation for `` ```openapi `` code blocks
- Dimmed `comment` shortcodes, including everything in them

## Install

You need Node.js 22 or later and VS Code 1.101 or later.

```sh
cd toolchain/vscode-extension
npm ci
npm run package
code --install-extension arango-docs.vsix
```

Then open the repository or the `site` folder in VS Code. Repeat the steps to
update the extension. If it was already installed, run **Developer: Reload Window**
afterwards.

## Usage

**Docs by Weight view**

It is an additional view because VS Code doesn't let extensions change the order
of the built-in file tree. You can collapse the latter, or drag the header of the
view to a different place.

The numbers are the weights. The `_index.md` file of a folder comes first and its
weight is shown at the folder. The button in the view header switches between file
names and menu titles. To create, rename, or delete files, right-click an item and
select **Reveal in Explorer View**. The view follows the active editor unless you
turn off the `explorer.autoReveal` setting.

**Shortcodes**

Type `{{<` or `{{%` for a list of shortcodes. The correct delimiters are inserted
either way. In `openapi` code blocks, the escaped form (`{{</* info */>}}`) is
inserted. Type `{{< /` to close the innermost open shortcode. Suggestions for
parameters and values show up after a space or quote.

**OpenAPI**

Suggestions show up when you start typing a key and after a colon. Press
<kbd>Ctrl</kbd>+<kbd>Space</kbd> to request them anywhere else. Problems are
reported for open pages. Set `arangoDocs.openapi.validate` to `false` to turn this
off.

## Development

Open this folder in VS Code, run `npm run build`, and start an
_Extension Development Host_ with `code --extensionDevelopmentPath="$PWD" ../..`.

`npm test` checks the code against all pages of the documentation, so it also fails
if a page uses a shortcode parameter or OpenAPI attribute that the extension doesn't
know, or if it contains a mistake.

- `data/shortcodes.json`: the descriptions, parameters, and snippets of the shortcodes.
  Add new shortcodes here. Otherwise, they are only suggested with the parameters that
  can be derived from the template.
- `src/lib/openapi-schema.js`: the JSON Schema for `openapi` code blocks. The tags, API
  versions, and services come from `site/data/` when using the extension.
- `syntaxes/aql.tmLanguage.json`: the AQL grammar, derived from the
  [lexer of Chroma](https://github.com/alecthomas/chroma/blob/master/lexers/embedded/arangodb_aql.xml)
  that Hugo uses. Add new keywords here.
- `syntaxes/codeblocks.tmLanguage.json`: code blocks with front matter
- `syntaxes/shortcodes.tmLanguage.json`: shortcodes
- `src/lib/`: the logic without dependencies on VS Code
- `src/extension.js` and `src/tree.js`: the integration into VS Code
