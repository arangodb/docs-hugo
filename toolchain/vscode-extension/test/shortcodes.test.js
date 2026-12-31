'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { Site } = require('../src/lib/site');
const { KNOWN, SHORTCODE, completeShortcode, derive, findComments, parseArguments } = require('../src/lib/shortcodes');
const { SITE, CONTENT, pages } = require('./helpers');

const site = new Site(SITE);
const file = path.join(CONTENT, 'arangodb', '3.12', 'aql', '_index.md');

/** Completions at the | in the text, with the text after accepting them */
function complete(input, options = {}) {
  const [before, after] = input.split('|');
  const items = completeShortcode({ before, after, escaped: false, file, site, ...options });
  const line = before.slice(before.lastIndexOf('\n') + 1);
  return new Map(items.map((item) => [
    item.label,
    line.slice(0, line.length - item.replaceBefore) + item.insertText + after.slice(item.replaceAfter),
  ]));
}

test('all shortcodes are described, and only existing ones', () => {
  const existing = site.shortcodes().map(({ name }) => name).concat('youtube'); // Built into Hugo
  assert.deepEqual(Object.keys(KNOWN).sort(), [...new Set(existing)].sort());
});

test('whether shortcodes have content matches the templates', () => {
  for (const { name, file: template } of site.shortcodes()) {
    if (name === 'details' || name === 'accordion') continue; // Mentioned in comments
    assert.equal(KNOWN[name].paired, derive(name, template).paired, name);
  }
});

test('all uses of shortcodes in the pages match the descriptions', () => {
  const problems = new Set();
  for (const { name: page, text } of pages()) {
    for (const [, , , closing, name, args] of text.matchAll(SHORTCODE)) {
      const shortcode = KNOWN[name];
      if (!shortcode) {
        problems.add(`${page}: unknown shortcode ${name}`);
        continue;
      }
      if (closing) continue;
      const { positional, named } = parseArguments(args);
      const params = shortcode.positional ?? [];
      if (positional.length > params.length && !params.at(-1)?.repeat) problems.add(`${page}: ${name} positional`);
      for (const param of named) {
        if (!shortcode.named?.some((known) => known.name === param)) problems.add(`${page}: ${name} ${param}`);
      }
      positional.forEach((value, index) => {
        const param = params[index] ?? params.at(-1);
        if (!param?.values || !value) return;
        const values = site.values(param.values, { file: path.join(CONTENT, page), positional });
        if (!values.includes(value)) problems.add(`${page}: ${name} ${value}`);
      });
    }
  }
  assert.deepEqual([...problems], []);
});

test('complete names', () => {
  assert.equal(complete('{{<|}}').get('info'), '{{< info >}}\n$0\n{{< /info >}}');
  assert.equal(complete('- {{< in|').get('info'), '- {{< info >}}\n$0\n{{< /info >}}');
  assert.equal(complete('{{< in|>}} x').get('info'), '{{< info >}}\n$0\n{{< /info >}} x');
  assert.equal(complete('{{< in|>} x').get('info'), '{{< info >}}\n$0\n{{< /info >}} x');
  assert.equal(complete('{{<|}}').get('metrics'), '{{% metrics %}}');
  assert.equal(complete('{{< in| >}}').get('info'), '{{< info >}}');
  assert.equal(complete('{{< ico| "add" >}} x').get('icon'), '{{< icon "add" >}} x');
  assert.equal(complete('  {{<|}}', { escaped: true }).get('tip'), '  {{</* tip */>}}\n$0\n{{</* /tip */>}}');
  assert.equal(complete('no shortcode|').size, 0);
  assert.equal(complete('{{< info >}} text|').size, 0);
});

test('complete closing tags', () => {
  const open = '{{< tabs "a" >}}\n{{< tab "b" >}}\n{{< icon "add" >}}\n{{< info >}}\n{{< /info >}}\n';
  assert.deepEqual([...complete(`${open}{{< /|}}`)], [['/tab', '{{< /tab >}}']]);
  assert.equal(complete(`${open}{{<|}}`).get('/tab'), '{{< /tab >}}');
  assert.equal(complete('{{</* tip */>}}\n{{<|}}').get('/tip'), '{{</* /tip */>}}');
});

test('complete arguments', () => {
  assert.equal(complete('{{< tag "Agentic AI Suite" "B|" >}}').get('Beta'), '{{< tag "Agentic AI Suite" "Beta" >}}');
  assert.ok(!complete('{{< tag "Beta" "|" >}}').has('Beta'));
  assert.equal(complete('{{< icon "|" >}}').get('add'), '{{< icon "add" >}}');
  assert.equal(complete('{{< steps | >}}').get('titleSize'), '{{< steps titleSize="$1" >}}');
  assert.equal(complete('{{< steps titleSize="|" >}}').get('h3'), '{{< steps titleSize="h3" >}}');
  assert.ok(!complete('{{< image src="a" | >}}').has('src'));
  assert.ok(complete('{{< image src="|" >}}').has('../../../images/icons/add.svg'));
  assert.ok(complete('{{% program-options name="|" %}}').has('arangod'));
  assert.ok(complete('{{< rbac-endpoint "autograph" "|" >}}').has('GET /v1/health'));
  assert.ok(complete('{{< endpoint | >}}').has('GET'));
  assert.equal(complete('{{< rbac-endpoint "../../x" "|" >}}').size, 0);
});

test('comments', () => {
  const comment = '{{% comment %}}\n```js\n1\n```\n{{% /comment %}}';
  const text = `a ${comment} b {{< comment >}}x{{< /comment >}} {{< comment >}} unterminated`;
  assert.deepEqual(findComments(text).map((range) => text.slice(...range)), [comment, '{{< comment >}}x{{< /comment >}}']);
});
