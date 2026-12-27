import {
  type CouleurActivite,
  type TenantDb,
  attachConversationToSubject,
  attacherMessages,
  createActivity,
  createContact,
  createFolderInActivity,
  createSubject,
  getSubject,
  prisma,
  splitFullName,
} from "../src/index";

// Mises en place partagées des tests : « un sujet porte ces messages », au
// plus court, avant d'éprouver autre chose. Elles passent par le geste du
// produit — attacher des messages choisis à un sujet ouvert pour l'occasion
// (`attacherMessages`) — et ne font que choisir les messages à sa place. Hors
// groupe, l'interlocuteur de la conversation y gagne une fiche s'il n'en avait
// pas, comme la lecture le fait en ouvrant un sujet (invariant n°12).

type Retouches = {
  title?: string;
  description?: string | null;
  folderId?: string | null;
};

const titreDe = (m: { subjectLine: string | null; content: string | null }) =>
  m.subjectLine?.trim().slice(0, 200) ||
  m.content?.replace(/\s+/g, " ").trim().slice(0, 80) ||
  "Nouveau sujet";

/** L'interlocuteur d'une conversation avec une personne gagne sa fiche. */
async function ficheDeLInterlocuteur(
  db: TenantDb,
  conversationId: string,
  depuisId: string | null,
) {
  const graine = await db.message.findFirst({
    where: depuisId ? { id: depuisId } : { conversationId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      senderContactId: true,
      senderName: true,
      senderRaw: true,
    },
  });
  if (!graine) return;
  let contactId = graine.senderContactId;
  if (!contactId) {
    const brut = graine.senderRaw?.trim() || null;
    const nom = graine.senderName?.trim() || brut;
    if (!nom) return;
    const adresse = brut ?? (nom.includes("@") ? nom : null);
    const parEmail = adresse?.includes("@") ?? false;
    contactId = (
      await createContact(db, {
        ...splitFullName(nom),
        email: parEmail ? adresse : null,
        phone: adresse && !parEmail ? adresse : null,
        sourceActor: "user",
      })
    ).id;
    await db.message.updateMany({
      where: { id: graine.id },
      data: { senderContactId: contactId },
    });
  }
  await db.conversation.updateMany({
    where: { id: conversationId },
    data: { contactId },
  });
}

async function ouvrir(
  db: TenantDb,
  conversationId: string,
  depuisId: string | null,
  retouches?: Retouches,
) {
  const [conversation, depuis] = await Promise.all([
    db.conversation.findFirstOrThrow({
      where: { id: conversationId },
      select: { title: true, type: true, contactId: true },
    }),
    depuisId
      ? db.message.findFirstOrThrow({
          where: { id: depuisId },
          select: { createdAt: true, subjectLine: true, content: true },
        })
      : null,
  ]);
  const libres = await db.message.findMany({
    where: {
      conversationId,
      subjectId: null,
      status: { not: "ignored" },
      ...(depuis ? { createdAt: { gte: depuis.createdAt } } : {}),
    },
    select: { id: true },
  });
  if (conversation.type !== "whatsapp_group" && !conversation.contactId) {
    await ficheDeLInterlocuteur(db, conversationId, depuisId);
  }
  const messageIds = [
    ...new Set([...(depuisId ? [depuisId] : []), ...libres.map((m) => m.id)]),
  ];
  const title =
    retouches?.title ?? (depuis ? titreDe(depuis) : conversation.title);
  const folderId = retouches?.folderId ?? null;

  let subjectId: string;
  if (messageIds.length > 0) {
    subjectId = (
      await attacherMessages(db, {
        conversationId,
        messageIds,
        nouveau: { title, folderId },
      })
    ).subjectId;
  } else {
    // Une conversation sans message libre : le sujet y tient quand même.
    subjectId = (
      await createSubject(db, {
        title,
        folderId,
        contactIds: [],
        createdByActor: "user",
      })
    ).id;
    await attachConversationToSubject(db, { subjectId, conversationId });
  }
  if (retouches?.description != null) {
    await db.subject.updateMany({
      where: { id: subjectId },
      data: { description: retouches.description },
    });
  }
  return getSubject(db, subjectId);
}

/** Un sujet qui porte TOUT ce que la conversation a de libre. */
export function ouvrirSujetSurConversation(
  db: TenantDb,
  conversationId: string,
  retouches?: Retouches,
) {
  return ouvrir(db, conversationId, null, retouches);
}

/**
 * Un sujet à partir d'un message : en e-mail il prend toute la conversation,
 * en messagerie ce message et la suite.
 */
export async function ouvrirSujetSurMessage(
  db: TenantDb,
  messageId: string,
  retouches?: Retouches,
) {
  const message = await db.message.findFirstOrThrow({
    where: { id: messageId },
    select: { conversationId: true, conversation: { select: { type: true } } },
  });
  return ouvrir(
    db,
    message.conversationId,
    message.conversation.type === "email_subject" ? null : messageId,
    retouches,
  );
}

/** « Un sujet porte ce message », au plus court : son identifiant et sa référence. */
export async function sujetSurMessage(
  db: TenantDb,
  messageId: string,
  title: string,
) {
  const sujet = await ouvrirSujetSurMessage(db, messageId, { title });
  return { subjectId: sujet.id, reference: sujet.reference };
}

/**
 * LE RANGEMENT D'UN COMPTE D'ESSAI : une activité, et ses dossiers par nom —
 * par les gestes du produit. Un dossier n'existe que dans une activité.
 */
export async function rangementDEssai(
  db: TenantDb,
  dossiers: readonly string[] = [],
  activite: { name?: string; color?: CouleurActivite } = {},
) {
  const cree = await createActivity(db, {
    name: activite.name ?? "Tasty Crousty",
    color: activite.color ?? "teal",
  });
  const parNom = new Map<string, { id: string; name: string }>();
  for (const name of dossiers) {
    parNom.set(
      name,
      await createFolderInActivity(db, { activityId: cree.id, name }),
    );
  }
  return {
    activite: cree,
    /** Le dossier de ce nom — une faute de frappe casse le test, pas un `undefined`. */
    dossier: (name: string) => {
      const d = parNom.get(name);
      if (!d) throw new Error(`pas de dossier d'essai « ${name} »`);
      return d;
    },
  };
}

/**
 * CE QUI RESTE D'AVANT LES ACTIVITÉS, tant que sa migration de retrait n'est
 * pas passée (M37.10) : le dossier « Général » d'un compte né avant elle —
 * sans activité, que le schéma ne sait plus décrire. Posé à la main, comme la
 * base le garde ; rien ne doit plus le lire comme un dossier.
 */
export async function generalDAvant(accountId: string): Promise<string> {
  const [ligne] = await prisma.$queryRaw<{ id: string }[]>`
    INSERT INTO "folders" ("id", "account_id", "name", "slug", "is_default", "updated_at")
    VALUES (gen_random_uuid(), ${accountId}::uuid, 'Général', 'general', true, now())
    RETURNING "id"`;
  return ligne!.id;
}
