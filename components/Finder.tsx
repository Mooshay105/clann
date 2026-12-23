"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { ClanSummary, SurnameHit } from "@/lib/clans";
import { normName } from "@/lib/normalise";
import { parseScope, resultHref, SCOPES, search, type Scope } from "@/lib/search";
import type { SeptSummary } from "@/lib/septs";
import { tartanLabel } from "@/lib/tartan/labels";
import { ClanEntry, listNames } from "./ClanEntry";
import { SeptEntry } from "./SeptEntry";
import TartanCloth from "./TartanCloth";

const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
};
const urlSearch = () => window.location.search;
const noSearch = () => "";

/** Lowest score of a match good enough to point out when it lies outside the chosen scope. */
const STRONG_MATCH = 70;

/** Wording of the search box for each scope. */
const COPY: Record<Scope, { title: string; help: string; placeholder: string }> = {
  scottish: {
    title: "Find your clan",
    help: "Type a clan or a surname. Many surnames belong to a clan as a sept.",
    placeholder: "MacDonald, Grant, McGrouther…",
  },
  irish: {
    title: "Find your sept",
    help: "Type an Irish surname, with or without the O’.",
    placeholder: "O’Brien, Murphy, McCarthy…",
  },
  both: {
    title: "Find your clan",
    help: "Type a surname to look through Scottish clans and Irish septs together.",
    placeholder: "Kennedy, Campbell, O’Neill…",
  },
};

export default function Finder({
  clans,
  surnames,
  septs,
  defaultClan,
  defaultSept,
}: {
  clans: ClanSummary[];
  surnames: SurnameHit[];
  septs: SeptSummary[];
  /** Slug of the clan whose cloth fills the band before a search. */
  defaultClan: string;
  /** Slug of the sept whose cloth fills it when only Irish septs are searched. */
  defaultSept: string;
}) {
  const router = useRouter();
  const params = new URLSearchParams(useSyncExternalStore(subscribe, urlSearch, noSearch));
  const [typed, setTyped] = useState<string | null>(null);
  const [picked, setPicked] = useState<Scope | null>(null);
  const input = typed ?? params.get("q") ?? "";
  const scope = picked ?? parseScope(params.get("in"));
  const q = normName(input);
  const copy = COPY[scope];

  const bySlug = useMemo(() => new Map(clans.map((c) => [c.slug, c])), [clans]);
  const all = useMemo(() => search(q, clans, surnames, septs), [q, clans, surnames, septs]);
  const inScope = (kind: string) => scope === "both" || (kind === "sept") === (scope === "irish");
  const results = all.filter((r) => inScope(r.kind));
  const elsewhere = all.filter((r) => !inScope(r.kind) && r.score >= STRONG_MATCH).length;
  const clanResults = results.filter((r) => r.kind === "clan").slice(0, 12);
  const surnameResults = results.filter((r) => r.kind === "surname").slice(0, 8);
  const septResults = results.filter((r) => r.kind === "sept").slice(0, 12);

  const candidates = results.flatMap((r) => {
    if (r.kind === "sept") return [{ href: resultHref(r), tartan: r.sept.tartan }];
    const found = r.kind === "clan" ? [r.clan] : r.hit.clans.flatMap((s) => bySlug.get(s) ?? []);
    return found.map((c) => ({ href: `/clans/${c.slug}`, tartan: c.tartan }));
  });
  const fallback =
    scope === "irish"
      ? { href: `/septs/${defaultSept}`, tartan: septs.find((s) => s.slug === defaultSept)?.tartan }
      : { href: `/clans/${defaultClan}`, tartan: bySlug.get(defaultClan)?.tartan };
  const shown = candidates.find((c) => c.tartan) ?? fallback;

  function update(value: string, next: Scope) {
    setTyped(value);
    setPicked(next);
    const url = new URLSearchParams({ ...(value ? { q: value } : {}), ...(next === "scottish" ? {} : { in: next }) }).toString();
    window.history.replaceState(null, "", url ? `?${url}` : window.location.pathname);
  }

  return (
    <section className="finder" aria-labelledby="finder-title">
      <div className="band">
        {shown.tartan && (
          <TartanCloth
            key={shown.href}
            threadcount={shown.tartan.threadcount}
            palette={shown.tartan.palette}
            label={tartanLabel(shown.tartan)}
            width="100%"
            height={300}
            settPx={340}
            idPrefix={`band-${shown.href.replace(/\//g, "-")}`}
            className="band-cloth"
          />
        )}
        <form
          className="plate"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (results[0]) router.push(resultHref(results[0]));
          }}
        >
          <h1 id="finder-title">{copy.title}</h1>
          <label htmlFor="finder-q" className="plate-help">
            {copy.help}
          </label>
          <input
            id="finder-q"
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder={copy.placeholder}
            value={input}
            onChange={(e) => update(e.target.value, scope)}
          />
          <fieldset className="scope">
            <legend>Search in</legend>
            {SCOPES.map(({ value, label }) => (
              <label key={value}>
                <input type="radio" name="scope" value={value} checked={scope === value} onChange={() => update(input, value)} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        </form>
      </div>
      {shown.tartan && (
        <p className="band-caption">
          The cloth above is the <Link href={shown.href}>{tartanLabel(shown.tartan)}</Link>.
        </p>
      )}

      <div className="results" aria-live="polite">
        {q && results.length === 0 && (
          <p className="note">
            {scope === "irish" ? "No Irish sept" : scope === "both" ? "No clan, surname or sept" : "No clan or surname"} matches
            “{input}”. Try another spelling{scope === "irish" ? "." : ": Mc and Mac are treated the same, but MacGrouther and MacGruther are not."}
          </p>
        )}
        {clanResults.length > 0 && (
          <>
            <h2>{scope === "both" ? "Scottish clans" : "Clans"}</h2>
            <ul className="entries">
              {clanResults.map((r) =>
                r.kind === "clan" ? <ClanEntry key={r.clan.slug} clan={r.clan} /> : null
              )}
            </ul>
          </>
        )}
        {surnameResults.length > 0 && (
          <>
            <h2>{scope === "both" ? "Scottish surnames" : "Surnames"}</h2>
            <ul className="entries">
              {surnameResults.map((r) =>
                r.kind === "surname" ? (
                  <li key={r.hit.key}>
                    <Link href={`/names/${r.hit.key.replace(/ /g, "-")}`} className="entry entry-surname">
                      <span className="entry-name">{r.hit.name}</span>
                      <span className="entry-meta">
                        Associated with {listNames(r.hit.clans.map((s) => bySlug.get(s)?.name ?? s))}
                      </span>
                    </Link>
                  </li>
                ) : null
              )}
            </ul>
          </>
        )}
        {septResults.length > 0 && (
          <>
            <h2>Irish septs</h2>
            <ul className="entries">
              {septResults.map((r) => (r.kind === "sept" ? <SeptEntry key={r.sept.slug} sept={r.sept} /> : null))}
            </ul>
          </>
        )}
        {elsewhere > 0 && (
          <p className="note">
            {scope === "irish"
              ? `This also matches ${elsewhere === 1 ? "a Scottish clan or surname" : `${elsewhere} Scottish clans and surnames`}.`
              : `This also matches ${elsewhere === 1 ? "an Irish sept" : `${elsewhere} Irish septs`}.`}{" "}
            <button type="button" className="link" onClick={() => update(input, "both")}>
              Search both
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
