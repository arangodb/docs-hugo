'use strict';

/**
 * Finds the fenced code blocks of a language in Markdown text.
 *
 * @param {string} text
 * @param {string} language
 * @returns {{indent: number, frontMatter: Part?, body: Part}[]} The front matter
 *   and the code, with the first line number and the lines without the
 *   indentation of the code block
 * @typedef {{startLine: number, lines: string[]}} Part
 */
function findCodeBlocks(text, language) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const open = /^([ \t]*)(`{3,}|~{3,})\s*([^\s`{]*)[^`]*$/.exec(lines[i]);
    if (!open) continue;
    const [, indentation, fence, lang] = open;
    const start = i + 1;
    let end = start;
    while (end < lines.length && !isClosingFence(lines[end], fence, indentation.length)) end++;
    i = end;
    if (lang.toLowerCase() !== language) continue;

    // Lines can be indented less while editing
    const indent = indentation.length;
    const content = lines.slice(start, end).map((line) =>
      line.slice(0, indent).trim() === '' ? line.slice(indent) : line.trimStart());

    const block = { indent, frontMatter: null, body: { startLine: start, lines: content } };
    if (/^---\s*$/.test(content[0] ?? '')) {
      const close = content.findIndex((line, n) => n > 0 && /^---\s*$/.test(line));
      if (close !== -1) {
        block.frontMatter = { startLine: start + 1, lines: content.slice(1, close) };
        block.body = { startLine: start + close + 1, lines: content.slice(close + 1) };
      }
    }
    blocks.push(block);
  }
  return blocks;
}

function isClosingFence(line, fence, indent) {
  const trimmed = line.trim();
  // Descriptions in `openapi` code blocks can contain (indented) code blocks
  if (line.length - line.trimStart().length > indent + 3) return false;
  return trimmed.length >= fence.length && trimmed === fence[0].repeat(trimmed.length);
}

/** The part of a code block (front matter or code) that a line belongs to */
function partAtLine(blocks, line) {
  for (const block of blocks) {
    for (const kind of ['page', 'frontMatter', 'body']) {
      const part = block[kind];
      if (part && line >= part.startLine && line < part.startLine + part.lines.length) {
        return { block, kind, part };
      }
    }
  }
  return null;
}

/** The front matter of the page itself as a block, if any */
function findPageFrontMatter(text) {
  const lines = text.split(/\r?\n/);
  if (!/^\uFEFF?---\s*$/.test(lines[0])) return null;
  const end = lines.findIndex((line, n) => n > 0 && /^---\s*$/.test(line));
  return end === -1 ? null : { indent: 0, page: { startLine: 1, lines: lines.slice(1, end) } };
}

module.exports = { findPageFrontMatter, findCodeBlocks, partAtLine };
