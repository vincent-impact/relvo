import { z } from "zod";
import { TriageNature } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertFound } from "./errors";
import { ensureAffected } from "./helpers";

// LA FICHE DE LA CONVERSATION (M30.3) — ce qu'une conversation garde en tête,
// à côté de ce qu'elle est (interlocuteur, canal, messages) :
//
//   · l'ACTUALITÉ, sa mémoire courte : de quoi parlent ses derniers échanges.
//     Un titre, un résumé, le sujet auquel elle se rattache s'il y en a un, et
//     sa date. Elle vit sur la conversation, JAMAIS sur la fiche du contact :
//     un contact a une conversation par canal, chacune avec la sienne.
//   · la NATURE TENUE : de quoi relève la conversation. Relvo la pose, seul —
//     le dirigeant ne la règle pas. Elle tient : un avis qui ne porte pas de
//     nature ne l'efface pas.
//
// Ici ne vivent que les écritures et leurs règles — dont celle, pure, qui dit
// ce que devient l'actualité après une lecture (`actualiteApresLecture`). Ni
// l'une ni l'autre n'est journalisée à part : c'est la lecture qui les décide
// qui se journalise.

/** Longueur du titre d'une actualité, au plus. */
export const ACTUALITE_TITLE_MAX = 60;
/** Longueur du résumé d'une actualité, au plus. */
export const ACTUALITE_SUMMARY_MAX = 200;

/**
 * Tient un texte dans sa borne : au-delà, il est coupé au dernier mot entier
 * qui tient, et le dit par des points de suspension. Les espaces sont écrasés.
 */
export function bornerTexte(texte: string, max: number): string {
  const net = texte.replace(/\s+/g, " ").trim();
  if (net.length <= max) return net;
  const coupe = net.slice(0, max - 1);
  const dernierMot = coupe.lastIndexOf(" ");
  // Un mot plus long que la moitié de la borne se coupe net : mieux vaut un
  // mot tronqué qu'un titre réduit à rien.
  const garde = dernierMot >= max / 2 ? coupe.slice(0, dernierMot) : coupe;
  return `${garde.replace(/[\s,;:.–—-]+$/, "")}…`;
}

export const ecrireActualiteSchema = z.object({
  conversationId: z.uuid(),
  title: z.string().trim().min(1, "Titre requis"),
  summary: z.string().trim().min(1, "Résumé requis"),
  /** Le sujet auquel l'actualité se rattache, ou null : elle peut n'en avoir aucun. */
  subjectId: z.uuid().optional().nullable(),
  /** La date de l'actualité — celle du message qui la fait ; maintenant à défaut. */
  at: z.date().optional(),
  /**
   * Depuis quand elle court — l'arrivée du premier message qui l'a ouverte.
   * Sans elle, le début déjà tenu reste ; une première actualité commence à
   * sa date.
   */
  since: z.date().optional(),
});

export type EcrireActualiteInput = z.input<typeof ecrireActualiteSchema>;

export type Actualite = {
  title: string;
  summary: string;
  subjectId: string | null;
  at: Date;
};

/**
 * Écrit — ou récrit — l'actualité d'une conversation. Le titre et le résumé
 * sont tenus dans leurs bornes ici, et nulle part ailleurs. Le sujet, s'il y
 * en a un, est un sujet du compte. Rend ce qui a été écrit.
 */
export async function ecrireActualite(
  db: TenantDb,
  input: EcrireActualiteInput,
): Promise<Actualite> {
  const data = ecrireActualiteSchema.parse(input);
  const actualite: Actualite = {
    title: bornerTexte(data.title, ACTUALITE_TITLE_MAX),
    summary: bornerTexte(data.summary, ACTUALITE_SUMMARY_MAX),
    subjectId: data.subjectId ?? null,
    at: data.at ?? new Date(),
  };
  await db.$transaction(async (tx) => {
    if (actualite.subjectId) {
      assertFound(
        await tx.subject.findFirst({
          where: { id: actualite.subjectId },
          select: { id: true },
        }),
        "Sujet",
      );
    }
    const { count } = await tx.conversation.updateMany({
      where: { id: data.conversationId },
      data: {
        actualiteTitle: actualite.title,
        actualiteSummary: actualite.summary,
        actualiteSubjectId: actualite.subjectId,
        actualiteAt: actualite.at,
        ...(data.since ? { actualiteSince: data.since } : {}),
      },
    });
    ensureAffected(count, "Conversation");
    // Une première actualité écrite sans début commence à sa date.
    if (!data.since) {
      await tx.conversation.updateMany({
        where: { id: data.conversationId, actualiteSince: null },
        data: { actualiteSince: actualite.at },
      });
    }
  });
  return actualite;
}

// ─────────────────────────────────────────────────────────────
// L'actualité après une lecture — la règle, pure
// ─────────────────────────────────────────────────────────────

/** L'actualité qu'une conversation tient. */
export type ActualiteTenue = {
  title: string;
  summary: string;
  subjectId: string | null;
  /** Depuis quand elle court : l'arrivée du premier message qui l'a ouverte. */
  since: Date;
  at: Date;
};

/**
 * L'actualité d'une conversation APRÈS une lecture. Rend l'actualité courante,
 * telle quelle — la même référence —, quand rien n'est à récrire.
 *
 *   · la lecture a écrit une actualité : elle remplace la courante. Elle
 *     garde son début si elle la continue (continuité forte), sinon elle
 *     commence aux messages lus. Son sujet est celui que les messages
 *     rejoignent ou ouvrent ; à défaut celui de l'actualité continuée ;
 *   · elle n'en a pas écrit, mais les messages entrent dans un AUTRE sujet que
 *     celui de l'actualité : l'actualité devient ce sujet ;
 *   · ils entrent dans le sujet de l'actualité : seule sa date avance ;
 *   · sinon — un message creux, sans sujet — rien ne bouge.
 */
export function actualiteApresLecture(a: {
  courante: ActualiteTenue | null;
  /** Ce que la lecture a écrit — null pour un message creux. */
  ecrite: { title: string; summary: string } | null;
  /** Le sujet que les messages rejoignent ou ouvrent. */
  sujet: { id: string; title: string; summary: string } | null;
  /** La continuité avec l'actualité courante est forte. */
  forte: boolean;
  /** L'arrivée du premier message lu, et la date du dernier. */
  debut: Date;
  at: Date;
}): ActualiteTenue | null {
  const continue_ = a.forte && a.courante !== null;
  const since = continue_ ? a.courante!.since : a.debut;
  if (a.ecrite) {
    return {
      title: bornerTexte(a.ecrite.title, ACTUALITE_TITLE_MAX),
      summary: bornerTexte(a.ecrite.summary, ACTUALITE_SUMMARY_MAX),
      subjectId:
        a.sujet?.id ?? (continue_ ? (a.courante!.subjectId ?? null) : null),
      since,
      at: a.at,
    };
  }
  if (a.sujet && a.sujet.id !== a.courante?.subjectId) {
    return {
      title: bornerTexte(a.sujet.title, ACTUALITE_TITLE_MAX),
      summary: bornerTexte(a.sujet.summary, ACTUALITE_SUMMARY_MAX),
      subjectId: a.sujet.id,
      since,
      at: a.at,
    };
  }
  if (a.courante && a.sujet) return { ...a.courante, at: a.at };
  return a.courante;
}

/**
 * Ce qu'une écriture de la conversation pose pour sa NATURE TENUE : la nature
 * donnée, ou rien. Un avis qui n'en porte pas — le filtre déterministe n'en
 * connaît qu'une — ne l'efface jamais. À étaler dans le `data` d'une mise à
 * jour de la conversation : c'est la règle, écrite une fois.
 */
export function natureATenir(nature: TriageNature | null | undefined): {
  nature?: TriageNature;
} {
  return nature ? { nature } : {};
}

export const tenirNatureSchema = z.object({
  conversationId: z.uuid(),
  nature: z.enum(TriageNature).optional().nullable(),
});

/**
 * Relvo pose la nature d'une conversation ; sans nature, celle qu'elle porte
 * tient. Rend vrai quand elle a été écrite.
 */
export async function tenirNature(
  db: TenantDb | Tx,
  input: z.input<typeof tenirNatureSchema>,
): Promise<boolean> {
  const data = tenirNatureSchema.parse(input);
  if (!data.nature) return false;
  const { count } = await db.conversation.updateMany({
    where: { id: data.conversationId },
    data: natureATenir(data.nature),
  });
  ensureAffected(count, "Conversation");
  return true;
}
