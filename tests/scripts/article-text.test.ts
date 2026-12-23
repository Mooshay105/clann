import { describe, expect, test } from "bun:test";
import { clip, leadText, originText, sentences } from "@/scripts/lib/article-text";

const ARTICLE = `{{Infobox clan
| name = Clan Test
| motto = Hold
}}
'''Clan Test''' ({{langx|gd|Clann Deuchainn}} {{IPA|gd|ˈkʰl̪ˠãũn̪ˠ||}}) is a Highland [[Scottish clan]].<ref>{{cite book|title=Clans}}</ref>
[[File:Test.jpg|thumb|A [[castle]] that belongs to the clan and is now a ruin.]]

==History==
===Origins===
{| class="wikitable"
| A table cell long enough to be mistaken for a paragraph of prose.
|}
* A list item long enough to be mistaken for a paragraph of prose.
The clan descends from [[John Test|Sir John]], who held land in 1296.

===Later===
This later paragraph belongs to another heading and is left out.
`;

describe("article text", () => {
  test("lead keeps prose and drops the infobox, files, refs and pronunciation", () => {
    expect(leadText(ARTICLE)).toEqual(["Clan Test (Clann Deuchainn) is a Highland Scottish clan."]);
  });

  test("origins come from the first subsection with prose, without tables or lists", () => {
    expect(originText(ARTICLE)).toEqual(["The clan descends from Sir John, who held land in 1296."]);
  });

  test("an article with no history section has no origins", () => {
    expect(originText("Lead.\n\n==Castles==\nThe clan held a castle on the coast for many years.")).toEqual([]);
  });

  test("abbreviations and initials do not end a sentence", () => {
    expect(sentences("St. Andrew met J. Smith in c. 1300. He left.")).toEqual([
      "St. Andrew met J. Smith in c. 1300.",
      "He left.",
    ]);
  });

  test("clip stops at a sentence end within the limit", () => {
    expect(clip(["One two. Three four.", "Five six."], 22)).toEqual(["One two. Three four."]);
    expect(clip(["One two. Three four."], 12)).toEqual(["One two."]);
  });
});
