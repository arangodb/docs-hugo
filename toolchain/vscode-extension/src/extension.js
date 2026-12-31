'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');
const { Site } = require('./lib/site');
const { OpenapiService } = require('./lib/openapi');
const { completeShortcode, findComments, shortcodeAt } = require('./lib/shortcodes');
const { registerTree } = require('./tree');

/** The Hugo site of the workspace, whether the repository or the `site` folder is open */
function findSiteFolder() {
  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    if (folder.uri.scheme !== 'file') continue;
    for (const candidate of [path.join(folder.uri.fsPath, 'site'), folder.uri.fsPath]) {
      if (fs.existsSync(path.join(candidate, 'themes', 'arangodb-docs-theme'))) return candidate;
    }
  }
  return null;
}

function activate(context) {
  const root = findSiteFolder();
  if (!root) return;
  vscode.commands.executeCommand('setContext', 'arangoDocs.active', true);

  const site = new Site(root);
  const openapi = new OpenapiService(site);
  // The pages, not other Markdown files of the workspace like the README
  const pages = { language: 'markdown', scheme: 'file', pattern: new vscode.RelativePattern(vscode.Uri.file(site.content), '**') };

  registerTree(context, site.content);
  registerShortcodes(context, pages, site, openapi);
  registerOpenapi(context, pages, openapi);
  registerCommentDimming(context, pages);
}

function registerShortcodes(context, pages, site, openapi) {
  const kinds = {
    shortcode: vscode.CompletionItemKind.Function,
    parameter: vscode.CompletionItemKind.Property,
    value: vscode.CompletionItemKind.Value,
  };

  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(pages, {
      provideCompletionItems(document, position) {
        const text = document.getText();
        const offset = document.offsetAt(position);
        const items = completeShortcode({
          before: text.slice(0, offset),
          after: document.lineAt(position).text.slice(position.character),
          escaped: openapi.isInBlock(text, position.line),
          file: document.uri.fsPath,
          site,
        });
        const list = items.map((item) => {
          const result = new vscode.CompletionItem(item.label, kinds[item.kind]);
          result.insertText = item.isSnippet ? new vscode.SnippetString(item.insertText) : item.insertText;
          result.filterText = item.filterText;
          result.sortText = item.sortText;
          if (item.documentation) result.documentation = new vscode.MarkdownString(item.documentation);
          result.range = new vscode.Range(
            position.translate(0, -item.replaceBefore),
            position.translate(0, item.replaceAfter));
          if (item.retrigger) result.command = { command: 'editor.action.triggerSuggest', title: '' };
          return result;
        });
        // Request the items again for every character. The first request can be
        // from before VS Code inserts the closing brackets that need to be replaced.
        return new vscode.CompletionList(list, true);
      },
    }, '<', '%', '/', ' ', '"', '*'),

    vscode.languages.registerHoverProvider(pages, {
      provideHover(document, position) {
        const found = shortcodeAt(document.lineAt(position).text, position.character, site);
        if (!found) return null;
        const markdown = new vscode.MarkdownString(`**${found.name}** shortcode\n\n${found.documentation}\n\n`);
        markdown.appendMarkdown(`[Show template](${vscode.Uri.file(found.file)})`);
        return new vscode.Hover(markdown, new vscode.Range(position.line, found.start, position.line, found.end));
      },
    })
  );
}

const toRange = ({ start, end }) => new vscode.Range(start.line, start.character, end.line, end.character);

function registerOpenapi(context, pages, openapi) {
  const diagnostics = vscode.languages.createDiagnosticCollection('arango-docs-openapi');
  const timers = new Map();

  const isEnabled = () => vscode.workspace.getConfiguration('arangoDocs').get('openapi.validate');
  const validate = async (document) => {
    if (document.isClosed) return;
    const { version } = document;
    const found = isEnabled() ? await openapi.validate(document.getText()) : [];
    if (document.isClosed || document.version !== version) return;
    diagnostics.set(document.uri, found.map((problem) => {
      // The severities of the language server protocol start at 1
      const result = new vscode.Diagnostic(toRange(problem.range), problem.message, problem.severity - 1);
      result.source = 'openapi';
      return result;
    }));
  };
  const validateSoon = (document, delay = 500) => {
    if (!vscode.languages.match(pages, document)) return;
    const key = document.uri.toString();
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => {
      timers.delete(key);
      validate(document);
    }, delay));
  };
  // VS Code doesn't request suggestions for letters depending on the settings for
  // Markdown and strings, and ignores letters as trigger characters. Therefore,
  // request them when starting to type a key, unless there is nothing to suggest.
  const suggestKeys = async ({ document, contentChanges }) => {
    const [change] = contentChanges;
    if (contentChanges.length !== 1 || change.rangeLength || !/^[a-z]$/i.test(change.text)) return;
    if (vscode.window.activeTextEditor?.document !== document || !vscode.languages.match(pages, document)) return;
    const position = change.range.start.translate(0, 1);
    if (!/^\s*(?:- +)?[a-z]$/i.test(document.lineAt(position).text.slice(0, position.character))) return;
    const { version } = document;
    const items = await openapi.complete(document.getText(), position);
    if (items.length && document.version === version) vscode.commands.executeCommand('editor.action.triggerSuggest');
  };
  const validateAll = () => vscode.workspace.textDocuments.forEach((document) => validateSoon(document, 0));

  context.subscriptions.push(
    diagnostics,
    { dispose: () => timers.forEach((timer) => clearTimeout(timer)) },
    vscode.workspace.onDidOpenTextDocument((document) => validateSoon(document, 0)),
    vscode.workspace.onDidChangeTextDocument(({ document }) => validateSoon(document)),
    vscode.workspace.onDidChangeTextDocument(suggestKeys),
    vscode.workspace.onDidCloseTextDocument((document) => diagnostics.delete(document.uri)),
    vscode.workspace.onDidChangeConfiguration((event) => event.affectsConfiguration('arangoDocs.openapi') && validateAll()),

    vscode.languages.registerCompletionItemProvider(pages, {
      async provideCompletionItems(document, position) {
        const items = await openapi.complete(document.getText(), position);
        return items.map((item) => {
          const result = new vscode.CompletionItem(item.label, item.kind === undefined ? undefined : item.kind - 1);
          const { newText, range } = item.textEdit;
          result.insertText = item.insertTextFormat === 2 ? new vscode.SnippetString(newText) : newText;
          result.range = toRange(range);
          result.detail = item.detail;
          result.filterText = item.filterText;
          result.sortText = item.sortText;
          const documentation = item.documentation?.value ?? item.documentation;
          if (documentation) result.documentation = new vscode.MarkdownString(documentation);
          return result;
        });
      },
    }, ' ', ':', '-', '/'),

    vscode.languages.registerHoverProvider(pages, {
      async provideHover(document, position) {
        const hover = await openapi.hover(document.getText(), position);
        return hover && new vscode.Hover(new vscode.MarkdownString(hover.markdown), hover.range && toRange(hover.range));
      },
    })
  );
  validateAll();
}

/** Dims `comment` shortcodes with everything in them, including the syntax highlighting */
function registerCommentDimming(context, pages) {
  const decoration = vscode.window.createTextEditorDecorationType({ opacity: '0.45' });
  const update = (editor) => {
    const { document } = editor;
    if (!vscode.languages.match(pages, document)) return;
    editor.setDecorations(decoration, findComments(document.getText()).map(([start, end]) =>
      new vscode.Range(document.positionAt(start), document.positionAt(end))));
  };
  context.subscriptions.push(
    decoration,
    vscode.window.onDidChangeVisibleTextEditors((editors) => editors.forEach(update)),
    vscode.workspace.onDidChangeTextDocument(({ document }) =>
      vscode.window.visibleTextEditors.filter((editor) => editor.document === document).forEach(update))
  );
  vscode.window.visibleTextEditors.forEach(update);
}

module.exports = { activate };
