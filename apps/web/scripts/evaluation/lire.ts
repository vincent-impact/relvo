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
//       [--limite N] [--plafond <euros>] [--detail <fichier>] [--production]
//
// Sans `--production`, la base est celle que `DATABASE_URL` désigne (la base
// locale). Avec, c'est la production, par le rôle en LECTURE SEULE dont
// l'adresse est dans `.env.prod-lecture` (`PROD_LECTURE_DATABASE_URL`).
// `--limite` borne les événements joués par compte ; `--plafond` (6 € par
// défaut) arrête les appels quand la passe a coûté ce montant.
//
// Les groupes WhatsApp sont hors du banc (M31.11). L'identité des
// conversations du nouveau modèle est calculée en mémoire (`lecture/etat.ts`).

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { extract } from "../../src/server/ia/client";
import { CONSIGNES_LECTURE, SortieLecture } from "../../src/server/ia/lecture";
import { contexteDuCas, jeuSchema, jugerLeCas } from "./lecture/cas";
import { chargerComptes, chargerDonnees } from "./lecture/donnees";
import { construireEtat } from "./lecture/etat";
import {
  RefusDuBanc,
  exigerDetailAutorise,
  joursDeLaPasse,
} from "./lecture/gardes";
import { jouerPasse, type Lire } from "./lecture/passe";
import { rapportDeLaPasse } from "./lecture/rapport";

const ICI = import.meta.dirname;
const DEPOT = resolve(ICI, "../../../..");

function valeur(nom: string): string | null {
  const i = process.argv.indexOf(`--${nom}`);
  if (i < 0) return null;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : "";
}
const present = (nom: string) => process.argv.includes(`--${nom}`);

/** Le vrai modèle : le tier de l'extraction, au niveau de l'étude, le cache adressé par compte. */
const lire: Lire = async ({ compte, prompt }) => {
  const { sortie, mesure } = await extract({
    sollicitation: "banc-essai",
    schema: SortieLecture,
    nomSchema: "lecture",
    system: CONSIGNES_LECTURE,
    prompt,
    reasoning: "low",
    cacheCle: `lecture-${compte}`,
  });
  return {
    sortie,
    eur: mesure.cout.eur,
    jetons: mesure.jetons,
    ms: mesure.dureeMs,
  };
};

/** Rejoue le jeu de cas écrits contre le modèle. Les noms sont ceux de la démonstration : tout s'imprime. */
async function jouerLesCas(seuls: string[]): Promise<void> {
  const jeu = jeuSchema.parse(
    JSON.parse(readFileSync(resolve(ICI, "jeu/lecture/cas.json"), "utf8")),
  );
  const cas = seuls.length
    ? jeu.cas.filter((c) => seuls.includes(c.id))
    : jeu.cas;
  if (!cas.length)
    throw new RefusDuBanc(`aucun cas ne porte ce nom (${seuls.join(", ")}).`);
  let justes = 0;
  let eur = 0;
  for (const c of cas) {
    const r = await lire({
      compte: "jeu",
      prompt: contexteDuCas(jeu, c).prompt,
    });
    eur += r.eur;
    const v = jugerLeCas(jeu, c, r.sortie);
    if (v.juste) justes++;
    console.log(
      `${v.juste ? "✓" : "✗"} ${c.id} — ${v.chemin}${v.sujet ? ` ${v.sujet}` : ""} · ${v.taches} tâche(s)${v.juste ? "" : `\n    ${v.ecarts.join("\n    ")}`}`,
    );
    if (!v.juste) console.log(`    le modèle : ${JSON.stringify(r.sortie)}`);
  }
  console.log(`\n${justes}/${cas.length} cas justes · ${eur.toFixed(4)} €`);
  if (justes < cas.length) process.exitCode = 1;
}

/** L'adresse de la base de production en lecture seule — jamais imprimée. */
function adresseDeProduction(): string {
  let fichier: string;
  try {
    fichier = readFileSync(resolve(ICI, "../../.env.prod-lecture"), "utf8");
  } catch {
    throw new RefusDuBanc(
      "--production : le fichier .env.prod-lecture est absent.",
    );
  }
  const ligne = fichier
    .split("\n")
    .find((l) => l.startsWith("PROD_LECTURE_DATABASE_URL="));
  const url = ligne
    ?.slice(ligne.indexOf("=") + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!url)
    throw new RefusDuBanc("--production : PROD_LECTURE_DATABASE_URL est vide.");
  return url;
}

async function main(): Promise<void> {
  const cas = valeur("cas");
  if (cas !== null) return jouerLesCas(cas ? cas.split(",") : []);

  const jours = joursDeLaPasse(valeur("jours"));
  const email = valeur("compte")?.trim().toLowerCase() || null;
  const detail = valeur("detail");
  const production = present("production");
  const jusqua = valeur("jusqua");
  const fin = jusqua ? new Date(`${jusqua}T00:00:00.000Z`) : new Date();
  if (Number.isNaN(fin.getTime()) || fin.getTime() > Date.now() + 86_400_000) {
    throw new RefusDuBanc(
      `--jusqua attend une date AAAA-MM-JJ passée, reçu « ${jusqua} ».`,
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
  if (production) process.env.DATABASE_URL = adresseDeProduction();
  const { prisma } = await import("@relvo/db");
  try {
    const comptes = await chargerComptes(prisma, email);
    if (email && comptes.length === 0)
      throw new RefusDuBanc(`compte inconnu, ou inactif : ${email}`);
    if (fichierDetail) exigerDetailAutorise({ demande: email, comptes });

    console.log(
      `BANC D'ESSAI DE LA LECTURE — ${production ? "PRODUCTION, en lecture seule" : "base locale"}. Rien n'est écrit en base.`,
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
    const r = await jouerPasse(donnees, etat, {
      lire,
      limite,
      plafondEur,
      detail: fichierDetail
        ? (d) => appendFileSync(fichierDetail!, `${JSON.stringify(d)}\n`)
        : undefined,
      progres: (appels, eur) => {
        if (Date.now() - dernier < 60_000) return;
        dernier = Date.now();
        console.log(`… ${appels} appels, ${eur.toFixed(3)} €`);
      },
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
