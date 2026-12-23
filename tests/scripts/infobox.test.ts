import { describe, expect, test } from "bun:test";
import { plainField, unreadParams } from "@/scripts/lib/infobox";
import { templateParams } from "@/scripts/lib/wikitext";

describe("infobox fields", () => {
  test("current and older parameter names both work", () => {
    expect(plainField({ chief: "[[The Chief]]" }, "chief")).toBe("The Chief");
    expect(plainField({ "chiefs name": "Old Chief" }, "chief")).toBe("Old Chief");
  });

  test("a placeholder falls through to the next name", () => {
    expect(plainField({ "war cry": "None", slogan: "Cruachan!" }, "warCry")).toBe("Cruachan!");
  });

  test("commented-out values are not read", () => {
    expect(templateParams("Infobox clan\n| plant_badge = <!-- none known -->\n| seat = Perth")).toEqual({ seat: "Perth" });
  });

  test("a renamed parameter is reported once enough articles use it", () => {
    const infoboxes = Array.from({ length: 5 }, () => ({ motto: "Hold", "clan chief": "Someone" }));
    expect(unreadParams([...infoboxes, { typo: "x" }])).toEqual([{ param: "clan chief", uses: 5 }]);
  });
});
