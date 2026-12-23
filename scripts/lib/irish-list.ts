import type { SeptListing } from "../../lib/types";
import { normName } from "../../lib/normalise";
import { stripNoise, toItems, toPlain, type ListItem } from "./wikitext";

/** One surname from [[List of Irish clans]], merged across the books that list it. */
export type IrishRow = {
  /** Every spelling the list uses, preferred one first. */
  spellings: string[];
  /** Article links given for the name, in list order. */
  links: string[];
  listedBy: SeptListing[];
};

/** Sections of the list that name surnames, with the book each one covers. */
const SECTIONS: { heading: string; listing: SeptListing }[] = [
  { heading: "LangSyne Publishers", listing: "langsyne" },
  { heading: "John Grenham (1993)", listing: "grenham" },
];

/** Less usual spellings of a name the list also gives another way, as normalised keys. */
const SAME_NAME: Record<string, string> = { reagan: "regan", macdermot: "macdermott", maccormick: "maccormack" };

/** Corrected display spelling for names the list misprints. */
const MISPRINTS: Record<string, string> = { Moraiarty: "Moriarty", MacGuiness: "MacGuinness", MacGillcuddy: "MacGillycuddy", "O'Keefe": "O'Keeffe" };

/**
 * Key that ignores an O' prefix, so "O'Boyle" and "Boyle" are one name.
 * @param name A surname in any spelling.
 * @returns The normalised name without "O'" or "Ó".
 */
export function septKey(name: string): string {
  const key = normName(name.replace(/^[OÓ](?:['’‘]\s*|\s+)/iu, ""));
  return SAME_NAME[key] ?? key;
}

function listItems(body: string): ListItem[] {
  const start = body.lastIndexOf(":", body.search(/\bAherne\b|\bBarry\b/));
  return toItems(body.slice(start + 1));
}

/**
 * Read the surnames out of the prose lists in [[List of Irish clans]].
 * @param wikitext The whole page.
 * @returns One row per name, in alphabetical order.
 */
export function parseIrishList(wikitext: string): IrishRow[] {
  const text = stripNoise(wikitext);
  const rows = new Map<string, IrishRow>();
  for (const { heading, listing } of SECTIONS) {
    const start = text.indexOf(`==${heading}==`);
    if (start === -1) throw new Error(`"${heading}" is no longer a section of the list of Irish clans`);
    const from = start + heading.length + 4;
    const end = text.indexOf("\n==", from);
    for (const item of listItems(text.slice(from, end === -1 ? undefined : end))) {
      const name = MISPRINTS[toPlain(item.text)] ?? toPlain(item.text);
      if (!/^\p{Lu}[\p{L}'’]+$/u.test(name)) continue;
      const row = rows.get(septKey(name)) ?? { spellings: [], links: [], listedBy: [] };
      if (!row.spellings.includes(name)) row.spellings.push(name);
      if (item.link && !row.links.includes(item.link)) row.links.push(item.link);
      if (!row.listedBy.includes(listing)) row.listedBy.push(listing);
      rows.set(septKey(name), row);
    }
  }
  const rank = (name: string) => (/^O'/.test(name) ? 0 : normName(name) in SAME_NAME ? 2 : 1);
  for (const row of rows.values()) row.spellings.sort((a, b) => rank(a) - rank(b));
  return [...rows].sort(([a], [b]) => a.localeCompare(b)).map(([, row]) => row);
}
