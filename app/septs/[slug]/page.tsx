import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClanEntry, listNames } from "@/components/ClanEntry";
import Tartan from "@/components/Tartan";
import TartanCloth from "@/components/TartanCloth";
import { getSummaries, lookupName } from "@/lib/clans";
import { getSept, getSeptSummaries } from "@/lib/septs";
import { tartanLabel } from "@/lib/tartan/labels";
import type { SeptListing } from "@/lib/types";

/** How each source book is credited. */
const LISTINGS: Record<SeptListing, string> = {
  grenham: "John Grenham, Clans and Families of Ireland (1993)",
  langsyne: "LangSyne Publishers’ series on Irish surnames",
};

export async function generateStaticParams() {
  return (await getSeptSummaries()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/septs/[slug]">): Promise<Metadata> {
  const sept = await getSept((await params).slug);
  if (!sept) return {};
  return {
    title: `${sept.name}, Irish sept`,
    description: sept.text?.summary[0] ?? `${sept.name}${sept.irishName ? ` (${sept.irishName})` : ""} is listed among the Irish septs.`,
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export default async function SeptPage({ params }: PageProps<"/septs/[slug]">) {
  const sept = await getSept((await params).slug);
  if (!sept) notFound();

  const { text } = sept;
  const band = sept.tartans[0];
  const scottish = await lookupName(sept.name);
  const summaries = new Map((await getSummaries()).map((s) => [s.slug, s]));
  const scottishClans = (scottish?.clans ?? []).flatMap((c) => summaries.get(c.slug) ?? []);

  const particulars: [string, React.ReactNode][] = [];
  if (sept.irishName) particulars.push(["In Irish", <span key="ga" lang="ga">{sept.irishName}</span>]);
  if (sept.spellings.length) particulars.push(["Also spelled", listNames(sept.spellings)]);
  if (sept.motto) particulars.push(["Motto", <q key="m" lang="">{sept.motto}</q>]);
  if (sept.mottoTranslation) particulars.push(["Meaning", sept.mottoTranslation]);
  if (sept.territory) particulars.push(["Territory", sept.territory]);
  if (sept.parentHouse) particulars.push(["Part of", sept.parentHouse]);
  if (sept.founder) particulars.push(["Founder", sept.founder]);

  return (
    <article className="clan">
      <header className="clan-head">
        {band ? (
          <TartanCloth
            threadcount={band.threadcount}
            palette={band.palette}
            label={tartanLabel(band)}
            width="100%"
            height={220}
            settPx={300}
            idPrefix={`head-${sept.slug}`}
            className="band-cloth"
          />
        ) : (
          <div className="band-cloth band-empty" />
        )}
        <div className="plate">
          <h1>{sept.name}</h1>
          <p className="plate-help">Irish sept</p>
        </div>
      </header>

      <div className="clan-body">
        <aside className="particulars" aria-label="Particulars">
          <dl>
            {particulars.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <div className="clan-main">
          <section aria-labelledby="about" className="about">
            <h2 id="about">About the name</h2>
            {text?.summary.map((p) => <p key={p}>{p}</p>)}
            {text && text.origins.length > 0 && (
              <>
                <h3>Origins</h3>
                {text.origins.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </>
            )}
            {text ? (
              <p className="note">
                Shortened from <a href={text.source.url}>{text.source.title}</a> on Wikipedia, as{" "}
                <a href={text.source.revisionUrl}>edited on {formatDate(text.source.revised)}</a>, CC BY-SA 4.0. One surname
                can cover several unrelated families.
              </p>
            ) : (
              <p className="note">Wikipedia has no history of this family to show here.</p>
            )}
          </section>

          {sept.tartans.length > 0 && (
            <section aria-labelledby="tartans">
              <h2 id="tartans">Tartans</h2>
              <p className="note">Tartans that carry the name. Irish family tartans are mostly modern designs.</p>
              <Tartan tartans={sept.tartans} size={300} />
            </section>
          )}

          {scottishClans.length > 0 && (
            <section aria-labelledby="scotland">
              <h2 id="scotland">In Scotland</h2>
              <p className="note">
                {scottishClans.length > 1 ? "These Scottish clans use or claim" : "This Scottish clan uses or claims"} the name{" "}
                {sept.name} too. Sharing a surname does not mean the families are related.
              </p>
              <ul className="entries">
                {scottishClans.map((c) => (
                  <ClanEntry key={c.slug} clan={c} />
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="sources" className="sources">
            <h2 id="sources">Sources</h2>
            <ul>
              <li>
                Listed in {listNames(sept.listedBy.map((l) => LISTINGS[l]))}, according to Wikipedia’s{" "}
                <a href="https://en.wikipedia.org/wiki/List_of_Irish_clans">List of Irish clans</a>
              </li>
              {sept.wikipediaUrl && (
                <li>
                  <a href={sept.wikipediaUrl}>{text?.source.title ?? sept.name}</a> on Wikipedia, CC BY-SA 4.0
                </li>
              )}
              {sept.wikidataId && (
                <li>
                  <a href={`https://www.wikidata.org/wiki/${sept.wikidataId}`}>{sept.wikidataId}</a> on Wikidata
                </li>
              )}
              {sept.tartans.length > 0 && (
                <li>
                  Threadcounts via <a href="https://github.com/thetartan/tartan-database">tartan-database</a>, CC BY-NC-ND 4.0
                </li>
              )}
            </ul>
          </section>

          <p className="note">
            <Link href="/septs">All Irish septs</Link>
          </p>
        </div>
      </div>
    </article>
  );
}
