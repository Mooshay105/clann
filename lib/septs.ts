import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ClanSummary } from "./clans";
import { normName } from "./normalise";
import type { IrishSept, IrishSeptsFile } from "./types";

async function readSepts(): Promise<IrishSept[]> {
  const file = await readFile(path.join(process.cwd(), "data", "irish-septs.json"), "utf8");
  return (JSON.parse(file) as IrishSeptsFile).septs;
}

/** Small per-sept summary for lists and search. */
export type SeptSummary = Pick<IrishSept, "slug" | "name" | "spellings" | "irishName"> & Pick<ClanSummary, "tartan">;

/**
 * Sort key that ignores O', so "O'Brien" files next to "Brennan".
 * @param name An Irish surname.
 * @returns The normalised name without its O' prefix.
 */
export function septSortName(name: string): string {
  return normName(name.replace(/^O['’]/, ""));
}

/**
 * One Irish sept.
 * @param slug Its slug, such as "obrien".
 * @returns The sept, or undefined when there is none.
 */
export async function getSept(slug: string): Promise<IrishSept | undefined> {
  "use cache";
  return (await readSepts()).find((s) => s.slug === slug);
}

/**
 * Every Irish sept, cut down for lists and search.
 * @returns Summaries in alphabetical order, ignoring O'.
 */
export async function getSeptSummaries(): Promise<SeptSummary[]> {
  "use cache";
  return (await readSepts())
    .map(({ slug, name, spellings, irishName, tartans: [t] }) => ({
      slug,
      name,
      spellings,
      ...(irishName ? { irishName } : {}),
      ...(t ? { tartan: { name: t.name, ...(t.variant ? { variant: t.variant } : {}), threadcount: t.threadcount, palette: t.palette } } : {}),
    }))
    .sort((a, b) => septSortName(a.name).localeCompare(septSortName(b.name)));
}

/**
 * Find the Irish sept that shares a surname with a Scottish clan or sept.
 * @param names Spellings to look for.
 * @returns The sept, or undefined when no Irish sept uses any of them.
 */
export async function getSeptByName(names: string[]): Promise<SeptSummary | undefined> {
  "use cache";
  const keys = new Set(names.map(normName));
  const septs = await getSeptSummaries();
  return septs.find((s) => keys.has(normName(s.name))) ?? septs.find((s) => s.spellings.some((sp) => keys.has(normName(sp))));
}
