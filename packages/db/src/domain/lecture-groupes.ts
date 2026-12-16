import { Actor, ConversationType } from "../generated/prisma/enums";
import { prisma } from "../index";
import type { TenantDb } from "../tenant";

// LA LECTURE DES GROUPES AU MATIN ET À LA MI-JOURNÉE (M29.5, M34.4). Un groupe
// WhatsApp qui ne porte ni sujet en cours ni tâche ouverte ne se lit pas au
// fil de l'eau : Relvo lit d'un coup ce qui s'y est dit depuis sa dernière
// lecture. Ce module dit QUELS groupes sont dus, et compte les sujets nés des
// groupes pour le garde-fou ; l'événement d'un groupe et son repère « lu
// jusqu'à » vivent avec la lecture (`./lecture`).

/** Au-delà, ce qui s'est dit dans un groupe n'est plus une raison de le lire. */
export const GROUPE_DU_JOURS = 7;

/**
 * LES GROUPES DUS (M34.4) — ceux que la lecture en cinq questions doit lire au
 * matin et à la mi-journée : actifs, et où quelque chose s'est dit depuis leur
 * dernière lecture, reçu ou envoyé, dans les `GROUPE_DU_JOURS` derniers jours.
 * Le plus récemment actif d'abord. Un groupe qui porte un sujet en cours se lit
 * d'ordinaire à la salve ; s'il reste dû, c'est qu'une lecture a manqué, et
 * celle-ci la rattrape.
 *
 * Le repère est celui de `getLectureGroupe`, à la lettre : `lectureUntil`,
 * sinon ce que le chemin d'avant avait vu, et à la première lecture ce qu'un
 * sujet porte déjà ne compte pas. Cross-tenant par construction (le cron
 * parcourt les comptes) : le compte est filtré ici, en clair.
 */
export async function listGroupesDus(
  accountId: string,
  limite = 200,
): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT c.id
    FROM conversations c
    WHERE c.account_id = ${accountId}::uuid
      AND c.type = 'whatsapp_group'
      AND c.status = 'active'
      AND EXISTS (
        SELECT 1 FROM messages m
        WHERE m.conversation_id = c.id
          AND m.status <> 'ignored'
          AND m.created_at > COALESCE(
            c.lecture_until, c.group_read_until, c.triaged_at,
            '-infinity'::timestamp
          )
          AND m.created_at >
            (now() AT TIME ZONE 'utc') - make_interval(days => ${GROUPE_DU_JOURS})
          AND (c.lecture_until IS NOT NULL OR m.subject_id IS NULL)
      )
    ORDER BY c.last_message_at DESC NULLS LAST, c.id
    LIMIT ${limite}
  `;
  return rows.map((r) => r.id);
}

/**
 * Combien de sujets Relvo a-t-il ouverts sur des GROUPES depuis `depuis` ?
 * C'est ce que le garde-fou de la lecture du jour compte : passé un certain
 * nombre par compte, une lecture n'ouvre plus — ce qu'elle aurait ouvert reste
 * l'actualité du groupe, et le dirigeant ouvre lui-même ce qu'il veut suivre.
 */
export async function compterSujetsNesDesGroupes(
  db: TenantDb,
  depuis: Date,
): Promise<number> {
  return db.subject.count({
    where: {
      createdByActor: Actor.ai,
      createdAt: { gte: depuis },
      conversations: {
        some: { conversation: { type: ConversationType.whatsapp_group } },
      },
    },
  });
}
