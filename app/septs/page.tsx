import type { Metadata } from "next";
import { SeptEntry } from "@/components/SeptEntry";
import { getSeptSummaries, septSortName, type SeptSummary } from "@/lib/septs";

export const metadata: Metadata = {
  title: "Irish septs",
  description: "Irish septs from Aherne to Woods: the surname in Irish, where the family came from, and tartans that carry the name.",
};

export default async function SeptsPage() {
  const septs = await getSeptSummaries();
  const letters = new Map<string, SeptSummary[]>();
  for (const sept of septs) {
    const letter = septSortName(sept.name)[0].toUpperCase();
    letters.set(letter, [...(letters.get(letter) ?? []), sept]);
  }

  return (
    <section className="index" aria-labelledby="septs-title">
      <h1 id="septs-title">{septs.length} Irish septs</h1>
      <p className="lede">
        An Irish sept is a family group sharing a surname and, by tradition, an ancestor. Names are filed without their O’,
        so O’Brien is under B.
      </p>
      <nav aria-label="Jump to letter" className="letters">
        {[...letters.keys()].map((l) => (
          <a key={l} href={`#letter-${l}`}>
            {l}
          </a>
        ))}
      </nav>
      {[...letters].map(([letter, list]) => (
        <section key={letter} id={`letter-${letter}`} className="letter" aria-label={`Septs beginning with ${letter}`}>
          <h3>{letter}</h3>
          <ul className="entries">
            {list.map((s) => (
              <SeptEntry key={s.slug} sept={s} />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
