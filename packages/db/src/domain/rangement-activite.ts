import {
  AbsorptionStatus,
  ConversationType,
  KnowledgeKind,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { slugify } from "./helpers";

// LA RÈGLE DE RANGEMENT À LA RÉCEPTION (M36.6) — dans quelle ACTIVITÉ va ce
// qui naît d'un message : un sujet qui s'ouvre, une tâche sans sujet. Ce qui
// rejoint un sujet existant a l'activité de ce sujet, et rien n'est à décider.
//
// La boîte d'abord, puis des preuves, dans cet ordre :
//   · LA BOÎTE sert UNE activité : tout ce qui s'y reçoit en relève. C'est
//     tout, et le modèle n'est pas interrogé ;
//   · une boîte PARTAGÉE — ou qui ne sert aucune activité, et l'on range alors
//     parmi toutes celles du compte — ne dit pas laquelle. Trois indices
//     tranchent :
//       1. LE CONTENU : l'activité que Relvo nomme en lisant les messages.
//          Les deux indices suivants lui sont donnés comme des faits, pour
//          départager un contenu qui ne suffit pas : « contenu » dit donc
//          « Relvo l'a nommée », et le journal garde les faits à côté ;
//       2. LE CONTACT : celui qui écrit relève d'une activité, et d'une seule
//          parmi celles de la boîte — à deux, il ne prouve rien ;
//       3. LES SUJETS PRÉCÉDENTS de la conversation : le plus récent décide.
//     Ces deux-là tranchent quand Relvo ne nomme rien ;
//   · sans aucune preuve, la PREMIÈRE activité de la boîte, dans l'ordre du
//     dirigeant. Un message n'est jamais laissé sans activité, et le journal
//     de la lecture dit quelle preuve a tranché.
//
// Un compte SANS activité n'est pas concerné : rien ne s'y range encore.
//
// La règle est PURE (`trancherActivite`) ; ses indices se lisent de la base
// (`indicesDActivite`), une fois pour le contexte de l'appel, une fois à
// l'écriture — c'est le domaine qui décide, jamais l'appelant.

/** Ce qui a tranché — gardé au journal de la lecture. */
export type PreuveDActivite =
  | "boite"
  | "contenu"
  | "contact"
  | "sujets"
  | "ordre";

/** Une activité où ranger, avec ce que la lecture en montre. */
export type ActiviteCandidate = {
  id: string;
  nom: string;
  /** Ses dossiers actifs, par nom. */
  dossiers: { id: string; nom: string }[];
  /** Ses instructions LUES, par titre — elles ne valent que pour elle. */
  instructions: { titre: string; contenu: string }[];
};

export type IndicesDActivite = {
  /**
   * Ce que la boîte du message dit : `ancien`, le compte n'a pas d'activité ;
   * `une`, elle en sert une seule ; `partagee`, plusieurs ; `sans`, aucune
   * alors que le compte en a.
   */
  boite: "ancien" | "une" | "partagee" | "sans";
  /** Les activités parmi lesquelles ranger, dans l'ordre du dirigeant. */
  candidates: ActiviteCandidate[];
  /** Celles dont relève le contact qui écrit, parmi les candidates. */
  duContact: string[];
  /** Celles des sujets précédents de la conversation, du plus récent au plus ancien, parmi les candidates. */
  desSujets: string[];
};

const AUCUN: IndicesDActivite = {
  boite: "ancien",
  candidates: [],
  duContact: [],
  desSujets: [],
};

/**
 * Les indices du rangement pour des messages lus — quatre lectures, aucune
 * écriture ; une seule pour un compte sans activité.
 *
 * La boîte est celle du DERNIER message lu ; le contact, celui de la
 * conversation avec une personne et ceux qui ont écrit les messages reçus.
 */
export async function indicesDActivite(
  db: TenantDb | Tx,
  input: { conversationId: string; messageIds: readonly string[] },
): Promise<IndicesDActivite> {
  const activites = await db.activity.findMany({
    orderBy: { position: "asc" },
    select: {
      id: true,
      name: true,
      folders: {
        where: { isActive: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { id: true, name: true },
      },
      instructions: {
        where: {
          kind: KnowledgeKind.note,
          absorptionStatus: AbsorptionStatus.read,
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { name: true, content: true },
      },
    },
  });
  if (activites.length === 0) return AUCUN;

  const [conversation, lus] = await Promise.all([
    db.conversation.findFirst({
      where: { id: input.conversationId },
      select: { contactId: true, type: true },
    }),
    db.message.findMany({
      where: {
        id: { in: [...input.messageIds] },
        conversationId: input.conversationId,
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { channelId: true, direction: true, senderContactId: true },
    }),
  ]);
  const dernier = lus[lus.length - 1];
  const contacts = new Set<string>();
  // Un groupe n'est pas un contact : seuls ses auteurs comptent.
  if (
    conversation?.contactId &&
    conversation.type !== ConversationType.whatsapp_group
  ) {
    contacts.add(conversation.contactId);
  }
  for (const m of lus) {
    if (m.direction === "incoming" && m.senderContactId) {
      contacts.add(m.senderContactId);
    }
  }

  const [servies, duContact, ranges] = await Promise.all([
    dernier
      ? db.channelActivity.findMany({
          where: { channelId: dernier.channelId },
          select: { activityId: true },
        })
      : [],
    contacts.size
      ? db.contactActivity.findMany({
          where: { contactId: { in: [...contacts] } },
          select: { activityId: true },
        })
      : [],
    db.message.findMany({
      where: {
        conversationId: input.conversationId,
        subjectId: { not: null },
        id: { notIn: [...input.messageIds] },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 60,
      select: { subject: { select: { activityId: true } } },
    }),
  ]);

  const deLaBoite = new Set(servies.map((s) => s.activityId));
  const retenues = deLaBoite.size
    ? activites.filter((a) => deLaBoite.has(a.id))
    : activites;
  const parmi = new Set(retenues.map((a) => a.id));
  const distinctes = (ids: (string | null | undefined)[]) => [
    ...new Set(ids.filter((id): id is string => !!id && parmi.has(id))),
  ];
  return {
    boite:
      deLaBoite.size === 0 ? "sans" : deLaBoite.size === 1 ? "une" : "partagee",
    candidates: retenues.map((a) => ({
      id: a.id,
      nom: a.name,
      dossiers: a.folders.map((f) => ({ id: f.id, nom: f.name })),
      instructions: a.instructions.map((i) => ({
        titre: i.name,
        contenu: i.content ?? "",
      })),
    })),
    duContact: distinctes(duContact.map((c) => c.activityId)),
    desSujets: distinctes(ranges.map((m) => m.subject?.activityId)),
  };
}

const SEPARATEUR = /\s*(?:›|>|\/|»)\s*/;

/**
 * L'activité qu'un texte nomme parmi les candidates — son nom, ou le premier
 * segment d'un chemin « Activité › Dossier ». Null si aucune ne porte ce nom.
 */
export function activiteNommee(
  candidates: readonly { id: string; nom: string }[],
  texte: string | null | undefined,
): string | null {
  const segments = (texte ?? "").split(SEPARATEUR).map(slugify).filter(Boolean);
  if (segments.length === 0) return null;
  const entier = slugify(texte ?? "");
  return (
    candidates.find((a) => slugify(a.nom) === entier)?.id ??
    (segments.length > 1
      ? candidates.find((a) => slugify(a.nom) === segments[0])?.id
      : null) ??
    null
  );
}

/**
 * LA RÈGLE — l'activité de ce qui naît de ces messages, et la preuve qui a
 * tranché. Null pour un compte sans activité : rien à décider.
 */
export function trancherActivite(i: {
  boite: IndicesDActivite["boite"];
  candidates: readonly { id: string; nom: string }[];
  /** Ce que Relvo a nommé en lisant : une activité, ou un chemin de dossier. */
  nommee?: string | null;
  duContact: readonly string[];
  desSujets: readonly string[];
}): { activityId: string; preuve: PreuveDActivite } | null {
  const premiere = i.candidates[0];
  if (!premiere) return null;
  // Une seule où ranger : la boîte la sert, ou le compte n'a qu'elle.
  if (i.candidates.length === 1) {
    return { activityId: premiere.id, preuve: "boite" };
  }
  const contenu = activiteNommee(i.candidates, i.nommee);
  if (contenu) return { activityId: contenu, preuve: "contenu" };
  // Un contact de deux activités de la boîte ne prouve rien.
  if (i.duContact.length === 1) {
    return { activityId: i.duContact[0]!, preuve: "contact" };
  }
  if (i.desSujets[0]) return { activityId: i.desSujets[0], preuve: "sujets" };
  return { activityId: premiere.id, preuve: "ordre" };
}

/**
 * Le dossier qu'un texte nomme DANS une activité : son nom, ou la fin d'un
 * chemin. Un nom qui ne désigne aucun de ses dossiers laisse sans dossier.
 */
export function dossierDansLActivite(
  dossiers: readonly { id: string; nom: string }[],
  texte: string | null | undefined,
): { id: string; nom: string } | null {
  const segments = (texte ?? "").split(SEPARATEUR).map(slugify).filter(Boolean);
  const nom = segments[segments.length - 1];
  if (!nom) return null;
  const trouves = dossiers.filter((d) => slugify(d.nom) === nom);
  return trouves.length === 1 ? trouves[0]! : null;
}
