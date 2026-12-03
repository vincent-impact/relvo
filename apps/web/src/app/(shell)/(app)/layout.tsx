import { redirect } from "next/navigation";
import { after } from "next/server";
import { AppDock } from "@/components/layout/app-dock";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { SideMenu, SideMenuProvider } from "@/components/layout/side-menu";
import {
  countActiveCatchups,
  countEchangesEnAttente,
  tenantDb,
} from "@relvo/db";
import { getSession, requireAccount } from "@/server/auth-context";
import { assurerLaBascule } from "@/server/bascule";
import { expireTenantData } from "@/server/cached";

/** Ce que l'ouverture de l'application attend, au plus, la bascule du compte. */
const ATTENTE_BASCULE_MS = 8_000;

// Chrome mobile-first commun aux vues structurées : colonne unique pleine
// hauteur — en-tête + corps scrollable (fournis par chaque page) — puis la
// barre d'onglets basse, Relvo en son centre. Le menu latéral est rendu ICI,
// une fois ; le bouton burger de chaque header ne fait que l'ouvrir. L'échange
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

  // La première connexion (01 §11, M19.9) : tant que les diapositives n'ont
  // pas été vues — terminées ou passées —, le chrome de l'application ne se
  // montre pas. La trace est sur le compte, jamais dans le navigateur.
  if (!account.welcomeSeenAt) redirect("/bienvenue");

  // UN COMPTE D'AVANT BASCULE ICI, à sa première ouverture (M30.7) : ses
  // conversations e-mail se regroupent par personne avant qu'il ne les voie.
  // L'écran n'attend que quelques secondes — un gros compte finit après la
  // réponse —, et le cache s'invalide après le rendu, jamais pendant.
  if (!account.basculeAt) {
    const passage = assurerLaBascule(account.id, { sansCache: true }).catch(
      (e) => {
        console.error("[bascule] à l'ouverture", e);
        return false;
      },
    );
    after(async () => {
      if (await passage) expireTenantData();
    });
    await Promise.race([
      passage,
      new Promise<void>((r) => setTimeout(r, ATTENTE_BASCULE_MS)),
    ]);
  }

  // Le badge du bouton Relvo : les ÉCHANGES de Relvo qui attendent une
  // réponse (invariant 36, 05 §11.12) — pas les questions une à une : la
  // prise en main est un seul échange. Compté à chaque rendu, sans cache : une
  // question naît aussi hors de toute action de l'écran (une structuration,
  // le rattrapage), et un badge en retard est un badge faux.
  const db = tenantDb(account.id);
  // Relvo lit le courrier : le disque du dock RESPIRE, d'où qu'on soit — le
  // travail se voit sans ouvrir la page des canaux. Un décompte indexé aussi.
  const [pendingQuestions, lecturesActives] = await Promise.all([
    countEchangesEnAttente(db),
    countActiveCatchups(db),
  ]);

  // L'entrée « Backoffice » du menu ne se montre que si le clic marchera : le
  // proxy lit le rôle dans le JETON, qui ne le reçoit qu'à la connexion suivant
  // la promotion. Rôle en base ET dans le jeton, sinon rien — une entrée qui
  // renvoie à l'accueil est pire qu'une entrée absente.
  const session = await getSession();
  const isAdmin = account.role === "admin" && session?.user?.role === "admin";

  // Une seule zone de scroll (le <Screen> de chaque page) + dock ancré qui la
  // chevauche. Le hero violet de la page scrolle sous la tab bar givrée.
  return (
    <SideMenuProvider>
      <MobileFrame>
        {children}
        <AppDock
          pendingQuestions={pendingQuestions}
          reading={lecturesActives > 0}
        />
      </MobileFrame>
      {/* Projection explicite (PITFALLS #41) : jamais l'objet compte entier
          vers un composant client. */}
      <SideMenu
        user={{
          firstName: account.firstName,
          lastName: account.lastName,
          email: account.email,
        }}
        isAdmin={isAdmin}
      />
    </SideMenuProvider>
  );
}
