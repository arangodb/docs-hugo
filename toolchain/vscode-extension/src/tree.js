'use strict';

const path = require('node:path');
const vscode = require('vscode');
const { SECTION_FILE, listFolder } = require('./lib/pages');

const VIEW = 'arangoDocs.pages';

/** File tree of the content folder in the order of the navigation */
class PageTree {
  constructor(contentFolder) {
    this.contentFolder = contentFolder;
    this.changed = new vscode.EventEmitter();
    this.onDidChangeTreeData = this.changed.event;
  }

  refresh() {
    this.changed.fire(undefined);
  }

  async getChildren(entry) {
    return listFolder(entry?.path ?? this.contentFolder).catch(() => []);
  }

  async getParent(entry) {
    const folder = path.dirname(entry.path);
    return folder === this.contentFolder ? undefined : this.find(folder);
  }

  /** The entry for a file or folder, or undefined if it isn't in the content folder */
  async find(file) {
    const relative = path.relative(this.contentFolder, file);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return undefined;
    return (await listFolder(path.dirname(file)).catch(() => [])).find((entry) => entry.path === file);
  }

  getTreeItem(entry) {
    const uri = vscode.Uri.file(entry.path);
    const useTitle = vscode.workspace.getConfiguration('arangoDocs').get('tree.label') === 'menuTitle' && entry.menuTitle;
    const item = new vscode.TreeItem(
      useTitle ? entry.menuTitle : entry.name,
      entry.isDirectory ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None
    );
    item.id = entry.path;
    item.resourceUri = uri; // For the icon and the Git decorations
    if (entry.isPage) {
      const isSectionFile = !entry.isDirectory && entry.name === SECTION_FILE;
      item.description = [
        // The weight of a section applies to the folder
        isSectionFile ? '' : String(entry.weight || 'no weight'),
        useTitle ? entry.name : entry.menuTitle,
        entry.draft ? 'draft' : '',
      ].filter(Boolean).join(' · ');
      item.tooltip = [
        entry.title,
        `Weight: ${entry.weight || 'none'}`,
        entry.group && `Group: ${entry.group}`,
        vscode.workspace.asRelativePath(uri),
      ].filter(Boolean).join('\n');
    }
    if (!entry.isDirectory) {
      item.command = { command: 'vscode.open', title: 'Open', arguments: [uri] };
    }
    return item;
  }
}

/** @param {string} contentFolder */
function registerTree(context, contentFolder) {
  const tree = new PageTree(contentFolder);
  const view = vscode.window.createTreeView(VIEW, { treeDataProvider: tree, showCollapseAll: true });

  const reveal = async () => {
    const uri = vscode.window.activeTextEditor?.document.uri;
    if (!view.visible || uri?.scheme !== 'file' || !vscode.workspace.getConfiguration('explorer').get('autoReveal')) return;
    const entry = await tree.find(uri.fsPath);
    // Fails if the tree is refreshed at the same time
    if (entry) await view.reveal(entry, { select: true, focus: false }).then(undefined, () => {});
  };

  let timer;
  const refreshSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => tree.refresh(), 300);
  };
  const watcher = vscode.workspace.createFileSystemWatcher(
    new vscode.RelativePattern(vscode.Uri.file(contentFolder), '**'));
  const setLabel = (value) =>
    vscode.workspace.getConfiguration('arangoDocs').update('tree.label', value, vscode.ConfigurationTarget.Global);

  context.subscriptions.push(
    view,
    watcher,
    { dispose: () => clearTimeout(timer) },
    watcher.onDidCreate(refreshSoon),
    watcher.onDidDelete(refreshSoon),
    watcher.onDidChange((uri) => uri.path.endsWith('.md') && refreshSoon()),
    view.onDidChangeVisibility(reveal),
    vscode.window.onDidChangeActiveTextEditor(reveal),
    vscode.workspace.onDidChangeConfiguration((event) => event.affectsConfiguration('arangoDocs.tree') && tree.refresh()),
    vscode.commands.registerCommand('arangoDocs.refresh', () => tree.refresh()),
    vscode.commands.registerCommand('arangoDocs.showTitles', () => setLabel('menuTitle')),
    vscode.commands.registerCommand('arangoDocs.showFileNames', () => setLabel('fileName')),
    vscode.commands.registerCommand('arangoDocs.revealInExplorer', (entry) =>
      vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(entry.path)))
  );
  reveal();
}

module.exports = { registerTree };
