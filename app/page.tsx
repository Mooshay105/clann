import Link from "next/link";
import ClanIndex from "@/components/ClanIndex";
import Finder from "@/components/Finder";
import { getSummaries, getSurnames } from "@/lib/clans";
import { getSeptSummaries } from "@/lib/septs";

export default async function Home() {
  const [clans, surnames, septs] = await Promise.all([getSummaries(), getSurnames(), getSeptSummaries()]);

  return (
    <>
      <Finder clans={clans} surnames={surnames} septs={septs} defaultClan="campbell" defaultSept="obrien" />

      <section id="index" className="index" aria-labelledby="index-title">
        <h2 id="index-title">All {clans.length} Scottish clans</h2>
        <p className="lede">
          Chiefed clans have a chief recognised by the Lord Lyon. Armigerous clans have registered arms but no chief. The
          strip by each name is its tartan, laid flat.
        </p>
        <p className="note">
          Family from Ireland? There is a separate <Link href="/septs">list of {septs.length} Irish septs</Link>.
        </p>
        <ClanIndex clans={clans} />
      </section>
    </>
  );
}
