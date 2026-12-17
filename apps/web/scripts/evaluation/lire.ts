// LE BANC D'ESSAI DE LA LECTURE (M31.1) — rejoue N jours de courrier avec la
// lecture en cinq questions, et dit ce qu'elle en ferait : combien de sujets,
// de tâches, à quel coût, contre ce que la production a fait des mêmes
// messages. C'est lui qui dit, avant toute bascule, si la lecture tient.
//
// ⚠️ RIEN N'EST ÉCRIT EN BASE : l'état vit en mémoire, et le banc n'appelle
// aucune écriture (tenu par `test/banc-lecture.test.ts`). Aucune donnée n'est
// posée sur le disque — sauf le détail, quand il est demandé.
//
// ⚠️ IL LIT LE VRAI COURRIER DES COMPTES, et le montre au modèle :
//   · sept jours au plus (`--jours`), refusé au-delà ;
//   · il n'imprime que des AGRÉGATS — aucun titre, aucun nom, aucun texte ;
//   · `--detail <fichier>` écrit les décisions une à une, hors du dépôt, et
//     seulement sur le compte d'un administrateur nommé par `--compte` ;
//   · sur les comptes des testeurs, chaque passe demande l'accord du dirigeant.
//
// Usage :
//   pnpm --filter web eval:lecture --cas [palette,rib]
//       rejoue le jeu de cas écrits contre le modèle (aucune base)
//   pnpm --filter web eval:lecture [--compte <e-mail>] [--jours N] [--jusqua AAAA-MM-JJ]
//       (`--jusqua` prend aussi un instant ISO : la fenêtre exacte d'une passe précédente)
//       [--limite N] [--plafond <euros>] [--detail <fichier>] [--production]
//   pnpm --filter web eval:lecture --groupes [--compte <e-mail>] [--jours N] …
//       rejoue les GROUPES WhatsApp, et eux seuls (M34.2) — mêmes gardes
//
// Sans `--production`, la base est celle que `DATABASE_URL` désigne (la base
// locale). Avec, c'est la production, par le rôle en LECTURE SEULE dont
// l'adresse est dans `.env.prod-lecture` (`PROD_LECTURE_DATABASE_URL`).
// `--limite` borne les événements joués par compte ; `--plafond` (6 € par
// défaut) arrête les appels quand la passe a coûté ce montant.
//
// Sans `--groupes`, les groupes WhatsApp sont hors de la passe. Avec, eux
// seuls sont rejoués (`lecture/groupes.ts`) : quand chacun se lit — sur
// mention, à la salve s'il porte un sujet en cours ou une tâche ouverte, sinon
// le matin et à la mi-journée —, ce que la lecture désigne, le garde-fou, le
// silence. Les sujets où la liaison cherche sont ceux du début de la fenêtre :
// le courrier des personnes n'est pas rejoué dans la même passe.
//
// Le banc n'a aucune règle d'identité à lui : son état de départ est le plan
// de la reprise, et chaque e-mail est rangé par la fonction de la réception
// (`lecture/etat.ts`).

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { lireGroupe, lireMessages } from "../../src/server/ia/lecture/appel";
import { adresseDeProduction } from "../prod-lecture";
import {
  boitePartagee,
  contexteDuCas,
  jeuSchema,
  jugerLeCas,
} from "./lecture/cas";
import { chargerComptes, chargerDonnees } from "./lecture/donnees";
import { chargerGroupes } from "./lecture/donnees-groupes";
import { construireEtat } from "./lecture/etat";
import {
  RefusDuBanc,
  exigerDetailAutorise,
  joursDeLaPasse,
} from "./lecture/gardes";
import {
  construireGroupes,
  jouerGroupes,
  type LireGroupe,
} from "./lecture/groupes";
import { jouerPasse, type Lire } from "./lecture/passe";
import { rapportDeLaPasse } from "./lecture/rapport";
import { rapportDesGroupes } from "./lecture/rapport-groupes";

const ICI = import.meta.dirname;
const DEPOT = resolve(ICI, "../../../..");

function valeur(nom: string): string | null {
  const i = process.argv.indexOf(`--${nom}`);
  if (i < 0) return null;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : "";
}
const present = (nom: string) => process.argv.includes(`--${nom}`);

/** Le vrai modèle, par l'appel même de la lecture (`lireMessages`) — le banc mesure ce qui tournera. */
const lire: Lire = async ({ compte, contexte, partagee }) => {
  const { sortie, mesure } = await lireMessages({
    compteId: compte,
    contexte,
    partagee,
    sollicitation: "banc-essai",
  });
  return {
    sortie,
    eur: mesure.cout.eur,
    jetons: mesure.jetons,
    ms: mesure.dureeMs,
  };
};

/** La lecture d'un groupe, par son appel même (`lireGroupe`) — au tarif différé pour une lecture du jour. */
const lireUnGroupe: LireGroupe = async ({ compte, contexte, lot }) => {
  const { sortie, mesure } = await lireGroupe({
    compteId: compte,
    contexte,
    lot,
    sollicitation: "banc-essai",
  });
  return {
    sortie,
    eur: mesure.cout.eur,
    jetons: mesure.jetons,
    ms: mesure.dureeMs,
  };
};

/**
 * Rejoue les cas écrits contre le modèle : le jeu de la lecture, puis celui
 * d'une boîte partagée (M36.6), dont on mesure la part rangée dans la bonne
 * activité. Les noms sont ceux de la démonstration : tout s'imprime.
 */
async function jouerLesCas(seuls: string[]): Promise<void> {
  const jeux = ["cas.json", "boite-partagee.json"].map((f) =>
    jeuSchema.parse(
      JSON.parse(readFileSync(resolve(ICI, "jeu/lecture", f), "utf8")),
    ),
  );
  let joues = 0;
  let justes = 0;
  let eur = 0;
  /** Les cas d'une boîte partagée : combien, et combien dans la bonne activité. */
  const activite = { cas: 0, bonne: 0 };
  for (const jeu of jeux) {
    const partagee = boitePartagee(jeu);
    const cas = seuls.length
      ? jeu.cas.filter((c) => seuls.includes(c.id))
      : jeu.cas;
    for (const c of cas) {
      const r = await lire({
        compte: partagee ? "jeu-boite-partagee" : "jeu",
        contexte: contexteDuCas(jeu, c).contexte,
        partagee,
      });
      eur += r.eur;
      joues++;
      const v = jugerLeCas(jeu, c, r.sortie);
      if (v.juste) justes++;
      if (c.attendu.activite) {
        activite.cas++;
        if (v.activite?.nom === c.attendu.activite) activite.bonne++;
      }
      console.log(
        `${v.juste ? "✓" : "✗"} ${c.id} — ${v.chemin}${v.sujet ? ` ${v.sujet}` : ""} · ${v.taches} tâche(s)${c.attendu.activite && v.activite ? ` · ${v.activite.nom} (${v.activite.preuve})` : ""}${v.juste ? "" : `\n    ${v.ecarts.join("\n    ")}`}`,
      );
      if (!v.juste) console.log(`    le modèle : ${JSON.stringify(r.sortie)}`);
    }
  }
  if (!joues)
    throw new RefusDuBanc(`aucun cas ne porte ce nom (${seuls.join(", ")}).`);
  console.log(`\n${justes}/${joues} cas justes · ${eur.toFixed(4)} €`);
  if (activite.cas) {
    console.log(
      `Boîte partagée : ${activite.bonne}/${activite.cas} rangés dans la bonne activité.`,
    );
  }
  if (justes < joues) process.exitCode = 1;
}

/** L'adresse de la base de production en lecture seule — jamais imprimée. */
function baseDeProduction(): string {
  try {
    return adresseDeProduction();
  } catch (e) {
    throw new RefusDuBanc(e instanceof Error ? e.message : String(e));
  }
}

async function main(): Promise<void> {
  const cas = valeur("cas");
  if (cas !== null) return jouerLesCas(cas ? cas.split(",") : []);

  const jours = joursDeLaPasse(valeur("jours"));
  const email = valeur("compte")?.trim().toLowerCase() || null;
  const detail = valeur("detail");
  const production = present("production");
  const groupes = present("groupes");
  const jusqua = valeur("jusqua");
  // Un jour (minuit UTC), ou un instant ISO complet — pour rejouer la fenêtre
  // exacte d'une passe précédente et comparer sur les mêmes messages.
  const fin = !jusqua
    ? new Date()
    : new Date(jusqua.includes("T") ? jusqua : `${jusqua}T00:00:00.000Z`);
  if (Number.isNaN(fin.getTime()) || fin.getTime() > Date.now() + 86_400_000) {
    throw new RefusDuBanc(
      `--jusqua attend une date AAAA-MM-JJ (ou un instant ISO) passée, reçu « ${jusqua} ».`,
    );
  }
  const debut = new Date(fin.getTime() - jours * 86_400_000);
  const limite = valeur("limite") ? Number(valeur("limite")) : undefined;
  const plafondEur = valeur("plafond") ? Number(valeur("plafond")) : 6;

  let fichierDetail: string | null = null;
  if (detail !== null) {
    if (!detail)
      throw new RefusDuBanc("--detail attend le chemin d'un fichier.");
    fichierDetail = resolve(detail);
    if (!relative(DEPOT, fichierDetail).startsWith("..")) {
      throw new RefusDuBanc("--detail : le fichier doit être HORS du dépôt.");
    }
  }

  // La base est choisie AVANT de charger le client : il lit `DATABASE_URL` à l'import.
  if (production) process.env.DATABASE_URL = baseDeProduction();
  const { prisma } = await import("@relvo/db");
  try {
    const comptes = await chargerComptes(prisma, email);
    if (email && comptes.length === 0)
      throw new RefusDuBanc(`compte inconnu, ou inactif : ${email}`);
    if (fichierDetail) exigerDetailAutorise({ demande: email, comptes });

    console.log(
      `BANC D'ESSAI DE LA LECTURE${groupes ? " — LES GROUPES" : ""} — ${production ? "PRODUCTION, en lecture seule" : "base locale"}. Rien n'est écrit en base.`,
    );
    console.log(
      `Fenêtre : ${debut.toISOString()} → ${fin.toISOString()} (${jours} jour(s)) · ${email ? "un compte" : `${comptes.length} compte(s)`}${fichierDetail ? " · détail écrit hors dépôt" : " · agrégats seuls"}`,
    );
    const donnees = await chargerDonnees(prisma, { comptes, debut, fin });
    const etat = construireEtat(donnees);
    const evenements = [...etat.parCompte.values()].reduce(
      (n, es) => n + es.length,
      0,
    );
    const ecartes = donnees.messages.filter((m) => m.bruit).length;
    console.log(
      `${donnees.messages.length} messages, dont ${ecartes} écartés par le filtre sans modèle · ${evenements} événements · ${etat.fils.size} conversations (nouveau modèle) · ${etat.sujets.size} sujets de départ`,
    );

    if (fichierDetail) writeFileSync(fichierDetail, "");
    let dernier = Date.now();
    const progres = (appels: number, eur: number) => {
      if (Date.now() - dernier < 60_000) return;
      dernier = Date.now();
      console.log(`… ${appels} appels, ${eur.toFixed(3)} €`);
    };

    if (groupes) {
      const g = await chargerGroupes(prisma, { comptes, debut, fin });
      const eg = construireGroupes(donnees, g, etat);
      console.log(
        `GROUPES : ${g.groupes.length} connus · ${g.messages.length} messages dans la fenêtre · ${[...eg.salves.values()].reduce((n, s) => n + s.length, 0)} salves`,
      );
      const r = await jouerGroupes(donnees, eg, etat, {
        lire: lireUnGroupe,
        plafondEur,
        detail: fichierDetail
          ? (x) => appendFileSync(fichierDetail!, `${JSON.stringify(x)}\n`)
          : undefined,
        progres,
      });
      console.log(`\n${rapportDesGroupes(donnees, g, eg, r).join("\n")}`);
      if (fichierDetail) {
        console.log(`\nDétail : ${fichierDetail} — à effacer une fois relu.`);
      }
      return;
    }

    const r = await jouerPasse(donnees, etat, {
      lire,
      limite,
      plafondEur,
      detail: fichierDetail
        ? (d) => appendFileSync(fichierDetail!, `${JSON.stringify(d)}\n`)
        : undefined,
      progres,
    });
    console.log(`\n${rapportDeLaPasse(donnees, etat, r).join("\n")}`);
    if (fichierDetail) {
      console.log(`\nDétail : ${fichierDetail} — à effacer une fois relu.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  if (e instanceof RefusDuBanc) console.error(`Refusé : ${e.message}`);
  else console.error(e);
  process.exit(1);
});
