// LE RELEVÉ D'UN RANGEMENT, EN LIGNES — ce que la simulation imprime, et ce
// que le passage redit après avoir écrit. Pur : il ne lit que le relevé du
// domaine (`releveDuRangement`), qui ne nomme ni sujet ni contact.
import { readFileSync } from "node:fs";
import type { ReleveDuRangement } from "@relvo/db";

const NOM_DE_COULEUR: Record<string, string> = {
  teal: "sarcelle",
  blue: "bleu",
  ochre: "ocre",
  pink: "rose",
  slate: "ardoise",
  brown: "brun",
  cyan: "cyan",
  olive: "olive",
};

const PREUVE_DE_BOITE: Record<
  ReleveDuRangement["boites"][number]["preuve"],
  string
> = {
  ajustement: "par ajustement",
  sujets: "d'après ses sujets",
  dossiers: "d'après les dossiers qu'elle avait",
  seule: "la seule activité du compte",
  aucune: "rien ne le dit",
};

const part = (n: number, total: number) =>
  total ? `${Math.round((n / total) * 100)} %` : "—";

function parPreuve(
  n: ReleveDuRangement["sujets"],
  { dossier }: { dossier: boolean },
): string {
  const morceaux = [
    ...(n.carte ? [`${n.carte} par la carte`] : []),
    ...(dossier ? [`${n.dossier} par leur dossier`] : []),
    `${n.boite} par leur boîte`,
    `${n.contact} par leur contact`,
    `${n.defaut} PAR DÉFAUT`,
  ];
  return `${n.total} — ${morceaux.join(", ")}`;
}

export function lignesDuReleve(releve: ReleveDuRangement): string[] {
  const lignes: string[] = [`${releve.activites.length} activité(s)`];
  for (const [i, a] of releve.activites.entries()) {
    lignes.push(
      `  ${i + 1}. ${a.nom} (${NOM_DE_COULEUR[a.couleur] ?? a.couleur}, ${a.origine}${a.metier ? `, métier : ${a.metier}` : ""}) — ${a.sujets} sujet(s) dont ${a.enCours} en cours, ${a.instructions} instruction(s), ${a.contacts} contact(s)`,
    );
    if (a.dossiers.length) {
      // Dossier par dossier : c'est ce qui se vérifie d'une carte.
      lignes.push(
        `     dossiers : ${a.repartition
          .map((r) =>
            r.dossier === null
              ? `hors dossier ${r.sujets}`
              : `${r.dossier} ${r.sujets}${r.cree ? " (créé)" : ""}`,
          )
          .join(" · ")}`,
      );
    }
    if (a.boites.length) lignes.push(`     boîtes : ${a.boites.join(", ")}`);
  }

  lignes.push("", `${releve.boites.length} boîte(s)`);
  for (const b of releve.boites) {
    const total = b.parts.reduce((n, p) => n + p.sujets, 0);
    const parts = b.parts
      .map((p) => `${p.activite} ${p.sujets} (${part(p.sujets, total)})`)
      .join(" · ");
    const marque = b.sansActivite
      ? " → AUCUNE ACTIVITÉ, à relier après le passage"
      : b.partagee
        ? " → PARTAGÉE"
        : "";
    lignes.push(
      `  ${b.identifiant} — ${PREUVE_DE_BOITE[b.preuve]}${parts ? ` — sujets rangés : ${parts}` : ""}${marque}`,
    );
  }

  lignes.push(
    "",
    `Sujets : ${parPreuve(releve.sujets, { dossier: true })}`,
    `Tâches sans sujet : ${parPreuve(releve.taches, { dossier: false })}`,
    `Contacts : ${releve.contacts.total}, dont ${releve.contacts.sansActivite} sans activité`,
    `Dossiers : ${releve.dossiers.gardes} gardé(s), ${releve.dossiers.crees} créé(s), ${releve.dossiers.remontes} remonté(s) dans un autre`,
    ...(releve.horsDuCompte.sujets || releve.horsDuCompte.taches
      ? [
          `⚠️ La carte désigne ${releve.horsDuCompte.sujets} sujet(s) et ${releve.horsDuCompte.taches} tâche(s) que le compte n'a plus : rien n'en est fait.`,
        ]
      : []),
    `Ce qui vaut partout : ${releve.instructionsPartout} instruction(s) de « Général », gardée(s) hors de tout dossier`,
    `Ce qui ne passe pas : ${releve.perdu.fichiersDeGeneral} fichier(s) de « Général », ${releve.perdu.descriptions} description(s) de dossier, ${releve.perdu.questions} question(s) de Relvo`,
  );
  return lignes;
}

/** La carte du compte — ses ajustements : un fichier JSON, hors du dépôt. */
export function lireAjustements(args: string[]): unknown {
  const i = args.indexOf("--ajustements");
  if (i < 0) return {};
  const fichier = args[i + 1];
  if (!fichier || fichier.startsWith("--")) {
    throw new Error("--ajustements attend le chemin d'un fichier JSON.");
  }
  try {
    return JSON.parse(readFileSync(fichier, "utf8"));
  } catch (e) {
    throw new Error(
      `--ajustements : ${fichier} ne se lit pas (${e instanceof Error ? e.message : e}).`,
    );
  }
}

/** L'e-mail du compte : le premier argument qui n'est ni une option ni sa valeur. */
export function compteDemande(args: string[]): string | null {
  const i = args.indexOf("--ajustements");
  const email = args.find(
    (a, k) => !a.startsWith("--") && (i < 0 || k !== i + 1),
  );
  return email?.trim().toLowerCase() ?? null;
}
