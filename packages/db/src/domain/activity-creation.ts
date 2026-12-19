import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { createActivitySchema, creerLActiviteDans } from "./activities";
import {
  createFolderInActivitySchema,
  creerLeDossierDans,
} from "./activity-folders";
import { activitesDeLaBoite, servirDans } from "./channel-activities";
import { MAX_EMAIL_CHANNELS } from "./channels";
import { DomainError } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import {
  adresseNotee,
  messageriesReliees,
  numeroNote,
} from "./messageries-notees";

// CRÉER UNE ACTIVITÉ ENTIÈRE (M46.4) — ce que le parcours « Créer une
// activité » pose d'un geste, à son avant-dernier écran : l'activité, ses
// dossiers, et sa messagerie. Une seule transaction : tout y est, ou rien.
//
//   • l'activité et chaque dossier se créent par les fonctions de toujours
//     (`creerLActiviteDans`, `creerLeDossierDans`) — mêmes refus, mêmes lignes
//     au journal ;
//   • une adresse ou un WhatsApp DÉJÀ RELIÉS sont reconnus : la boîte sert
//     l'activité tout de suite, en plus de celles qu'elle sert ;
//   • le reste est NOTÉ (`messageries-notees.ts`) : rien ne se relie ici.

/** Ce qu'un parcours peut proposer de dossiers à la création. */
export const DOSSIERS_A_LA_CREATION_MAX = 20;

export const fonderLActiviteSchema = createActivitySchema.extend({
  dossiers: z
    .array(createFolderInActivitySchema.omit({ activityId: true }))
    .max(DOSSIERS_A_LA_CREATION_MAX)
    .default([]),
  /** Ses adresses e-mail, telles qu'écrites. */
  adresses: z.array(z.string().max(254)).max(MAX_EMAIL_CHANNELS).default([]),
  /** Son numéro WhatsApp, tel qu'écrit ; rien si elle n'en a pas. */
  whatsapp: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .transform((n) => (n ? n : null)),
});

export type FonderLActiviteInput = z.input<typeof fonderLActiviteSchema>;

export type ActiviteFondee = {
  id: string;
  name: string;
  color: string;
  /** Ses dossiers créés. */
  dossiers: number;
  /** Ce qui était déjà relié, et la sert : des adresses, « WhatsApp ». */
  reliees: string[];
  /** Ce qui est noté, à relier ensuite. */
  notees: { type: "email" | "whatsapp"; value: string }[];
};

export async function fonderLActivite(
  db: TenantDb,
  input: FonderLActiviteInput,
): Promise<ActiviteFondee> {
  const data = fonderLActiviteSchema.parse(input);

  const adresses: string[] = [];
  for (const brute of data.adresses) {
    if (!brute.trim()) continue;
    const adresse = adresseNotee(brute);
    if (!adresse) {
      throw new DomainError(
        "VALIDATION",
        `« ${brute.trim()} » n'est pas une adresse e-mail.`,
      );
    }
    if (!adresses.includes(adresse)) adresses.push(adresse);
  }

  return db.$transaction(async (tx) => {
    const activite = await creerLActiviteDans(tx as Tx, {
      name: data.name,
      color: data.color,
      metier: data.metier,
    });
    for (const d of data.dossiers) {
      await creerLeDossierDans(tx as Tx, {
        activityId: activite.id,
        name: d.name,
        icon: d.icon,
      });
    }

    const relie = await messageriesReliees(tx as Tx);
    const reliees: string[] = [];
    const notees: ActiviteFondee["notees"] = [];
    const servir = async (channelId: string) => {
      const deja = await activitesDeLaBoite(tx as Tx, channelId);
      await servirDans(tx as Tx, {
        channelId,
        activityIds: [...deja.map((a) => a.id), activite.id],
      });
    };

    for (const adresse of adresses) {
      const boite = relie.boites.find((b) => b.adresse === adresse);
      if (boite) {
        await servir(boite.id);
        reliees.push(adresse);
      } else {
        notees.push({ type: "email", value: adresse });
      }
    }
    if (data.whatsapp) {
      if (relie.whatsapp) {
        // WhatsApp est unique : relié, c'est lui, quel que soit le numéro écrit.
        await servir(relie.whatsapp.id);
        reliees.push("WhatsApp");
      } else {
        const numero = numeroNote(data.whatsapp);
        if (!numero) {
          throw new DomainError(
            "VALIDATION",
            `« ${data.whatsapp} » n'est pas un numéro de téléphone.`,
          );
        }
        notees.push({ type: "whatsapp", value: numero });
      }
    }

    if (notees.length > 0) {
      await tx.notedInbox.createMany({
        data: notees.map((n, position) => ({
          activityId: activite.id,
          type: n.type,
          value: n.value,
          position,
        })) as Prisma.NotedInboxCreateManyInput[],
      });
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: activite.id,
        eventType: EVENT_TYPES.messagerieNotee,
        title: `Messagerie notée pour ${activite.name}`,
        actor: "user",
        metadata: { notees },
      });
    }

    return {
      id: activite.id,
      name: activite.name,
      color: activite.color,
      dossiers: data.dossiers.length,
      reliees,
      notees,
    };
  });
}
