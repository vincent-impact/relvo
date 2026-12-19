"use server";

import {
  type CreateContactInput,
  type UpdateContactInput,
  completeContact,
  contactDisplayName,
  createContact,
  deleteContact,
  setContactActivities,
  updateContact,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { revalidateTenantData } from "@/server/cached";

// Server Actions Contacts (M3.5).

/**
 * Les interlocuteurs qu'un sujet ouvert à la main peut nommer (la feuille
 * « Nouveau sujet », M39.9) : les contacts du compte, par nom.
 */
export async function listInterlocuteursAction() {
  return domainAction(async (db) => {
    const contacts = await db.contact.findMany({
      select: { id: true, firstName: true, lastName: true, company: true },
    });
    return contacts
      .map((c) => ({
        id: c.id,
        name: contactDisplayName(c),
        company: c.company,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  });
}

function revalidateContacts() {
  revalidatePath("/contacts");
  revalidatePath("/contacts/[id]", "page");
  revalidateTenantData();
}

/**
 * AJOUTER un contact à la main (M44.8, la feuille « Nouveau contact ») : la
 * fiche, puis les activités que le dirigeant lui a choisies. Sans activité
 * choisie, rien n'est posé : Relvo la posera d'après la boîte où il écrira.
 */
export async function ajouterContactAction(
  fiche: CreateContactInput,
  activityIds: string[] = [],
) {
  const result = await domainAction(async (db) => {
    const contact = await createContact(db, { ...fiche, sourceActor: "user" });
    if (activityIds.length > 0) {
      await setContactActivities(db, { contactId: contact.id, activityIds });
    }
    return { id: contact.id };
  });
  if (result.ok) revalidateContacts();
  return result;
}

/**
 * ENREGISTRER la fiche d'un contact (M44.8, l'écran « Modifier le contact »).
 * Une fiche que Relvo a créée devient vérifiée : l'enregistrer, c'est la
 * compléter (invariant n° 12). Les activités ne partent que si le dirigeant y
 * a touché — `null` : il n'a rien corrigé, Relvo garde la main.
 */
export async function enregistrerContactAction(
  id: string,
  fiche: UpdateContactInput,
  activityIds: string[] | null,
) {
  const result = await domainAction(async (db) => {
    const avant = await db.contact.findFirst({
      where: { id },
      select: { status: true },
    });
    const contact =
      avant?.status === "auto"
        ? await completeContact(db, id, fiche)
        : await updateContact(db, id, fiche);
    if (activityIds) {
      await setContactActivities(db, { contactId: id, activityIds });
    }
    return { id: contact.id };
  });
  if (result.ok) revalidateContacts();
  return result;
}

export async function updateContactAction(
  id: string,
  input: UpdateContactInput,
) {
  const result = await domainAction((db) => updateContact(db, id, input));
  if (result.ok) revalidateContacts();
  return result;
}

export async function deleteContactAction(id: string) {
  const result = await domainAction((db) => deleteContact(db, id));
  if (result.ok) revalidateContacts();
  return result;
}
