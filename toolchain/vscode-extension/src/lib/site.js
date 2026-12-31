'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('yaml');

const CACHE_MS = 5000;

/** Values from the files of the Hugo site, for completions and schemas */
class Site {
  /** @param {string} root The folder with the `content` and `data` folders */
  constructor(root) {
    this.root = root;
    this.content = path.join(root, 'content');
    this.images = path.join(this.content, 'images');
    this.data = path.join(root, 'data');
    this.cache = new Map();
  }

  cached(key, compute) {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.time < CACHE_MS) return hit.value;
    const value = compute();
    this.cache.set(key, { time: Date.now(), value });
    return value;
  }

  readYaml(...segments) {
    return this.cached(segments.join('/'), () => {
      try {
        return parse(fs.readFileSync(path.join(this.data, ...segments), 'utf8'), { logLevel: 'error' });
      } catch {
        return null; // Missing, or temporarily invalid while editing
      }
    });
  }

  list(folder, options) {
    try {
      return fs.readdirSync(folder, options);
    } catch {
      return [];
    }
  }

  namesOf(folder, extension) {
    return this.list(folder)
      .filter((name) => name.endsWith(extension))
      .map((name) => name.slice(0, -extension.length));
  }

  /** Paths of all images relative to the image folder */
  allImages() {
    return this.cached('images', () =>
      this.list(this.images, { recursive: true })
        .map((file) => file.split(path.sep).join('/'))
        .filter((file) => /\.(?:svg|png|jpe?g|gif|webp|avif)$/i.test(file)));
  }

  /** Names of the shortcodes that exist in the theme and the site */
  shortcodes() {
    return this.cached('shortcodes', () => {
      const themes = path.join(this.root, 'themes');
      const folders = [
        path.join(this.root, 'layouts', 'shortcodes'),
        ...this.list(themes).map((theme) => path.join(themes, theme, 'layouts', 'shortcodes')),
      ];
      return folders.flatMap((folder) =>
        this.list(folder)
          .filter((name) => /\.(?:html|md)$/.test(name))
          .map((name) => ({ name: name.replace(/\.\w+$/, ''), file: path.join(folder, name) })));
    });
  }

  versions() {
    return this.readYaml('versions.yaml')?.['/arangodb/'] ?? [];
  }

  apiVersions() {
    return [...new Set(this.versions().flatMap((version) => version.allowedAPIVersions ?? []))].sort(
      (a, b) => Number(a === 'experimental') - Number(b === 'experimental') || a.localeCompare(b));
  }

  /** The OpenAPI tags of a service, without duplicates across API versions */
  tags(service = 'arangodb') {
    const files = this.namesOf(path.join(this.data, 'openapi_tags'), '.yaml')
      .filter((name) => (service === 'arangodb' ? name.startsWith('arangodb_') : name === service));
    const tags = new Map();
    for (const file of files) {
      for (const tag of this.readYaml('openapi_tags', `${file}.yaml`) ?? []) {
        if (!tags.has(tag.name)) tags.set(tag.name, tag);
      }
    }
    return [...tags.values()];
  }

  openapiServices() {
    return Object.keys(this.readYaml('openapi_services.yaml') ?? {});
  }

  /**
   * The possible values of a shortcode parameter
   *
   * @param {string | string[]} source List of values or the name of a source
   * @param {{file: string, positional: string[]}} context The page and the
   *   preceding positional arguments
   * @returns {string[]}
   */
  values(source, { file, positional }) {
    if (Array.isArray(source)) return source;
    switch (source) {
      case 'icons':
        return this.allImages().filter((name) => /^icons\/.*\.svg$/.test(name)).map((name) => name.slice(6, -4));
      case 'stepIcons':
        return this.namesOf(path.join(this.images, 'icons'), '.svg');
      case 'svgs':
        return this.allImages()
          .filter((name) => name.endsWith('.svg') && !name.startsWith('icons/')).map((name) => name.slice(0, -4));
      case 'images':
        return this.allImages();
      case 'absoluteImages':
        return this.allImages().map((name) => `/images/${name}`);
      case 'relativeImages': {
        const base = path.relative(path.dirname(file), this.images).split(path.sep).join('/');
        return this.allImages().map((name) => `${base}/${name}`);
      }
      case 'versions':
        return this.versions().map((version) => version.name);
      case 'apiVersions':
        return this.apiVersions();
      case 'programs': {
        // The startup options are in JSON files next to other generated data
        const folder = path.relative(this.content, file).split(path.sep)[1] ?? '';
        const version = this.versions().some(({ name }) => name === folder) ? folder : this.versions()[0]?.name ?? '';
        return this.namesOf(path.join(this.data, version), '.json').filter((name) => /^arango\w+$/.test(name));
      }
      case 'llmServices':
        return Object.keys(this.readYaml('llm_models.yaml')?.services ?? {});
      case 'rbacServices':
        return this.namesOf(path.join(this.data, 'rbac_services', 'services'), '.yaml');
      case 'rbacEndpoints': {
        if (!/^[\w-]+$/.test(positional[0] ?? '')) return [];
        const service = this.readYaml('rbac_services', 'services', `${positional[0]}.yaml`);
        return (service?.endpoints ?? []).map(({ method, path: url }) => `${method} ${url}`);
      }
      default:
        return [];
    }
  }
}

module.exports = { Site };
