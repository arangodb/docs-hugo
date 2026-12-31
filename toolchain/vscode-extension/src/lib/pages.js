'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { parse } = require('yaml');

const SECTION_FILE = '_index.md';

/** Parses the front matter of a page. Returns an empty object if it is missing or invalid. */
function parseFrontMatter(text) {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!match) return {};
  try {
    const data = parse(match[1], { logLevel: 'error' });
    return data && typeof data === 'object' ? data : {};
  } catch {
    // Temporarily invalid while editing. Preserve the position in the tree.
    const weight = /^weight:\s*(-?\d+)/m.exec(match[1]);
    return weight ? { weight: Number(weight[1]) } : {};
  }
}

async function readFrontMatter(file) {
  try {
    return parseFrontMatter(await fs.readFile(file, 'utf8'));
  } catch {
    return {};
  }
}

/**
 * Lists a folder in the order of the navigation: the page of the section
 * itself, then its pages and subsections by weight, then everything that isn't
 * a page (like image folders).
 *
 * @returns {Promise<Entry[]>}
 * @typedef {{path: string, name: string, isDirectory: boolean, isPage: boolean,
 *   weight: number, title: string, menuTitle: string, group?: string, draft: boolean}} Entry
 */
async function listFolder(folder) {
  const dirents = await fs.readdir(folder, { withFileTypes: true });
  const entries = await Promise.all(
    dirents
      .filter((dirent) => dirent.name !== '.DS_Store')
      .map(async (dirent) => {
        const file = path.join(folder, dirent.name);
        const isDirectory = dirent.isDirectory();
        const source = isDirectory ? path.join(file, SECTION_FILE) : file;
        const isPage = source.endsWith('.md') && (!isDirectory || (await exists(source)));
        const data = isPage ? await readFrontMatter(source) : {};
        return {
          path: file,
          name: dirent.name,
          isDirectory,
          isPage,
          weight: Number(data.weight) || 0,
          title: String(data.title ?? ''),
          menuTitle: String(data.menuTitle ?? data.title ?? ''),
          group: data.group === undefined ? undefined : String(data.group),
          draft: data.draft === true,
        };
      })
  );
  return entries.sort(compareEntries);
}

async function exists(file) {
  return fs.access(file).then(() => true, () => false);
}

function rank(entry) {
  if (!entry.isDirectory && entry.name === SECTION_FILE) return 0;
  return entry.isPage ? 1 : 2;
}

/** Hugo's default order: by weight with unweighted pages last, then by title */
function compareEntries(a, b) {
  const byRank = rank(a) - rank(b);
  if (byRank) return byRank;
  if (rank(a) === 1) {
    const byWeight = (a.weight || Infinity) - (b.weight || Infinity);
    if (byWeight) return byWeight; // NaN if both are unweighted
    const byTitle = a.title.localeCompare(b.title, 'en');
    if (byTitle) return byTitle;
  }
  return a.name.localeCompare(b.name, 'en', { numeric: true });
}

module.exports = { SECTION_FILE, compareEntries, listFolder, parseFrontMatter, readFrontMatter };
