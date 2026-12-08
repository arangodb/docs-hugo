// Content negotiation for agents (https://agentdocsspec.com/): a request for a
// page (/path/to/page/) with "Accept: text/markdown" gets the Markdown copy of
// the page (/path/to/page.md) instead of the HTML. Sections are available as
// /path/to/section.md too, through a rewrite in _redirects.
import type { Config, Context } from "https://edge.netlify.com";

// Whether the Accept header lists text/markdown with a quality above zero
function acceptsMarkdown(accept: string): boolean {
  return accept.split(",").some((entry) => {
    const [type, ...params] = entry.split(";").map((s) => s.trim().toLowerCase());
    if (type !== "text/markdown") return false;
    const q = params.find((p) => p.startsWith("q="));
    return q === undefined || parseFloat(q.slice(2)) > 0;
  });
}

export default async (request: Request, _context: Context) => {
  if (request.method !== "GET" && request.method !== "HEAD") return;
  if (!acceptsMarkdown(request.headers.get("accept") ?? "")) return;

  const url = new URL(request.url);
  if (!url.pathname.endsWith("/")) return;

  const mdPath = url.pathname === "/" ? "/index.md" : url.pathname.slice(0, -1) + ".md";
  // The path doesn't end with a slash, so this request skips the negotiation
  const res = await fetch(new URL(mdPath, url), { method: request.method });
  if (!res.ok) return; // Fall back to the HTML page (or its 404)

  const headers = new Headers(res.headers);
  headers.set("content-type", "text/markdown; charset=utf-8");
  headers.set("content-location", mdPath);
  headers.append("vary", "Accept");
  return new Response(res.body, { status: 200, headers });
};

export const config: Config = {
  path: "/*",
  excludedPath: ["/css/*", "/js/*", "/fonts/*", "/images/*", "/img/*", "/*.md", "/*.txt"],
};
