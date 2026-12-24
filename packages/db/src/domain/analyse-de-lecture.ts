import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import { updateActivity } from "./activities";
import { deleteFolderInActivity } from "./activity-folders";
import { assertFound, DomainError } from "./errors";
import {
  type AnalyseDeLecture,
  analyseDeLectureSchema,
  lireLAnalyse,
} from "./analyse-forme";
import { slugify } from "./helpers";
import { iconeDuNom } from "./icone-de-dossier";
import { lectureEstFinie } from "./lecture-finie";
import { motsDuMetier } from "./metiers";
import { dossiersSuggeres, prendreLeDossierSuggere } from "./questions";
import { updateSubject } from "./subjects";

// CE QUE RELVO A COMPRIS DE L'ACTIVITÉ EN LISANT (M46.5, 05 §9.6). La lecture
// des deux dernières semaines pose les bases de la définition d'une
// activité : à sa fin, Relvo relit ce qu'il a trouvé et PROPOSE de l'ajuster —
//
//   • des DOSSIERS À AJOUTER : ce que son courrier appelle et qu'aucun dossier
//     ne couvre ;
//   • des DOSSIERS À RETIRER : ceux qu'on lui a posés et où rien n'est entré ;
//   • des MOTS À AJOUTER OU À RETIRER à son métier — ceux avec lesquels il lit.
//
// IL PROPOSE, IL NE FAIT RIEN : chaque proposition se prend d'un geste du
// dirigeant, par la fonction du domaine que l'écran appellerait
// (`appliquerLaProposition`). Rien ne se crée, ne se retire ni ne se récrit
// sans lui.
//
// UN DOSSIER QU'ON CRÉE SE REMPLIT : Relvo DÉSIGNE, pour chaque dossier à
// ajouter, les sujets de la lecture qui y entreraient ; le prendre les y
// range. Un sujet que le dirigeant a rangé depuis ne bouge pas : la
// proposition retient où chaque sujet était (`sujetsARanger`).
//
// La proposition se GARDE sur la ligne de la lecture (`ChannelCatchup.analyse`),
// une fois ; ce qu'on en MONTRE se relit de l'état du compte à chaque fois
// (`propositionsDeLecture`) : un dossier créé depuis, un mot ajouté, ne se
// proposent plus — sans qu'on ait à retenir ce qui a été pris.
//
// Ce qui n'a pas besoin d'un modèle n'en attend pas : les dossiers que les
// sujets de la lecture appelaient eux-mêmes (`dossiersSuggeres`) se proposent
// toujours, analyse ou non.
//
// UNE BOÎTE QUI SERT PLUSIEURS ACTIVITÉS n'est pas analysée : ce qu'elle
// reçoit ne dit pas de laquelle on parle.
//
// Règles tenues ici, et par `test/analyse-de-lecture.test.ts`.

/** Ce qu'une analyse propose au plus, de chaque sorte, et ce qu'elle relit. */
export const ANALYSE_DE_LECTURE = {
  dossiersAAjouter: 4,
  dossiersARetirer: 3,
  motsAAjouter: 3,
  motsARetirer: 2,
  /** Un mot du métier ne s'allonge pas (la borne du parcours qui le crée). */
  motMax: 30,
  /** Sous ce nombre de messages lus, il n'y a pas de quoi comprendre une activité. */
  messagesMin: 5,
  sujets: 40,
  conversations: 60,
} as const;

/** Un mot tel qu'il entre dans un métier : sans virgule, borné. */
function motPropre(brut: string): string {
  return brut
    .replace(/[,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ANALYSE_DE_LECTURE.motMax)
    .trim();
}

/** L'expéditeur tel qu'on le dit au modèle : son entreprise, sinon son domaine — jamais un nom. */
function enseigne(c: {
  contact: { company: string | null } | null;
  participantsRaw: string[];
}): string | null {
  const societe = c.contact?.company?.trim();
  if (societe) return societe;
  const adresse = c.participantsRaw.find((p) => p.includes("@"));
  return adresse ? (adresse.split("@")[1]?.toLowerCase() ?? null) : null;
}

/** Ce que l'application donne au modèle pour analyser une lecture. */
export type MatiereDAnalyse = {
  lectureId: string;
  activite: {
    id: string;
    nom: string;
    /** Les mots de son métier, tels qu'elle les porte. */
    mots: string[];
    /** Ses dossiers, et ce que chacun porte de sujets. */
    dossiers: { nom: string; sujets: number }[];
  };
  messages: number;
  /** Les sujets ouverts pendant la lecture. */
  sujets: {
    id: string;
    titre: string;
    resume: string | null;
    dossier: string | null;
    dossierPropose: string | null;
  }[];
  /** Les conversations de la fenêtre : de qui, à quel propos, ignorée ou non. */
  conversations: { titre: string; de: string | null; ignoree: boolean }[];
};

/**
 * LA MATIÈRE D'UNE ANALYSE, ou null quand il n'y a rien à analyser : la boîte
 * ne sert pas UNE activité, ou la lecture a trop peu lu pour en dire quelque
 * chose.
 */
export async function matiereDeLAnalyse(
  db: TenantDb,
  lectureId: string,
): Promise<MatiereDAnalyse | null> {
  const l = await db.channelCatchup.findFirst({
    where: { id: lectureId },
    select: {
      id: true,
      channelId: true,
      since: true,
      requestedAt: true,
      messagesImported: true,
      channel: {
        select: { activities: { select: { activityId: true } } },
      },
    },
  });
  if (!l || l.channel.activities.length !== 1) return null;
  if (l.messagesImported < ANALYSE_DE_LECTURE.messagesMin) return null;
  const activityId = l.channel.activities[0]!.activityId;
  const [activite, dossiers, sujets, conversations] = await Promise.all([
    db.activity.findFirst({
      where: { id: activityId },
      select: { id: true, name: true, metier: true },
    }),
    db.folder.findMany({
      where: { activityId },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.subject.findMany({
      where: { activityId, createdAt: { gte: l.requestedAt } },
      orderBy: { createdAt: "asc" },
      take: ANALYSE_DE_LECTURE.sujets,
      select: {
        id: true,
        title: true,
        summary: true,
        proposedFolder: true,
        folderId: true,
      },
    }),
    db.conversation.findMany({
      where: { channelId: l.channelId, lastMessageAt: { gte: l.since } },
      orderBy: { lastMessageAt: "desc" },
      take: ANALYSE_DE_LECTURE.conversations,
      select: {
        title: true,
        status: true,
        participantsRaw: true,
        contact: { select: { company: true } },
      },
    }),
  ]);
  if (!activite) return null;
  const portes = await db.subject.groupBy({
    by: ["folderId"],
    where: { activityId, folderId: { not: null } },
    _count: { _all: true },
  });
  const nombre = new Map(portes.map((p) => [p.folderId, p._count._all]));
  const nomDe = new Map(dossiers.map((d) => [d.id, d.name]));
  return {
    lectureId: l.id,
    activite: {
      id: activite.id,
      nom: activite.name,
      mots: motsDuMetier(activite.metier),
      dossiers: dossiers.map((d) => ({
        nom: d.name,
        sujets: nombre.get(d.id) ?? 0,
      })),
    },
    messages: l.messagesImported,
    sujets: sujets.map((s) => ({
      id: s.id,
      titre: s.title,
      resume: s.summary?.slice(0, 240) ?? null,
      dossier: s.folderId ? (nomDe.get(s.folderId) ?? null) : null,
      dossierPropose: s.proposedFolder,
    })),
    conversations: conversations.map((c) => ({
      titre: c.title.slice(0, 120),
      de: enseigne(c),
      ignoree: c.status === "ignored",
    })),
  };
}

type Propose = { nom: string; raison: string };

/** Ce que le modèle a rendu, avant que le domaine le passe au crible. */
export type AnalyseBrute = {
  constat: string;
  /** Avec les sujets qu'il désigne pour chacun, par leur identifiant. */
  dossiersAAjouter: (Propose & { sujets?: string[] })[];
  dossiersARetirer: Propose[];
  motsAAjouter: Propose[];
  motsARetirer: Propose[];
};

/**
 * GARDE l'analyse sur la ligne de sa lecture, PASSÉE AU CRIBLE de ce que le
 * compte porte : un dossier à ajouter qui existe déjà, un dossier à retirer qui
 * n'existe pas ou qui porte des sujets, un mot déjà là ou jamais là, ne se
 * gardent pas — le modèle propose, l'état du compte dispose. Un sujet désigné
 * pour un dossier ne se garde que s'il est en cours, dans cette activité, et
 * pour UN dossier — le premier qui le nomme. Rend ce qui est gardé.
 */
export async function garderLAnalyse(
  db: TenantDb,
  lectureId: string,
  activityId: string,
  brute: AnalyseBrute,
): Promise<AnalyseDeLecture> {
  const [activite, dossiers, portes, designables] = await Promise.all([
    db.activity.findFirst({
      where: { id: activityId },
      select: { metier: true },
    }),
    db.folder.findMany({
      where: { activityId },
      select: { id: true, slug: true, name: true },
    }),
    db.subject.groupBy({
      by: ["folderId"],
      where: { activityId, folderId: { not: null } },
      _count: { _all: true },
    }),
    db.subject.findMany({
      where: {
        id: {
          in: brute.dossiersAAjouter.flatMap((p) => p.sujets ?? []),
        },
        activityId,
        status: { in: ["open", "validated"] },
      },
      select: { id: true, folderId: true },
    }),
  ]);
  assertFound(activite, "Activité");
  const ouEst = new Map(designables.map((s) => [s.id, s.folderId]));
  const dejaDesignes = new Set<string>();
  /** Les sujets d'un dossier à ajouter : ceux du compte, une fois chacun. */
  const designes = (ids: string[] | undefined) =>
    (ids ?? []).flatMap((id) => {
      if (!ouEst.has(id) || dejaDesignes.has(id)) return [];
      dejaDesignes.add(id);
      return [{ id, dossier: ouEst.get(id) ?? null }];
    });
  const existants = new Map(dossiers.map((d) => [d.slug, d]));
  const occupes = new Set(portes.map((p) => p.folderId));
  const mots = new Set(motsDuMetier(activite!.metier).map((m) => slugify(m)));
  /** Une fois chacun, d'après son slug. */
  const uniques = <T extends { nom: string }>(liste: T[]): T[] => {
    const vus = new Set<string>();
    return liste.filter((p) => {
      const s = slugify(p.nom);
      if (!s || vus.has(s)) return false;
      vus.add(s);
      return true;
    });
  };

  const analyse = analyseDeLectureSchema.parse({
    activityId,
    constat: brute.constat,
    dossiersAAjouter: uniques(brute.dossiersAAjouter)
      .filter((p) => !existants.has(slugify(p.nom)))
      .slice(0, ANALYSE_DE_LECTURE.dossiersAAjouter)
      .map((p) => ({
        nom: p.nom,
        raison: p.raison,
        sujets: designes(p.sujets),
      })),
    // Seulement un dossier qui existe et où RIEN n'est rangé — et le nom qu'il
    // porte vraiment, pas celui que le modèle a recopié.
    dossiersARetirer: uniques(brute.dossiersARetirer)
      .flatMap((p) => {
        const d = existants.get(slugify(p.nom));
        return d && !occupes.has(d.id) ? [{ ...p, nom: d.name }] : [];
      })
      .slice(0, ANALYSE_DE_LECTURE.dossiersARetirer),
    motsAAjouter: uniques(
      brute.motsAAjouter.map((p) => ({ ...p, nom: motPropre(p.nom) })),
    )
      .filter((p) => !mots.has(slugify(p.nom)))
      .slice(0, ANALYSE_DE_LECTURE.motsAAjouter),
    motsARetirer: uniques(brute.motsARetirer)
      .filter((p) => mots.has(slugify(p.nom)))
      .slice(0, ANALYSE_DE_LECTURE.motsARetirer),
  });
  await db.channelCatchup.updateMany({
    where: { id: lectureId },
    data: { analyse: analyse as unknown as Prisma.InputJsonValue },
  });
  return analyse;
}

export type GenreDeProposition =
  | "dossier-a-ajouter"
  | "dossier-a-retirer"
  | "mot-a-ajouter"
  | "mot-a-retirer";

/** Une proposition telle que l'écran la montre : ce qu'elle ferait, et pourquoi. */
export type PropositionDeLecture = {
  genre: GenreDeProposition;
  nom: string;
  /** Pourquoi Relvo la fait ; rien quand ce sont ses sujets qui l'appellent. */
  raison: string | null;
  /** Les sujets qui entreraient dans le dossier : ceux qui l'appellent, ceux que Relvo désigne. */
  sujets: number;
  activityId: string;
  /** La lecture qui la fait : c'est elle qui sait quels sujets ranger. */
  lectureId: string;
  /** L'icône que le nom d'un dossier appelle, ou rien. */
  icone: string | null;
};

export type PropositionsDeLecture = {
  /** L'activité dont on parle ; null quand rien n'est proposé. */
  activite: { id: string; nom: string; couleur: string } | null;
  /** Ce que Relvo a compris d'elle, en une phrase. */
  constat: string | null;
  propositions: PropositionDeLecture[];
};

/**
 * LES SUJETS QU'UN DOSSIER À AJOUTER PRENDRAIT, parmi ceux que Relvo a
 * désignés : en cours, encore dans l'activité, et LÀ OÙ ILS ÉTAIENT quand il
 * les a désignés — un sujet rangé depuis l'a été par le dirigeant, il reste
 * où il l'a mis.
 */
async function sujetsARanger(
  db: TenantDb,
  activityId: string,
  designes: readonly { id: string; dossier: string | null }[],
) {
  if (designes.length === 0) return [];
  const ou = new Map(designes.map((d) => [d.id, d.dossier]));
  const sujets = await db.subject.findMany({
    where: {
      id: { in: [...ou.keys()] },
      activityId,
      status: { in: ["open", "validated"] },
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, folderId: true, proposedFolder: true },
  });
  return sujets.filter((s) => s.folderId === ou.get(s.id));
}

const RIEN: PropositionsDeLecture = {
  activite: null,
  constat: null,
  propositions: [],
};

/**
 * CE QU'UNE LECTURE FINIE PROPOSE, relu de l'état du compte : les dossiers que
 * ses sujets appelaient, puis ce que son analyse y ajoute. Ce qui a été pris
 * depuis — un dossier créé, retiré, un mot ajouté — ne se propose plus. Rien
 * tant qu'elle n'a pas fini : la liste bougerait sous le doigt.
 */
export async function propositionsDeLecture(
  db: TenantDb,
  lectureId: string,
): Promise<PropositionsDeLecture> {
  const l = await db.channelCatchup.findFirst({
    where: { id: lectureId },
    select: {
      requestedAt: true,
      status: true,
      stopReason: true,
      analyse: true,
    },
  });
  if (!l || !lectureEstFinie(l)) return RIEN;
  const analyse = lireLAnalyse(l.analyse);
  const appeles = await dossiersSuggeres(db, l);
  const activityId = analyse?.activityId ?? appeles[0]?.activityId ?? null;
  if (!activityId) return RIEN;
  const [activite, dossiers, portes] = await Promise.all([
    db.activity.findFirst({
      where: { id: activityId },
      select: { id: true, name: true, color: true, metier: true },
    }),
    db.folder.findMany({
      where: { activityId },
      select: { id: true, slug: true },
    }),
    db.subject.groupBy({
      by: ["folderId"],
      where: { activityId, folderId: { not: null } },
      _count: { _all: true },
    }),
  ]);
  // L'activité n'existe plus : ce qu'on proposait pour elle non plus.
  if (!activite) return RIEN;
  const existants = new Map(dossiers.map((d) => [d.slug, d.id]));
  const occupes = new Set(portes.map((p) => p.folderId));
  const mots = new Set(motsDuMetier(activite.metier).map((m) => slugify(m)));

  const propositions: PropositionDeLecture[] = [];
  const dejaDits = new Set<string>();
  const ajouter = (p: PropositionDeLecture) => {
    const cle = `${p.genre}:${slugify(p.nom)}`;
    if (dejaDits.has(cle)) return;
    dejaDits.add(cle);
    propositions.push(p);
  };
  const deLAnalyse =
    analyse && analyse.activityId === activite.id ? analyse : null;
  // Les dossiers que les sujets appellent passent devant ; ce que l'analyse
  // dit du même dossier s'y ajoute — sa raison, les sujets qu'elle désigne.
  const aAjouter = new Map<string, PropositionDeLecture>();
  for (const d of appeles.filter((d) => d.activityId === activite.id)) {
    aAjouter.set(d.slug, {
      genre: "dossier-a-ajouter",
      nom: d.name,
      raison: null,
      sujets: d.count,
      activityId: activite.id,
      lectureId,
      icone: d.icone,
    });
  }
  for (const p of deLAnalyse?.dossiersAAjouter ?? []) {
    const slug = slugify(p.nom);
    if (existants.has(slug)) continue;
    const appele = aAjouter.get(slug);
    const designes = (await sujetsARanger(db, activite.id, p.sujets)).filter(
      // Un sujet qui appelait déjà ce dossier est compté avec ceux-là.
      (s) => !(appele && appelle(s, slug)),
    );
    if (appele) {
      appele.raison = p.raison || null;
      appele.sujets += designes.length;
    } else {
      aAjouter.set(slug, {
        genre: "dossier-a-ajouter",
        nom: p.nom,
        raison: p.raison || null,
        sujets: designes.length,
        activityId: activite.id,
        lectureId,
        icone: iconeDuNom(p.nom),
      });
    }
  }
  for (const p of aAjouter.values()) ajouter(p);
  if (deLAnalyse) {
    for (const p of deLAnalyse.dossiersARetirer) {
      const id = existants.get(slugify(p.nom));
      // Retiré depuis, ou un sujet y est entré : ce n'est plus à proposer.
      if (!id || occupes.has(id)) continue;
      ajouter({
        genre: "dossier-a-retirer",
        nom: p.nom,
        raison: p.raison || null,
        sujets: 0,
        activityId: activite.id,
        lectureId,
        icone: iconeDuNom(p.nom),
      });
    }
    for (const p of deLAnalyse.motsAAjouter) {
      if (mots.has(slugify(p.nom))) continue;
      ajouter({
        genre: "mot-a-ajouter",
        nom: p.nom,
        raison: p.raison || null,
        sujets: 0,
        activityId: activite.id,
        lectureId,
        icone: null,
      });
    }
    for (const p of deLAnalyse.motsARetirer) {
      if (!mots.has(slugify(p.nom))) continue;
      ajouter({
        genre: "mot-a-retirer",
        nom: p.nom,
        raison: p.raison || null,
        sujets: 0,
        activityId: activite.id,
        lectureId,
        icone: null,
      });
    }
  }
  return {
    activite: { id: activite.id, nom: activite.name, couleur: activite.color },
    constat: deLAnalyse?.constat || null,
    propositions,
  };
}

/** Ce sujet, sans dossier, appelait-il déjà ce dossier ? */
function appelle(
  s: { folderId: string | null; proposedFolder: string | null },
  slug: string,
): boolean {
  return (
    s.folderId === null &&
    s.proposedFolder != null &&
    slugify(s.proposedFolder.trim()) === slug
  );
}

export const appliquerLaPropositionSchema = z.object({
  genre: z.enum([
    "dossier-a-ajouter",
    "dossier-a-retirer",
    "mot-a-ajouter",
    "mot-a-retirer",
  ]),
  activityId: z.uuid(),
  nom: z.string().trim().min(1).max(80),
  /** La lecture qui propose : sans elle, un dossier naît sans les sujets désignés. */
  lectureId: z.uuid().optional(),
});

/**
 * LE DIRIGEANT PREND UNE PROPOSITION : elle se fait par la fonction du domaine
 * que l'écran appellerait — créer le dossier et y ranger les sujets qui
 * l'appelaient et ceux que Relvo a désignés pour lui, retirer un dossier vide,
 * récrire le métier —, journalisée comme n'importe quel geste de sa main.
 * Rend ce qui est fait, et combien de sujets y sont entrés.
 */
export async function appliquerLaProposition(
  db: TenantDb,
  input: z.input<typeof appliquerLaPropositionSchema>,
): Promise<{ genre: GenreDeProposition; nom: string; ranges: number }> {
  const data = appliquerLaPropositionSchema.parse(input);
  const activite = assertFound(
    await db.activity.findFirst({
      where: { id: data.activityId },
      select: { id: true, metier: true },
    }),
    "Activité",
  );
  const slug = slugify(data.nom);
  switch (data.genre) {
    case "dossier-a-ajouter": {
      const r = await prendreLeDossierSuggere(db, {
        name: data.nom,
        activityId: activite.id,
      });
      let ranges = r.reclassees;
      const [dossier, lecture] = await Promise.all([
        db.folder.findFirst({
          where: { activityId: activite.id, slug },
          select: { id: true },
        }),
        data.lectureId
          ? db.channelCatchup.findFirst({
              where: { id: data.lectureId },
              select: { analyse: true },
            })
          : null,
      ]);
      const analyse = lireLAnalyse(lecture?.analyse);
      const designes =
        analyse?.activityId === activite.id
          ? (analyse.dossiersAAjouter.find((p) => slugify(p.nom) === slug)
              ?.sujets ?? [])
          : [];
      if (dossier) {
        // Ceux qui l'appelaient viennent d'y entrer : ils ne sont plus où ils étaient.
        for (const s of await sujetsARanger(db, activite.id, designes)) {
          await updateSubject(db, s.id, { folderId: dossier.id });
          ranges += 1;
        }
      }
      return { genre: data.genre, nom: r.name, ranges };
    }
    case "dossier-a-retirer": {
      const dossier = assertFound(
        await db.folder.findFirst({
          where: { activityId: activite.id, slug },
          select: { id: true, name: true },
        }),
        "Dossier",
      );
      // Proposé parce qu'il était vide : s'il ne l'est plus, on ne le retire pas d'ici.
      const portes = await db.subject.count({
        where: { folderId: dossier.id },
      });
      if (portes > 0) {
        throw new DomainError(
          "INVALID_STATE",
          `« ${dossier.name} » porte maintenant des sujets : il ne se retire plus d'ici.`,
        );
      }
      await deleteFolderInActivity(db, dossier.id);
      return { genre: data.genre, nom: dossier.name, ranges: 0 };
    }
    case "mot-a-ajouter": {
      const mot = motPropre(data.nom);
      const mots = motsDuMetier(activite.metier);
      if (!mot) throw new DomainError("VALIDATION", "Mot invalide.");
      if (!mots.some((m) => slugify(m) === slugify(mot))) {
        await updateActivity(db, activite.id, {
          metier: [...mots, mot].join(", "),
        });
      }
      return { genre: data.genre, nom: mot, ranges: 0 };
    }
    case "mot-a-retirer": {
      const mots = motsDuMetier(activite.metier);
      const reste = mots.filter((m) => slugify(m) !== slug);
      if (reste.length !== mots.length) {
        await updateActivity(db, activite.id, {
          metier: reste.length > 0 ? reste.join(", ") : null,
        });
      }
      return { genre: data.genre, nom: data.nom, ranges: 0 };
    }
  }
}
