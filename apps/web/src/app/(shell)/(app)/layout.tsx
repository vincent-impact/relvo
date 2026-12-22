import { redirect } from "next/navigation";
import { AppDock } from "@/components/layout/app-dock";
import { MobileFrame } from "@/components/layout/mobile-frame";
import {
  countActiveCatchups,
  countEchangesEnAttente,
  etatsDesParcours,
  tenantDb,
} from "@relvo/db";
import { RepriseInstallee } from "@/components/parcours/reprise-installee";
import { adresseDuParcours, INSTALLER, parcoursAOuvrir } from "@/lib/parcours";
import { ouvertureDansLApplication } from "@/lib/parcours-installer";
import { requireAccount } from "@/server/auth-context";
import { compteAuxParcours } from "@/server/parcours";

// Chrome mobile-first commun aux vues structurées : colonne unique pleine
// hauteur — en-tête + corps scrollable (fournis par chaque page) — puis la
// barre d'onglets basse, Relvo en son centre. L'échange
// plein écran avec Relvo (/relvo, /relvo/historique) vit HORS de ce groupe : il
// compose son propre bas de page (le composer), pas de dock.
//
// On centre la colonne à une largeur lisible sur grand écran ; le rail latéral
// desktop (lg) est un enrichissement ultérieur.

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Garde-fou tenant (le proxy redirige déjà les anonymes, ceinture + bretelles).
  const account = await requireAccount();

  // Le badge du bouton Relvo : les ÉCHANGES de Relvo qui attendent une
  // réponse (invariant 36, 05 §11.12) — pas les questions une à une : la
  // prise en main est un seul échange. Compté à chaque rendu, sans cache : une
  // question naît aussi hors de toute action de l'écran (une lecture,
  // le rattrapage), et un badge en retard est un badge faux.
  const db = tenantDb(account.id);

  // Ce que Relvo ouvre de lui-même (M46, 05 §11.11) : « Découvrir Relvo » à la
  // première connexion, puis chaque mise à jour, une fois. Tant que ce parcours
  // n'a pas été ouvert, le chrome de l'application ne se montre pas. La trace
  // est sur le compte, jamais dans le navigateur.
  const lecture = etatsDesParcours(db);
  const [etats, qui] = await Promise.all([
    lecture,
    compteAuxParcours(db, account, lecture),
  ]);
  const aOuvrir = parcoursAOuvrir(qui, etats);
  if (aOuvrir) redirect(adresseDuParcours(aOuvrir.cle));
  // C'est l'application installée qui constate qu'elle l'est (M46.8) : le
  // compte le retient — « Installer Relvo » n'est plus à faire —, et un
  // parcours commencé dans le navigateur se finit chez elle. Tant que le
  // compte n'en sait rien, elle a de quoi le dire.
  const installationAConstater =
    ouvertureDansLApplication(
      etats.find((e) => e.cle === INSTALLER.cle) ?? null,
    ).aGarder != null;
  // Relvo lit le courrier : le disque du dock RESPIRE, d'où qu'on soit — le
  // travail se voit sans ouvrir la fiche d'une activité. Un décompte indexé aussi.
  const [pendingQuestions, lecturesActives] = await Promise.all([
    countEchangesEnAttente(db),
    countActiveCatchups(db),
  ]);

  // Une seule zone de scroll (le <Screen> de chaque page) + dock ancré qui la
  // chevauche. Le hero violet de la page scrolle sous la tab bar givrée.
  return (
    <MobileFrame>
      {installationAConstater ? <RepriseInstallee /> : null}
      {children}
      <AppDock
        pendingQuestions={pendingQuestions}
        reading={lecturesActives > 0}
      />
    </MobileFrame>
  );
}
