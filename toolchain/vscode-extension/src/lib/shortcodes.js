'use strict';

const fs = require('node:fs');
const KNOWN = require('../../data/shortcodes.json');

/**
 * Describes a shortcode. The parameters of shortcodes that are missing in
 * `data/shortcodes.json` are derived from the template.
 */
function describe(name, file) {
  return Object.hasOwn(KNOWN, name) ? KNOWN[name] : derive(name, file);
}

function derive(name, file) {
  let template = '';
  try {
    template = file ? fs.readFileSync(file, 'utf8') : '';
  } catch { /* Deleted in the meantime */ }
  const named = [...new Set([...template.matchAll(/\.Get "([\w-]+)"/g)].map((match) => match[1]))];
  const paired = /\.Inner(?:Deindent)?\b/.test(template);
  const [open, close] = file?.endsWith('.md') ? ['{{%', '%}}'] : ['{{<', '>}}'];
  return {
    description: '',
    paired,
    snippet: `${open} ${name}$1 ${close}` + (paired ? `\n$0\n${open} /${name} ${close}` : ''),
    named: named.map((param) => ({ name: param, description: '' })),
  };
}

/** Converts shortcodes to the form that is required inside of `openapi` code blocks */
function escapeShortcodes(text) {
  return text.replace(/\{\{([<%]) (.*?) ([>%])\}\}/g, '{{$1/* $2 */$3}}');
}

const SHORTCODE = /\{\{([<%])(\/\*)?\s*(\/)?\s*([\w/-]+)((?:"(?:[^"\\]|\\.)*"|`[^`]*`|[^"`])*?)(\/)?\s*(?:\*\/)?[>%]\}\}/g;

/** Shortcodes that are open at the end of the text, the innermost last */
function openShortcodes(text, isPaired) {
  const stack = [];
  for (const [, delimiter, escaped, closing, name, , selfClosing] of text.matchAll(SHORTCODE)) {
    if (closing) {
      const index = stack.findLastIndex((entry) => entry.name === name);
      if (index !== -1) stack.length = index;
    } else if (!selfClosing && isPaired(name)) {
      stack.push({ name, delimiter, escaped: Boolean(escaped) });
    }
  }
  return stack;
}

function closingTag({ name, delimiter, escaped }) {
  const end = delimiter === '%' ? '%' : '>';
  return escaped ? `{{${delimiter}/* /${name} */${end}}}` : `{{${delimiter} /${name} ${end}}}`;
}

/** Parses the arguments before the cursor */
function parseArguments(text) {
  const positional = [];
  const named = [];
  const pattern = /\s*(?:([\w-]+)=)?(?:"((?:[^"\\]|\\.)*)("|$)|`([^`]*)(`|$)|([^\s"`=]+))/y;
  let current = null;
  let match;
  while (pattern.lastIndex < text.length && (match = pattern.exec(text))) {
    const [, name, quoted, quotedEnd, raw, rawEnd, bare] = match;
    const value = quoted ?? raw ?? bare;
    if ((quotedEnd ?? rawEnd) === '') {
      current = { name, value, quote: quoted === undefined ? '`' : '"' };
    } else if (name) {
      named.push(name);
    } else {
      positional.push(value);
    }
  }
  return { positional, named, current };
}

/**
 * Completions for shortcodes at the end of `before`.
 *
 * @param {object} options
 * @param {string} options.before Text of the page up to the cursor
 * @param {string} options.after Text of the line after the cursor
 * @param {boolean} options.escaped Whether shortcodes need to be escaped
 * @param {string} options.file Path of the page
 * @param {import('./site').Site} options.site
 * @returns {{label: string, kind: 'shortcode' | 'parameter' | 'value', insertText: string,
 *   isSnippet: boolean, filterText?: string, documentation?: string, sortText?: string,
 *   replaceBefore: number, replaceAfter: number, retrigger?: boolean}[]} The numbers of
 *   characters to replace before and after the cursor. `insertText` is a snippet if
 *   `isSnippet` is set, and plain text otherwise.
 */
function completeShortcode({ before, after, escaped, file, site }) {
  const line = before.slice(before.lastIndexOf('\n') + 1);
  const start = Math.max(line.lastIndexOf('{{<'), line.lastIndexOf('{{%'));
  if (start === -1) return [];
  const tag = line.slice(start);
  const parts = /^(\{\{[<%](?:\/\*)?\s*)(\/?\s*)([\w/-]*)([\s\S]*)$/.exec(tag);
  const [, head, slash, name, rest] = parts;

  const available = site.shortcodes();
  const find = (wanted) => {
    const entry = available.find((shortcode) => shortcode.name === wanted);
    return entry || Object.hasOwn(KNOWN, wanted) ? describe(wanted, entry?.file) : null;
  };

  if (rest === '') {
    if (tag.length > head.length + slash.length + name.length) return [];
    return completeName();
  }
  // The shortcode ends before the cursor
  if (/[>%]\}\}/.test(rest.replace(/"(?:[^"\\]|\\.)*"|`[^`]*`/g, '')) || slash) return [];
  const shortcode = find(name);
  return shortcode ? completeArgument(shortcode) : [];

  function completeName() {
    // Autoclosed brackets (VS Code inserts >} for {{< in Markdown) or nothing:
    // insert the entire shortcode. Otherwise, only change the name.
    const autoclosed = /^>?\}{1,2}/.exec(after);
    const exists = !autoclosed && /[>%]\}\}/.test(after);
    const useEscaped = escaped || head.includes('/*');
    const items = [];

    if (exists) {
      const nameEnd = /^[\w-]*/.exec(after)[0].length;
      return available.map((entry) => ({
        label: entry.name,
        kind: 'shortcode',
        insertText: entry.name,
        isSnippet: false,
        documentation: documentation(entry.name, describe(entry.name, entry.file)),
        replaceBefore: name.length,
        replaceAfter: nameEnd,
      }));
    }

    const replace = { replaceBefore: tag.length, replaceAfter: autoclosed ? autoclosed[0].length : 0 };
    const innermost = openShortcodes(before.slice(0, before.length - tag.length), (n) => find(n)?.paired).pop();
    if (innermost) {
      items.push({
        label: `/${innermost.name}`,
        kind: 'shortcode',
        insertText: closingTag(innermost),
        isSnippet: false,
        filterText: `${head}/${innermost.name}`,
        sortText: slash ? '0' : '~',
        documentation: 'Closes the innermost open shortcode.',
        ...replace,
      });
    }
    if (slash) return items;

    for (const entry of available) {
      const shortcode = describe(entry.name, entry.file);
      items.push({
        label: entry.name,
        kind: 'shortcode',
        insertText: useEscaped ? escapeShortcodes(shortcode.snippet) : shortcode.snippet,
        isSnippet: true,
        filterText: head + entry.name,
        documentation: documentation(entry.name, shortcode),
        retrigger: /"\$1"/.test(shortcode.snippet),
        ...replace,
      });
    }
    return items;
  }

  function completeArgument(shortcode) {
    const { positional, named, current } = parseArguments(rest);
    const positionalParam = (index) => {
      const params = shortcode.positional ?? [];
      return params[index] ?? (params.at(-1)?.repeat ? params.at(-1) : undefined);
    };
    const values = (param) =>
      param?.values ? site.values(param.values, { file, positional }).filter((value) =>
        !param.repeat || !positional.includes(value)) : [];

    if (current) {
      const param = current.name
        ? shortcode.named?.find((candidate) => candidate.name === current.name)
        : positionalParam(positional.length);
      // Replace up to the closing quote
      const remainder = after.indexOf(current.quote);
      return values(param).map((value) => ({
        label: value,
        kind: 'value',
        insertText: value,
        isSnippet: false,
        replaceBefore: current.value.length,
        replaceAfter: remainder === -1 ? 0 : remainder,
      }));
    }

    if (!/\s[\w-]*$/.test(rest)) return [];
    const partial = /[\w-]*$/.exec(rest)[0];
    if (partial) positional.pop();
    const replace = { replaceBefore: partial.length, replaceAfter: 0 };
    const items = [];
    if (positional.length === 0) {
      for (const param of shortcode.named ?? []) {
        if (named.includes(param.name)) continue;
        items.push({
          label: param.name,
          kind: 'parameter',
          insertText: `${param.name}="$1"`,
          isSnippet: true,
          documentation: param.description,
          retrigger: Boolean(param.values),
          ...replace,
        });
      }
    }
    if (named.length === 0) {
      for (const value of values(positionalParam(positional.length))) {
        items.push({
          label: value,
          kind: 'value',
          insertText: `"${value}"`,
          isSnippet: false,
          ...replace,
        });
      }
    }
    return items;
  }
}

/** Markdown description of a shortcode */
function documentation(name, shortcode) {
  const list = (title, params, format) =>
    params?.length
      ? [`${title}:`, ...params.map((param, n) => `${format(param, n)} ${param.description}`.trimEnd())].join('\n')
      : '';
  return [
    shortcode.description,
    list('Positional parameters', shortcode.positional, (param, n) => `${n + 1}. **${param.name}**${param.repeat ? ' (repeatable)' : ''}:`),
    list('Named parameters', shortcode.named, (param) => `- **${param.name}**:`),
  ].filter(Boolean).join('\n\n');
}

/** The shortcode name at an offset of a line with its description, if any */
function shortcodeAt(line, offset, site) {
  for (const match of line.matchAll(/\{\{[<%](?:\/\*)?\s*\/?\s*([\w/-]+)/g)) {
    const end = match.index + match[0].length;
    const start = end - match[1].length;
    if (offset < start || offset > end) continue;
    const entry = site.shortcodes().find((shortcode) => shortcode.name === match[1]);
    if (!entry) return null;
    return { name: entry.name, start, end, file: entry.file, documentation: documentation(entry.name, describe(entry.name, entry.file)) };
  }
  return null;
}

/** Offsets of the text from the start to the end tag of `comment` shortcodes */
function findComments(text) {
  const pattern = /\{\{([<%])\s*comment\s*[>%]\}\}[\s\S]*?\{\{[<%]\s*\/\s*comment\s*[>%]\}\}/g;
  return [...text.matchAll(pattern)].map((match) => [match.index, match.index + match[0].length]);
}

module.exports = { KNOWN, SHORTCODE, completeShortcode, derive, describe, escapeShortcodes, findComments, openShortcodes, parseArguments, shortcodeAt };
