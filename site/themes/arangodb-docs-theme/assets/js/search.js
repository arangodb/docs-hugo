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

const SEARCH_GROUPS = {
  "arangodb": "ArangoDB",
  "contextual-data-platform": "Contextual Data Platform",
  "amp": "Managed Platform (AMP)",
  "other": "Get started & Ecosystem",
  "release-notes": "Release notes",
};
const SEARCH_PAGE_SIZE = 20;
// The release notes mention everything and have short headlines, so that they
// would often rank above the actual documentation...
const RELEASE_NOTES_WEIGHT = 0.6;
// ...which is fine if the query is about changes
const ABOUT_CHANGES = /\b(release|new|change[sd]?|changelog|incompatib\w*|known issues?|v?\d+\.\d+)\b/i;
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
 * Query
 */

function searchWords(query) {
  // Quoted phrases stay together
  const words = query.match(/"[^"]+"|[^"\s]+/g) || [];
  const relevant = words.filter(word => !STOP_WORDS.has(word));
  return relevant.length ? relevant : words;
}

async function searchOnce(client, query, group, limit) {
  const run = (groups, limit) => client.search(query, {
    limit,
    filters: { "params.searchversion": [searchVersion().alias, "unversioned"], "params.searchgroup": groups },
  });
  // The other groups are only for the numbers on the filters
  const docs = Object.keys(SEARCH_GROUPS).filter(name => name !== "release-notes");
  const all = !SEARCH_GROUPS[group];
  const [main, notes] = await Promise.all([
    run(docs, all ? limit : 0),
    run(["release-notes"], all || group === "release-notes" ? limit : 0),
  ]);
  const counts = { ...main.facets?.["params.searchgroup"], ...notes.facets?.["params.searchgroup"] };
  let hits, total;
  if (all) {
    const weight = ABOUT_CHANGES.test(query) ? 1 : RELEASE_NOTES_WEIGHT;
    hits = [...main.results, ...notes.results.map(hit => ({ ...hit, score: hit.score * weight }))]
      .sort((a, b) => b.score - a.score).slice(0, limit);
    total = main.total + notes.total;
  } else {
    const result = group === "release-notes" ? notes : await run([group], limit);
    hits = result.results;
    total = result.total;
  }
  return { hits, total, counts };
}

const hasMatches = result => Object.keys(result.counts).length > 0;

async function searchDocs(query, group, limit) {
  const client = await getSearchClient();
  const words = searchWords(query);
  const result = { ...await searchOnce(client, words.join(" "), group, limit), words };
  if (hasMatches(result) || words.length < 2 || words.length > 8) return result;

  // Nothing has all of the words: leave out the one without which the others match best
  let best = null;
  for (const word of words) {
    const rest = words.filter(other => other !== word);
    if (!rest.length) continue;
    const candidate = await searchOnce(client, rest.join(" "), "", 1);
    if (hasMatches(candidate) && (!best || candidate.hits[0].score > best.score)) {
      best = { score: candidate.hits[0].score, word, rest };
    }
  }
  if (!best) return result;
  return { ...await searchOnce(client, best.rest.join(" "), group, limit), words: best.rest, ignored: best.word };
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

// Text with the words of the query marked, as nodes because it can contain <
function markWords(text, words) {
  // Titles can contain Markdown
  text = text.replace(/`/g, "");
  const parts = words.flatMap(word => word.match(/[\p{L}\p{N}]+/gu) || [])
    // Roughly like the stemming of the index, to also mark singular and plural
    .map(part => part.length > 4 ? part.replace(/(es|s|ing|ed)$/i, "") : part)
    .sort((a, b) => b.length - a.length);
  if (!parts.length) return [text];
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])((?:${parts.join("|")})[\\p{L}\\p{N}]*)`, "giu");
  // Every other item is a match
  return text.split(pattern).map((part, i) => i % 2 ? searchElement("mark", "", part) : part);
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
    const item = searchElement("li", "", searchLink("search-page", pageUrl, pageCrumbs.at(-1), words));
    const crumbs = pageCrumbs.slice(0, -1);
    // The version instead of the title of its home page
    const version = getVersionInfo(pageUrl.match(/^\/arangodb\/([^/]+)\/./)?.[1]);
    if (version && crumbs.length > 1) crumbs.splice(0, 2, `ArangoDB ${version.name}`);
    if (crumbs.length) {
      item.append(searchElement("div", "search-crumbs", crumbs.join(" › ").replace(/`/g, "")));
    }
    const page = pageHits.find(hit => !hit.anchor);
    if (page?.snippet) item.append(searchElement("p", "search-snippet", ...markWords(page.snippet, words)));
    const sections = pageHits.filter(hit => hit.anchor).map(hit => {
      const section = searchElement("li", "", searchLink("search-section", hit.url, hit.localCrumbs.join(" › "), words));
      if (hit.snippet) section.append(searchElement("p", "search-snippet", ...markWords(hit.snippet, words)));
      return section;
    });
    if (sections.length) item.append(searchElement("ul", "search-sections", ...sections));
    return item;
  });
}

function renderFilters(filters, counts, selected) {
  const names = Object.keys(SEARCH_GROUPS).filter(name => counts[name] || name === selected);
  filters.hidden = !names.length;
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const focused = filters.contains(document.activeElement) ? document.activeElement.value : null;
  filters.replaceChildren(...["", ...names].map(name => {
    const button = searchElement("button", "", `${name ? SEARCH_GROUPS[name] : "All"} (${name ? counts[name] || 0 : total})`);
    button.type = "button";
    button.value = name;
    button.setAttribute("aria-pressed", name === selected);
    return button;
  }));
  if (focused !== null) [...filters.children].find(button => button.value === focused)?.focus();
}

/** Shows the results for the URL. Returns whether they have been rendered. */
async function runSearch() {
  if (!isSearchPage()) return false;
  const run = ++searchRun;
  const article = document.querySelector("article.search");
  const [filters, status, results, more] = [".search-filters", ".search-status", ".search-results", ".search-more"]
    .map(selector => article.querySelector(selector));
  const params = new URLSearchParams(window.location.search);
  const query = (params.get("q") || "").trim();
  const group = SEARCH_GROUPS[params.get("in")] ? params.get("in") : "";
  const limit = historyState().searchLimit || SEARCH_PAGE_SIZE;

  const show = (text, items = [], showMore = false) => {
    status.replaceChildren(text);
    results.replaceChildren(...items);
    more.hidden = !showMore;
  };
  const version = `ArangoDB ${searchVersion().name}`;
  if (query.length < 2) {
    filters.hidden = true;
    show(`Searches ${version} and the documentation of all other products. Select another version in the navigation. Use "double quotes" for exact phrases.`);
    return true;
  }
  if (!results.childElementCount) status.textContent = "Searching…";

  let found;
  try {
    found = await searchDocs(query, group, limit);
  } catch (error) {
    console.error("Search failed:", error);
    if (run === searchRun) {
      filters.hidden = true;
      show("The search is currently not available. Check your connection and try again.");
    }
    return false;
  }
  // Only the latest search counts, and only on the page it was started on
  if (run !== searchRun || !article.isConnected) return false;

  renderFilters(filters, found.counts, group);
  const scope = `in ${version} and unversioned content`;
  const pages = group ? found.counts[group] : Object.values(found.counts).reduce((sum, count) => sum + count, 0);
  let text = found.total ? `${pages} ${pages === 1 ? "page" : "pages"} ${scope}` : `No matches for “${query}” ${scope}`;
  if (found.ignored) text = `Nothing matches all words. Without “${found.ignored}”: ${text}`;
  show(text, renderHits(found.hits, found.words), found.total > found.hits.length);
  return true;
}

/** Called when the version changes. */
function refreshSearch() {
  runSearch();
}

/*
 * Search fields
 */

function searchUrl(query, group) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (group) params.set("in", group);
  const search = params.toString();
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
  const group = isSearchPage() ? new URLSearchParams(window.location.search).get("in") : "";
  if (isSearchPage()) {
    updateSearch(searchUrl(query, group));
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
  updateSearch(pending ? searchUrl(query.trim(), params.get("in")) : window.location.href, searchLimit).then(rendered => {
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
  const query = () => new URLSearchParams(window.location.search);
  if (filter) {
    updateSearch(searchUrl(query().get("q"), filter.value));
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
