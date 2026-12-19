import { z } from "zod";
import type { TenantDb, Tx } from "../tenant";
import { activitesDeLaBoite, servirDans } from "./channel-activities";
import { isNeverConnected } from "./channels";
import { numeroCanonique } from "./telephone";

// LA MESSAGERIE NOTÉE (M46.4, 02 « Messagerie notée »). En créant une activité,
// le dirigeant dit où elle reçoit ses messages — des adresses e-mail, un
// numéro WhatsApp — SANS rien relier : on note, on reliera ensuite.
//
// Règles tenues ici, et par `test/activity-creation.test.ts` :
//   • ce qui est DÉJÀ RELIÉ est reconnu : la boîte sert l'activité tout de
//     suite, rien n'est noté (`activity-creation.ts`) ;
//   • le reste est NOTÉ sur l'activité, une ligne par adresse, une pour le
//     numéro ;
//   • le jour où la messagerie est reliée, elle SERT les activités qui
//     l'avaient notée, et leurs notes s'effacent (`honorerLesNotes`) ;
//   • WhatsApp est unique : reliée, elle honore toutes les notes de numéro,
//     quel que soit le numéro écrit.
// Une note n'est pas une boîte : rien ne s'y lit, rien n'y arrive.

/** Une adresse telle qu'on la note et qu'on la compare, ou `null` si ce n'en est pas une. */
export function adresseNotee(brut: string | null | undefined): string | null {
  const a = brut?.trim().toLowerCase() ?? "";
  return z.email().safeParse(a).success ? a : null;
}

/** Un numéro tel qu'on le note (« +33612345678 »), ou `null` si ce n'en est pas un. */
export const numeroNote = numeroCanonique;

/**
 * Les messageries RELIÉES du compte : ce que la création d'une activité
 * reconnaît. Une boîte en cours de connexion n'en est pas une (PITFALLS #70).
 */
export async function messageriesReliees(db: TenantDb | Tx): Promise<{
  boites: { id: string; adresse: string }[];
  whatsapp: { id: string; numero: string } | null;
}> {
  const canaux = await db.channel.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      identifier: true,
      config: { select: { externalAccountId: true } },
    },
  });
  const relies = canaux.filter((c) => !isNeverConnected(c));
  const whatsapp = relies.find((c) => c.type === "whatsapp");
  return {
    boites: relies
      .filter((c) => c.type === "email")
      .map((c) => ({ id: c.id, adresse: c.identifier.trim().toLowerCase() })),
    whatsapp: whatsapp
      ? { id: whatsapp.id, numero: whatsapp.identifier }
      : null,
  };
}

/** Ce qui reste noté, activité par activité, dans l'ordre des activités. */
export async function messageriesNotees(db: TenantDb | Tx) {
  return db.notedInbox.findMany({
    orderBy: [{ activity: { position: "asc" } }, { position: "asc" }],
    select: {
      id: true,
      type: true,
      value: true,
      activity: { select: { id: true, name: true, color: true } },
    },
  });
}

/**
 * LA MESSAGERIE VIENT D'ÊTRE RELIÉE : elle sert les activités qui l'avaient
 * notée — en plus de celles qu'elle sert déjà —, et leurs notes s'effacent.
 * Appelé au retour de chaque connexion ; sans note, ne fait rien. Rend les
 * activités qu'elle sert après coup.
 */
export async function honorerLesNotes(db: TenantDb, channelId: string) {
  return db.$transaction(async (tx) => {
    const boite = await tx.channel.findFirst({
      where: { id: channelId },
      select: { id: true, type: true, identifier: true },
    });
    if (!boite) return [];
    const notes = await tx.notedInbox.findMany({
      where:
        boite.type === "whatsapp"
          ? { type: "whatsapp" }
          : { type: "email", value: boite.identifier.trim().toLowerCase() },
      select: { id: true, activityId: true },
    });
    const deja = await activitesDeLaBoite(tx as Tx, boite.id);
    if (notes.length === 0) return deja;
    const apres = await servirDans(tx as Tx, {
      channelId: boite.id,
      activityIds: [
        ...deja.map((a) => a.id),
        ...notes.map((n) => n.activityId),
      ],
    });
    await tx.notedInbox.deleteMany({
      where: { id: { in: notes.map((n) => n.id) } },
    });
    return apres;
  });
}
