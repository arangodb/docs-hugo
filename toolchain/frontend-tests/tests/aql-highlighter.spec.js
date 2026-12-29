const { test, expect, open, waitForApp, copied } = require("./fixtures");

const TOOL_PAGE = "/ecosystem/aql-highlighter/";
// Pages with many different language constructs and functions
const AQL_PAGES = [
  "/arangodb/stable/aql/operators/",
  "/arangodb/stable/aql/fundamentals/syntax/",
  "/arangodb/stable/aql/fundamentals/data-types/",
  "/arangodb/stable/aql/graph-queries/traversals/",
  "/arangodb/stable/aql/high-level-operations/collect/",
  "/arangodb/stable/aql/functions/date/",
  "/arangodb/stable/aql/functions/arangosearch/",
];

async function openTool(page) {
  await open(page, TOOL_PAGE);
  await expect(page.locator(".aql-highlighter")).toHaveClass(/ready/);
  return {
    input: page.locator(".aql-highlighter-input"),
    preview: page.locator(".aql-highlighter-preview"),
    status: page.locator(".aql-highlighter-status"),
    button: name => page.locator(`.aql-highlighter [data-action="${name}"]`),
    palette: name => page.locator(`.aql-highlighter-palette input[value="${name}"]`),
  };
}

test.describe("AQL highlighter", () => {
  test("highlights like the code blocks", async ({ page }) => {
    await openTool(page);
    const { differences, count } = await page.evaluate(async pages => {
      // The style per character, whitespace has none
      const palette = JSON.parse(document.querySelector(".aql-highlighter-palettes").textContent).light;
      const styles = (tokens, styleOf) => tokens.flatMap(([text, cls]) =>
        [...text].filter(char => /\S/.test(char)).map(char => char + JSON.stringify(styleOf(cls))));
      const host = document.createElement("div");
      host.className = "chroma";
      document.body.append(host);
      const cache = {};
      const chromaStyle = cls => cache[cls] ??= (() => {
        const span = document.createElement("span");
        span.className = cls;
        host.append(span);
        const { color, fontWeight, fontStyle } = getComputedStyle(span);
        return [color, fontWeight >= 600, fontStyle === "italic"];
      })();
      const toolStyle = cls => {
        const { color, bold, italic } = palette[cls];
        const rgb = color.match(/[0-9a-f]{2}/gi).map(hex => parseInt(hex, 16));
        return [`rgb(${rgb.join(", ")})`, bold, italic];
      };
      const differences = [];
      let count = 0;
      for (const url of pages) {
        const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), "text/html");
        for (const code of doc.querySelectorAll("code.language-aql")) {
          count++;
          const expected = styles([...code.querySelectorAll("span:not(.line, .cl)")].map(el => [el.textContent, el.className]), chromaStyle);
          const actual = styles(AqlHighlighter.tokenize(code.textContent).filter(token => token.cls).map(({ text, cls }) => [text, cls]), toolStyle);
          const index = expected.findIndex((value, i) => value !== actual[i]);
          if (index >= 0 || expected.length !== actual.length) {
            differences.push({ url, code: code.textContent, expected: expected[index], actual: actual[index] });
          }
        }
      }
      return { differences, count };
    }, AQL_PAGES);
    expect(count).toBeGreaterThan(100);
    expect(differences).toEqual([]);
  });

  test("copies colored text without a background", async ({ page }) => {
    const tool = await openTool(page);
    await tool.input.fill("FOR d IN c\n  RETURN \"<b>\" /* a\n\n  b */");
    await tool.button("copy").click();
    await expect(tool.status).toHaveText("Copied with colors");
    const result = await copied(page);
    expect(result["text/plain"]).toBe("FOR d IN c\n  RETURN \"<b>\" /* a\n\n  b */");
    const html = result["text/html"];
    expect(html).not.toContain("background");
    expect(html).toMatch(/<span style="font-family: [^"]+; color: #204a87; font-weight: bold;">FOR<\/span>/);
    const lines = await page.evaluate(html => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return [...doc.body.firstElementChild.children].map(line => line.tagName === "BR" ? "BR"
        : [line.textContent, line.lastElementChild.style.fontStyle, [...line.childNodes].every(node => node.style?.fontFamily)]);
    }, html);
    expect(lines).toEqual([
      ["FOR d IN c", "", true],
      ["\u00a0 RETURN \"<b>\" /* a", "italic", true],
      "BR",
      ["\u00a0 b */", "italic", true],
    ]);
  });

  test("uses the dark palette and copies the HTML source code", async ({ page }) => {
    const tool = await openTool(page);
    await tool.input.fill("RETURN 1 < 2");
    await tool.palette("dark").check();
    await expect(tool.preview.locator("span").first()).toHaveCSS("color", "rgb(255, 100, 103)");
    await tool.button("copy-html").click();
    await expect(tool.status).toHaveText("Copied HTML source code");
    const html = await copied(page);
    expect(html).toMatch(/^<pre style="[^"]*"><code style="[^"]*">.*<\/code><\/pre>$/);
    expect(html).toContain('<span style="color: #ff6467; font-weight: bold;">RETURN</span> ');
    expect(html).toContain("&#60;");
  });

  test("replaces non-breaking spaces outside of strings", async ({ page }) => {
    const tool = await openTool(page);
    await tool.input.fill("RETURN\u00a0\"a\u00a0b\"");
    await tool.button("copy").click();
    await expect(tool.status).toHaveText("Copied with colors");
    expect((await copied(page))["text/plain"]).toBe("RETURN \"a\u00a0b\"");
  });

  test("formats the query", async ({ page }) => {
    const tool = await openTool(page);
    await tool.input.fill("for u in users filter u.age>=18 return {name:u.name}");
    await tool.button("format").click();
    await expect(tool.input).toHaveValue("FOR u IN users\n  FILTER u.age >= 18\n  RETURN { name: u.name }");
    await expect(tool.preview).toHaveText(/^FOR u IN users\n/, { useInnerText: true });
    await expect(tool.status).toHaveText("Formatted");
  });

  test("keeps a query it cannot format", async ({ page }) => {
    const tool = await openTool(page);
    await tool.input.fill("return (1");
    await tool.button("format").click();
    await expect(tool.status).toHaveText("Cannot format the query. The bracket ( is not closed.");
    await expect(tool.input).toHaveValue("return (1");
  });

  test("disables the buttons without a query", async ({ page }) => {
    const tool = await openTool(page);
    await expect(tool.button("copy")).toBeEnabled();
    await tool.input.fill(" ");
    for (const name of ["format", "copy", "copy-html"]) await expect(tool.button(name)).toBeDisabled();
  });

  test("works after navigating to the page and back", async ({ page }) => {
    await open(page, "/ecosystem/");
    await page.evaluate(path => { history.pushState({}, "", path); loadPage(location.href); }, TOOL_PAGE);
    await waitForApp(page);
    await expect(page.locator(".aql-highlighter")).toHaveClass(/ready/);
    await page.goBack();
    await waitForApp(page);
    await page.goForward();
    await waitForApp(page);
    await expect(page.locator(".aql-highlighter")).toHaveClass(/ready/);
    await expect(page.locator(".aql-highlighter-preview span").first()).toBeVisible();
  });
});

// Input and expected outcome. The latter also has to stay the same if formatted again.
const FORMAT_CASES = {
  "scopes and subqueries": [
    "with a, b for u in a let f=(for v in 1..2 outbound u graph 'g' prune v.x==1 options {order:'bfs'} return v)[0] sort u.x desc limit 5,10 return merge(u,{f})",
    `WITH a, b
FOR u IN a
  LET f = (
    FOR v IN 1..2 OUTBOUND u GRAPH 'g'
      PRUNE v.x == 1
      OPTIONS { order: 'bfs' }
      RETURN v
  )[0]
  SORT u.x DESC
  LIMIT 5, 10
  RETURN MERGE(u, { f })`,
  ],
  "data modification": [
    "upsert {_key:'a'} insert {_key:'a',n:1} update {n:OLD.n+1} in c options {keepNull:false} return NEW",
    `UPSERT { _key: 'a' }
INSERT { _key: 'a', n: 1 }
UPDATE { n: OLD.n + 1 } IN c OPTIONS { keepNull: false }
RETURN NEW`,
  ],
  "words that are not reserved": [
    "for to in search filter to.keep==1 collect k=to.options with count into n return {to:k,count:n}",
    `FOR to IN search
  FILTER to.keep == 1
  COLLECT k = to.options WITH COUNT INTO n
  RETURN { to: k, count: n }`,
  ],
  "operators": [
    "return [-73.983,1e-5 - -2,!a,not b,a?:b,a?b:c,1 .. 3,x[*].y[* filter CURRENT>1],s =~'x',like(a,'b'),a like 'b',My::Func(1),@@c,v at least (2)==1]",
    `RETURN [
  -73.983,
  1e-5 - -2,
  !a,
  NOT b,
  a ?: b,
  a ? b : c,
  1..3,
  x[*].y[* FILTER CURRENT > 1],
  s =~ 'x',
  LIKE(a, 'b'),
  a LIKE 'b',
  My::Func(1),
  @@c,
  v AT LEAST (2) == 1
]`,
  ],
  "comments, blank lines, and expanded objects": [
    "// one\nlet a=1 // two\n\n\n/* three */\nreturn {\na:a, // four\nb:\"// no\" }\n// five",
    `// one
LET a = 1 // two

/* three */
RETURN {
  a: a, // four
  b: "// no"
}
// five`,
  ],
  "long conditions": [
    "for doc in collection filter doc.attribute1=='some value' and doc.attribute2=='another value' or doc.attribute3 return doc",
    `FOR doc IN collection
  FILTER doc.attribute1 == 'some value' AND doc.attribute2 == 'another value'
    OR doc.attribute3
  RETURN doc`,
  ],
  "placeholders": [
    "for doc in c filter ... let x=[1,...] return doc",
    "FOR doc IN c\n  FILTER ...\n  LET x = [1, ...]\n  RETURN doc",
  ],
};

test("AQL formatter", async ({ page }) => {
  await openTool(page);
  const format = query => page.evaluate(q => {
    try { return AqlHighlighter.format(q); } catch (e) { return `Error: ${e.message}`; }
  }, query);
  for (const [name, [input, expected]] of Object.entries(FORMAT_CASES)) {
    expect.soft(await format(input), name).toBe(expected);
    expect.soft(await format(expected), `${name}, again`).toBe(expected);
  }
  for (const invalid of ["RETURN 'a", "RETURN 1 /* a", "RETURN {)", "RETURN 1; RETURN 2", "RETURN 007", "RETURN 1 2"]) {
    expect.soft(await format(invalid), invalid).toMatch(/^Error: /);
  }
});
