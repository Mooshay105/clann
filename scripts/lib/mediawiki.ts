import type { TextSource } from "../../lib/types";
import { chunk, wikiUrl } from "./helpers";
import { fetchJson } from "./http";

const API = "https://en.wikipedia.org/w/api.php";

type QueryPage = {
  title: string;
  missing?: boolean;
  invalid?: boolean;
  pageprops?: { wikibase_item?: string };
  revisions?: { revid: number; timestamp: string; slots: { main: { content: string } } }[];
};
type QueryResponse = {
  error?: { info: string };
  continue?: Record<string, string>;
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string; tofragment?: string }[];
    pages?: QueryPage[];
  };
};

/**
 * Call the English Wikipedia API.
 * @param params Query parameters; JSON format is added.
 * @returns The parsed response.
 */
export async function api<T>(params: Record<string, string>): Promise<T> {
  const body = new URLSearchParams({ format: "json", formatversion: "2", ...params }).toString();
  const res = await fetchJson<T & { error?: { info: string } }>({
    url: API,
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  if (res.error) throw new Error(`MediaWiki API: ${res.error.info}`);
  return res;
}

/** What a page title leads to. `fragment` is set when it redirects to a section of another article. */
export type Resolved = { title?: string; fragment?: string; wikidataId?: string; content?: string; source?: TextSource; missing?: boolean };

function textSource(page: QueryPage): TextSource | undefined {
  const revision = page.revisions?.[0];
  return revision
    ? {
        title: page.title,
        url: wikiUrl(page.title),
        revisionUrl: `https://en.wikipedia.org/w/index.php?oldid=${revision.revid}`,
        revised: revision.timestamp.slice(0, 10),
      }
    : undefined;
}

/**
 * Resolve titles (normalisation + redirects), 50 per request.
 * With `content`, also returns the current wikitext (handles rvcontinue).
 */
export async function resolveTitles(titles: string[], content: boolean): Promise<Map<string, Resolved>> {
  const out = new Map<string, Resolved>();
  const unique = [...new Set(titles.filter(Boolean))].sort();
  for (const batch of chunk(unique, 50)) {
    const pages = new Map<string, QueryPage>();
    const norm = new Map<string, string>();
    const redir = new Map<string, { to: string; fragment?: string }>();
    let cont: Record<string, string> | undefined = {};
    while (cont) {
      const res: QueryResponse = await api<QueryResponse>({
        action: "query",
        titles: batch.join("|"),
        redirects: "1",
        prop: content ? "pageprops|revisions" : "pageprops",
        ppprop: "wikibase_item",
        ...(content ? { rvprop: "ids|timestamp|content", rvslots: "main" } : {}),
        ...cont,
      });
      for (const n of res.query?.normalized ?? []) norm.set(n.from, n.to);
      for (const r of res.query?.redirects ?? []) redir.set(r.from, { to: r.to, fragment: r.tofragment });
      for (const p of res.query?.pages ?? []) {
        const prev = pages.get(p.title);
        pages.set(p.title, { ...prev, ...p, revisions: p.revisions ?? prev?.revisions, pageprops: p.pageprops ?? prev?.pageprops });
      }
      cont = res.continue && Object.keys(res.continue).length ? res.continue : undefined;
    }
    for (const t of batch) {
      let title = norm.get(t) ?? t;
      let fragment: string | undefined;
      for (let i = 0; i < 5 && redir.has(title); i++) {
        const r = redir.get(title)!;
        fragment = r.fragment ?? fragment;
        title = r.to;
      }
      const page = pages.get(title);
      if (!page || page.missing || page.invalid) {
        out.set(t, { missing: true });
        continue;
      }
      out.set(t, {
        title: page.title,
        fragment,
        wikidataId: page.pageprops?.wikibase_item,
        content: page.revisions?.[0]?.slots.main.content,
        source: textSource(page),
      });
    }
  }
  return out;
}
