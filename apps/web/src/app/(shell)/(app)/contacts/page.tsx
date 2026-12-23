import type { Metadata } from "next";
import { listActivities, listerAnnuaire, listerGroupes } from "@relvo/db";
import { Annuaire } from "@/components/contacts/annuaire";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { BoutonAjouter } from "@/components/shared/bouton-ajouter";
import { ligneDeGroupe } from "@/lib/contacts";
import { PARAMETRES } from "@/lib/parametres";
import { getTenantDb } from "@/server/auth-context";

export const metadata: Metadata = { title: "Contacts — Relvo" };

// Contacts — un écran poussé depuis Paramètres (M44.5, planche `M-Contacts`) :
// l'annuaire, qui se remplit tout seul, et les groupes de la messagerie
// (M44.6). Tout est chargé d'une lecture (`listerAnnuaire`, `listerGroupes`) :
// la recherche et le rangement par lettre se font sur place
// (`components/contacts/annuaire.tsx`), et « Ajouter un contact », le « + » de
// l'en-tête, y ouvre la feuille « Nouveau contact » (M44.8). La ligne d'un groupe est dite ici :
// « hier », « à 9 h 12 » dépendent de l'heure, que le serveur seul lit.

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const db = await getTenantDb();
  const [{ tab }, contacts, groupes, activites, boites] = await Promise.all([
    searchParams,
    listerAnnuaire(db),
    listerGroupes(db),
    listActivities(db),
    db.channel.count(),
  ]);

  const maintenant = new Date();

  return (
    <Screen>
      <EnteteDEcran
        retour={PARAMETRES}
        titre="Contacts"
        action={<BoutonAjouter libelle="Ajouter un contact" />}
      />
      <Annuaire
        contacts={contacts}
        groupes={groupes.map((g) => ligneDeGroupe(g, maintenant))}
        activites={activites.map(({ id, name, color }) => ({
          id,
          name,
          color,
        }))}
        aUneBoite={boites > 0}
        ongletInitial={tab === "groupes" ? "groupes" : "contacts"}
      />
    </Screen>
  );
}
