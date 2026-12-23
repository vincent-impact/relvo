import type { Prisma } from "../generated/prisma/client";
import { Actor, KnowledgeKind } from "../generated/prisma/enums";
import { prisma } from "../index";
import type { TenantDb, Tx } from "../tenant";
import { adopterCeQuiEstSansActivite } from "./activities";
import { DomainError } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import { slugify } from "./helpers";
import { iconeDuNom } from "./icone-de-dossier";
import {
  dossiersDeLArbre,
  garderInstantane,
  lireInstantane,
  type BaseLue,
  type InstantaneOrganisation,
} from "./migration-instantane";
import { leverLAttente } from "./passage-attendu";
import {
  rangerLeCompte,
  releveDuRangement,
  type Ajustements,
  type PlanDeRangement,
  type ReleveDuRangement,
} from "./migration-regle";

// LE PASSAGE D'UN COMPTE AUX ACTIVITÉS (M37.3, M37.5, M37.6) — la simulation,
// qui n'écrit rien, et le passage, qui applique le même plan d'un seul tenant.
//
// LE PASSAGE SE DÉCIDE, compte par compte : on simule, le dirigeant ajuste,
// on passe. Rien ne migre de lui-même — ni à l'ouverture de l'application, ni
// par un cron ; ce qui reste à passer se RELÈVE (`comptesAPasser`).
//
// UNE TRANSACTION : l'instantané est pris et gardé, le plan calculé de lui,
// puis les activités naissent et tout ce que le compte porte y entre. Un
// sujet ou une tâche sans activité est impossible dès que le compte en a une
// (contraintes différées) : ou tout passe, ou rien n'a bougé.

/** Un compte est À PASSER tant qu'il a un dossier de l'arbre — « Général » en tête. */
export async function compteEstAPasser(
  db: TenantDb | Tx,
  base: BaseLue = {},
): Promise<boolean> {
  return (await db.folder.count({ where: dossiersDeLArbre(base) })) > 0;
}

/**
 * La base qu'on lit est-elle D'AVANT les activités ? Demandé à la base
 * elle-même, jamais à qui lance la commande : c'est la colonne qui sépare un
 * dossier de l'arbre d'un dossier d'activité qui le dit (`BaseLue`).
 */
export async function baseDAvantLesActivites(): Promise<boolean> {
  const lignes = await prisma.$queryRaw<unknown[]>`
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'folders' AND column_name = 'activity_id'`;
  return lignes.length === 0;
}

/**
 * SIMULE le rangement d'un compte : lit son organisation, calcule le plan,
 * rend le relevé. N'écrit rien — un accès en lecture suffit.
 */
export async function simulerLeRangement(
  db: TenantDb | Tx,
  ajustements: Ajustements = {},
  base: BaseLue = {},
): Promise<{
  instantane: InstantaneOrganisation;
  plan: PlanDeRangement;
  releve: ReleveDuRangement;
}> {
  const instantane = await lireInstantane(db, base);
  const plan = rangerLeCompte(instantane, ajustements);
  return { instantane, plan, releve: releveDuRangement(instantane, plan) };
}

export type BilanDuPassage =
  | {
      /** Le compte était déjà passé : rien n'a été rangé de nouveau. */
      dejaPasse: true;
      /** Ce qui était resté sans activité, et qui a rejoint la première. */
      rattrapes: { sujets: number; taches: number };
    }
  | {
      dejaPasse: false;
      instantaneId: string;
      releve: ReleveDuRangement;
      /** Nés pendant le passage, hors de l'instantané : rangés dans la première activité. */
      rattrapes: { sujets: number; taches: number };
    };

const PAR_LOT = 5000;
function* lots<T>(liste: T[]): Generator<T[]> {
  for (let i = 0; i < liste.length; i += PAR_LOT) {
    yield liste.slice(i, i + PAR_LOT);
  }
}
/** Regroupe des lignes par une clé. */
function parCle<T>(liste: T[], cle: (x: T) => string): Map<string, T[]> {
  const groupes = new Map<string, T[]>();
  for (const x of liste) {
    const k = cle(x);
    const groupe = groupes.get(k);
    if (groupe) groupe.push(x);
    else groupes.set(k, [x]);
  }
  return groupes;
}

/** Ce qui n'a pas d'activité rejoint la première du compte — le filet des deux passages. */
async function rattraper(tx: Tx): Promise<{ sujets: number; taches: number }> {
  const premiere = await tx.activity.findFirst({
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  if (!premiere) return { sujets: 0, taches: 0 };
  return adopterCeQuiEstSansActivite(tx, premiere.id);
}

/**
 * PASSE un compte aux activités, d'un seul tenant. Idempotent : sur un compte
 * déjà passé, il ne range rien de nouveau.
 *
 * Refusé si le compte a déjà des activités ET encore son arbre : ce mélange
 * ne se range pas par règle.
 */
export async function migrerLeCompte(
  db: TenantDb,
  ajustements: Ajustements = {},
): Promise<BilanDuPassage> {
  return db.$transaction(
    async (transaction) => {
      const tx = transaction as Tx;
      if (!(await compteEstAPasser(tx))) {
        await leverLAttente(tx);
        return { dejaPasse: true, rattrapes: await rattraper(tx) };
      }
      if ((await tx.activity.count()) > 0) {
        throw new DomainError(
          "CONFLICT",
          "Ce compte a déjà des activités et encore des dossiers de l'ancien arbre : son passage ne se fait pas par la règle.",
        );
      }

      // L'instantané, pris et gardé dans la transaction : le plan est celui
      // de l'état que l'on range, et il n'existe que si le passage aboutit.
      const instantane = await lireInstantane(tx);
      const plan = rangerLeCompte(instantane, ajustements);
      const releve = releveDuRangement(instantane, plan);
      const garde = await garderInstantane(tx, instantane, ajustements);

      // ── 1. Les activités ──
      const idDe = new Map<string, string>();
      for (const [position, a] of plan.activites.entries()) {
        const cree = await tx.activity.create({
          data: {
            name: a.nom,
            slug: slugify(a.nom),
            color: a.couleur,
            metier: a.metier ?? null,
            position,
          } as Prisma.ActivityUncheckedCreateInput,
          select: { id: true },
        });
        idDe.set(a.cle, cree.id);
      }
      const activite = (cle: string) => idDe.get(cle)!;

      // ── 2. Instructions et connaissances : du dossier à l'activité ──
      for (const [cle, siennes] of parCle(
        plan.connaissances,
        (k) => k.activite,
      )) {
        for (const lot of lots(siennes.map((k) => k.id))) {
          await tx.knowledgeDocument.updateMany({
            where: { id: { in: lot } },
            data: { folderId: null, activityId: activite(cle) },
          });
        }
      }

      // Les instructions de « Général » lui survivent : hors de tout dossier,
      // elles valent partout (M43.7).
      for (const lot of lots(plan.instructionsPartout)) {
        await tx.knowledgeDocument.updateMany({
          where: { id: { in: lot }, kind: KnowledgeKind.note },
          data: { folderId: null },
        });
      }

      // ── 3. Ce que portait un dossier absorbé remonte dans celui qui reste ──
      const cibleDe = new Map<string, string>();
      for (const d of plan.dossiers) {
        // Un dossier que la carte crée n'a rien à absorber : il naît à l'étape 5.
        if (d.nouveau) continue;
        cibleDe.set(d.id, d.id);
        for (const absorbe of d.absorbes) cibleDe.set(absorbe, d.id);
        if (!d.absorbes.length) continue;
        await tx.subject.updateMany({
          where: { folderId: { in: d.absorbes } },
          data: { folderId: d.id },
        });
        await tx.contact.updateMany({
          where: { defaultFolderId: { in: d.absorbes } },
          data: { defaultFolderId: d.id },
        });
      }

      // ── 4. Les sujets sans dossier dans leur activité, et les tâches sans sujet ──
      // (Les tâches d'un sujet le suivent, par trigger.)
      for (const [cle, siens] of parCle(
        plan.sujets.filter((s) => s.dossier === null),
        (s) => s.activite,
      )) {
        for (const lot of lots(siens.map((s) => s.id))) {
          await tx.subject.updateMany({
            where: { id: { in: lot } },
            data: { folderId: null, activityId: activite(cle) },
          });
        }
      }
      for (const [cle, siennes] of parCle(plan.taches, (t) => t.activite)) {
        for (const lot of lots(siennes.map((t) => t.id))) {
          await tx.task.updateMany({
            where: { id: { in: lot }, subjectId: null },
            data: { activityId: activite(cle) },
          });
        }
      }

      // ── 5. Les dossiers ──
      // D'abord ceux qui se sont vidés dans un autre, du plus profond au moins
      // profond : un dossier qui a des fils n'entre pas dans une activité.
      const gardes = new Set(
        plan.dossiers.filter((d) => !d.nouveau).map((d) => d.id),
      );
      const absorbes = plan.supprimes.filter((id) => cibleDe.has(id));
      const principaux = plan.supprimes.filter((id) => !cibleDe.has(id));
      for (const id of absorbes) {
        await tx.folder.deleteMany({ where: { id } });
      }
      // Puis ceux qui restent entrent dans leur activité — leurs sujets les
      // suivent, par trigger — et ceux que la carte crée y naissent. Un nom
      // par activité. Un dossier sans icône reçoit celle que son titre appelle
      // (`iconeDuNom`) : une icône déjà choisie, ou donnée par la carte, reste.
      const slugsPris = new Map<string, Set<string>>();
      /** L'identifiant réel d'un dossier du plan : le sien, ou celui qui vient de naître. */
      const dossierReel = new Map<string, string>();
      for (const d of plan.dossiers) {
        const pris = slugsPris.get(d.activite) ?? new Set<string>();
        slugsPris.set(d.activite, pris);
        const base = slugify(d.nom) || "dossier";
        let slug = base;
        for (let n = 2; pris.has(slug); n += 1) slug = `${base}-${n}`;
        pris.add(slug);
        if (d.nouveau) {
          const cree = await tx.folder.create({
            data: {
              name: d.nom,
              slug,
              icon: d.icone ?? iconeDuNom(d.nom),
              activityId: activite(d.activite),
            } as Prisma.FolderUncheckedCreateInput,
            select: { id: true },
          });
          dossierReel.set(d.id, cree.id);
          continue;
        }
        dossierReel.set(d.id, d.id);
        await tx.folder.updateMany({
          where: { id: d.id },
          data: { parentId: null, activityId: activite(d.activite), slug },
        });
        await tx.folder.updateMany({
          where: { id: d.id, icon: null },
          data: { icon: iconeDuNom(d.nom) },
        });
      }
      // Ce que la carte place dans un dossier y entre maintenant qu'il est
      // dans son activité — avant que les dossiers principaux ne partent :
      // un sujet placé peut encore s'y trouver.
      for (const [cle, siens] of parCle(
        plan.sujets.filter((s) => s.preuve === "carte" && s.dossier !== null),
        (s) => `${s.activite}\u0000${s.dossier}`,
      )) {
        const [cleActivite, cleDossier] = cle.split("\u0000") as [
          string,
          string,
        ];
        for (const lot of lots(siens.map((s) => s.id))) {
          await tx.subject.updateMany({
            where: { id: { in: lot } },
            data: {
              folderId: dossierReel.get(cleDossier)!,
              activityId: activite(cleActivite),
            },
          });
        }
      }
      // Enfin les dossiers principaux devenus activités, et « Général » — ce
      // qu'on y avait déposé part avec lui ; ses instructions sont déjà sorties.
      for (const id of principaux) {
        await tx.folder.deleteMany({ where: { id } });
      }

      // ── 6. Les boîtes et les contacts ──
      const liensBoites = plan.boites.flatMap((b) =>
        b.activites.map((cle) => ({
          channelId: b.id,
          activityId: activite(cle),
        })),
      );
      if (liensBoites.length) {
        await tx.channelActivity.createMany({ data: liensBoites as never });
      }
      // Les dossiers qu'une boîte citait : ceux qui restent, seulement.
      for (const b of instantane.boites) {
        const restants = [
          ...new Set(
            b.dossiers.flatMap((d) => {
              const cible = cibleDe.get(d);
              return cible && gardes.has(cible) ? [cible] : [];
            }),
          ),
        ];
        if (
          restants.length !== b.dossiers.length ||
          restants.some((d, i) => d !== b.dossiers[i])
        ) {
          await tx.channel.updateMany({
            where: { id: b.id },
            data: { folderIds: restants },
          });
        }
      }
      const liensContacts = plan.contacts.flatMap((c) =>
        c.activites.map((cle) => ({
          contactId: c.id,
          activityId: activite(cle),
          source: Actor.ai,
        })),
      );
      for (const lot of lots(liensContacts)) {
        await tx.contactActivity.createMany({ data: lot as never });
      }

      // ── 7. Le filet, et la preuve ──
      const rattrapes = await rattraper(tx);
      if (await compteEstAPasser(tx)) {
        throw new DomainError(
          "INVALID_STATE",
          "Le passage laisserait des dossiers hors de toute activité : rien n'a été écrit.",
        );
      }

      // Le compte n'attend plus : il crée désormais ses activités lui-même.
      await leverLAttente(tx);

      await tx.organisationSnapshot.updateMany({
        where: { id: garde.id },
        data: {
          appliedAt: new Date(),
          outcome: { releve, rattrapes } as unknown as Prisma.InputJsonValue,
        },
      });
      await logEvent(tx, {
        entityType: "system",
        entityId: garde.id,
        eventType: EVENT_TYPES.comptePasseAuxActivites,
        title: "Compte passé aux activités",
        actor: "system",
        metadata: {
          instantane: garde.id,
          activites: releve.activites.map((a) => ({
            nom: a.nom,
            sujets: a.sujets,
            dossiers: a.dossiers.length,
          })),
          sujets: releve.sujets,
          taches: releve.taches,
          perdu: releve.perdu,
          rattrapes,
        },
      });

      return { dejaPasse: false, instantaneId: garde.id, releve, rattrapes };
    },
    { timeout: 120_000, maxWait: 15_000 },
  );
}

/**
 * QUAND LE COMPTE EST PASSÉ AUX ACTIVITÉS, ou null : il est né avec elles, ou
 * il attend encore son passage. C'est ce qui ouvre le parcours « Ce qui
 * change » (M37.7, M46.9) — une fois, à la première connexion qui suit.
 */
export async function passageDuCompte(db: TenantDb | Tx): Promise<Date | null> {
  const ligne = await db.organisationSnapshot.findFirst({
    where: { appliedAt: { not: null } },
    orderBy: { appliedAt: "desc" },
    select: { appliedAt: true },
  });
  return ligne?.appliedAt ?? null;
}

// ─────────────────────────────────────────────────────────────
// Le relevé de ce qui reste à passer (M37.6)
// ─────────────────────────────────────────────────────────────

export type CompteAPasser = {
  id: string;
  email: string;
  /** Activé : un dirigeant s'en sert. */
  actif: boolean;
  dossiers: number;
  sujets: number;
  boites: number;
};

/**
 * Les comptes qui ATTENDENT LEUR PASSAGE, du plus chargé au moins chargé :
 * tous ceux d'avant les activités, sans exception, tant qu'ils ne sont pas
 * passés — la marque du compte le dit (`passage-attendu.ts`). Un compte né
 * avec les activités n'a rien à déménager : il n'y figure jamais, quoiqu'il
 * ait lui aussi son dossier « Général ». Sur une base d'avant les migrations,
 * la marque n'existe pas encore : tout compte qui a un dossier est à passer.
 *
 * Hors tenant : c'est une lecture d'exploitation, pour qui passe les comptes
 * un à un — elle ne migre personne.
 */
export async function comptesAPasser(
  base: BaseLue = {},
): Promise<CompteAPasser[]> {
  const comptes = await prisma.account.findMany({
    where: base.baseDAvant
      ? { folders: { some: dossiersDeLArbre(base) } }
      : { passagePending: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      email: true,
      activatedAt: true,
      _count: {
        select: {
          folders: { where: { ...dossiersDeLArbre(base), isDefault: false } },
          subjects: true,
          channels: true,
        },
      },
    },
  });
  return comptes
    .map((c) => ({
      id: c.id,
      email: c.email,
      actif: c.activatedAt !== null,
      dossiers: c._count.folders,
      sujets: c._count.subjects,
      boites: c._count.channels,
    }))
    .sort((a, b) => b.sujets - a.sujets);
}
