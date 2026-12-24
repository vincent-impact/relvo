import { z } from "zod";
import { KnowledgeKind, QuestionStatus } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { deleteChannel, nomDeBoite } from "./channels";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { ETAPE_DOMAINE_PROPOSE } from "./folders";
import { slugify } from "./helpers";

/** Le préfixe de l'annonce d'une lecture finie (`ETAPES.finDeLecture`, `questions.ts`). */
const ETAPE_FIN_DE_LECTURE = "prise-en-main/fin-de-lecture";

// SUPPRIMER UNE ACTIVITÉ EFFACE TOUT CE QU'ELLE PORTE (`supprimerLActivite`).
// Tout, sans exception : ses dossiers, ses sujets — rangés ou non, en cours,
// terminés, à la corbeille —, leurs tâches et celles qui n'ont pas de sujet,
// ses instructions et ses documents, les conversations qui lui tiennent, ses
// contacts, et les messageries qui ne servent qu'elle. Qui veut garder un
// sujet, un dossier, un contact le déplace AVANT, à la main : supprimer est un
// geste rare, et il ne trie pas.
//
// CE QUI EST PARTAGÉ AVEC UNE AUTRE ACTIVITÉ RESTE À L'AUTRE — c'est la seule
// limite, et elle n'épargne rien de ce qui est à elle :
//   • une MESSAGERIE qui ne sert qu'elle est retirée — déconnectée chez son
//     fournisseur, toutes ses conversations effacées (`deleteChannel`) ; une
//     messagerie qui sert aussi une autre activité reste reliée ;
//   • dans une messagerie qui reste, une CONVERSATION part si elle tient à
//     l'activité — un sujet, une tâche — et à aucune autre ; elle reste dès
//     qu'une autre activité s'en nourrit ;
//   • un CONTACT qui n'est qu'à elle est supprimé ; celui d'une autre activité
//     aussi lui reste, détaché de celle-ci.
// La DERNIÈRE activité d'un compte se supprime : il revient à aucune, comme
// un compte neuf.
//
// Les fichiers partent avec leurs lignes : la file de suppression du stockage
// épargne ce qu'une autre pièce tient encore (`PITFALLS.md` #83).
//
// Règles tenues ici, et par `test/activite-suppression.test.ts`. Journalisé,
// avec le compte de ce qui est effacé. Le rang des activités qui restent se
// resserre, sans trou.
//
// `verserLActivite` est l'AUTRE geste, qui n'efface rien : tout rejoint une
// activité d'arrivée. Il ne sert plus qu'à ANNULER une activité que Relvo
// vient de créer dans l'échange — défaire une création ne doit rien détruire.

/** Une autre activité que celle-ci tient l'objet : un lien d'ailleurs, ou sans activité. */
const ailleurs = (id: string) => ({
  OR: [{ activityId: { not: id } }, { activityId: null }],
});

/** Les messageries qui ne servent QUE cette activité : elles partent avec elle. */
async function messageriesExclusives(db: TenantDb | Tx, id: string) {
  const liens = await db.channelActivity.findMany({
    where: { activityId: id },
    select: {
      channel: {
        select: {
          id: true,
          type: true,
          identifier: true,
          name: true,
          activities: { select: { activityId: true } },
        },
      },
    },
  });
  return liens
    .map((l) => l.channel)
    .filter((c) => c.activities.every((a) => a.activityId === id));
}

/**
 * Les CONVERSATIONS QUI TIENNENT À L'ACTIVITÉ, ET À ELLE SEULE : un de ses
 * sujets s'en nourrit, ou une de ses tâches en vient — et rien d'une autre
 * activité. `sauf` : les messageries qu'on retire, dont les conversations
 * partent déjà avec elles.
 */
async function conversationsDeLActivite(
  db: TenantDb | Tx,
  id: string,
  sauf: readonly string[] = [],
): Promise<string[]> {
  const rows = await db.conversation.findMany({
    where: {
      ...(sauf.length ? { channelId: { notIn: [...sauf] } } : {}),
      OR: [
        { subjects: { some: { subject: { activityId: id } } } },
        { messages: { some: { subject: { activityId: id } } } },
        { tasks: { some: { activityId: id } } },
      ],
      NOT: {
        OR: [
          { subjects: { some: { subject: ailleurs(id) } } },
          { messages: { some: { subject: ailleurs(id) } } },
          { tasks: { some: ailleurs(id) } },
        ],
      },
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/** Les contacts qui ne sont qu'à cette activité. */
async function contactsExclusifs(
  db: TenantDb | Tx,
  id: string,
): Promise<string[]> {
  const rows = await db.contact.findMany({
    where: {
      activities: { some: { activityId: id } },
      NOT: { activities: { some: { activityId: { not: id } } } },
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/**
 * CE QUE LA SUPPRESSION EFFACERAIT — ce que dit la feuille avant de
 * supprimer, compté : rien n'y est caché.
 */
export async function contenuDeLActivite(db: TenantDb | Tx, id: string) {
  assertFound(
    await db.activity.findFirst({ where: { id }, select: { id: true } }),
    "Activité",
  );
  const exclusives = await messageriesExclusives(db, id);
  const retirees = exclusives.map((c) => c.id);
  const [
    dossiers,
    sujets,
    taches,
    instructions,
    dansLesRetirees,
    ailleursLiees,
    contacts,
  ] = await Promise.all([
    db.folder.count({ where: { activityId: id } }),
    db.subject.count({ where: { activityId: id } }),
    db.task.count({ where: { activityId: id } }),
    db.knowledgeDocument.count({
      where: { activityId: id, kind: KnowledgeKind.note },
    }),
    retirees.length
      ? db.conversation.count({ where: { channelId: { in: retirees } } })
      : 0,
    conversationsDeLActivite(db, id, retirees),
    contactsExclusifs(db, id),
  ]);
  return {
    dossiers,
    sujets,
    taches,
    instructions,
    conversations: dansLesRetirees + ailleursLiees.length,
    contacts: contacts.length,
    /** Les messageries qui ne servent qu'elle, par leur nom : elles sont retirées. */
    messageries: exclusives.map((c) => nomDeBoite(c)),
  };
}

/** Une messagerie retirée, avec de quoi la déconnecter chez son fournisseur. */
export type MessagerieRetiree = Awaited<ReturnType<typeof deleteChannel>> & {
  nom: string;
};

/**
 * SUPPRIME L'ACTIVITÉ ET EFFACE TOUT CE QU'ELLE PORTE. Rend son nom, le
 * compte de ce qui est effacé, et les messageries retirées — l'application
 * les déconnecte chez leur fournisseur : le domaine ne connaît pas le
 * transport.
 *
 * LES MESSAGERIES D'ABORD, chacune dans sa transaction, PUIS le reste d'un
 * seul geste : si quelque chose casse en route, l'activité est toujours là —
 * avec une messagerie de moins — et la suppression se relance. L'inverse
 * laisserait une boîte reliée que plus aucune activité ne montre.
 */
export async function supprimerLActivite(db: TenantDb, id: string) {
  const activite = assertFound(
    await db.activity.findFirst({
      where: { id: z.uuid().parse(id) },
      select: { id: true, name: true },
    }),
    "Activité",
  );

  // 1. Les messageries qui ne servent qu'elle.
  const retirees: MessagerieRetiree[] = [];
  let conversations = 0;
  for (const canal of await messageriesExclusives(db, activite.id)) {
    const [siennes, lectures] = await Promise.all([
      db.conversation.count({ where: { channelId: canal.id } }),
      db.channelCatchup.findMany({
        where: { channelId: canal.id },
        select: { id: true },
      }),
    ]);
    const retiree = await deleteChannel(db, canal.id);
    conversations += siennes;
    retirees.push({ ...retiree, nom: nomDeBoite(canal) });
    // L'annonce de la fin de sa lecture n'a plus rien à annoncer.
    if (lectures.length) {
      await db.relvoQuestion.deleteMany({
        where: {
          status: QuestionStatus.open,
          originStep: {
            in: lectures.map((l) => `${ETAPE_FIN_DE_LECTURE}/${l.id}`),
          },
        },
      });
    }
  }

  // 2. Tout le reste, ou rien.
  const bilan = await db.$transaction(
    async (tx) => {
      const [liees, contacts] = await Promise.all([
        conversationsDeLActivite(tx as Tx, activite.id),
        contactsExclusifs(tx as Tx, activite.id),
      ]);
      // Les conversations d'abord : leurs messages et leurs pièces suivent.
      if (liees.length) {
        await tx.conversation.deleteMany({ where: { id: { in: liees } } });
      }
      // Les sujets : leurs tâches, leur journal et leurs questions suivent.
      const { count: sujets } = await tx.subject.deleteMany({
        where: { activityId: activite.id },
      });
      const { count: tachesSansSujet } = await tx.task.deleteMany({
        where: { activityId: activite.id },
      });
      const { count: instructions } = await tx.knowledgeDocument.deleteMany({
        where: { activityId: activite.id },
      });
      // Un dossier ne part pas avant ceux qu'il contient.
      const { count: sousDossiers } = await tx.folder.deleteMany({
        where: { activityId: activite.id, parentId: { not: null } },
      });
      const { count: dossiers } = await tx.folder.deleteMany({
        where: { activityId: activite.id },
      });
      if (contacts.length) {
        await tx.contact.deleteMany({ where: { id: { in: contacts } } });
      }
      // Les dossiers que Relvo proposait d'y créer n'ont plus où naître.
      await tx.relvoQuestion.deleteMany({
        where: {
          status: QuestionStatus.open,
          originStep: {
            startsWith: `${ETAPE_DOMAINE_PROPOSE}/${activite.id}/`,
          },
        },
      });
      // L'activité : ce qu'elle servait de messageries partagées, ce qu'elle
      // avait noté, ses liens aux contacts qui restent, partent avec elle.
      await tx.activity.deleteMany({ where: { id: activite.id } });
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
      const efface = {
        dossiers: dossiers + sousDossiers,
        sujets,
        tachesSansSujet,
        instructions,
        conversations: conversations + liees.length,
        contacts: contacts.length,
        messageries: retirees.map((r) => r.nom),
      };
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: activite.id,
        eventType: EVENT_TYPES.activityDeleted,
        title: `Activité « ${activite.name} » supprimée : tout ce qu'elle portait est effacé`,
        actor: "user",
        metadata: { nom: activite.name, efface: true, ...efface },
      });
      return efface;
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
  return { nom: activite.name, ...bilan, retirees };
}

export const deleteActivitySchema = z.object({
  id: z.uuid(),
  /** L'activité qui reçoit ce que portait la première. */
  versActivityId: z.uuid(),
});

const NOM_DOSSIER_MAX = 80;

/**
 * VERSE une activité dans une autre, et la supprime : RIEN n'est effacé — ses
 * dossiers, ses sujets, leurs tâches, ses instructions, ses boîtes et ses
 * contacts rejoignent l'arrivée. Un dossier qui porte le nom d'un dossier de
 * l'arrivée y arrive avec, entre parenthèses, le nom de l'activité qu'il
 * quitte. Sert à ANNULER une activité que Relvo vient de créer.
 */
export async function verserLActivite(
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
