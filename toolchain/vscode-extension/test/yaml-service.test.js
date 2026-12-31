'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { findCodeBlocks } = require('../src/lib/blocks');
const { YamlService } = require('../src/lib/yaml-service');
const { Site } = require('../src/lib/site');
const { SITE, pages } = require('./helpers');

const service = new YamlService(new Site(SITE));

function split(input) {
  const before = input.slice(0, input.indexOf('|~')).split('\n');
  return [input.replace('|~', ''), { line: before.length - 1, character: before.at(-1).length }];
}
const labels = async (input) => (await service.complete(...split(input))).map(({ label }) => label);

const block = (...lines) => ['## Title', '', '```openapi', ...lines, '```', ''].join('\n');
const operation = (...lines) => block('paths:', '  /_api/x:', '    get:', ...lines.map((line) => `      ${line}`));

test('code blocks', () => {
  const text = '1. Item\n\n   ```openapi\n   ---\n   service: rbac\n   ---\n   paths:\n         ```js\n         ```\n   ```\n\n~~~openapi\nx\n~~~';
  assert.deepEqual(findCodeBlocks(text, 'openapi'), [
    { indent: 3, frontMatter: { startLine: 4, lines: ['service: rbac'] }, body: { startLine: 6, lines: ['paths:', '      ```js', '      ```'] } },
    { indent: 0, frontMatter: null, body: { startLine: 12, lines: ['x'] } },
  ]);
});

test('completion', async () => {
  assert.ok((await labels(operation('oper|~'))).includes('operationId'));
  assert.ok((await labels(operation('x-r|~'))).includes('x-rbac-predefined-roles'));
  assert.ok((await labels(operation('tags:', '  - |~'))).includes('Collections'));
  assert.ok((await labels(operation('parameters:', '  - name: a', '    in: |~'))).includes('query'));
  assert.ok((await labels(operation('x-rbac-predefined-roles:', '  - |~'))).includes('coredb-reader'));
  assert.ok((await labels(block('---', 'apiVersions: [|~]', '---', 'paths:'))).includes('v1'));
  assert.ok((await labels(block('---', 'service: |~', '---', 'paths:'))).includes('cypher2aql'));
  // Incomplete keys followed by others, and text without any suggestions
  assert.ok((await labels(operation('oper|~', '', 'tags:', '  - Documents'))).includes('operationId'));
  assert.deepEqual(await labels(operation('description: |', '  T|~', 'tags: []')), []);
  assert.deepEqual(await labels('text |~\n' + operation('')), []);
});

test('positions', async () => {
  const [text, position] = split(operation('oper|~'));
  const item = (await service.complete(text, position)).find(({ label }) => label === 'operationId');
  assert.deepEqual(item.textEdit.range, { start: { line: 6, character: 6 }, end: { line: 6, character: 10 } });
  const [incomplete, inside] = split(operation('x-rb|~', '', 'tags:'));
  for (const { textEdit } of await service.complete(incomplete, inside)) {
    assert.deepEqual(textEdit.range, { start: { line: 6, character: 6 }, end: { line: 6, character: 10 } });
  }
  const hover = await service.hover(operation('operationId: x'), { line: 6, character: 8 });
  assert.match(hover.markdown, /Unique name/);
  assert.equal(hover.range.start.line, 6);
});

test('validation', async () => {
  const valid = ['operationId: x', 'description: x', 'responses:', "  '200':", '    description: x'];
  assert.deepEqual(await service.validateOpenapi(operation(...valid)), []);
  const problems = await service.validateOpenapi(operation(...valid, 'tags: [Unknown]', 'parameter: []'));
  assert.deepEqual(problems.map(({ range }) => range.start.line).sort(), [11, 12]);
  const syntax = await service.validateOpenapi(operation(...valid, 'tags: [Documents'));
  assert.ok(syntax.length > 0);
});

test('tags are only checked for ArangoDB', async () => {
  const lines = ['paths:', '  /x:', '    get:', '      operationId: x', '      description: x', "      responses: { '200': { description: x } }", '      tags: [Other]'];
  assert.equal((await service.validateOpenapi(block(...lines))).length, 1);
  assert.deepEqual(await service.validateOpenapi(block('---', 'service: rbac', '---', ...lines)), []);
});

test('no false positives in the pages', async () => {
  const problems = [];
  for (const { name, text } of pages()) {
    // Known mistakes like `type: json` in the deprecated version
    if (/^arangodb[\\/]3\.10/.test(name) || !text.includes('```openapi')) continue;
    for (const { message, range } of await service.validateOpenapi(text)) problems.push(`${name}:${range.start.line + 1} ${message}`);
  }
  assert.deepEqual(problems, []);
});
