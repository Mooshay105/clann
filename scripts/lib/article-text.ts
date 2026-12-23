import { stripNoise, toPlain } from "./wikitext";

/** Longest text kept from one part of an article. Whole sentences only, so the result is usually shorter. */
const MAX_CHARS = 900;

/** Headings that open an article's account of where the clan or its name came from. */
const ORIGIN_HEADING = /^((the|clan|early|brief|family) )?(history|origins?|traditions?)\b|^(name|background)$/i;

/** Stands in for a line's list or indent marker, which `toPlain` would otherwise strip. */
const LIST_MARK = "\u0003";

/** Lines that are markup rather than prose: lists, tables, headings and template parameters. */
const NOT_PROSE = /^[\u0003|!={}]/;

/** Full stops after these do not end a sentence. */
const ABBREVIATION = /(?:\b(?:St|Mt|Dr|Mr|Mrs|Jr|Sr|Rev|Hon|Rt|Sir|c|ca|d|b|r|no|vol|i\.e|e\.g)|\b[A-Z])\.$/;

/**
 * Split plain text into sentences.
 * @param text One paragraph of plain text.
 * @returns The sentences, trimmed, in order.
 */
export function sentences(text: string): string[] {
  const out: string[] = [];
  let current = "";
  for (const part of text.split(/(?<=[.!?]["”’')]*)\s+(?=["“‘'(]?[\p{Lu}\d])/u)) {
    current = current ? `${current} ${part}` : part;
    if (ABBREVIATION.test(current)) continue;
    out.push(current.trim());
    current = "";
  }
  if (current) out.push(current.trim());
  return out;
}

/**
 * Turn a stretch of wikitext into prose paragraphs, dropping tables, galleries, lists and quotes.
 * @param wikitext Wikitext without its heading.
 * @returns Plain-text paragraphs.
 */
export function paragraphs(wikitext: string): string[] {
  let text = stripNoise(wikitext).replace(/<(gallery|blockquote|poem)\b[\s\S]*?<\/\1\s*>/gi, "\n\n");
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(/\{\|(?:(?!\{\|)[\s\S])*?\n\|\}/g, "\n\n");
  }
  return toPlain(text.replace(/^\s*[*#:;]+/gm, LIST_MARK), "\n")
    .replace(/,?\s*IPA:\s*\[[^\]\n]*\]/g, "")
    .split("\n")
    .filter((line) => line.length > 40 && !NOT_PROSE.test(line) && /[.!?]["”’')]*$/.test(line));
}

/**
 * Keep whole sentences up to a length limit.
 * @param paras Paragraphs in order.
 * @param max Most characters to keep.
 * @returns The leading paragraphs, the last one cut at a sentence end.
 */
export function clip(paras: string[], max = MAX_CHARS): string[] {
  const out: string[] = [];
  let left = max;
  for (const para of paras) {
    let kept = "";
    for (const sentence of sentences(para)) {
      if (sentence.length + 1 > left) {
        return kept ? [...out, kept] : out;
      }
      kept = kept ? `${kept} ${sentence}` : sentence;
      left -= sentence.length + 1;
    }
    if (kept) out.push(kept);
  }
  return out;
}

/**
 * The opening of an article, before its first heading.
 * @param article Full wikitext.
 * @returns Clipped paragraphs, or an empty list.
 */
export function leadText(article: string): string[] {
  const text = stripNoise(article);
  const heading = /^==[^=]/m.exec(text);
  return clip(paragraphs(text.slice(0, heading?.index)));
}

/**
 * The first prose under an article's history or origins heading.
 * @param article Full wikitext.
 * @returns Clipped paragraphs, or an empty list.
 */
export function originText(article: string): string[] {
  const text = stripNoise(article);
  const headings = [...text.matchAll(/^(={2,6})\s*(.+?)\s*\1\s*$/gm)];
  const first = headings.findIndex((h) => h[1].length === 2 && ORIGIN_HEADING.test(toPlain(h[2])));
  if (first === -1) return [];
  for (let i = first; i < headings.length; i++) {
    if (i > first && headings[i][1].length === 2) return [];
    const body = text.slice(headings[i].index + headings[i][0].length, headings[i + 1]?.index);
    const paras = clip(paragraphs(body));
    if (paras.length) return paras;
  }
  return [];
}
