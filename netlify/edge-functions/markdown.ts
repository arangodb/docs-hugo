// Content negotiation for agents (https://agentdocsspec.com/): a request for a
// page (/path/to/page/) with "Accept: text/markdown" gets the Markdown copy of
// the page (/path/to/page.md) instead of the HTML. Sections are available as
// /path/to/section.md too, through a rewrite in _redirects. Other requests for
// pages get the HTML with a Link header (RFC 8288) that points to the Markdown
// copy, like the <link rel="alternate"> in the HTML. The paths it runs for are
// declared in netlify.toml.
import type { Context } from "https://edge.netlify.com";

// Whether the Accept header lists text/markdown with a quality above zero
function acceptsMarkdown(accept: string): boolean {
  return accept.split(",").some((entry) => {
    const [type, ...params] = entry.split(";").map((s) => s.trim().toLowerCase());
    if (type !== "text/markdown") return false;
    const q = params.find((p) => p.startsWith("q="));
    return q === undefined || parseFloat(q.slice(2)) > 0;
  });
}

// The Markdown copy of the page /path/to/page/ (or a section) is /path/to/page.md
function markdownPath(pathname: string): string {
  return pathname === "/" ? "/index.md" : pathname.slice(0, -1) + ".md";
}

export default async (request: Request, context: Context) => {
  if (request.method !== "GET" && request.method !== "HEAD") return;
  const url = new URL(request.url);
  if (!url.pathname.endsWith("/")) return;
  const mdPath = markdownPath(url.pathname);

  if (!acceptsMarkdown(request.headers.get("accept") ?? "")) {
    // Only pages: redirects (e.g. of aliases) and errors have no Markdown copy
    const res = await context.next();
    if (res.status !== 200 || !(res.headers.get("content-type") ?? "").startsWith("text/html")) return res;
    const headers = new Headers(res.headers);
    headers.append("link", `<${mdPath}>; rel="alternate"; type="text/markdown"`);
    headers.append("vary", "Accept"); // The Markdown copy is served for the same URL
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }

  // The path doesn't end with a slash, so this request skips the negotiation
  const res = await fetch(new URL(mdPath, url), { method: request.method });
  if (!res.ok) return; // Fall back to the HTML page (or its 404)

  const headers = new Headers(res.headers);
  headers.set("content-type", "text/markdown; charset=utf-8");
  headers.set("content-location", mdPath);
  headers.append("vary", "Accept");
  return new Response(res.body, { status: 200, headers });
};

