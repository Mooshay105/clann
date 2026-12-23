import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ClansFile, IrishSept, IrishSeptsFile, NamesFile } from "../lib/types";
import { originText } from "./lib/article-text";
import { splitMotto } from "./lib/clan-list";
import { clanKey, deepMerge, slugify, wikiUrl } from "./lib/helpers";
import { setFresh, stats } from "./lib/http";
import { familyFacts, irishForm, otherSpellings, septArticleKind, septLead, septTitles, tidyProse } from "./lib/irish-article";
import { parseIrishList, type IrishRow } from "./lib/irish-list";
import { api, resolveTitles, type Resolved } from "./lib/mediawiki";
import { matchTartans, normName, tartanSourceUrls, TARTAN_DB_COMMIT } from "./lib/tartans";

/** The Wikipedia page that names the Irish clans and families. */
const LIST_PAGE = "List of Irish clans";
const DATA_DIR = path.resolve(process.cwd(), "data");

function pickArticle(row: IrishRow, articles: Map<string, Resolved>, scottish: Set<string>): Resolved | undefined {
  const found = [...row.links, ...septTitles(row.spellings)]
    .map((title) => articles.get(title))
    .filter((a): a is Resolved & { title: string; content: string } => Boolean(a?.title && a.content && !a.fragment))
    .filter((a) => !scottish.has(wikiUrl(a.title)))
    .map((article) => ({ article, kind: septArticleKind(article.title, article.content, row.spellings) }));
  return (found.find((f) => f.kind === "family") ?? found.find((f) => f.kind === "surname"))?.article;
}

function hasOtherOrigin(row: IrishRow, articles: Map<string, Resolved>): boolean {
  return [...row.links, ...septTitles(row.spellings)].some((title) => {
    const a = articles.get(title);
    const lead = a?.content && !a.fragment ? septLead(a.content).join(" ").replace(/English[- ]language/gi, "") : "";
    return /\b(surname|family name)\b/i.test(lead) && /\b(England|English|Scotland|Scottish|Wales|Welsh|Anglo)\b/.test(lead);
  });
}

function nameForms(spellings: string[]): string[] {
  return spellings.flatMap((s) => (/^Ma?c/.test(s) ? [s] : [s.replace(/^O'/, ""), `O'${s.replace(/^O'/, "")}`])).map(normName);
}

function toSept(row: IrishRow, article: Resolved | undefined): IrishSept {
  const [name, ...spellings] = row.spellings;
  const content = article?.content;
  const { motto: rawMotto, mottoTranslation, ...facts } = content ? familyFacts(content) : {};
  const motto = splitMotto(rawMotto ?? "");
  const summary = content ? septLead(content) : [];
  const origins = content ? originText(content).map(tidyProse) : [];
  const irishName = content ? irishForm(content) : undefined;
  const translation = mottoTranslation ?? motto.translation;
  return {
    slug: slugify(name),
    name,
    spellings: [...spellings, ...(article?.title && content ? otherSpellings(article.title, content, row.spellings) : [])],
    ...(irishName ? { irishName } : {}),
    ...(article?.title ? { wikipediaUrl: wikiUrl(article.title) } : {}),
    ...(article?.wikidataId ? { wikidataId: article.wikidataId } : {}),
    ...(article?.source && summary.length + origins.length > 0 ? { text: { summary, origins, source: article.source } } : {}),
    ...(motto.motto ? { motto: motto.motto } : {}),
    ...(motto.motto && translation ? { mottoTranslation: translation } : {}),
    ...facts,
    listedBy: row.listedBy,
    tartans: [],
  };
}

async function main() {
  setFresh(process.argv.includes("--fresh"));
  const { clans } = JSON.parse(await readFile(path.join(DATA_DIR, "clans.json"), "utf8")) as ClansFile;
  const scottishUrls = new Set(clans.map((c) => c.wikipediaUrl));
  const { names } = JSON.parse(await readFile(path.join(DATA_DIR, "names.json"), "utf8")) as NamesFile;
  const clanKeys = new Set(clans.map((c) => clanKey(c.name)));
  const scottishKeys = new Set([...clanKeys, ...names.map((n) => n.key)]);

  const list = await api<{ parse: { wikitext: string } }>({ action: "parse", page: LIST_PAGE, prop: "wikitext" });
  const rows = parseIrishList(list.parse.wikitext);
  const articles = await resolveTitles(rows.flatMap((r) => [...r.links, ...septTitles(r.spellings)]), true);

  const septs: IrishSept[] = [];
  const leftOut: string[] = [];
  const tartanKeys = new Map<string, string[]>();
  for (const row of rows) {
    const article = pickArticle(row, articles, scottishUrls);
    const isScottish = row.spellings.some((s) => scottishKeys.has(normName(s)));
    const isClan = row.spellings.some((s) => clanKeys.has(normName(s)));
    const mostlyScottish = article?.content && isClan && septArticleKind(article.title!, article.content, row.spellings) === "surname" && !irishForm(article.content);
    if (mostlyScottish || (!article && (isScottish || hasOtherOrigin(row, articles)))) leftOut.push(row.spellings[0]);
    else {
      const sept = toSept(row, article);
      septs.push(sept);
      if (sept.text) for (const key of nameForms(row.spellings)) if (!scottishKeys.has(key)) tartanKeys.set(key, [sept.slug]);
    }
  }

  const { tartans } = await matchTartans(tartanKeys);
  for (const sept of septs) sept.tartans = tartans.get(sept.slug) ?? [];

  const overrides = JSON.parse(await readFile(path.join(DATA_DIR, "irish-overrides.json"), "utf8")) as Record<string, unknown>;
  const unknown = Object.keys(overrides).filter((slug) => !septs.some((s) => s.slug === slug));
  if (unknown.length) console.warn(`  ! overrides for unknown septs: ${unknown.join(", ")}`);

  const file: IrishSeptsFile = {
    generatedFrom: [wikiUrl(LIST_PAGE), ...tartanSourceUrls],
    licences: {
      wikipedia: "Text from English Wikipedia, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)",
      tartans: `Tartan threadcounts from thetartan/tartan-database @ ${TARTAN_DB_COMMIT.slice(0, 7)} (code MIT; data CC BY-NC-ND 4.0, see data/NOTICE.md)`,
    },
    notes: {
      septs: "Irish families that share a surname. No authority decides which count, and one surname can cover several unrelated families.",
      listedBy: "Books that list the name: John Grenham, Clans and Families of Ireland (1993), and the LangSyne Publishers series.",
      leftOut: "Names on the source list whose Wikipedia article gives no Irish origin.",
    },
    leftOut,
    septs: septs.map((s) => deepMerge(s, overrides[s.slug])).sort((a, b) => a.slug.localeCompare(b.slug)),
  };
  await writeFile(path.join(DATA_DIR, "irish-septs.json"), JSON.stringify(file, null, 2) + "\n");
  console.log(
    `Wrote data/irish-septs.json: ${septs.length} septs (${septs.filter((s) => s.text).length} with text, ${septs.filter((s) => s.irishName).length} with an Irish form, ${septs.filter((s) => s.tartans.length).length} with a tartan), ${leftOut.length} left out; ${stats.network} requests, ${stats.cached} cached`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
