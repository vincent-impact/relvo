import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { etatDuParcours, noterParcoursPropose } from "@relvo/db";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { ecranDeDepart, parcoursDe, retourSur } from "@/lib/parcours";
import { getTenantDb, requireAccount } from "@/server/auth-context";
import { ECRANS_DES_PARCOURS } from "./ecrans";

export const metadata: Metadata = { title: "Parcours — Relvo" };

// UN PARCOURS (M46.1, 05 §11.11) — `/parcours/<clé>` : plein écran, HORS du
// groupe (app), donc sans dock. La page lit où le compte en était et rend les
// écrans du parcours (`./ecrans`), qui y reprennent. L'ouvrir le note
// « proposé » : Relvo ne l'imposera pas une seconde fois.
//
// `?retour=` dit où ramène la croix — un chemin de l'application, rien
// d'autre (`retourSur`).

export default async function ParcoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ cle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ cle }, query] = await Promise.all([params, searchParams]);
  const parcours = parcoursDe(cle);
  const Ecrans = parcours ? ECRANS_DES_PARCOURS[parcours.cle] : undefined;
  if (!parcours || !Ecrans) notFound();

  const account = await requireAccount();
  const db = await getTenantDb();
  const etat = await etatDuParcours(db, parcours.cle);
  // Noté AVANT de rendre : en sortant, la garde du layout doit déjà le savoir
  // — sinon elle ramènerait ici. Une écriture, à la première ouverture seulement.
  if (!etat?.proposeLe) await noterParcoursPropose(db, parcours.cle);

  const retour = typeof query.retour === "string" ? query.retour : undefined;
  return (
    <MobileFrame>
      <Ecrans
        parcours={parcours}
        account={account}
        db={db}
        depart={ecranDeDepart(parcours, etat)}
        brouillon={etat?.brouillon ?? null}
        retour={retourSur(retour)}
        query={query}
      />
    </MobileFrame>
  );
}
