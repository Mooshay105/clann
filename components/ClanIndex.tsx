"use client";

import { useMemo, useState } from "react";
import type { Area, ClanSummary } from "@/lib/clans";
import { normName } from "@/lib/normalise";
import { ClanEntry } from "./ClanEntry";

/** What the index can be narrowed by. */
export type IndexFilter = {
  area: Area | "";
  /** Only clans with a chief today. */
  chiefed: boolean;
};

export function groupByLetter(clans: ClanSummary[], filter: IndexFilter): [string, ClanSummary[]][] {
  const letters = new Map<string, ClanSummary[]>();
  for (const clan of clans) {
    if (filter.area && !clan.areas.includes(filter.area)) continue;
    if (filter.chiefed && !clan.chiefed) continue;
    const letter = normName(clan.name.replace(/^clan\s+/i, ""))[0]?.toUpperCase() ?? "#";
    letters.set(letter, [...(letters.get(letter) ?? []), clan]);
  }
  return [...letters];
}

export default function ClanIndex({ clans }: { clans: ClanSummary[] }) {
  const [filter, setFilter] = useState<IndexFilter>({ area: "", chiefed: false });
  const letters = useMemo(() => groupByLetter(clans, filter), [clans, filter]);
  const shown = letters.reduce((n, [, list]) => n + list.length, 0);

  return (
    <>
      <div className="filters">
        <label>
          Region
          <select value={filter.area} onChange={(e) => setFilter({ ...filter, area: e.target.value as IndexFilter["area"] })}>
            <option value="">All of Scotland</option>
            <option value="Highlands">Highlands and Islands</option>
            <option value="Lowlands">Lowlands and Borders</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={filter.chiefed}
            onChange={(e) => setFilter({ ...filter, chiefed: e.target.checked })}
          />
          Has a chief today
        </label>
        <span role="status">
          {shown} of {clans.length} clans
        </span>
      </div>
      <nav aria-label="Jump to letter" className="letters">
        {letters.map(([l]) => (
          <a key={l} href={`#letter-${l}`}>
            {l}
          </a>
        ))}
      </nav>
      {letters.map(([letter, list]) => (
        <section key={letter} id={`letter-${letter}`} className="letter" aria-label={`Clans beginning with ${letter}`}>
          <h3>{letter}</h3>
          <ul className="entries">
            {list.map((c) => (
              <ClanEntry key={c.slug} clan={c} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
