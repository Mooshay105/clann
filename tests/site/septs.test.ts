import { describe, expect, test } from "bun:test";
import septsFile from "@/data/irish-septs.json";
import { normName } from "@/lib/normalise";
import { parseScope, resultHref, search } from "@/lib/search";
import { getSept, getSeptByName, getSeptSummaries, septSortName, type SeptSummary } from "@/lib/septs";
import { colorsInThreadcount, parseSett } from "@/lib/tartan/sett";
import type { IrishSeptsFile } from "@/lib/types";

const { septs } = septsFile as IrishSeptsFile;

describe("data/irish-septs.json", () => {
  test("slugs are unique and URL-safe, and every sept cites a listing", () => {
    expect(septs.length).toBeGreaterThan(150);
    expect(new Set(septs.map((s) => s.slug)).size).toBe(septs.length);
    for (const s of septs) {
      expect(s.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(s.listedBy.length).toBeGreaterThan(0);
    }
  });

  test("text always credits the revision it came from", () => {
    for (const s of septs) if (s.text) expect(s.text.source.revisionUrl).toMatch(/oldid=\d+$/);
  });

  test("every tartan parses and has its colours", () => {
    for (const t of septs.flatMap((s) => s.tartans)) {
      expect(parseSett(t.threadcount)).not.toBeNull();
      for (const code of colorsInThreadcount(t.threadcount)) expect(t.palette[code]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("septs", () => {
  test("summaries sort without the O'", async () => {
    const keys = (await getSeptSummaries()).map((s) => septSortName(s.name));
    expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
    expect(septSortName("O'Brien")).toBe("brien");
  });

  test("a sept is found by slug, name or other spelling", async () => {
    expect((await getSept("obrien"))?.irishName).toBe("Ó Briain");
    expect((await getSeptByName(["Kennedy"]))?.slug).toBe("kennedy");
    expect((await getSeptByName(["Sullivan"]))?.slug).toBe("osullivan");
    expect(await getSeptByName(["Zzyzx"])).toBeUndefined();
  });
});

describe("search with Irish septs", () => {
  const list: SeptSummary[] = [
    { slug: "obrien", name: "O'Brien", spellings: [], irishName: "Ó Briain" },
    { slug: "mccarthy", name: "McCarthy", spellings: ["MacCarthy"], irishName: "Mac Cárthaigh" },
    { slug: "kennedy", name: "Kennedy", spellings: ["O'Kennedy"] },
  ];
  const clans = [{ slug: "kennedy", name: "Clan Kennedy", areas: [], chiefed: true }];
  const ids = (q: string) => search(normName(q), clans, [], list).map(resultHref);

  test("finds a sept with, without or with a spaced O, and by its Irish form", () => {
    for (const q of ["O'Brien", "O’Brien", "o brien", "OBrien", "Brien", "Ó Briain", "brie"]) expect(ids(q)).toEqual(["/septs/obrien"]);
    expect(ids("MacCarthy")).toEqual(["/septs/mccarthy"]);
  });

  test("a Scottish clan ranks above the Irish sept of the same name", () => {
    expect(ids("Kennedy")).toEqual(["/clans/kennedy", "/septs/kennedy"]);
  });

  test("the scope defaults to Scottish", () => {
    expect(parseScope(null)).toBe("scottish");
    expect(parseScope("nonsense")).toBe("scottish");
    expect(parseScope("irish")).toBe("irish");
    expect(parseScope("both")).toBe("both");
  });
});
