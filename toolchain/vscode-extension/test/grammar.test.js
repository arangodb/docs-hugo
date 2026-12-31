'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { before, test } = require('node:test');
const { Registry, INITIAL } = require('vscode-textmate');
const oniguruma = require('vscode-oniguruma');
const { findCodeBlocks } = require('../src/lib/blocks');
const { pages } = require('./helpers');

const local = (name) => path.join(__dirname, '..', 'syntaxes', `${name}.tmLanguage.json`);
const builtin = (name) => require.resolve(`tm-grammars/grammars/${name}.json`);
const GRAMMARS = {
  'source.aql': local('aql'),
  'markdown.arango-docs.codeblock': local('codeblocks'),
  'markdown.arango-docs.shortcode': local('shortcodes'),
  'text.html.markdown': builtin('markdown'),
  'source.js': builtin('javascript'),
  'source.yaml': builtin('yaml'),
};

let markdown;
let aql;

before(async () => {
  await oniguruma.loadWASM(fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm')));
  const registry = new Registry({
    onigLib: Promise.resolve({
      createOnigScanner: (patterns) => new oniguruma.OnigScanner(patterns),
      createOnigString: (string) => new oniguruma.OnigString(string),
    }),
    loadGrammar: async (scope) => {
      const file = GRAMMARS[scope];
      if (!file) return null;
      const grammar = JSON.parse(fs.readFileSync(file, 'utf8'));
      return { ...grammar, scopeName: scope };
    },
    getInjections: (scope) =>
      scope === 'text.html.markdown' ? ['markdown.arango-docs.codeblock', 'markdown.arango-docs.shortcode'] : [],
  });
  markdown = await registry.loadGrammar('text.html.markdown');
  aql = await registry.loadGrammar('source.aql');
});

function tokenize(grammar, text) {
  let state = INITIAL;
  return text.split(/\r?\n/).map((line) => {
    const result = grammar.tokenizeLine(line, state);
    state = result.ruleStack;
    // The YAML grammar splits off the first character of keys
    const tokens = [];
    for (const { startIndex, endIndex, scopes } of result.tokens) {
      const token = { text: line.slice(startIndex, endIndex), scopes: scopes.join(' ') };
      if (tokens.at(-1)?.scopes === token.scopes) tokens.at(-1).text += token.text;
      else tokens.push(token);
    }
    return tokens;
  });
}

/** Scopes of the first token that has exactly this text */
function scopesOf(lines, text) {
  const token = lines.flat().find((candidate) => candidate.text.trim() === text);
  assert.ok(token, `No token ${JSON.stringify(text)} in ${JSON.stringify(lines.flat().map((t) => t.text))}`);
  return token.scopes;
}

test('AQL', () => {
  const lines = tokenize(aql, [
    'FOR doc IN @@coll // comment',
    '  FILTER doc.filter == @value AND LIKE(doc.name, "a%") AND doc.x LIKE \'b\'',
    '  COLLECT WITH COUNT INTO total',
    '  LET y = MY::FUNC(1..3, 0.5e3)',
    '  RETURN { sort: NEW, "quoted": null, z: a ? b : c, `sort` }',
  ].join('\n'));
  assert.match(scopesOf(lines, 'FOR'), /keyword\.control/);
  assert.match(scopesOf(lines, '@@coll'), /variable\.parameter\.collection/);
  assert.match(scopesOf(lines, '// comment'), /comment\.line/);
  assert.match(scopesOf(lines, 'filter'), /variable\.other\.property/);
  assert.match(scopesOf(lines, '@value'), /variable\.parameter\.aql/);
  assert.match(scopesOf(lines, 'LIKE'), /support\.function/);
  assert.match(lines[1].findLast((token) => token.text === 'LIKE').scopes, /keyword/);
  assert.match(scopesOf(lines, 'COUNT'), /keyword/);
  assert.match(scopesOf(lines, 'MY::FUNC'), /function\.user-defined/);
  assert.match(scopesOf(lines, '1'), /numeric/);
  assert.match(scopesOf(lines, '..'), /operator\.range/);
  assert.match(scopesOf(lines, '0.5e3'), /numeric/);
  assert.match(scopesOf(lines, 'sort'), /property-name/);
  assert.match(scopesOf(lines, 'NEW'), /variable\.language/);
  assert.match(scopesOf(lines, '"quoted"'), /property-name/);
  assert.match(scopesOf(lines, 'c'), /variable\.other/);
});

test('AQL graph patterns', () => {
  const lines = tokenize(aql, 'MATCH (a:persons WHERE a.x > 1) -[k:knows|follows * 1..3]-> (b)');
  assert.match(scopesOf(lines, 'MATCH'), /keyword/);
  assert.match(scopesOf(lines, 'WHERE'), /keyword/);
  assert.match(scopesOf(lines, 'knows'), /variable\.other/);
});

for (const [language, code, token, scope] of [
  ['js', 'const x = 1;', 'const', /source\.js|embedded\.block\.javascript.*storage/],
  ['curl', 'const x = 1;', 'const', /embedded\.block\.javascript.*storage/],
  ['aql', 'RETURN 1', 'RETURN', /embedded\.block\.aql.*keyword/],
  ['openapi', 'paths:', 'paths', /embedded\.block\.yaml.*entity\.name\.tag/],
]) {
  test(`${language} code block`, () => {
    for (const indent of ['', '   ']) {
      const prefix = indent ? '1. Item\n\n' : '';
      const block = (...lines) => prefix + [`\`\`\`${language}`, ...lines, '```', '', '**after**'].map((l) => l && indent + l).join('\n');
      const withFrontMatter = tokenize(markdown, block(
        '---', 'name: example', 'description: |', "  It's an `unterminated \" string", 'bindVars: {', '  a: 1', '---', code));
      assert.match(scopesOf(withFrontMatter, 'name'), /front-matter.*embedded\.block\.yaml.*entity\.name\.tag/);
      assert.match(scopesOf(withFrontMatter, token), scope);
      assert.doesNotMatch(scopesOf(withFrontMatter, token), /front-matter/);
      assert.match(scopesOf(withFrontMatter, 'after'), /markup\.bold/);

      const withoutFrontMatter = tokenize(markdown, block(code));
      assert.match(scopesOf(withoutFrontMatter, token), scope);
      assert.match(scopesOf(withoutFrontMatter, 'after'), /markup\.bold/);

      const unterminated = tokenize(markdown, block('---', 'name: example', "x: '"));
      assert.match(scopesOf(unterminated, 'after'), /markup\.bold/);
    }
  });
}

test('shortcodes', () => {
  const lines = tokenize(markdown, 'Text {{< step title="A \\" b" 5 >}} **bold** {{% /card %}}');
  assert.match(scopesOf(lines, 'step'), /entity\.name\.tag\.shortcode/);
  assert.match(scopesOf(lines, 'title'), /attribute-name/);
  assert.match(scopesOf(lines, '5'), /numeric/);
  assert.match(scopesOf(lines, 'bold'), /markup\.bold/);
  assert.doesNotMatch(scopesOf(lines, 'bold'), /shortcode/);
  assert.match(scopesOf(lines, 'card'), /entity\.name\.tag\.shortcode/);
  const escaped = tokenize(markdown, '```openapi\npaths:\n  /x:\n    description: |\n      {{</* warning */>}}\n```');
  assert.match(scopesOf(escaped, 'warning'), /embedded\.block\.yaml.*entity\.name\.tag\.shortcode/);
});

test('code blocks of all pages end where they should', { timeout: 300000 }, () => {
  const problems = [];
  let count = 0;
  for (const { name, text } of pages()) {
    if (!/```(?:aql|js|curl|openapi)/.test(text)) continue;
    const lines = tokenize(markdown, text);
    const scopes = (index) => lines[index].map((token) => token.scopes).join(' ');
    for (const language of ['aql', 'js', 'curl', 'openapi']) {
      for (const { frontMatter, body } of findCodeBlocks(text, language)) {
        const start = (frontMatter ? frontMatter.startLine - 1 : body.startLine) - 1;
        const end = body.startLine + body.lines.length;
        if (scopes(start).includes('comment.block.html')) continue;
        count++;
        if (!scopes(start).includes('fenced_code.block.language')) problems.push(`${name}:${start + 1} start`);
        if (!scopes(end).includes('punctuation.definition.markdown') || scopes(end).includes('meta.embedded')) {
          problems.push(`${name}:${end + 1} end`);
        }
        for (const part of [frontMatter, body]) {
          part?.lines.forEach((line, offset) => {
            const index = part.startLine + offset;
            const isFrontMatter = scopes(index).includes('front-matter');
            if (line.trim() && (!scopes(index).includes('meta.embedded') || isFrontMatter !== (part === frontMatter))) {
              problems.push(`${name}:${index + 1} content`);
            }
          });
        }
      }
    }
  }
  assert.ok(count > 1000);
  assert.deepEqual(problems, []);
});
