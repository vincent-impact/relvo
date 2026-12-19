import type { Metadata } from "next";
import { listConversationGroups, listerAnnuaire } from "@relvo/db";
import { Annuaire } from "@/components/contacts/annuaire";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { formatRelative } from "@/lib/display";
import { PARAMETRES } from "@/lib/parametres";
import { getTenantDb } from "@/server/auth-context";

export const metadata: Metadata = { title: "Contacts — Relvo" };

// Contacts — un écran poussé depuis Paramètres (M44.5, planche `M-Contacts`) :
// l'annuaire, qui se remplit tout seul, et les groupes de la messagerie. Tout
// est chargé d'une lecture (`listerAnnuaire`) : la recherche et le rangement
// par lettre se font sur place (`components/contacts/annuaire.tsx`).

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const db = await getTenantDb();
  const [{ tab }, contacts, groupes, boites] = await Promise.all([
    searchParams,
    listerAnnuaire(db),
    listConversationGroups(db),
    db.channel.count(),
  ]);

  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Contacts" />
      <Annuaire
        contacts={contacts}
        groupes={groupes.map((g) => ({
          id: g.id,
          title: g.title,
          time: formatRelative(g.lastMessageAt) ?? "",
        }))}
        aUneBoite={boites > 0}
        ongletInitial={tab === "groupes" ? "groupes" : "contacts"}
      />
    </Screen>
  );
}
