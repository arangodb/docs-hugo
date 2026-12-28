/*
 * Search with Hugo's built-in search index (search in config/_default/config.yaml)
 *
 * Typing in any search field (sidebar, home page) opens the search page, which
 * shows the results like normal content and repeats the query in a wide field.
 * The query is part of the URL (/search/?q=...&in=...), so that results can be
 * linked to and the browser's back button returns to them.
 *
 * It finds unversioned pages and those of the version selected in the
 * navigation (searchversion facet).
 */

// Function declarations and var, shared with theme.js
var SEARCH_PATH = "/search/";

// Filters by URL parameter: the facet and the labels of its values
const SEARCH_FILTERS = {
  in: {
    facet: "params.searchproduct",
    values: {
      "arangodb": "ArangoDB",
      "contextual-data-platform": "Contextual Data Platform",
      "amp": "Managed Platform (AMP)",
      "other": "Get started & Ecosystem",
    },
  },
  type: {
    facet: "params.searchtype",
    values: {
      "guide": "Guides",
      "reference": "Reference",
      "http-api": "HTTP API",
      "release-notes": "Release notes",
    },
  },
};
const SEARCH_PAGE_SIZE = 20;
// The release notes mention everything and have short headlines, so that they
// would often rank above the actual documentation...
const RELEASE_NOTES_WEIGHT = 0.6;
// ...which is fine if the query is about changes
const ABOUT_CHANGES = /\b(release|new|change[sd]?|changelog|incompatib\w*|known issues?|v?\d+\.\d+)\b/i;
// Results for synonyms rank lower than for the words of the query
const SYNONYM_WEIGHT = 0.8;
// If fewer pages have all words, also show the ones without one of the words
const FEW_PAGES = 5;
const PARTIAL_WEIGHT = 0.8;
// The query is the name of a page or function, like "for" of the FOR operation
const NAME_WEIGHT = 2.5;
// Say what kind of thing is searched for, not part of its name
const GENERIC_WORDS = /\b(aql|arangodb|operations?|functions?|statements?|keywords?|clauses?|commands?|tools?|docs|documentation|reference)\b/gi;
// Ignored in lower case if there are other words, because all words need to
// match. In upper case, they can be AQL keywords.
const STOP_WORDS = new Set("a an and are as at be by can do does for from how i in is it of on or that the this to using what when where which why with".split(" "));

let searchClientPromise = null;
let searchTimer = null;
let searchRun = 0;
// Typed text the search page has yet to take over while it loads
let pendingSearch = null;

const isSearchPage = () => window.location.pathname === SEARCH_PATH && !!document.querySelector("article.search");
const searchInputs = () => document.querySelectorAll(".search-field input");

function getSearchClient() {
  if (!searchClientPromise) {
    const url = document.querySelector(".search-field").dataset.searchClient;
    searchClientPromise = import(url).then(async module => {
      const client = module.createSearch();
      await client.init();
      return client;
    });
    // Try again the next time, for example after connection problems
    searchClientPromise.catch(() => { searchClientPromise = null; });
  }
  return searchClientPromise;
}

function searchVersion() {
  const version = getSelectedVersion();
  return getVersionInfo(version) || getVersionInfo("stable");
}

/*
 * Names, words, and synonyms of a version (layouts/partials/search-names.html)
 */

const searchNamesPromises = {};

// "GEO_DISTANCE()", "geodistance" and "Geo Distance" are the same, and so are singular and plural
const squash = text => text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/s\b/g, "").replace(/[\s_-]+/g, "");
const singular = text => text.toLowerCase().replace(/(?<=\w{2})s\b/g, "");

function getSearchNames(alias) {
  searchNamesPromises[alias] ??= (async () => {
    const urls = JSON.parse(document.querySelector("article.search").dataset.searchNames);
    const response = await fetch(urls[alias]);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const names = new Map();
    const titles = new Map();
    const entries = data.names.map(entry => entry.split("\t"));
    // A keyword in the front matter is like a name, but names come first
    const addName = ([name, url]) => {
      const key = squash(name);
      if (!names.has(key)) names.set(key, []);
      names.get(key).push({ name: plainText(name), url });
      // The title comes before the shorter menu title
      if (!titles.has(url)) titles.set(url, plainText(name));
    };
    entries.forEach(addName);
    data.keywords.map(entry => entry.split("\t")).filter(([keyword]) => !names.has(squash(keyword)))
      .forEach(addName);
    const words = new Set(data.words.split(" "));
    entries.forEach(([name]) => name.toLowerCase().match(/[a-z0-9]{3,}/g)?.forEach(word => words.add(word)));
    const synonyms = Object.entries(data.synonyms).map(([term, others]) => [singular(term), others]);
    return { names, titles, words, synonyms };
  })().catch(error => {
    // The search works without, only less lenient
    console.warn("Failed to load the names for the search:", error);
    delete searchNamesPromises[alias];
    return { names: new Map(), titles: new Map(), words: new Set(), synonyms: [] };
  });
  return searchNamesPromises[alias];
}

/** Number of typos (missing, additional, different, or swapped letters), or Infinity if more than max. */
function typos(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let before, previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > max) return Infinity;
    [before, previous] = [previous, row];
  }
  return previous[b.length] <= max ? previous[b.length] : Infinity;
}

function correctWord(word, known) {
  const lower = word.toLowerCase();
  if (!/^[a-z]{4,}$/.test(lower) || known.has(lower)) return word;
  let best = word;
  let max = lower.length < 7 ? 1 : 2;
  for (const candidate of known) {
    // The beginning of a word isn't a typo
    if (candidate.startsWith(lower)) return word;
    const count = typos(lower, candidate, max);
    // The first letter is rarely wrong
    const cost = count + (candidate[0] === lower[0] ? 0 : 0.5);
    if (cost <= max) {
      best = candidate;
      max = cost - 0.01;
    }
  }
  return best;
}

/*
 * Query
 */

const splitQuery = query => query.match(/"[^"]+"|[^"\s]+/g) || []; // Quoted phrases stay together

function relevantWords(query) {
  const words = splitQuery(query);
  const relevant = words.filter(word => !STOP_WORDS.has(word));
  return relevant.length ? relevant : words;
}

/** Other queries whose results to show as well, as [query, weight]. */
function queryVariants(query, { names, synonyms }) {
  if (query.includes('"')) return [];
  const variants = [];

  // Omitted underscores or spaces: geodistance, smart graph
  const spelled = splitQuery(query).map(word => {
    const name = word.length > 4 && /^[a-z0-9]+$/i.test(word) && names.get(squash(word))?.find(({ name }) => /[\s_]/.test(name));
    return name ? name.name : word;
  }).join(" ");
  if (spelled !== query) variants.push([spelled, 1]);

  const normalized = singular(query);
  for (const [term, others] of synonyms) {
    const match = normalized.match(new RegExp(`(?<![\\p{L}\\p{N}_-])${term}(?![\\p{L}\\p{N}_-])`, "u"));
    if (match) others.forEach(other => variants.push([normalized.replace(match[0], () => other), SYNONYM_WEIGHT]));
  }
  return variants.slice(0, 4);
}

const sumCounts = counts => Object.values(counts).reduce((sum, count) => sum + count, 0);

/** Runs one query. The counts of a filter ignore what is selected in this filter. */
async function searchOnce(client, query, selected, limit) {
  const filtersFor = except => {
    const filters = { "params.searchversion": [searchVersion().alias, "unversioned"] };
    for (const [param, { facet }] of Object.entries(SEARCH_FILTERS)) {
      if (param !== except && selected[param].length) filters[facet] = selected[param];
    }
    return filters;
  };
  const typeFacet = SEARCH_FILTERS.type.facet;
  const types = selected.type.length ? selected.type : Object.keys(SEARCH_FILTERS.type.values);
  const mainTypes = types.filter(type => type !== "release-notes");
  const run = types => types.length ? client.search(query, { limit, filters: { ...filtersFor(), [typeFacet]: types } }) : null;
  const [main, notes] = await Promise.all([run(mainTypes), run(types.filter(type => type === "release-notes"))]);
  const weight = !mainTypes.length || ABOUT_CHANGES.test(query) ? 1 : RELEASE_NOTES_WEIGHT;
  const hits = [...main?.results ?? [], ...(notes?.results ?? []).map(hit => ({ ...hit, score: hit.score * weight }))];

  const counts = {};
  for (const [param, { facet }] of Object.entries(SEARCH_FILTERS)) {
    const { facets } = await client.search(query, { limit: 0, filters: filtersFor(param) });
    counts[param] = facets?.[facet] ?? {};
  }
  return { hits, total: (main?.total ?? 0) + (notes?.total ?? 0), counts };
}

/** Runs several queries, as [query, weight], and merges the results. */
async function searchAll(client, queries, selected, limit) {
  const found = await Promise.all(queries.map(async ([query, weight]) => {
    const result = await searchOnce(client, relevantWords(query).join(" "), selected, limit);
    return { ...result, hits: result.hits.map(hit => ({ ...hit, score: hit.score * weight })) };
  }));
  const hits = new Map();
  found.flatMap(result => result.hits).forEach(hit => {
    if (!(hits.get(hit.id)?.score >= hit.score)) hits.set(hit.id, hit);
  });
  // The results of the queries overlap, so there are at least as many as for one of them
  const counts = {};
  for (const param in SEARCH_FILTERS) {
    counts[param] = {};
    found.forEach(result => Object.entries(result.counts[param]).forEach(([value, count]) => {
      counts[param][value] = Math.max(counts[param][value] || 0, count);
    }));
  }
  return {
    hits: [...hits.values()],
    counts,
    total: Math.max(...found.map(result => result.total)),
    more: found.some(result => result.total > limit),
    atLeast: found.filter(result => result.total).length > 1,
    words: queries.flatMap(([query]) => relevantWords(query)),
  };
}

const pageCount = result => Math.max(...Object.values(result.counts).map(sumCounts));

/** Moves pages and functions up whose name is the query, also if their many matches make them rank too low. */
async function boostNames(client, query, selected, result, { names, titles, synonyms }) {
  if (query.includes('"')) return;
  const find = text => names.get(squash(text)) || names.get(squash(text.replace(GENERIC_WORDS, " ")));
  // Also if it's called differently, like "group by" for COLLECT
  const others = synonyms.find(([term]) => term === singular(query))?.[1] || [];
  const target = find(query) || others.flatMap(other => find(other) || []);
  if (!target.length) return;
  // More specific than the name to search for
  const urls = new Map(target.map(({ url }) => [url, titles.get(url)]));
  await Promise.all([...urls].map(async ([url, name]) => {
    // Names of many pages, like RBAC, don't tell which one is meant
    if (urls.size > 4 || result.hits.some(hit => hit.url === url)) return;
    const found = await searchOnce(client, name, selected, 60);
    const hit = found.hits.find(hit => hit.url === url);
    if (hit) result.hits.push(hit);
  }));
  const top = Math.max(0, ...result.hits.filter(hit => !urls.has(hit.url)).map(hit => hit.score));
  result.hits = result.hits.map(hit => urls.has(hit.url)
    ? { ...hit, score: Math.max(hit.score * NAME_WEIGHT, top * 1.01 + hit.score / 1000) } : hit);
}

async function searchDocs(query, selected, limit) {
  const [client, names] = await Promise.all([getSearchClient(), getSearchNames(searchVersion().alias)]);
  const nothing = { in: [], type: [] };
  let queries = [[query, 1], ...queryVariants(query, names)];
  let result = await searchAll(client, queries, selected, limit);
  let also = queries.slice(1).map(([variant]) => variant);

  // Hardly any results: could be a typo, which some pages may also have
  if (pageCount(result) < 3 && !query.includes('"')) {
    const corrected = splitQuery(query).map(word => correctWord(word, names.words)).join(" ");
    if (corrected !== query) {
      queries = [[corrected, 1], ...queries];
      const better = await searchAll(client, queries, selected, limit);
      if (pageCount(better) > pageCount(result)) {
        result = better;
        also = [corrected];
        query = corrected;
      }
    }
  }

  // Hardly anything has all of the words: leave out the one without which the others match best
  const words = relevantWords(query);
  const pages = pageCount(result);
  if (pages < FEW_PAGES && words.length > 1 && words.length <= 8 && !query.includes('"')) {
    let best = null;
    for (const word of words) {
      const rest = words.filter(other => other !== word);
      const candidate = await searchOnce(client, rest.join(" "), nothing, 1);
      const score = Math.max(0, ...candidate.hits.map(hit => hit.score));
      if (score > (best?.score ?? 0)) best = { score, word, rest };
    }
    if (best) {
      const partial = await searchAll(client, [[best.rest.join(" "), 1]], selected, limit);
      if (!pages) {
        result = partial;
        also = [];
      } else {
        // The pages with all words are among them
        const ids = new Set(result.hits.map(hit => hit.id));
        const hits = partial.hits.filter(hit => !ids.has(hit.id)).map(hit => ({ ...hit, score: hit.score * PARTIAL_WEIGHT }));
        result = { ...partial, hits: [...result.hits, ...hits], words: result.words };
      }
      result.ignored = best.word;
      result.allWords = pages;
    }
  }

  if (!result.ignored || result.allWords) await boostNames(client, query, selected, result, names);
  result.hits = result.hits.sort((a, b) => b.score - a.score).slice(0, limit);
  return { ...result, also };
}

/*
 * Results
 */

function searchElement(tag, className, ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
}

// The beginnings of the words to look for
function wordStems(words) {
  const parts = words.flatMap(word => word.match(/[\p{L}\p{N}]+/gu) || [])
    // Roughly like the stemming of the index, to also mark singular and plural
    .map(part => (part.length > 4 ? part.replace(/(es|s|ing|ed)$/i, "") : part).toLowerCase());
  return [...new Set(parts)].sort((a, b) => b.length - a.length);
}

function wordPattern(stems) {
  return new RegExp(`(?<![\\p{L}\\p{N}])((?:${stems.join("|")})[\\p{L}\\p{N}]*)`, "giu");
}

// Code, bold, emphasis, links, and escaped characters. Not _key or a * b.
const MARKDOWN = /`([^`]+)`|\*\*(?=\S)(.+?)\*\*|(?<![\p{L}\p{N}*])\*(?=[^\s*])([^*]+)\*(?![\p{L}\p{N}*])|(?<![\p{L}\p{N}_])_(?=[^\s_])([^_]+)_(?![\p{L}\p{N}_])|\[([^\]]+)\]\([^)\s]+\)|\\([!-/:-@[-`{-~])/gu;

/** The titles and descriptions of pages are Markdown in the index, unlike the text of sections. */
function plainText(markdown) {
  return markdown.replace(MARKDOWN, (_, code, bold, emphasis, underscored, link, escaped) =>
    code ?? escaped ?? plainText(bold ?? emphasis ?? underscored ?? link));
}

// Text with the words of the query marked, as nodes because it can contain <
function markWords(text, words) {
  const stems = wordStems(words);
  if (!stems.length) return [text];
  // Every other item is a match
  return text.split(wordPattern(stems)).map((part, i) => i % 2 ? searchElement("mark", "", part) : part);
}

/*
 * Snippets: the index only has the beginning of every section. For the results
 * in view, get the passage with the words from the page if they aren't in it.
 */

const SNIPPET_LENGTH = 170;
const snippetPages = new Map();
let snippetObserver = null;

function countStems(text, stems) {
  const found = new Set();
  for (const [match] of text.matchAll(wordPattern(stems))) {
    const lower = match.toLowerCase();
    stems.forEach(stem => { if (lower.startsWith(stem)) found.add(stem); });
  }
  return found.size;
}

/** The text between a headline (or the beginning of the page) and the next headline. */
function sectionText(doc, anchor) {
  const body = doc.querySelector(".article-body");
  const heading = anchor ? doc.getElementById(anchor) : null;
  if (!body || (anchor && !heading)) return "";
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  if (heading) walker.currentNode = heading;
  let text = "";
  let block = null;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.id && node.matches("h1, h2, h3, h4, h5, h6")) break;
      continue;
    }
    if (heading?.contains(node) || node.parentElement.closest("script, style, button, svg")) continue;
    const nodeBlock = node.parentElement.closest("p, li, td, th, pre, div, summary, dt, dd, blockquote");
    text += (nodeBlock !== block ? " " : "") + node.data;
    block = nodeBlock;
  }
  return text.replace(/\s+/g, " ").trim();
}

function bestPassage(text, stems) {
  let best = { count: 0 };
  for (const match of text.matchAll(wordPattern(stems))) {
    // Some text before it, from the beginning of a word
    let start = Math.max(0, match.index - 40);
    if (start) start = text.indexOf(" ", start) + 1;
    if (start > match.index) start = match.index;
    const passage = text.slice(start, start + SNIPPET_LENGTH);
    const count = countStems(passage, stems);
    if (count > best.count) best = { count, start, passage };
    if (count === stems.length) break;
  }
  if (!best.count) return null;
  let { start, passage } = best;
  const end = start + passage.length;
  if (end < text.length) passage = passage.replace(/\s\S*$/, "") + "…";
  return { count: best.count, text: (start ? "…" : "") + passage };
}

async function improveSnippet(el, words) {
  const url = new URL(el.dataset.url, window.location.href);
  if (!snippetPages.has(url.pathname)) {
    snippetPages.set(url.pathname, fetch(url.pathname).then(async response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return new DOMParser().parseFromString(await response.text(), "text/html");
    }));
    // Pages can be large, don't keep all of them
    if (snippetPages.size > 30) snippetPages.delete(snippetPages.keys().next().value);
  }
  try {
    const stems = wordStems(words);
    const text = sectionText(await snippetPages.get(url.pathname), url.hash.slice(1) && decodeURIComponent(url.hash.slice(1)));
    const passage = bestPassage(text, stems);
    if (passage && el.isConnected && passage.count > countStems(el.textContent, stems)) {
      // Keep the height so that the results don't move
      const lines = Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight));
      if (lines) el.style.setProperty("--lines", lines);
      el.replaceChildren(...markWords(passage.text, words));
    }
  } catch (error) {
    // The snippet from the index remains
    snippetPages.delete(url.pathname);
  }
}

function observeSnippets(words) {
  snippetObserver?.disconnect();
  if (navigator.connection?.saveData) return;
  const stems = wordStems(words);
  if (!stems.length) return;
  const observer = snippetObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    observer.unobserve(entry.target);
    improveSnippet(entry.target, words);
  }), { rootMargin: "200px" });
  document.querySelectorAll(".search-snippet").forEach(el => {
    if (countStems(el.textContent, stems) < stems.length) observer.observe(el);
  });
}

function searchSnippet(hit, words) {
  const el = searchElement("p", "search-snippet", ...markWords(hit.anchor ? hit.snippet : plainText(hit.snippet), words));
  el.dataset.url = hit.url;
  return el;
}

function searchLink(className, href, text, words) {
  // .link for in-app navigation
  const link = searchElement("a", "link " + className, ...markWords(text, words));
  link.href = href;
  return link;
}

function renderHits(hits, words) {
  const pages = new Map();
  hits.forEach(hit => pages.set(hit.pageId, [...(pages.get(hit.pageId) || []), hit]));
  return [...pages.values()].map(pageHits => {
    const { pageUrl, pageCrumbs } = pageHits[0];
    const item = searchElement("li", "", searchLink("search-page", pageUrl, plainText(pageCrumbs.at(-1)), words));
    const crumbs = pageCrumbs.slice(0, -1);
    // The version instead of the title of its home page
    const version = getVersionInfo(pageUrl.match(/^\/arangodb\/([^/]+)\/./)?.[1]);
    if (version && crumbs.length > 1) crumbs.splice(0, 2, `ArangoDB ${version.name}`);
    if (crumbs.length) {
      item.append(searchElement("div", "search-crumbs", crumbs.map(plainText).join(" › ")));
    }
    const page = pageHits.find(hit => !hit.anchor);
    if (page?.snippet) item.append(searchSnippet(page, words));
    const sections = pageHits.filter(hit => hit.anchor).map(hit => {
      const section = searchElement("li", "", searchLink("search-section", hit.url, hit.localCrumbs.join(" › "), words));
      if (hit.snippet) section.append(searchSnippet(hit, words));
      return section;
    });
    if (sections.length) item.append(searchElement("ul", "search-sections", ...sections));
    return item;
  });
}

function renderFilters(article, counts, selected, atLeast) {
  article.querySelectorAll(".search-filters").forEach(filters => {
    const param = filters.dataset.filter;
    const { values } = SEARCH_FILTERS[param];
    const names = Object.keys(values).filter(name => counts?.[param][name] || selected[param].includes(name));
    filters.hidden = !counts || !names.length;
    if (filters.hidden) return;
    const focused = filters.contains(document.activeElement) ? document.activeElement.value : null;
    filters.replaceChildren(...["", ...names].map(name => {
      const count = name ? counts[param][name] || 0 : sumCounts(counts[param]);
      const button = searchElement("button", "", `${values[name] || "All"} (${count}${atLeast && count ? "+" : ""})`);
      button.type = "button";
      button.value = name;
      button.setAttribute("aria-pressed", name ? selected[param].includes(name) : !selected[param].length);
      return button;
    }));
    if (focused !== null) [...filters.children].find(button => button.value === focused)?.focus();
  });
}

/** The selected values by filter, from the URL. */
function selectedFilters() {
  const params = new URLSearchParams(window.location.search);
  return Object.fromEntries(Object.entries(SEARCH_FILTERS).map(([param, { values }]) =>
    [param, (params.get(param) || "").split(",").filter(value => values[value])]));
}

/** Shows the results for the URL. Returns whether they have been rendered. */
async function runSearch() {
  if (!isSearchPage()) return false;
  const run = ++searchRun;
  const article = document.querySelector("article.search");
  const [status, results, more] = [".search-status", ".search-results", ".search-more"]
    .map(selector => article.querySelector(selector));
  const params = new URLSearchParams(window.location.search);
  const query = (params.get("q") || "").trim();
  const selected = selectedFilters();
  const limit = historyState().searchLimit || SEARCH_PAGE_SIZE;

  const show = (text, items = [], showMore = false) => {
    status.replaceChildren(text);
    results.replaceChildren(...items);
    more.hidden = !showMore;
  };
  const version = `ArangoDB ${searchVersion().name}`;
  if (query.length < 2) {
    renderFilters(article, null, selected);
    show(`Searches ${version} and the documentation of all other products. Select another version in the navigation. Use "double quotes" for exact phrases.`);
    return true;
  }
  if (!results.childElementCount) status.textContent = "Searching…";

  let found;
  try {
    found = await searchDocs(query, selected, limit);
  } catch (error) {
    console.error("Search failed:", error);
    if (run === searchRun) {
      renderFilters(article, null, selected);
      show("The search is currently not available. Check your connection and try again.");
    }
    return false;
  }
  // Only the latest search counts, and only on the page it was started on
  if (run !== searchRun || !article.isConnected) return false;

  renderFilters(article, found.counts, selected, found.atLeast);
  const scope = `in ${version} and unversioned content`;
  // The number of pages for the selection
  const pages = sumCounts(Object.fromEntries(Object.entries(found.counts.type)
    .filter(([type]) => !selected.type.length || selected.type.includes(type))));
  let text = found.hits.length ? `${pages}${found.atLeast ? "+" : ""} ${pages === 1 ? "page" : "pages"} ${scope}` : `No matches for “${query}” ${scope}`;
  if (found.ignored) {
    const count = found.allWords;
    text = `${count ? `Only ${count} ${count === 1 ? "page has" : "pages have"}` : "Nothing matches"} all words. Without “${found.ignored}”: ${text}`;
  }
  if (found.also.length && found.hits.length) text += `, also for ${found.also.map(other => `“${other}”`).join(", ")}`;
  show(text, renderHits(found.hits, found.words), found.more);
  observeSnippets(found.words);
  return true;
}

/** Called when the version changes. */
function refreshSearch() {
  runSearch();
}

/*
 * Search fields
 */

function searchUrl(query, selected = {}) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  let search = params.toString();
  // Without encoding the comma
  for (const [param, values] of Object.entries(selected)) {
    if (values.length) search += `${search && "&"}${param}=${values.join(",")}`;
  }
  return SEARCH_PATH + (search ? "?" + search : "");
}

/** Changes the URL of the search page without a new history entry and searches. */
function updateSearch(url, limit = SEARCH_PAGE_SIZE) {
  try {
    history.replaceState({ ...historyState(), searchLimit: limit }, document.title, url);
    docsLastFetchedDocKey = docKeyWithoutHash(window.location.href);
  } catch (e) {
    // Browsers limit the rate of history changes
  }
  return runSearch();
}

function submitSearch(input) {
  clearTimeout(searchTimer);
  const query = input.value.trim();
  if (isSearchPage()) {
    updateSearch(searchUrl(query, selectedFilters()));
  } else if (query && window.location.pathname !== SEARCH_PATH) {
    updateHistory(searchUrl(query));
  }
}

/** Called for every displayed page, also after in-app navigation. */
function initSearch() {
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    // The HTML default "Ctrl K" covers the other platforms
    document.querySelectorAll("[data-search-kbd]").forEach(el => el.textContent = "⌘ K");
  }
  const pending = pendingSearch;
  pendingSearch = null;
  if (!isSearchPage()) {
    clearTimeout(searchTimer);
    searchInputs().forEach(input => input.value = "");
    return;
  }

  // Typing may have continued while the page was loading
  const params = new URLSearchParams(window.location.search);
  const query = pending ? pending.value : params.get("q") || "";
  searchInputs().forEach(input => input.value = query);
  const pageInput = document.querySelector("article.search .search-field input");
  if (pending && !pending.input.isConnected) {
    // From the field of the home page, which is gone, to the same one here
    pageInput.focus({ preventScroll: true });
    pageInput.setSelectionRange(...pending.selection);
  } else if (!query && matchMedia("(hover: hover)").matches && !document.activeElement?.matches(".search-field input")) {
    pageInput.focus({ preventScroll: true });
  }

  // The results come after the position has been restored (back button)
  const { scrollY, searchLimit } = historyState();
  updateSearch(pending ? searchUrl(query.trim(), selectedFilters()) : window.location.href, searchLimit).then(rendered => {
    if (rendered && !pending && scrollY) window.scrollTo(window.scrollX, scrollY);
  });
}

document.addEventListener("input", event => {
  const input = event.target;
  if (!input.matches(".search-field input")) return;
  searchInputs().forEach(other => { if (other !== input) other.value = input.value; });
  if (!isSearchPage()) {
    pendingSearch = { input, value: input.value, selection: [input.selectionStart, input.selectionEnd] };
  }
  clearTimeout(searchTimer);
  // Matching the beginning of words needs a lot of the index for one or two
  // letters, so wait whether there are more
  const lastWord = input.value.split(/[\s"]/).at(-1);
  searchTimer = setTimeout(submitSearch, lastWord.length > 0 && lastWord.length < 3 ? 500 : 150, input);
});

document.addEventListener("submit", event => {
  if (!event.target.matches(".search-field")) return;
  event.preventDefault();
  const input = event.target.querySelector("input");
  submitSearch(input);
  // The navigation covers the results on narrow screens
  const nav = document.querySelector(".main-nav.active");
  if (nav) {
    nav.classList.remove("active");
    input.blur();
  }
});

document.addEventListener("focusin", event => {
  // Load the index before the first character
  if (event.target.matches(".search-field input")) getSearchClient().catch(() => {});
});

document.addEventListener("click", event => {
  const filter = event.target.closest(".search-filters button");
  if (filter) {
    // Any number of values, or all
    const selected = selectedFilters();
    const param = filter.closest(".search-filters").dataset.filter;
    const { value } = filter;
    selected[param] = !value ? [] : selected[param].includes(value)
      ? selected[param].filter(other => other !== value) : [...selected[param], value];
    updateSearch(searchUrl(new URLSearchParams(window.location.search).get("q"), selected));
  } else if (event.target.closest(".search-more")) {
    updateSearch(window.location.href, (historyState().searchLimit || SEARCH_PAGE_SIZE) + SEARCH_PAGE_SIZE);
  }
});

function focusSearch() {
  const visible = input => input && input.checkVisibility({ visibilityProperty: true }) && input.getBoundingClientRect().right > 0;
  // The wide field if the page has one that is in view
  const pageInput = document.querySelector(".page-search input");
  const sidebarInput = document.querySelector(".sidebar-search input");
  const inView = visible(pageInput) && pageInput.getBoundingClientRect().bottom > 0;
  // Without waiting for the sidebar to slide out
  const collapsed = document.body.classList.contains("sidebar-collapsed") && !matchMedia("(max-width: 768px)").matches;
  const input = !inView && !collapsed && visible(sidebarInput) ? sidebarInput : pageInput;
  if (input) {
    input.focus();
    input.select();
  } else {
    // The sidebar is collapsed
    updateHistory(SEARCH_PATH);
  }
}

document.addEventListener("keydown", event => {
  const target = event.target;
  const typing = target.matches?.("input, textarea, select, [contenteditable]");
  if ((event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey)
      || (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey)) {
    event.preventDefault();
    focusSearch();
    return;
  }

  // From the field to the results and between them with the arrow keys
  if ((event.key === "ArrowDown" || event.key === "ArrowUp") && isSearchPage() && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    const links = [...document.querySelectorAll(".search-results a")];
    const index = links.indexOf(target);
    const inField = target.matches?.(".search-field input");
    if (index === -1 && !(inField && event.key === "ArrowDown")) return;
    const next = event.key === "ArrowDown" ? links[index + 1] : links[index - 1] || document.querySelector(".page-search input");
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
});
