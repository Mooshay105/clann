import { describe, expect, test } from "bun:test";
import { familyFacts, irishForm, otherSpellings, septArticleKind, septLead, septTitles } from "@/scripts/lib/irish-article";
import { parseIrishList, septKey } from "@/scripts/lib/irish-list";

const LIST = `Intro.
==LangSyne Publishers==
<!-- note -->
Books on the following surnames: Barry, [[O'Boyle|Boyle]], McCarthy, [[O'Brien dynasty|O'Brien]].<ref>x</ref>

==John Grenham (1993)==
John Grenham in his book, ''Clans'', lists for each: [[Aherne]], Barry, MacCarthy, O'Boyle, Moraiarty.

==See also==
*[[Other]]`;

const BRIEN = `{{Infobox family|name=O'Brien|country=[[Kingdom of Munster]]|parent_house=[[Dál gCais]]|founder=[[Brian Boru]]}}
The '''O'Brien dynasty''' ({{langx|ga|Ó Briain}}) was an Irish clan and noble house of
[[Munster]], founded in the 10th century. Variants include Brien and O'Bryen.

==History==
Text.`;

describe("parseIrishList", () => {
  test("merges the two books and puts O' spellings first", () => {
    expect(parseIrishList(LIST).map((r) => [r.spellings, r.listedBy])).toEqual([
      [["Aherne"], ["grenham"]],
      [["Barry"], ["langsyne", "grenham"]],
      [["O'Boyle", "Boyle"], ["langsyne", "grenham"]],
      [["O'Brien"], ["langsyne"]],
      [["McCarthy", "MacCarthy"], ["langsyne", "grenham"]],
      [["Moriarty"], ["grenham"]],
    ]);
  });

  test("fails loudly when a section is renamed", () => {
    expect(() => parseIrishList("==Other==")).toThrow("no longer a section");
  });

  test("septKey ignores O'", () => {
    expect(septKey("O'Boyle")).toBe(septKey("Boyle"));
    expect(septKey("Ó Briain")).toBe("briain");
  });
});

describe("Irish articles", () => {
  test("tries family articles before surname ones", () => {
    const titles = septTitles(["O'Brien"]);
    expect(titles.indexOf("O'Brien dynasty")).toBeLessThan(titles.indexOf("Brien (surname)"));
    expect(septTitles(["MacCarthy"])).toContain("McCarthy (surname)");
  });

  test("reads the Irish form, facts and spellings", () => {
    expect(irishForm(BRIEN)).toBe("Ó Briain");
    expect(familyFacts(BRIEN)).toEqual({ territory: "Kingdom of Munster", parentHouse: "Dál gCais", founder: "Brian Boru" });
    expect(otherSpellings("O'Brien dynasty", BRIEN, ["O'Brien"])).toEqual(["Brien", "O'Bryen"]);
  });

  test("rejoins an opening broken across lines", () => {
    expect(septLead(BRIEN)[0]).toStartWith("The O'Brien dynasty (Ó Briain) was an Irish clan and noble house of Munster, founded");
  });

  test("keeps the opening when it runs into a list of people", () => {
    expect(septLead("'''Breen''' is an Irish surname. Notable people with the surname include:\n* [[A Breen]]")).toEqual(["Breen is an Irish surname."]);
  });

  test("tells families, surnames and other subjects apart", () => {
    expect(septArticleKind("O'Brien dynasty", BRIEN, ["O'Brien"])).toBe("family");
    expect(septArticleKind("Breen (surname)", "'''Breen''' is an Irish surname found in Wexford.", ["Breen"])).toBe("surname");
    expect(septArticleKind("Kelly family", "The '''Kelly family''' is an Irish and Australian family from Tipperary.", ["Kelly"])).toBeUndefined();
    expect(septArticleKind("Bell (surname)", "'''Bell''' is a surname common in English speaking countries.", ["Bell"])).toBeUndefined();
  });
});
