import { emptyish } from "./clan-list";
import { toPlain } from "./wikitext";

/**
 * Parameter names of `{{Infobox clan}}` for each fact, current name first.
 * Wikipedia renamed most of them, and older names are kept because some articles still use them.
 */
export const INFOBOX_PARAMS = {
  name: ["name", "clan name"],
  gaelicName: ["native name", "gaelic name"],
  crestImage: ["image", "image badge"],
  crest: ["crest"],
  motto: ["motto", "chiefs motto"],
  warCry: ["war cry", "slogan", "chiefs slogan"],
  plantBadge: ["plant badge", "clan badge"],
  pipeMusic: ["pipe music"],
  region: ["region"],
  district: ["district"],
  seat: ["seat"],
  historicSeat: ["historic seat"],
  chief: ["chief", "chiefs name"],
  chiefTitle: ["chief title", "chiefs title"],
  lastChief: ["last chief"],
  septs: ["septs"],
  branches: ["branches"],
  allies: ["allied clans", "allies"],
  rivals: ["rival clans", "rivals"],
} as const;

/** A fact that `{{Infobox clan}}` can hold. */
export type InfoboxField = keyof typeof INFOBOX_PARAMS;

/** Parameters left out on purpose: arms, page layout and rarely filled fields. */
const IGNORED = new Set([
  "image arms", "image arms size", "image arms alt", "image size", "image alt", "alt", "caption", "animal",
  "chief gaelic title", "last chief death date", "commander", "kindreds", "titles", "titles2", "founder", "style",
]);

/** Articles that must use an unknown parameter before it is reported, so typos stay quiet. */
const MIN_USES = 5;

/**
 * Raw wikitext of the first filled parameter for a fact.
 * @param infobox Parameters from `templateParams`.
 * @param field The fact to read.
 * @returns Wikitext, or undefined when every alias is empty.
 */
export function rawField(infobox: Record<string, string>, field: InfoboxField): string | undefined {
  return INFOBOX_PARAMS[field].map((p) => infobox[p]).find((v) => v && emptyish(toPlain(v)));
}

/**
 * Plain text of a fact.
 * @param infobox Parameters from `templateParams`.
 * @param field The fact to read.
 * @returns Text, or undefined when missing or a placeholder such as "None".
 */
export function plainField(infobox: Record<string, string>, field: InfoboxField): string | undefined {
  const raw = rawField(infobox, field);
  return raw ? emptyish(toPlain(raw)) : undefined;
}

/**
 * Find parameters that articles fill in but the script does not read, which is how a rename shows up.
 * @param infoboxes Parameters of every clan infobox.
 * @returns Unknown parameters with their number of uses, most used first.
 */
export function unreadParams(infoboxes: Record<string, string>[]): { param: string; uses: number }[] {
  const known = new Set<string>([...Object.values(INFOBOX_PARAMS).flat(), ...IGNORED]);
  const uses = new Map<string, number>();
  for (const infobox of infoboxes)
    for (const param of Object.keys(infobox)) if (!known.has(param)) uses.set(param, (uses.get(param) ?? 0) + 1);
  return [...uses]
    .filter(([, n]) => n >= MIN_USES)
    .map(([param, n]) => ({ param, uses: n }))
    .sort((a, b) => b.uses - a.uses || a.param.localeCompare(b.param));
}
