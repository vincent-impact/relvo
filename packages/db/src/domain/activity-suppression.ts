import { z } from "zod";
import { KnowledgeKind } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { slugify } from "./helpers";

// SUPPRIMER UNE ACTIVITÉ N'EFFACE RIEN (M36.9). Tout ce qu'elle portait rejoint
// une AUTRE activité, que le dirigeant choisit : ses dossiers, ses sujets —
// rangés ou non —, leurs tâches et celles qui n'ont pas de sujet, ses
// instructions, ses boîtes, qui servent désormais l'activité d'arrivée, et
// ses contacts.
//
// Règles tenues ici, et par `test/activite-suppression.test.ts` :
//   • il faut une activité d'arrivée, une autre : la dernière activité d'un
//     compte ne se supprime donc pas ;
//   • un dossier qui porte le nom d'un dossier de l'arrivée ne s'y fond pas :
//     il arrive avec, entre parenthèses, le nom de l'activité qu'il quitte ;
//   • le rang des activités qui restent se resserre, sans trou.
// Journalisé, avec le compte de ce qui a bougé.

/** Ce que porte une activité — ce que dit la feuille avant de supprimer. */
export async function contenuDeLActivite(db: TenantDb | Tx, id: string) {
  assertFound(
    await db.activity.findFirst({ where: { id }, select: { id: true } }),
    "Activité",
  );
  const [dossiers, sujets, instructions] = await Promise.all([
    db.folder.count({ where: { activityId: id } }),
    db.subject.count({ where: { activityId: id } }),
    db.knowledgeDocument.count({
      where: { activityId: id, kind: KnowledgeKind.note },
    }),
  ]);
  return { dossiers, sujets, instructions };
}

export const deleteActivitySchema = z.object({
  id: z.uuid(),
  /** L'activité qui reçoit ce que portait la première. */
  versActivityId: z.uuid(),
});

const NOM_DOSSIER_MAX = 80;

export async function deleteActivity(
  db: TenantDb,
  input: z.input<typeof deleteActivitySchema>,
  origine?: Origine,
) {
  const data = deleteActivitySchema.parse(input);
  if (data.id === data.versActivityId) {
    throw new DomainError(
      "VALIDATION",
      "Choisissez une autre activité pour recevoir ce que porte celle-ci.",
    );
  }
  return db.$transaction(async (tx) => {
    const quittee = assertFound(
      await tx.activity.findFirst({
        where: { id: data.id },
        select: { id: true, name: true },
      }),
      "Activité",
    );
    const arrivee = assertFound(
      await tx.activity.findFirst({
        where: { id: data.versActivityId },
        select: { id: true, name: true },
      }),
      "Activité",
    );

    // Tous ses sujets, rangés ou non — comptés avant que rien ne bouge.
    const sujets = await tx.subject.count({
      where: { activityId: quittee.id },
    });

    // 1. Les dossiers. Un nom déjà pris à l'arrivée se distingue d'abord.
    const [siens, dejaLa] = await Promise.all([
      tx.folder.findMany({
        where: { activityId: quittee.id },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      }),
      tx.folder.findMany({
        where: { activityId: arrivee.id },
        select: { slug: true },
      }),
    ]);
    const pris = new Set(dejaLa.map((d) => d.slug));
    const renommes: { id: string; de: string; en: string }[] = [];
    for (const dossier of siens) {
      if (pris.has(dossier.slug)) {
        const suffixe = ` (${quittee.name})`;
        let nom = `${dossier.name.slice(0, NOM_DOSSIER_MAX - suffixe.length)}${suffixe}`;
        for (let n = 2; pris.has(slugify(nom)); n++) {
          const numero = `${suffixe} ${n}`;
          nom = `${dossier.name.slice(0, NOM_DOSSIER_MAX - numero.length)}${numero}`;
        }
        await tx.folder.updateMany({
          where: { id: dossier.id },
          data: { name: nom, slug: slugify(nom) },
        });
        renommes.push({ id: dossier.id, de: dossier.name, en: nom });
        pris.add(slugify(nom));
      } else {
        pris.add(dossier.slug);
      }
    }
    // Leurs sujets les suivent, et les tâches de ces sujets avec eux : la base
    // les emmène (`folders_sujets_suivent_l_activite`,
    // `subjects_taches_suivent_l_activite`).
    const { count: dossiers } = await tx.folder.updateMany({
      where: { activityId: quittee.id },
      data: { activityId: arrivee.id },
    });

    // 2. Les sujets que leur dossier n'a pas emmenés : les « sans dossier ».
    await tx.subject.updateMany({
      where: { activityId: quittee.id },
      data: { activityId: arrivee.id },
    });

    // 3. Les tâches sans sujet.
    const { count: taches } = await tx.task.updateMany({
      where: { activityId: quittee.id, subjectId: null },
      data: { activityId: arrivee.id },
    });

    // 4. Les instructions.
    const { count: instructions } = await tx.knowledgeDocument.updateMany({
      where: { activityId: quittee.id },
      data: { activityId: arrivee.id },
    });

    // 5. Les boîtes : elles servent désormais l'arrivée — une fois.
    const liens = await tx.channelActivity.findMany({
      where: { activityId: quittee.id },
      select: { id: true, channelId: true },
    });
    const dejaServies = new Set(
      (
        await tx.channelActivity.findMany({
          where: { activityId: arrivee.id },
          select: { channelId: true },
        })
      ).map((l) => l.channelId),
    );
    const aReporter = liens.filter((l) => !dejaServies.has(l.channelId));
    if (aReporter.length) {
      await tx.channelActivity.updateMany({
        where: { id: { in: aReporter.map((l) => l.id) } },
        data: { activityId: arrivee.id },
      });
    }
    await tx.channelActivity.deleteMany({ where: { activityId: quittee.id } });

    // 6. Les contacts : ceux de l'activité quittée sont de l'arrivée — une fois.
    const deja = (
      await tx.contactActivity.findMany({
        where: { activityId: arrivee.id },
        select: { contactId: true },
      })
    ).map((l) => l.contactId);
    const { count: contacts } = await tx.contactActivity.updateMany({
      where: { activityId: quittee.id, contactId: { notIn: deja } },
      data: { activityId: arrivee.id },
    });
    await tx.contactActivity.deleteMany({ where: { activityId: quittee.id } });

    // 7. L'activité, puis le rang de celles qui restent.
    await tx.activity.deleteMany({ where: { id: quittee.id } });
    const restantes = await tx.activity.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, position: true },
    });
    for (const [position, a] of restantes.entries()) {
      if (a.position !== position) {
        await tx.activity.updateMany({
          where: { id: a.id },
          data: { position },
        });
      }
    }

    const bilan = {
      dossiers,
      sujets,
      taches,
      instructions,
      boites: liens.length,
      contacts,
    };
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: quittee.id,
      eventType: EVENT_TYPES.activityDeleted,
      title: `Activité « ${quittee.name} » supprimée : ce qu'elle portait rejoint ${arrivee.name}`,
      actor: "user",
      metadata: avecOrigine(
        { nom: quittee.name, vers: arrivee.id, ...bilan, renommes },
        origine,
      ),
    });
    return { vers: arrivee, ...bilan, renommes };
  });
}
