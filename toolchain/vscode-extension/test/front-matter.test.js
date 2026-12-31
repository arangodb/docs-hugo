'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { FrontMatterChecker, Severity, descriptionLength, plainText } = require('../src/lib/front-matter');
const { Site } = require('../src/lib/site');
const { YamlService } = require('../src/lib/yaml-service');
const { SITE, pages } = require('./helpers');

const GOOD = 'This is a description with a reasonable length for search results';
const front = (values) => ['---', ...Object.entries(values).map(([key, value]) => `${key}: ${JSON.stringify(value)}`), '---', ''].join('\n');
const page = (values) => front({ title: 'A', menuTitle: 'A', weight: 5, description: GOOD, ...values });

let root;
let checker;
let file;

before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'arango-docs-'));
  const write = (name, text) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  };
  write('data/versions.yaml', '/arangodb/:\n  - name: "2"\n  - name: "1"\n    deprecated: true\n');
  write('content/arangodb/2/_index.md', page({ title: 'Version', description: `${GOOD} (version)` }));
  write('content/arangodb/2/one.md', page({ title: 'One', weight: 10, description: `${GOOD} (one)` }));
  write('content/arangodb/2/two/_index.md', page({ title: 'Two', weight: 20, description: `${GOOD} (two)` }));
  for (const [name, weight, group] of [['a', 10, 'X'], ['b', 20, 'X'], ['c', 30, 'Y']]) {
    write(`content/arangodb/2/grouped/${name}.md`, page({ title: name, weight, group, description: `${GOOD} (${name})` }));
  }
  checker = new FrontMatterChecker(new Site(root));
  file = path.join(root, 'content', 'arangodb', '2', 'new.md');
});

after(() => fs.rmSync(root, { recursive: true }));

async function messages(values, target = file) {
  return (await checker.check(page({ title: 'New', ...values }), target)).map(({ message }) => message);
}
async function assertProblem(values, pattern, target) {
  const found = await messages(values, target);
  assert.equal(found.length, 1, JSON.stringify(found));
  assert.match(found[0], pattern);
}

test('plain text', () => {
  assert.equal(plainText('**a** *b* _c_ `_from` snake_case_name [d](e.md)\n 2 * 3'), 'a b c _from snake_case_name d 2 * 3');
});

test('description', async () => {
  assert.deepEqual(await messages({}), []);
  await assertProblem({ description: 'x '.repeat(100) }, /has 199 characters/);
  await assertProblem({ description: 'Too short' }, /only has 9 characters/);
  await assertProblem({ description: '' }, /no description/);
  await assertProblem({ description: `${GOOD} [link](a.md)` }, /links/);
  await assertProblem({ description: `${GOOD} {{< icon "a" >}}` }, /shortcodes/);
  await assertProblem({ description: `${GOOD}.` }, /period/);
  assert.deepEqual(await messages({ description: `${GOOD} etc.` }), []);
});

test('no hints for search engines in deprecated versions', async () => {
  const old = path.join(root, 'content', 'arangodb', '1', 'new.md');
  assert.deepEqual(await messages({ title: 'x'.repeat(80), description: 'x '.repeat(100) }, old), []);
  await assertProblem({ description: `${GOOD}.` }, /period/, old);
});

test('title', async () => {
  await assertProblem({ title: 'x'.repeat(61) }, /61 characters/);
  await assertProblem({ title: 'One' }, /Same title as arangodb\/2\/one\.md/);
});

test('weight', async () => {
  await assertProblem({ weight: 10 }, /Same weight as one\.md/);
  await assertProblem({ weight: 20 }, /Same weight as two/);
  assert.match(await checker.template(file), /weight: \$\{4:25\}/);
  const grouped = await checker.template(path.join(root, 'content', 'arangodb', '2', 'grouped', 'new.md'));
  assert.match(grouped, /group: \$\{3\|Y,X\|\}\nweight: \$\{4:35\}/);
});

test('group', async () => {
  const grouped = path.join(root, 'content', 'arangodb', '2', 'grouped', 'new.md');
  assert.deepEqual(await checker.groups(grouped), ['X', 'Y']);
  assert.deepEqual(await messages({ group: 'X', weight: 15 }, grouped), []);
  assert.deepEqual(await messages({ group: 'Z', weight: 25 }, grouped), []);
  await assertProblem({ group: 'X', weight: 35 }, /“X” aren't adjacent/, grouped);
  await assertProblem({ group: 'Z', weight: 15 }, /“X” aren't adjacent/, grouped);
  await assertProblem({ weight: 35 }, /needs a group/, grouped);
  await assertProblem({ group: 'X' }, /one\.md has none/);
  assert.deepEqual(await messages({ weight: 35, draft: true }, grouped), []);
});

test('aliases', async () => {
  await assertProblem({ aliases: ['old', 'one'] }, /existing page \(arangodb\/2\/one\.md\)/);
  await assertProblem({ aliases: ['/arangodb/2/two/'] }, /two\/_index\.md/);
  assert.deepEqual(await messages({ aliases: ['../one', 'old'] }), []);
  // Relative to the parent of the folder
  await assertProblem({ title: 'Two', weight: 20, aliases: ['one'], description: `${GOOD} (two)` },
    /one\.md/, path.join(root, 'content', 'arangodb', '2', 'two', '_index.md'));
});

test('positions and invalid front matter', async () => {
  const text = '---\ntitle: New\nweight: 10\ndescription: >-\n  Too\n  short\naliases:\n  - old\n  - one\n---\n';
  const ranges = (await checker.check(text, file)).map(({ range }) => [range.start.line, range.start.character, range.end.character]);
  assert.deepEqual(ranges, [[3, 0, 11], [2, 8, 10], [8, 4, 7]]);
  assert.deepEqual(descriptionLength(text), { line: 3, length: 9 });
  assert.deepEqual(await checker.check('---\ntitle: "\n---\n', file), []);
  assert.equal(descriptionLength('text'), null);
});

test('completion and schema', async () => {
  const yaml = new YamlService(new Site(SITE));
  const labels = async (text, line, character) =>
    (await yaml.complete(text, { line, character }, ['Overview'])).map(({ label }) => label);
  assert.ok((await labels('---\ntitle: x\nmen\n---\n', 2, 3)).includes('menuTitle'));
  assert.ok((await labels('---\ngroup: \n---\n', 1, 7)).includes('Overview'));
  const problems = await yaml.validatePage('---\ntitle: x\nweigth: 5\nmenuTitle: x\nweight: "5"\n---\n');
  assert.deepEqual(problems.map(({ range }) => range.start.line).sort(), [2, 4]);
});

test('no errors in the pages', async () => {
  const site = new Site(SITE);
  const real = new FrontMatterChecker(site);
  const yaml = new YamlService(site);
  const problems = [];
  for (const { name, file: target, text } of pages()) {
    for (const { message } of await yaml.validatePage(text)) problems.push(`${name}: ${message}`);
    for (const { message, severity } of await real.check(text, target)) {
      if (severity === Severity.Error) problems.push(`${name}: ${message}`);
    }
  }
  assert.deepEqual(problems, []);
});
