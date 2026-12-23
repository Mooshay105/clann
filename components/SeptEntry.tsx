import Link from "next/link";
import type { SeptSummary } from "@/lib/septs";
import { selvedge } from "@/lib/tartan/labels";

export function SeptEntry({ sept }: { sept: SeptSummary }) {
  const strip = selvedge(sept.tartan);
  return (
    <li>
      <Link href={`/septs/${sept.slug}`} className="entry">
        <span className="selvedge" style={strip ? { backgroundImage: strip, backgroundSize: "100% 100%" } : undefined} aria-hidden="true" />
        <span className="entry-name">{sept.name}</span>
        {sept.irishName && (
          <span className="entry-meta" lang="ga">
            {sept.irishName}
          </span>
        )}
      </Link>
    </li>
  );
}
