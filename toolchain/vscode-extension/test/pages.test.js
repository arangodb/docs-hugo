'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { compareEntries, listFolder, parseFrontMatter } = require('../src/lib/pages');
const { CONTENT } = require('./helpers');

const page = (name, weight, title = name) => ({ name, weight, title, isPage: true, isDirectory: false });

test('order', () => {
  const entries = [
    { name: 'images', weight: 0, title: '', isPage: false, isDirectory: true },
    page('unweighted.md', 0),
    page('b.md', 10, 'Same weight B'),
    page('z.md', 10, 'Same weight A'),
    { ...page('section', 5), isDirectory: true },
    page('last.md', 100),
    page('_index.md', 50),
  ];
  assert.deepEqual(entries.sort(compareEntries).map(({ name }) => name),
    ['_index.md', 'section', 'z.md', 'b.md', 'last.md', 'unweighted.md', 'images']);
});

test('content folder', async () => {
  const entries = await listFolder(path.join(CONTENT, 'arangodb', '3.12'));
  assert.equal(entries[0].name, '_index.md');
  const weights = entries.slice(1).map(({ weight }) => weight);
  assert.ok(weights.length > 5 && weights.every((weight) => weight > 0));
  assert.deepEqual(weights, weights.toSorted((a, b) => a - b));
});

test('front matter', () => {
  assert.equal(parseFrontMatter('---\r\ntitle: A\r\nweight: 5\r\n---\r\ntext').weight, 5);
  assert.equal(parseFrontMatter('---\ntitle: "unterminated\nweight: 5\n---\n').weight, 5);
  assert.deepEqual(parseFrontMatter('no front matter'), {});
});
