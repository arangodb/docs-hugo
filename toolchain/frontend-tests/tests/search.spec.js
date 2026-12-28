// The search fields and the search page (Hugo's client-side search index)
const { test, expect, open, waitForApp, chooseVersion } = require("./fixtures");

const PATH = "/arangodb/stable/graphs/";
const isMobile = page => page.evaluate(() => matchMedia("(max-width: 768px)").matches);
const pageField = page => page.locator(".page-search input");
const sidebarField = page => page.locator(".sidebar-search input");
const results = page => page.locator(".search-results > li");
const links = page => page.locator(".search-results a");

async function openMenu(page) {
  if (await isMobile(page)) await page.locator(".sidebar-toggle-navigation").click();
}

async function resultPaths(page) {
  await expect(results(page).first()).toBeVisible();
  return links(page).evaluateAll(els => els.map(el => el.getAttribute("href")));
}

test("typing in the sidebar shows results in the content area", async ({ page }) => {
  await open(page, PATH);
  await openMenu(page);
  await sidebarField(page).click();
  await page.keyboard.type("shortest path", { delay: 30 });
  await expect(page).toHaveURL(/\/search\/\?q=shortest\+path$/);
  // The field keeps the focus, and the wide field has the whole query
  await expect(sidebarField(page)).toBeFocused();
  await expect(pageField(page)).toHaveValue("shortest path");
  await expect(links(page).first()).toHaveAttribute("href", "/arangodb/stable/aql/graph-queries/shortest-path/");
  // Submitting reveals the results behind the menu on narrow screens
  await page.keyboard.press("Enter");
  await links(page).first().click();
  await waitForApp(page);
  await expect(page.locator("h1")).toHaveText(/shortest path/i);
  await expect(sidebarField(page)).toHaveValue("");
});

test("typing continues in the wide field when starting on the home page", async ({ page }) => {
  await open(page, "/");
  await pageField(page).click();
  await page.keyboard.type("levenshtein distance", { delay: 60 });
  await expect(page).toHaveURL(/\/search\/\?q=levenshtein\+distance$/);
  await expect(pageField(page)).toBeFocused();
  await expect(pageField(page)).toHaveValue("levenshtein distance");
  await expect(links(page).filter({ hasText: "LEVENSHTEIN_DISTANCE" }).first())
    .toHaveAttribute("href", "/arangodb/stable/aql/functions/string/#levenshtein_distance");
});

test("results link to headlines, and going back restores them", async ({ page }) => {
  await open(page, "/search/?q=date_add");
  const link = page.locator('.search-section[href$="/aql/functions/date/#date_add"]');
  await expect(link).toBeVisible();
  const before = await links(page).count();
  await page.locator(".search-more").click();
  await expect.poll(() => links(page).count()).toBeGreaterThan(before);
  const count = await links(page).count();
  const last = links(page).last();
  await last.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300); // saved with a delay
  const scrollY = await page.evaluate(() => window.scrollY);
  await last.click();
  await waitForApp(page);
  expect(new URL(page.url()).pathname).not.toBe("/search/");
  await page.goBack();
  await waitForApp(page);
  await expect(pageField(page)).toHaveValue("date_add");
  await expect(links(page)).toHaveCount(count);
  await expect.poll(() => page.evaluate(y => Math.abs(window.scrollY - y), scrollY)).toBeLessThan(5);
});

test("a search adds a single history entry", async ({ page }) => {
  await open(page, PATH);
  await openMenu(page);
  await sidebarField(page).click();
  await page.keyboard.type("vector index", { delay: 200 });
  await expect(results(page).first()).toBeVisible();
  await page.goBack();
  await waitForApp(page);
  expect(new URL(page.url()).pathname).toBe(PATH);
});

test("only finds unversioned pages and those of the selected version", async ({ page }) => {
  for (const version of ["3.11", "stable"]) {
    await open(page, `/arangodb/${version}/`);
    for (const query of ["backup", "collection", "python driver"]) {
      await open(page, `/search/?q=${query}`);
      const versions = (await resultPaths(page)).flatMap(path => path.match(/^\/arangodb\/([^/]+)\//)?.[1] ?? []);
      expect(new Set([...versions, version])).toEqual(new Set([version]));
    }
    await open(page, "/search/?q=python driver");
    expect(await resultPaths(page)).toContain("/ecosystem/drivers/python/");
  }
});

test("switching the version updates the results", async ({ page }) => {
  await open(page, "/search/?q=aql traversal");
  await expect(links(page).filter({ hasText: /traversal/i }).first()).toHaveAttribute("href", /^\/arangodb\/stable\//);
  await openMenu(page);
  await page.locator(".main-nav .nav-section-sticky .expand-nav").click();
  await chooseVersion(page, "3.12");
  await expect(page.locator(".search-status")).toContainText("ArangoDB 3.12");
  await expect(page.locator('.search-results a[href^="/arangodb/3.12/"]').first()).toBeAttached();
  await expect(page.locator('.search-results a[href^="/arangodb/stable/"]')).toHaveCount(0);
});

test("filter by product", async ({ page }) => {
  await open(page, "/search/?q=backup");
  await page.locator('.search-filters button[value="amp"]').click();
  await expect(page).toHaveURL(/in=amp/);
  await expect(page.locator('.search-filters button[value="amp"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.search-results a:not([href^="/amp/"])')).toHaveCount(0);
  expect((await resultPaths(page)).length).toBeGreaterThan(0);
});

test("filter by one or more content types", async ({ page }) => {
  await open(page, "/search/?q=shortest path");
  const button = value => page.locator(`.search-filters button[value="${value}"]`);
  await button("release-notes").click();
  await expect(page.locator('.search-results a:not([href*="/release-notes/"])')).toHaveCount(0);
  await button("guide").click();
  await expect(page).toHaveURL(/type=release-notes,guide$/);
  await button("release-notes").click();
  await expect(page).toHaveURL(/type=guide$/);
  await expect(page.locator('.search-results a[href*="/release-notes/"]')).toHaveCount(0);
  expect((await resultPaths(page)).length).toBeGreaterThan(0);

  await open(page, "/search/?q=index&type=reference,http-api");
  for (const path of await resultPaths(page)) {
    expect(path).toMatch(/\/(functions|high-level-operations|operators|options|javascript-api|oasisctl|http-api|api|[^/]*reference[^/]*|error-codes|exit-codes)(\/|$)/);
  }
});

test("finds functions and operations by name", async ({ page }) => {
  for (const [query, url] of [
    ["for", "/aql/high-level-operations/for/"],
    ["aql with", "/aql/high-level-operations/with/"],
    ["dateadd", "/aql/functions/date/#date_add"],
    ["Regex Replace", "/aql/functions/string/#regex_replace"],
  ]) {
    await open(page, `/search/?q=${query}`);
    await expect(results(page).first().locator(`a[href="/arangodb/stable${url}"]`)).toBeVisible();
  }
});

test("finds pages by the keywords in the front matter", async ({ page }) => {
  for (const [query, url] of [
    ["forgot password", "/arangodb/stable/operations/security/change-root-password/"],
    ["neo4j", "/contextual-data-platform/cypher-to-aql/"],
  ]) {
    await open(page, `/search/?q=${query}`);
    await expect(links(page).first()).toHaveAttribute("href", url);
  }
});

test("titles and descriptions don't show Markdown", async ({ page }) => {
  await open(page, "/search/?q=oasisctl");
  await expect(page.locator(".search-results")).toContainText("The oasisctl tool for AMP");
  await expect(page.locator(".search-results")).not.toContainText("_oasisctl_");
  await open(page, "/search/?q=single sign-on");
  await expect(page.locator(".search-results")).toContainText("AMP supports Single Sign-On (SSO)");
  // But underscores and asterisks in text and names remain
  expect(await page.evaluate(() => ["`_key` and _from", "a * b * c", "**c**reate [x](y)", "The _db_ object"].map(plainText)))
    .toEqual(["_key and _from", "a * b * c", "create x", "The db object"]);
});

test("finds the terms we use for synonyms", async ({ page }) => {
  await open(page, "/search/?q=group by");
  await expect(links(page).first()).toHaveAttribute("href", "/arangodb/stable/aql/high-level-operations/collect/");
  await expect(page.locator(".search-status")).toContainText("also for “COLLECT”");
  // Not for exact phrases
  await open(page, '/search/?q="group by"');
  await expect(results(page).first()).toBeVisible();
  await expect(page.locator(".search-status")).not.toContainText("also for");
});

test("snippets show the passage with the words", async ({ page }) => {
  await open(page, "/search/?q=memory limit&type=guide");
  // The beginning of the section, which is in the index, has only one of the words
  const section = page.locator(".search-results li").filter({
    has: page.locator('> a[href$="/reduce-memory-footprint/#aql-query-memory-usage"]'),
  }).last();
  const snippet = section.locator(".search-snippet").first();
  await snippet.scrollIntoViewIfNeeded();
  await expect(snippet.locator("mark", { hasText: "limit" }).first()).toBeVisible();
  await expect(snippet).toContainText("memory limit");
});

test("lenient with typos and words that don't match", async ({ page }) => {
  await open(page, "/search/?q=trasnaction");
  expect(await resultPaths(page)).toContain("/arangodb/stable/develop/transactions/");
  await open(page, "/search/?q=fitler");
  expect(await resultPaths(page)).toContain("/arangodb/stable/aql/high-level-operations/filter/");
  await expect(page.locator(".search-status")).toContainText("also for “filter”");
  await open(page, "/search/?q=vector index qzxwvjk");
  await expect(page.locator(".search-status")).toContainText("Without “qzxwvjk”");
  expect(await resultPaths(page)).toContain("/arangodb/stable/indexes-and-search/indexing/working-with-indexes/vector-indexes/");
  await open(page, "/search/?q=qzxwvjk");
  await expect(page.locator(".search-status")).toContainText("No matches");
});

test("keyboard: shortcuts and arrow keys", async ({ page }) => {
  test.skip(await page.evaluate(() => matchMedia("(hover: none)").matches), "No keyboard");
  await open(page, PATH);
  await page.keyboard.press("/");
  await expect(sidebarField(page)).toBeFocused();
  await expect(sidebarField(page)).toHaveValue("");
  await page.keyboard.type("smartgraphs");
  await expect(results(page).first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(links(page).first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(pageField(page)).toBeFocused();

  // With a collapsed sidebar, there is only the field of the search page
  await open(page, PATH);
  await page.locator(".sidebar-collapse").click();
  await page.keyboard.press("Control+k");
  await expect(page).toHaveURL(/\/search\/$/);
  await expect(pageField(page)).toBeFocused();
});

test("queries are shown as text", async ({ page }) => {
  await open(page, "/search/?q=" + encodeURIComponent('<img src=x onerror="window.hacked=1"> [('));
  await expect(page.locator(".search-status")).not.toBeEmpty();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
  await expect(page.locator(".search-status img, .search-results img")).toHaveCount(0);
});

test("says so if the index can't be loaded", async ({ page }) => {
  await page.route("**/_search/meta.json", route => route.abort());
  await open(page, "/search/?q=backup");
  await expect(page.locator(".search-status")).toContainText("currently not available");
});
