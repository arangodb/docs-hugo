const { test, expect, open, waitForApp, ARANGODB, versionedHeader, versionControl, selectedVersion, chooseVersion, storedVersions } = require("./fixtures");

const CDP = "/contextual-data-platform/";

const PATH = "aql/fundamentals/subqueries/";

async function showNav(page) {
  const toggle = page.locator(".sidebar-toggle-navigation");
  if (await toggle.isVisible()) await toggle.click();
}

test("shows the version selector on versioned pages with the version of the page", async ({ page }) => {
  await open(page, `/arangodb/stable/${PATH}`);
  await showNav(page);
  await expect(versionControl(page)).toBeVisible();
  expect(await selectedVersion(page)).toBe("stable");
  // Only the navigation of the selected version is shown
  const lists = page.locator(`.main-nav .nav-section:has(> .nav-section-sticky[data-product="${ARANGODB}"]) > .nav-ol[data-version]`);
  await expect(lists.locator("visible=true")).toHaveCount(1);
  await expect(page.locator(`.main-nav .nav-section:has(> .nav-section-sticky[data-product="${ARANGODB}"]) > .nav-ol.selected-version`)).toHaveAttribute("data-version", "stable");
});

test("hides the version selector while the ArangoDB section is collapsed", async ({ page }) => {
  await open(page, "/amp/");
  await showNav(page);
  const selector = versionControl(page);
  await expect(selector).toBeHidden();
  const header = versionedHeader(page);
  await header.locator(".expand-nav").click();
  await expect(selector).toBeVisible();
  await header.locator(".expand-nav").click();
  await expect(selector).toBeHidden();
});

test("switches to the same page in another version", async ({ page }) => {
  await open(page, `/arangodb/stable/${PATH}`);
  await showNav(page);
  await chooseVersion(page, "devel");
  await expect(page).toHaveURL(`/arangodb/devel/${PATH}`);
  await waitForApp(page);
  await expect(page.locator(`.main-nav .nav-section:has(> .nav-section-sticky[data-product="${ARANGODB}"]) > .nav-ol.selected-version`)).toHaveAttribute("data-version", "devel");
  expect((await storedVersions(page))[ARANGODB]).toBe("devel");
  // The version is remembered on unversioned pages
  await open(page, "/amp/");
  await showNav(page);
  await versionedHeader(page).locator(".expand-nav").click();
  expect(await selectedVersion(page)).toBe("devel");
});

test("takes over the version stored before there were multiple versioned products", async ({ page }) => {
  await open(page, "/amp/");
  await page.evaluate(() => {
    localStorage.removeItem("docs-versions");
    localStorage.setItem("docs-version", "devel");
  });
  await open(page, "/amp/");
  await showNav(page);
  await versionedHeader(page).locator(".expand-nav").click();
  expect(await selectedVersion(page)).toBe("devel");
  expect(await page.evaluate(() => localStorage.getItem("docs-version"))).toBeNull();
  expect((await storedVersions(page))[ARANGODB]).toBe("devel");
});

test("links from unversioned pages go to the selected version", async ({ page }) => {
  await open(page, `/arangodb/devel/${PATH}`);
  // Links to arangodb/3.12/ in the source
  await open(page, "/get-started/what-is-arango/");
  const hrefs = (await page.locator(`#main-content a.link[href^="${ARANGODB}"]:not(.nav-prev, .nav-next)`)
    .evaluateAll(els => els.map(el => el.getAttribute("href"))))
    .filter(href => href != ARANGODB);
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) expect(href).toMatch(new RegExp(`^${ARANGODB}devel/`));
});

test("links of version alias pages stay on the alias", async ({ page }) => {
  await open(page, `/arangodb/stable/${PATH}`);
  const hrefs = await page.locator(`#main-content a.link:not([target])[href^="${ARANGODB}"]`)
    .evaluateAll(els => els.map(el => el.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  // Except for the unversioned root page of the product (breadcrumbs)
  for (const href of hrefs.filter(href => href != ARANGODB)) {
    expect(href).toMatch(new RegExp(`^${ARANGODB}stable/`));
  }
});

test("search is filtered by the selected version of every versioned product", async ({ page }) => {
  await open(page, `/arangodb/devel/${PATH}`);
  const content = await page.locator('meta[name="docsearch:version"]').getAttribute("content");
  expect(content.split(",")).toContain("arangodb@devel");
  expect(content.split(",")).not.toContain("arangodb@stable");
  expect(await page.evaluate(() => getVersionFacetFilters())).toContainEqual(["version:arangodb@devel"]);
});

test("has an independent version selector per versioned product", async ({ page }) => {
  const CDP_PAGE = `${CDP}stable/autograph/`;
  await open(page, `/arangodb/stable/${PATH}`);
  await open(page, CDP_PAGE);
  await showNav(page);
  await versionedHeader(page).locator(".expand-nav").click();
  await expect(versionControl(page, CDP)).toBeVisible();
  expect(await selectedVersion(page, CDP)).toBe("stable");
  expect(await selectedVersion(page)).toBe("stable");
  // Opening one menu closes the other
  await versionControl(page).click();
  await expect(versionControl(page)).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await versionControl(page, CDP).click();
  await expect(versionControl(page, CDP)).toHaveAttribute("aria-expanded", "true");
  await versionControl(page).click();
  await expect(versionControl(page, CDP)).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Escape");
  // Choosing a version of another product stays on the page
  await chooseVersion(page, "devel");
  await expect(page).toHaveURL(CDP_PAGE);
  expect(await selectedVersion(page)).toBe("devel");
  expect(await selectedVersion(page, CDP)).toBe("stable");
  expect(await storedVersions(page)).toMatchObject({ [ARANGODB]: "devel", [CDP]: "stable" });
  for (const [product, version] of [[ARANGODB, "devel"], [CDP, "stable"]]) {
    await expect(page.locator(`.main-nav .nav-section:has(> .nav-section-sticky[data-product="${product}"]) > .nav-ol.selected-version`))
      .toHaveAttribute("data-version", version);
  }
});

test("links from unversioned pages go to the selected version of each product", async ({ page }) => {
  await open(page, `/arangodb/devel/${PATH}`);
  await open(page, `${CDP}4.x/`);
  // Links to arangodb/3.12/ and contextual-data-platform/4.x/ in the source
  await open(page, "/get-started/what-is-arango/");
  const hrefs = await page.locator("#main-content a.link:not(.nav-prev, .nav-next)")
    .evaluateAll(els => els.map(el => el.getAttribute("href")));
  const arangodb = hrefs.filter(href => href.startsWith(ARANGODB) && href != ARANGODB);
  const cdp = hrefs.filter(href => href.startsWith(CDP) && href != CDP);
  expect(arangodb.length).toBeGreaterThan(0);
  expect(cdp.length).toBeGreaterThan(0);
  for (const href of arangodb) expect(href).toMatch(new RegExp(`^${ARANGODB}devel/`));
  for (const href of cdp) expect(href).toMatch(new RegExp(`^${CDP}4\\.x/`));
});

test("links between versioned products keep the version as written", async ({ page }) => {
  await open(page, `/arangodb/devel/${PATH}`);
  // Links to arangodb/3.12/ in the source
  for (const path of [`${CDP}4.x/cypher-to-aql/`, `${CDP}stable/cypher-to-aql/`]) {
    await open(page, path);
    const hrefs = await page.locator(`#main-content a.link:not([target])[href^="${ARANGODB}"]`)
      .evaluateAll(els => els.map(el => el.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toMatch(new RegExp(`^${ARANGODB}3\\.12/`));
  }
});

test("previous/next links at product boundaries use the selected version", async ({ page }) => {
  await open(page, `${CDP}4.x/`);
  // The root page of the product links to the first page of the selected version
  await open(page, CDP);
  await expect(page.locator(".nav-next")).toHaveAttribute("href", `${CDP}4.x/`);
  // The page after the product links back to the last page of the selected version
  await open(page, "/amp/");
  await expect(page.locator(".nav-prev")).toHaveAttribute("href", new RegExp(`^${CDP}4\\.x/`));
});
