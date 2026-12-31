'use strict';

const { getLanguageService } = require('yaml-language-server/out/src/languageservice/yamlLanguageService.js');
const { TextDocument } = require('vscode-languageserver-textdocument');
const { parse } = require('yaml');
const { findCodeBlocks, findPageFrontMatter, partAtLine } = require('./blocks');
const { openapiSchema, frontMatterSchema, pageSchema } = require('./schemas');

/**
 * YAML language features for `openapi` code blocks and the front matter of pages.
 * Every block (and its front matter) is a separate YAML document. All positions
 * are positions in the page.
 */
class YamlService {
  /** @param {import('./site').Site} site */
  constructor(site) {
    this.site = site;
    this.version = 0;
    this.schemas = new Map();
    this.yaml = getLanguageService({
      schemaRequestService: async (uri) => {
        if (!this.schemas.has(uri)) throw new Error(`Unknown schema ${uri}`);
        return this.schemas.get(uri);
      },
      workspaceContext: { resolveRelativePath: (relative, resource) => new URL(relative, resource).href },
    });
    this.yaml.registerCustomSchemaProvider(async (uri) => this.schemaFor(uri));
    this.yaml.configure({ validate: true, hover: true, completion: true, schemas: [], yamlVersion: '1.2', customTags: [] });
  }

  /** Schemas depend on data files, so check if they changed every time */
  schemaFor(documentUri) {
    // The variant is the service, or the navigation groups for the front matter of pages
    const [, kind, variant] = /^docs-yaml:\/\/(\w+)\/([^/]*)\//.exec(documentUri) ?? [];
    if (!kind) return undefined;
    const uri = `docs-schema://${kind}/${variant}.json`;
    const schema = JSON.stringify(this.createSchema(kind, decodeURIComponent(variant)));
    if (this.schemas.get(uri) !== schema) {
      this.schemas.set(uri, schema);
      this.yaml.resetSchema(uri);
    }
    return uri;
  }

  createSchema(kind, variant) {
    switch (kind) {
      case 'page':
        return pageSchema(JSON.parse(variant));
      case 'body':
        return openapiSchema(this.site.tags(variant));
      default:
        return frontMatterSchema({ apiVersions: this.site.apiVersions(), services: this.site.openapiServices() });
    }
  }

  virtualDocument(block, kind, groups = []) {
    let variant = kind === 'page' ? JSON.stringify(groups) : 'arangodb';
    if (kind === 'body' && block.frontMatter) {
      try {
        const name = parse(block.frontMatter.lines.join('\n'), { logLevel: 'error' })?.service;
        if (typeof name === 'string') variant = name;
      } catch { /* Reported by the validation of the front matter */ }
    }
    // The language service caches parsed documents by URI until the version
    // changes. Reuse the URIs to not keep every state of every code block.
    const uri = `docs-yaml://${kind.toLowerCase()}/${encodeURIComponent(variant)}/block.yaml`;
    return TextDocument.create(uri, 'yaml', ++this.version, block[kind].lines.join('\n'));
  }

  mapRange(range, block, part) {
    const map = ({ line, character }) => ({ line: line + part.startLine, character: character + block.indent });
    return { start: map(range.start), end: map(range.end) };
  }

  locate(text, position, groups) {
    const page = findPageFrontMatter(text);
    const found = partAtLine([...(page ? [page] : []), ...findCodeBlocks(text, 'openapi')], position.line);
    if (!found || position.character < found.block.indent) return null;
    const document = this.virtualDocument(found.block, found.kind, groups);
    const inner = {
      line: position.line - found.part.startLine,
      character: position.character - found.block.indent,
    };
    return { ...found, document, inner };
  }

  isInBlock(text, line) {
    return partAtLine(findCodeBlocks(text, 'openapi'), line)?.kind === 'body';
  }

  /** @param {string[]} [groups] The navigation groups to suggest for the page */
  async complete(text, position, groups) {
    const target = this.locate(text, position, groups);
    if (!target) return [];
    const { items } = await this.yaml.doComplete(target.document, target.inner, false);
    // Without a text edit (e.g. if an incomplete key merges with the following
    // lines), replace the word before the cursor
    const { line, character } = target.inner;
    const word = /[\w-]*$/.exec(target.part.lines[line].slice(0, character))[0];
    const wordRange = { start: { line, character: character - word.length }, end: target.inner };
    return items.map((item) => ({
      ...item,
      textEdit: {
        newText: item.textEdit?.newText ?? item.insertText ?? item.label,
        range: this.mapRange(item.textEdit?.range ?? wordRange, target.block, target.part),
      },
    }));
  }

  async hover(text, position) {
    const target = this.locate(text, position);
    if (!target) return null;
    const hover = await this.yaml.doHover(target.document, target.inner);
    if (!hover) return null;
    const { contents } = hover;
    return {
      markdown: (typeof contents === 'string' ? contents : contents.value).replace(/\n*Source: \[[^\]]*\]\([^)]*\)\s*$/, ''),
      range: hover.range && this.mapRange(hover.range, target.block, target.part),
    };
  }

  async validateBlock(block, kind) {
    const diagnostics = await this.yaml.doValidation(this.virtualDocument(block, kind), false);
    return diagnostics.map((diagnostic) => ({ ...diagnostic, range: this.mapRange(diagnostic.range, block, block[kind]) }));
  }

  /** Problems in the `openapi` code blocks */
  async validateOpenapi(text) {
    const diagnostics = [];
    for (const block of findCodeBlocks(text, 'openapi')) {
      if (block.frontMatter) diagnostics.push(...(await this.validateBlock(block, 'frontMatter')));
      diagnostics.push(...(await this.validateBlock(block, 'body')));
    }
    return diagnostics;
  }

  /** Problems in the front matter of the page in regard to the syntax and structure */
  async validatePage(text) {
    const block = findPageFrontMatter(text);
    return block ? this.validateBlock(block, 'page') : [];
  }
}

module.exports = { YamlService };
