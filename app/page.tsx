import ClanIndex from "@/components/ClanIndex";
import Finder from "@/components/Finder";
import { getSummaries, getSurnames } from "@/lib/clans";

export default async function Home() {
  const [clans, surnames] = await Promise.all([getSummaries(), getSurnames()]);

  return (
    <>
      <Finder clans={clans} surnames={surnames} defaultSlug="campbell" />

      <section id="index" className="index" aria-labelledby="index-title">
        <h2 id="index-title">All {clans.length} clans</h2>
        <p className="lede">
          Chiefed clans have a chief recognised by the Lord Lyon. Armigerous clans have registered arms but no chief. The
          strip by each name is its tartan, laid flat.
        </p>
        <ClanIndex clans={clans} />
      </section>
    </>
  );
}
