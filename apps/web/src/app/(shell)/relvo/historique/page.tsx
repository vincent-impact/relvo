import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { listerEchanges } from "@relvo/db";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { RelvoHeader } from "@/components/layout/relvo-header";
import { ListPanel } from "@/components/shared/list-panel";
import { ZoneHeading } from "@/components/shared/zone-heading";
import { formatRelative } from "@/lib/display";
import { getTenantDb } from "@/server/auth-context";

// L'HISTORIQUE des échanges avec Relvo (M43.3, 05 §11.4) : tenu côté serveur,
// il se retrouve d'un appareil à l'autre. Chaque échange y dit ce qui en est
// sorti ; un appui le rouvre. Rien ne s'y efface à la main : il reste tant que
// le compte existe.
//
// « Échange » et non « conversation » : depuis M6bis, une Conversation est une
// ENTITÉ DE DONNÉES — le fil avec un interlocuteur externe. Garder le même mot
// pour les deux ferait dire à l'utilisateur « ouvre la conversation avec Karim »
// et « reprends ma conversation d'hier » pour deux choses sans rapport.

export default async function RelvoHistoryPage() {
  const db = await getTenantDb();
  const echanges = await listerEchanges(db);

  return (
    <MobileFrame>
      <main className="entre-ecran min-h-0 flex-1 overflow-y-auto bg-background">
        <RelvoHeader back="/relvo" title="Mes échanges avec Relvo" />
        <div className="mt-7">
          <ZoneHeading
            label="Récents"
            hint={echanges.length ? String(echanges.length) : undefined}
          />
          {echanges.length === 0 ? (
            <p className="px-4 text-[14px] font-light text-gris">
              Vos échanges avec Relvo apparaîtront ici.
            </p>
          ) : (
            <ListPanel>
              {echanges.map((e) => (
                <Link
                  key={e.id}
                  href={`/relvo?reprendre=${encodeURIComponent(e.id)}${e.page ? `&from=${encodeURIComponent(e.page)}` : ""}`}
                  data-list-row
                  className="flex items-center gap-3 border-b border-(--filet) px-3.5 py-3 active:bg-(--fond-enfonce)"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium text-noir">
                      {e.title}
                    </span>
                    <span className="block truncate text-[12px] font-normal text-gris">
                      {formatRelative(e.lastTurnAt)} · {e.summary}
                    </span>
                  </span>
                  <ChevronRight className="size-4 flex-none text-(--gris-clair)" />
                </Link>
              ))}
            </ListPanel>
          )}
        </div>
      </main>
    </MobileFrame>
  );
}
