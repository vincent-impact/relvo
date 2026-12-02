import { ChannelType } from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import { assertFound } from "./errors";
import { arbreOrdonne } from "./folders";

// LA LECTURE EN CINQ QUESTIONS (M31) — ce que le domaine en donne à lire.
//
// Pour l'heure, une seule projection : LE COMPTE, la partie fixe de l'appel
// (M31.2). Elle ne porte RIEN de ce qui change avec le courrier — ni sujet
// ouvert, ni compteur, ni date : c'est ce qui la laisse relire en cache d'un
// message à l'autre. Ce qui change (la conversation, son actualité, ses
// tâches, les candidats) se lit à part, à chaque message.
//
// ⚠️ Aucun pipeline ne l'appelle encore : la lecture n'est pas branchée.

/** Miroir structurel de `CompteLecture` (application). */
export type LectureAccountProjection = {
  /** Le dirigeant, nommé comme tel — jamais présenté comme « l'entreprise ». */
  dirigeant: string;
  /** Raison sociale ; le compte n'en porte pas encore. */
  entreprise: string | null;
  /** Adresses des boîtes et numéros des messageries ACTIFS : c'est « vous ». */
  messageries: string[];
  secteurs: ("food" | "construction" | "other")[];
  /** Les dossiers actifs par leur CHEMIN, en ordre d'arbre, « Général » exclu. */
  domaines: { nom: string; description: string | null }[];
};

/** Le compte tel que la lecture le lit — trois lectures, aucune écriture. */
export async function getLectureAccount(
  db: TenantDb,
  accountId: string,
): Promise<LectureAccountProjection> {
  const [account, folders, channels] = await Promise.all([
    db.account.findUnique({
      where: { id: accountId },
      select: { firstName: true, lastName: true, sectors: true },
    }),
    db.folder.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        isDefault: true,
        isActive: true,
        parentId: true,
        color: true,
        icon: true,
      },
      orderBy: { name: "asc" },
    }),
    db.channel.findMany({
      where: {
        type: { in: [ChannelType.email, ChannelType.whatsapp] },
        isActive: true,
      },
      select: { identifier: true },
      orderBy: { identifier: "asc" },
    }),
  ]);
  const compte = assertFound(account, "Compte");
  const description = new Map(folders.map((f) => [f.id, f.description]));
  return {
    dirigeant: `${compte.firstName} ${compte.lastName}`.trim(),
    entreprise: null,
    messageries: channels.map((c) => c.identifier),
    secteurs: compte.sectors,
    domaines: arbreOrdonne(new Map(folders.map((f) => [f.id, f]))).map((f) => ({
      nom: f.path,
      description: description.get(f.id) ?? null,
    })),
  };
}
