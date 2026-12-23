import { emptyish } from "./clan-list";
import { clip, leadText, sentences } from "./article-text";
import { septKey } from "./irish-list";
import { normName } from "../../lib/normalise";
import { findTemplate, stripNoise, templateParams, toPlain } from "./wikitext";

/** Infoboxes used on articles about Irish families. */
const FAMILY_INFOBOXES = ["Infobox family", "Infobox noble house", "Infobox royal house", "Royal house", "Noble house", "Infobox clan"];

/** Parameters of those infoboxes for each fact, first filled one wins. */
const PARAMS = {
  motto: ["motto"],
  mottoTranslation: ["motto trans"],
  territory: ["country", "region"],
  parentHouse: ["parent house", "parent family"],
  founder: ["founder"],
} as const;

/** The facts read from a family infobox. */
export type FamilyFacts = Partial<Record<keyof typeof PARAMS, string>>;

/** Titles that point at the family itself rather than at a list of people with the surname. */
const FAMILY_TITLE = /\b(dynasty|family|clans?)\b|^(Clan|House of|Ó|Mac) /;

/** Articles that no pattern in `septTitles` finds, or that suit the sept better than the one it would find. */
const KNOWN_ARTICLES: Record<string, string> = {
  connor: "O'Conor dynasty",
  kane: "O'Cahan",
  kelly: "O'Kelly",
  kennedy: "O'Kennedy",
  macdonnell: "MacDonnell of Antrim",
  macgillycuddy: "McGillycuddy of the Reeks",
  macgowan: "McGowan",
  macloughlin: "Mac Lochlainn",
  macmahon: "McMahon clans",
};

/** Words close to a surname that are not spellings of it: given names, places and Latin or Irish forms. */
const NOT_SPELLINGS = new Set([
  "boteler", "brian", "burnis", "caiside", "casaide", "flann", "flemish", "henri", "henryk", "lung", "magnus", "manus", "mara", "morant", "moray",
  "rogerus",
]);

/** Openings of articles about something other than an Irish family or surname. */
const OTHER_SUBJECT =
  /\bScottish clan\b|\broyal house of Scotland\b|\bPeerage of the United Kingdom\b|\b(American|Australian) (\p{L}+ )?(political )?family\b|\b(soap opera|footballer|singer)\b/iu;

/**
 * Drop brackets left empty once a pronunciation template is gone, such as "Cahill (or) is".
 * @param text Plain text.
 * @returns The text without them.
 */
export function tidyProse(text: string): string {
  return text.replace(/ \((?:or|Irish:;[^)]*)?\)/g, "").replace(/,?;?,\)/g, ")").replace(/,; /g, "; ");
}

/** Rejoin prose that an article breaks across source lines. */
function joinLines(article: string): string {
  return article.replace(/([\p{L},]) ?\n(?=[\p{L}"'“]|\[\[(?!File:|Image:|Category:))/giu, "$1 ");
}

function rawLead(article: string): string {
  const text = stripNoise(joinLines(article));
  return text.slice(0, /^==[^=]/m.exec(text)?.index);
}

/**
 * Titles an article on an Irish surname might have, best first.
 * @param spellings Spellings of the name, as the list gives them.
 * @returns Candidate article titles.
 */
export function septTitles(spellings: string[]): string[] {
  const forms = new Set(
    spellings.flatMap((s) => {
      if (/^Ma?c\p{Lu}/u.test(s)) return [s, s.replace(/^Ma?c/, "Mc"), s.replace(/^Ma?c/, "Mac")];
      const bare = s.replace(/^O'/, "");
      return [`O'${bare}`, bare];
    })
  );
  const known = spellings.map((s) => KNOWN_ARTICLES[septKey(s)]).filter(Boolean);
  const patterns = [
    (n: string) => `${n} dynasty`,
    (n: string) => `${n} family`,
    (n: string) => `Clan ${n}`,
    (n: string) => `${n} (surname)`,
    (n: string) => `${n} (name)`,
    (n: string) => n,
  ];
  return [...known, ...patterns.flatMap((title) => [...forms].map(title))];
}

/**
 * The opening of a surname article. Many run straight into "Notable people include:", which `leadText` drops whole.
 * @param article Full wikitext.
 * @returns Clipped paragraphs, or an empty list.
 */
export function septLead(article: string): string[] {
  const lead = leadText(joinLines(article));
  if (lead.length) return lead.map(tidyProse);
  const closed = rawLead(article)
    .split("\n")
    .filter((line) => /^\s*(''|[\p{L}{])/u.test(line))
    .map((line) => sentences(toPlain(line)).filter((s) => /^\P{Ll}.*[.!?]["”’')]*$/u.test(s)).join(" "));
  return clip(closed.filter(Boolean)).map(tidyProse);
}

/**
 * Whether an article is about an Irish family or a surname with an Irish origin.
 * @param title The article's title.
 * @param article Full wikitext.
 * @param spellings Spellings of the name it should be about.
 * @returns "family" for the family itself, "surname" for the name in general, or undefined when it is about something else.
 */
export function septArticleKind(title: string, article: string, spellings: string[]): "family" | "surname" | undefined {
  const lead = septLead(article).join(" ");
  const keys = new Set(spellings.map(septKey));
  const known = [...keys].some((k) => KNOWN_ARTICLES[k] === title);
  const words = `${lead} ${title.replace(/[()]/g, "")}`.match(/[\p{L}'’]+/gu) ?? [];
  const first = sentences(lead)[0] ?? "";
  if (known) return "family";
  if (!words.some((w) => keys.has(septKey(w))) || OTHER_SUBJECT.test(first)) return undefined;
  if (!/\b(Irish|Ireland|Hiberno)\b/.test(first) && !irishForm(article)) return undefined;
  if (!/\b(surnames?|family|families|clan|sept|dynasty|name|house)\b/i.test(lead)) return undefined;
  return FAMILY_TITLE.test(title) || /\b(Irish|Gaelic) (\p{L}+ )?(clan|dynasty|family|sept)\b/iu.test(first) ? "family" : "surname";
}

/**
 * The surname in Irish, as the article's opening gives it.
 * @param article Full wikitext.
 * @returns For example "Ó Briain", or undefined.
 */
export function irishForm(article: string): string | undefined {
  const lead = rawLead(article);
  const prose = lead.slice(Math.max(0, lead.search(/^.*'''/m)));
  const tagged = [...prose.matchAll(/\{\{\s*(?:lang\s*\|\s*ga|langx\s*\|\s*ga|lang-ga|irish)\s*\|([^{}]+)\}\}/gi)].map((m) => toPlain(m[1].split("|")[0]));
  const plain = toPlain(prose).match(/(?<!\p{L})(?:Ó h?\p{Lu}\p{L}+|Ma[cg] (?:Giolla |Con )?(?:an |na )?\p{Lu}\p{L}+|de [BRP]\p{L}*[áéíóú]\p{L}*)/gu) ?? [];
  const names = [...tagged, ...plain].map((s) => s.split(/\s*[,;/]\s*|\s+(?:or|and|is|meaning)\s+/)[0].trim());
  return names.find((s) => !/[àèìòù]|^Mac Giolla$/.test(s) && /^(Ó|Ua|Ma[cg]|de|Mhac) \p{L}[\p{L} ]+$/u.test(s) && s.length < 30);
}

/**
 * Facts from a family's infobox.
 * @param article Full wikitext.
 * @returns Only the facts that are filled in.
 */
export function familyFacts(article: string): FamilyFacts {
  const inner = findTemplate(article, FAMILY_INFOBOXES);
  if (!inner) return {};
  const params = templateParams(inner);
  const facts: FamilyFacts = {};
  for (const [fact, names] of Object.entries(PARAMS) as [keyof typeof PARAMS, readonly string[]][]) {
    const value = names.map((n) => emptyish(toPlain(params[n] ?? params[n.replace(/ /g, "_")] ?? ""))).find(Boolean);
    if (value && value !== "Ireland") facts[fact] = value;
  }
  return facts;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1])));
    row = next;
  }
  return row[b.length];
}

/**
 * Other spellings an article mentions, such as "Fahey" for "Fahy".
 * @param title The article's title.
 * @param article Full wikitext.
 * @param spellings Spellings already known.
 * @returns New spellings close enough to a known one, in order of appearance.
 */
export function otherSpellings(title: string, article: string, spellings: string[]): string[] {
  const known = new Set(spellings.map((s) => normName(s)));
  const keys = [...new Set(spellings.map(septKey))].filter((k) => k.length >= 4);
  const found: string[] = [];
  for (const raw of `${title} ${septLead(article).join(" ")}`.match(/(?<!\p{L})(?:O['’])?\p{Lu}\p{L}+(?!\p{L})/gu) ?? []) {
    const word = raw.replace("’", "'");
    const key = septKey(word);
    const plural = key.endsWith("s") && keys.includes(key.slice(0, -1));
    if (known.has(normName(word)) || NOT_SPELLINGS.has(key) || plural || !/^[A-Za-z']+$/.test(word) || key.length < 4) continue;
    if (!keys.some((k) => k[0] === key[0] && distance(k.replace(/^mac/, ""), key.replace(/^mac/, "")) <= (k.length > 5 ? 2 : 1))) continue;
    known.add(normName(word));
    found.push(word);
  }
  return found;
}
