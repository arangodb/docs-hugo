'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { LineCounter, isMap, isScalar, isSeq, parseDocument } = require('yaml');
const { findPageFrontMatter } = require('./blocks');
const { SECTION_FILE, compareEntries, listFolder, readFrontMatter } = require('./pages');

// Google has no fixed limits and cuts titles and descriptions to the available
// width. These are the lengths up to which they are typically shown in full on
// desktop. On mobile, descriptions are often cut off after about 120 characters.
const MAX_TITLE = 60;
const MIN_DESCRIPTION = 50;
const MAX_DESCRIPTION = 160;

const INDEX_CACHE_MS = 30000;

const Severity = { Error: 1, Warning: 2, Information: 3 };

/** The text without Markdown markup, like in the description for search engines */
function plainText(markdown) {
  return markdown
    .trim()
    .split(/(`[^`]*`)/)
    .map((part, n) => n % 2
      ? part.slice(1, -1)
      : part
          .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/\*\*(.+?)\*\*|\*(\S.*?)\*/g, '$1$2')
          .replace(/(?<!\w)_(\S(?:.*?\S)?)_(?!\w)/g, '$1'))
    .join('')
    .replace(/\s+/g, ' ');
}

/** The front matter of a page with the positions of the values. Null if missing or invalid. */
function readPage(text) {
  const block = findPageFrontMatter(text);
  if (!block) return null;
  const lines = new LineCounter();
  const document = parseDocument(block.page.lines.join('\n'), { lineCounter: lines });
  if (document.errors.length || !isMap(document.contents)) return null;

  const rangeOf = (node) => {
    const map = (offset) => {
      const { line, col } = lines.linePos(offset);
      return { line: line - 1 + block.page.startLine, character: col - 1 };
    };
    return { start: map(node.range[0]), end: map(node.range[1]) };
  };
  const values = document.toJS();
  const pairs = new Map(document.contents.items.map((pair) => [String(pair.key), pair]));
  return {
    values,
    startLine: block.page.startLine,
    keyRange: (key) => pairs.has(key) ? rangeOf(pairs.get(key).key) : null,
    /** Range of the value. Only of the key for long text to not underline it entirely. */
    range: (key, index) => {
      const pair = pairs.get(key);
      if (!pair) return null;
      let node = pair.value;
      if (index !== undefined && isSeq(node)) node = node.items[index];
      const isBlock = isScalar(node) && /^BLOCK/.test(node.type);
      return rangeOf(node && !isBlock && key !== 'description' ? node : pair.key);
    },
  };
}

/** Checks of the front matter of pages that depend on the content or other pages */
class FrontMatterChecker {
  /** @param {import('./site').Site} site */
  constructor(site) {
    this.site = site;
    this.indexes = new Map();
  }

  /** The folder whose pages share a product name and version in their titles */
  scopeOf(file) {
    const [product, version] = path.relative(this.site.content, file).split(path.sep);
    if (product === 'arangodb' && this.site.versions().some(({ name }) => name === version)) {
      return { folder: path.join(this.site.content, product, version), version };
    }
    return { folder: path.join(this.site.content, product), version: null };
  }

  /** Whether search engines are allowed to index the page, see `meta.html` */
  isIndexed(file) {
    const { version } = this.scopeOf(file);
    const data = this.site.versions().find(({ name }) => name === version);
    return !data?.deprecated && !data?.inDevelopment;
  }

  /** The titles and descriptions of all pages of a product version */
  async index(folder) {
    const hit = this.indexes.get(folder);
    if (hit && Date.now() - hit.time < INDEX_CACHE_MS) return hit.pages;
    const pages = (async () => {
      const names = await fs.readdir(folder, { recursive: true }).catch(() => []);
      return Promise.all(names.filter((name) => name.endsWith('.md')).map(async (name) => {
        const file = path.join(folder, name);
        const { title, description } = await readFrontMatter(file);
        return { file, title: normalize(title), description: normalize(description) };
      }));
    })();
    this.indexes.set(folder, { time: Date.now(), pages });
    return pages;
  }

  /** The pages next to a page in the navigation, without the page itself and drafts */
  async siblings(file) {
    // An `_index.md` file is for the folder it is in
    const own = path.basename(file) === SECTION_FILE ? path.dirname(file) : file;
    const relative = path.relative(this.site.content, own);
    if (!relative || relative.startsWith('..')) return [];
    const entries = await listFolder(path.dirname(own)).catch(() => []);
    return entries.filter((entry) => entry.isPage && !entry.draft && entry.path !== own && entry.name !== SECTION_FILE);
  }

  async groups(file) {
    return [...new Set((await this.siblings(file)).map(({ group }) => group).filter(Boolean))];
  }

  /** Front matter for a new page as a snippet, with the next free weight */
  async template(file) {
    const siblings = await this.siblings(file);
    const last = Math.max(0, ...siblings.map(({ weight }) => weight));
    // Start with the group of the last page, as the new page comes after it
    const groups = [...new Set(siblings.map(({ group }) => group).filter(Boolean).reverse())]
      .map((group) => group.replace(/[\\,|$}]/g, '\\$&'));
    return [
      '---',
      'title: ${1:The level 1 headline}',
      'menuTitle: ${2:Short title}',
      ...(groups.length ? [`group: \${3|${groups.join(',')}|}`] : []),
      `weight: \${4:${last + 5}}`,
      'description: >-',
      '  ${5:Summary for readers and search results}',
      '---',
      '$0',
    ].join('\n');
  }

  /**
   * @param {string} text
   * @param {string} file
   * @returns {Promise<{message: string, severity: number, range: object}[]>}
   */
  async check(text, file) {
    const page = readPage(text);
    if (!page) return [];
    const problems = [];
    const report = (severity, key, message, index) => {
      const start = { line: 0, character: 0 };
      problems.push({ severity, message, range: page.range(key, index) ?? { start, end: { line: 0, character: 3 } } });
    };
    const { title, description } = page.values;
    if (typeof title === 'string') this.checkTitle(title, file, report);
    this.checkDescription(description, file, report);
    if (!page.values.draft) {
      await this.checkDuplicates(page.values, file, report);
      await this.checkNavigation(page.values, file, report);
    }
    await this.checkAliases(page.values.aliases, file, report);
    return problems;
  }

  checkTitle(title, file, report) {
    const { length } = plainText(title);
    if (length > MAX_TITLE && this.isIndexed(file)) {
      report(Severity.Warning, 'title',
        `The title has ${length} characters. Search engines typically cut off titles after about ${MAX_TITLE} characters.`);
    }
  }

  checkDescription(description, file, report) {
    const isHome = file === path.join(this.site.content, SECTION_FILE);
    const isIndexed = this.isIndexed(file);
    if (description === undefined || description === null || description === '') {
      if (isIndexed) {
        report(Severity.Information, 'description',
          'The page has no description. It is the lead paragraph, and search engines can show it below the title.');
      }
      return;
    }
    if (typeof description !== 'string') return;

    const plain = plainText(description);
    if (isIndexed && plain.length > MAX_DESCRIPTION) {
      report(Severity.Warning, 'description',
        `The description has ${plain.length} characters. Search engines typically cut it off after about ` +
        `${MAX_DESCRIPTION} characters, and after about 120 on mobile devices. The text up to there is: ` +
        `“${plain.slice(0, MAX_DESCRIPTION).replace(/\s+\S*$/, '')} …”`);
    } else if (isIndexed && plain.length < MIN_DESCRIPTION) {
      report(Severity.Information, 'description',
        `The description only has ${plain.length} characters. Search engines are more likely to show a different ` +
        'excerpt of the page if it isn\'t meaningful enough.');
    }
    if (/\]\([^)]*\)|<https?:|\{\{[<%]/.test(description.replace(/`[^`]*`/g, ''))) {
      report(Severity.Warning, 'description', 'The description should not contain links or shortcodes.');
    }
    if (!isHome && /(?<!\.|\betc|\be\.g|\bi\.e)\.$/.test(plain)) {
      report(Severity.Warning, 'description', 'The description should end without a period.');
    }
  }

  async checkDuplicates({ title, description }, file, report) {
    if (!this.isIndexed(file)) return;
    const { folder } = this.scopeOf(file);
    const others = (await this.index(folder)).filter((page) => page.file !== file);
    for (const [key, value] of Object.entries({ title: normalize(title), description: normalize(description) })) {
      const same = value ? others.filter((page) => page[key] === value) : [];
      if (!same.length) continue;
      const [first] = same;
      const more = same.length > 1 ? ` and ${same.length - 1} more` : '';
      report(Severity.Information, key,
        `Same ${key} as ${toPosix(path.relative(this.site.content, first.file))}${more}. ` +
        `A unique ${key} helps readers and search engines to tell the pages apart.`);
    }
  }

  async checkNavigation({ title, weight, group }, file, report) {
    const siblings = await this.siblings(file);
    const sameWeight = siblings.filter((entry) => entry.weight === weight);
    if (sameWeight.length) {
      report(Severity.Warning, 'weight',
        `Same weight as ${sameWeight.map(({ name }) => name).join(', ')}. The order depends on the title.`);
    }

    // The same rules as in `home.navigation.html`, which fails the build
    const grouped = siblings.filter((entry) => entry.group);
    if (group && grouped.length < siblings.length) {
      const other = siblings.find((entry) => !entry.group);
      report(Severity.Error, 'group',
        `Either all or none of the pages in a section need a group, but ${other.name} has none. This fails the build.`);
    } else if (!group && grouped.length) {
      report(Severity.Error, 'group',
        `The page needs a group because the other pages in the section have one, like ${grouped[0].name}. This fails the build.`);
    } else if (group && typeof weight === 'number') {
      const isDirectory = path.basename(file) === SECTION_FILE;
      const name = path.basename(isDirectory ? path.dirname(file) : file);
      const own = { isPage: true, isDirectory, name, title: String(title), weight, group: String(group) };
      const order = [...siblings, own].sort(compareEntries);
      const labels = order.map((entry) => entry.group).filter((label, n, all) => label !== all[n - 1]);
      // Problems between other pages are reported there
      const previous = order[order.indexOf(own) - 1]?.group;
      const next = order[order.indexOf(own) + 1]?.group;
      const isSplit = labels.filter((label) => label === own.group).length > 1;
      const splits = previous !== own.group && next !== own.group && previous === next && previous !== undefined;
      if (isSplit || splits) {
        report(Severity.Error, 'weight',
          `The pages of the group “${isSplit ? own.group : previous}” aren't adjacent by weight. This fails the build.`);
      }
    }
  }

  async checkAliases(aliases, file, report) {
    if (!Array.isArray(aliases)) return;
    const url = `/${toPosix(path.relative(this.site.content, file)).replace(/(?:\/?_index)?\.md$/, '')}`;
    for (const [index, alias] of aliases.entries()) {
      if (typeof alias !== 'string' || !alias) continue;
      const target = path.posix.join(alias.startsWith('/') ? '/' : path.posix.dirname(url), alias).replace(/\/$/, '');
      const base = path.join(this.site.content, target);
      for (const candidate of [`${base}.md`, path.join(base, SECTION_FILE)]) {
        const exists = await fs.access(candidate).then(() => true, () => false);
        if (!exists) continue;
        report(Severity.Warning, 'aliases', candidate === file
          ? 'The alias is the URL of the page itself.'
          : `The alias is the URL of an existing page (${toPosix(path.relative(this.site.content, candidate))}).`, index);
      }
    }
  }
}

const normalize = (value) => (typeof value === 'string' ? plainText(value) : '');
const toPosix = (file) => file.split(path.sep).join('/');

/** The length of the description and where to show it, or null if there is none */
function descriptionLength(text) {
  const page = readPage(text);
  if (typeof page?.values.description !== 'string') return null;
  return { line: page.keyRange('description').start.line, length: plainText(page.values.description).length };
}

module.exports = { FrontMatterChecker, MAX_DESCRIPTION, Severity, descriptionLength, plainText };
