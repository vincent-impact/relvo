import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { activitesDuContact, listActivities } from "@relvo/db";
import { ModifierLeContact } from "@/components/contacts/modifier-le-contact";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { ficheDuContact } from "@/lib/contact-fiche";
import { saisieDuContact } from "@/lib/contact-saisie";
import { contactFullName } from "@/lib/display";
import { getTenantDb } from "@/server/auth-context";

export const metadata: Metadata = { title: "Modifier le contact — Relvo" };

// Modifier un contact (M44.8, planche `M-Contact-Modifier`) — l'écran que le
// crayon de la fiche pousse ; sa flèche y ramène. La page lit la fiche, ses
// activités et celles du compte ; le formulaire vit dans
// `components/contacts/modifier-le-contact.tsx`.

export default async function ModifierLeContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, db] = await Promise.all([params, getTenantDb()]);
  const [contact, siennes, activites] = await Promise.all([
    db.contact.findFirst({
      where: { id },
      select: {
        firstName: true,
        lastName: true,
        company: true,
        role: true,
        email: true,
        additionalEmails: true,
        phone: true,
        additionalPhones: true,
      },
    }),
    activitesDuContact(db, id),
    listActivities(db),
  ]);
  if (!contact) notFound();

  return (
    <Screen entree>
      <EnteteDEcran retour={ficheDuContact(id)} titre="Modifier le contact" />
      <ModifierLeContact
        contactId={id}
        nom={contactFullName(contact)}
        initiale={saisieDuContact(contact, siennes)}
        activites={activites.map(({ id, name, color }) => ({
          id,
          name,
          color,
        }))}
      />
    </Screen>
  );
}
