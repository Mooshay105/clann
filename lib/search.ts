import type { ClanSummary, SurnameHit } from "./clans";
import { normName } from "./normalise";
import type { SeptSummary } from "./septs";

/** What the search covers. */
export type Scope = "scottish" | "irish" | "both";

/** The scopes in the order the selector shows them. The first is the default. */
export const SCOPES: { value: Scope; label: string }[] = [
  { value: "scottish", label: "Scottish Clans" },
  { value: "irish", label: "Irish Septs" },
  { value: "both", label: "Both" },
];

/** One search match. Higher scores are better. */
export type Result =
  | { kind: "clan"; score: number; clan: ClanSummary }
  | { kind: "surname"; score: number; hit: SurnameHit }
  | { kind: "sept"; score: number; sept: SeptSummary };

const sortKey = (name: string) => normName(name.replace(/^clan\s+/i, ""));

/**
 * Read a scope from the URL.
 * @param value The `in` parameter.
 * @returns The scope, or the Scottish default for anything unknown.
 */
export function parseScope(value: string | null): Scope {
  return SCOPES.find((s) => s.value === value)?.value ?? "scottish";
}

/**
 * Where a result leads.
 * @param r A search match.
 * @returns The path of its page.
 */
export function resultHref(r: Result): string {
  if (r.kind === "clan") return `/clans/${r.clan.slug}`;
  if (r.kind === "sept") return `/septs/${r.sept.slug}`;
  return `/names/${r.hit.key.replace(/ /g, "-")}`;
}

function resultKey(r: Result): string {
  if (r.kind === "clan") return sortKey(r.clan.name);
  return r.kind === "sept" ? normName(r.sept.name) : r.hit.key;
}

function searchSepts(q: string, septs: SeptSummary[]): Result[] {
  const wanted = q.replace(/^o (?=.)/, "o");
  return septs.flatMap((sept): Result[] => {
    const keys = [sept.name, ...sept.spellings, ...(sept.irishName ? [sept.irishName] : [])].flatMap((s) => {
      const key = normName(s).replace(/^o (?=.)/, "o");
      return /^[OÓ]['’ ]/.test(s) ? [key, key.slice(1)] : [key];
    });
    const score = keys.includes(wanted) ? 95 : keys.some((k) => k.startsWith(wanted)) ? 70 : 0;
    return score ? [{ kind: "sept", score, sept }] : [];
  });
}

/**
 * Search clans, the surnames they claim, and Irish septs.
 * @param q Query, already passed through `normName`.
 * @param clans Scottish clans to search.
 * @param surnames Surnames claimed by Scottish clans.
 * @param septs Irish septs to search.
 * @returns Matches, best first.
 */
export function search(q: string, clans: ClanSummary[], surnames: SurnameHit[], septs: SeptSummary[] = []): Result[] {
  if (!q) return [];
  const out: Result[] = searchSepts(q, septs);
  for (const clan of clans) {
    const key = sortKey(clan.name);
    let score = 0;
    if (key === q) score = 100;
    else if (key.startsWith(q)) score = 80;
    else if (key.split(" ").some((w) => w.startsWith(q))) score = 60;
    else if (q.length >= 3 && key.includes(q)) score = 40;
    else if (q.length >= 4 && clan.motto && normName(clan.motto).includes(q)) score = 10;
    if (score) out.push({ kind: "clan", score, clan });
  }
  for (const hit of surnames) {
    const keys = [hit.key, ...hit.spellings.map(normName)];
    let score = 0;
    if (keys.includes(q)) score = 90;
    else if (q.length >= 3 && keys.some((k) => k.startsWith(q))) score = 50;
    if (score) out.push({ kind: "surname", score, hit });
  }
  return out.sort((a, b) => b.score - a.score || resultKey(a).localeCompare(resultKey(b)));
}
