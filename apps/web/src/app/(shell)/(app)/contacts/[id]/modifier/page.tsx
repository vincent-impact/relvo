import { notFound } from "next/navigation";
import { ContactDetail } from "@/components/contacts/contact-detail";
import { ficheDuContact } from "@/lib/contact-fiche";
import { getTenantDb } from "@/server/auth-context";

// Modifier un contact — l'écran que le crayon de la fiche ouvre. Il porte
// encore le formulaire d'avant ; M44.8 le redessine (`M-Contact-Modifier`).

export default async function ModifierLeContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await getTenantDb();
  const contact = await db.contact.findFirst({
    where: { id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      company: true,
      email: true,
      phone: true,
      additionalEmails: true,
      additionalPhones: true,
      status: true,
      jobTitle: true,
      role: true,
      relvoNote: true,
    },
  });
  if (!contact) notFound();
  return (
    <ContactDetail contact={contact} backHref={ficheDuContact(id)} enEdition />
  );
}
