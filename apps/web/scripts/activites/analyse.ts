// LE DOSSIER D'ANALYSE D'UN COMPTE (M37.9) — ce qu'il faut lire de son
// organisation pour proposer la CARTE de ce qu'elle devrait devenir : ses
// activités, leurs dossiers, où va chaque sujet.
//
// LA CARTE SE CONSTRUIT PAR JUGEMENT, pas par la règle. Une activité est une
// entreprise : ce qui la nomme, ce sont les adresses des boîtes reliées et les
// enseignes de ceux qui écrivent — pas le nom d'un dossier de l'ancien arbre,
// qui n'est souvent qu'un mot de rangement. Le dossier d'analyse met donc en
// tête ce qui nomme des entreprises, et ne donne ce que la règle ferait qu'à
// la fin, pour mémoire.
//
// Pur : de l'instantané, du relevé et de la matière du domaine à un texte.
// Aucun message, aucun nom de personne : d'un interlocuteur, son enseigne.
//
// ⚠️ Rien que des TYPES de `@relvo/db` ici : le client lit l'adresse de la base
// à l'import, et la commande la pose avant. Ce qui vient du domaine entre en
// argument (`domaineQuiNomme`).
import type {
  InstantaneOrganisation,
  MatiereDeLaCarte,
  ReleveDuRangement,
} from "@relvo/db";
import { lignesDuReleve } from "./releve";

/** Au plus tant d'enseignes dans le relevé de celles qui reviennent. */
export const ENSEIGNES_RELEVEES = 40;

const ETAT: Record<string, string> = {
  open: "en cours",
  validated: "validé",
  closed: "fermé",
  done: "faite",
};

/** Ce qui suit un titre : la boîte, les enseignes, l'identifiant qui le désigne dans une carte. */
const suite = (boite: string | null, avec: readonly string[], id: string) =>
  `${boite ? ` — ${boite}` : ""}${avec.length ? ` — avec : ${avec.join(", ")}` : ""} — #${id}`;

export function dossierDAnalyse(args: {
  email: string;
  secteurs: readonly string[];
  instantane: InstantaneOrganisation;
  releve: ReleveDuRangement;
  /** Nul : l'analyse se fait sans les titres — et sans carte possible. */
  matiere: MatiereDeLaCarte | null;
  /** Le domaine d'une adresse quand il nomme une organisation — du domaine. */
  domaineQuiNomme: (adresse: string | null) => string | null;
}): string {
  const { instantane: i, matiere, domaineQuiNomme } = args;
  const parId = new Map(i.dossiers.map((d) => [d.id, d]));
  const general = i.dossiers.find((d) => d.parDefaut) ?? null;
  const enfants = (id: string | null) =>
    i.dossiers
      .filter((d) => !d.parDefaut && d.pere === id)
      .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  /** Le dossier principal d'un dossier — lui-même s'il l'est. */
  const principalDe = (id: string): string => {
    let d = parId.get(id);
    while (d?.pere && d.pere !== general?.id && parId.has(d.pere)) {
      d = parId.get(d.pere);
    }
    return d?.id ?? id;
  };
  const descendants = (id: string): string[] =>
    enfants(id).flatMap((e) => [e.id, ...descendants(e.id)]);
  const sujetsDe = (ids: readonly string[]) =>
    i.sujets.filter((s) => s.dossier !== null && ids.includes(s.dossier));
  const enCours = (liste: readonly { etat: string }[]) =>
    liste.filter((s) => s.etat === "open").length;
  const nomDe = (id: string | null) =>
    id === null ? "sans dossier" : (parId.get(id)?.nom ?? "dossier inconnu");

  const lignes: string[] = [
    `# Analyse de l'organisation — ${args.email}`,
    "",
    `Secteurs déclarés : ${args.secteurs.length ? args.secteurs.join(", ") : "aucun"}`,
    `${i.sujets.length} sujet(s) dont ${enCours(i.sujets)} en cours · ${i.dossiers.filter((d) => !d.parDefaut).length} dossier(s) · ${i.boites.length} boîte(s) · ${i.contacts.length} contact(s) · ${i.taches.length} tâche(s) sans sujet`,
    "",
    "## Ce qui nomme des entreprises",
    "",
    "Une activité est une entreprise. Les adresses des boîtes reliées :",
    "",
  ];
  for (const b of i.boites) {
    const domaine = b.type === "email" ? domaineQuiNomme(b.identifiant) : null;
    lignes.push(
      `- ${b.identifiant} (${b.type})${domaine ? ` → ${domaine}` : ""}`,
    );
  }
  if (!i.boites.length) lignes.push("Aucune boîte.");
  if (matiere) {
    const parEnseigne = new Map<string, number>();
    for (const s of matiere.sujets) {
      for (const e of s.avec) parEnseigne.set(e, (parEnseigne.get(e) ?? 0) + 1);
    }
    const classees = [...parEnseigne.entries()].sort(
      (x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "fr"),
    );
    lignes.push("", "Ceux qui écrivent, par nombre de sujets :", "");
    lignes.push(
      classees.length
        ? classees
            .slice(0, ENSEIGNES_RELEVEES)
            .map(([e, n]) => `${e} ${n}`)
            .join(" · ") +
            (classees.length > ENSEIGNES_RELEVEES
              ? ` · … et ${classees.length - ENSEIGNES_RELEVEES} autre(s)`
              : "")
        : "Aucune enseigne connue.",
    );
  }
  lignes.push(
    "",
    "## L'arbre des dossiers — une habitude de rangement, pas une carte",
    "",
  );

  const ligneDuDossier = (id: string, niveau: number) => {
    const d = parId.get(id)!;
    const directs = sujetsDe([id]);
    const tous = sujetsDe([id, ...descendants(id)]);
    const notes = i.connaissances.filter((k) => k.dossier === id);
    const habitues = i.contacts.filter((c) => c.dossier === id).length;
    const marge = "  ".repeat(niveau);
    lignes.push(
      `${marge}- **${d.nom}**${d.couleur ? ` (${d.couleur})` : ""}${d.actif ? "" : " [inactif]"} — ${tous.length} sujet(s) dont ${enCours(tous)} en cours, ${directs.length} directement · ${notes.filter((k) => k.genre === "note").length} instruction(s), ${notes.filter((k) => k.genre === "file").length} fichier(s) · ${habitues} contact(s) habituel(s)${d.questions ? ` · ${d.questions} question(s) de Relvo` : ""}`,
    );
    if (d.description?.trim()) {
      lignes.push(`${marge}  description : ${d.description.trim()}`);
    }
    for (const e of enfants(id)) ligneDuDossier(e.id, niveau + 1);
  };
  const principaux = enfants(general?.id ?? null);
  for (const p of principaux) ligneDuDossier(p.id, 0);
  if (!principaux.length) lignes.push("Aucun dossier.");
  const sansDossier = i.sujets.filter(
    (s) => s.dossier === null || s.dossier === general?.id,
  );
  lignes.push(
    "",
    `Sans dossier : ${sansDossier.length} sujet(s) dont ${enCours(sansDossier)} en cours.`,
  );

  lignes.push("", "## Ce que le dirigeant a écrit", "");
  const ecrits = i.connaissances.filter((k) => k.genre === "note");
  if (!ecrits.length) lignes.push("Aucune instruction.");
  // « Général » d'abord, puis chaque dossier, par chemin.
  const dansLOrdre = [
    ...(general ? [general] : []),
    ...i.dossiers
      .filter((d) => !d.parDefaut)
      .sort((a, b) => chemin(a.id).localeCompare(chemin(b.id), "fr")),
  ];
  for (const d of dansLOrdre) {
    const siennes = ecrits.filter((k) => k.dossier === d.id);
    if (!siennes.length) continue;
    lignes.push(
      `### ${d.parDefaut ? "Général — vaut partout, reste hors de tout dossier" : chemin(d.id)}`,
      "",
    );
    for (const k of siennes) {
      lignes.push(
        `- « ${k.nom} » : ${(k.contenu ?? "").trim().replace(/\s+/g, " ")}`,
      );
    }
    lignes.push("");
  }
  function chemin(id: string): string {
    const d = parId.get(id);
    if (!d) return "dossier inconnu";
    return d.pere && d.pere !== general?.id && parId.has(d.pere)
      ? `${chemin(d.pere)} › ${d.nom}`
      : d.nom;
  }

  lignes.push("## Les boîtes", "");
  for (const b of i.boites) {
    const siens = i.sujets.filter((s) => s.boite === b.id);
    const parts = new Map<string | null, number>();
    for (const s of siens) {
      const cle =
        s.dossier === null || s.dossier === general?.id
          ? null
          : principalDe(s.dossier);
      parts.set(cle, (parts.get(cle) ?? 0) + 1);
    }
    const detail = [...parts.entries()]
      .sort((x, y) => y[1] - x[1])
      .map(([cle, n]) => `${nomDe(cle)} ${n}`)
      .join(" · ");
    lignes.push(
      `- ${b.identifiant} (${b.type}${b.active ? "" : ", inactive"}) — ${siens.length} sujet(s)${detail ? ` : ${detail}` : ""}${b.dossiers.length ? ` ; dossiers donnés : ${b.dossiers.map((d) => chemin(d)).join(", ")}` : ""}`,
    );
  }
  if (!i.boites.length) lignes.push("Aucune boîte.");

  if (matiere) {
    const lu = new Map(matiere.sujets.map((t) => [t.id, t]));
    const boiteDe = new Map(i.boites.map((b) => [b.id, b.identifiant]));
    lignes.push(
      "",
      "## De quoi parlent les sujets",
      "",
      "Tous, du plus récent au plus ancien : une carte dit où va chacun.",
      "",
    );
    const groupes: [string, InstantaneOrganisation["sujets"]][] = [
      ...i.dossiers
        .filter((d) => !d.parDefaut)
        .map((d): [string, InstantaneOrganisation["sujets"]] => [
          chemin(d.id),
          sujetsDe([d.id]),
        ])
        .sort((a, b) => a[0].localeCompare(b[0], "fr")),
      ["Sans dossier", sansDossier],
    ];
    for (const [nom, siens] of groupes) {
      if (!siens.length) continue;
      lignes.push(`### ${nom} (${siens.length})`, "");
      const dates = siens
        .flatMap((s) => {
          const t = lu.get(s.id);
          return t ? [{ s, t }] : [];
        })
        .sort((a, b) => b.t.creeLe.getTime() - a.t.creeLe.getTime());
      for (const { s, t } of dates) {
        lignes.push(
          `- [${ETAT[t.etat] ?? t.etat}] ${t.titre}${suite(s.boite ? (boiteDe.get(s.boite) ?? "boîte inconnue") : null, t.avec, t.id)}`,
        );
      }
      lignes.push("");
    }
    lignes.push(`## Les tâches sans sujet (${matiere.taches.length})`, "");
    for (const t of matiere.taches) {
      lignes.push(
        `- [${ETAT[t.etat] ?? t.etat}] ${t.titre}${suite(t.boite ? (boiteDe.get(t.boite) ?? "boîte inconnue") : null, t.avec, t.id)}`,
      );
    }
    if (!matiere.taches.length) lignes.push("Aucune.");
  }

  lignes.push(
    "",
    "## Pour mémoire — ce que la règle ferait seule",
    "",
    "Elle reprend l'ancien arbre tel quel : ce n'est pas une carte.",
    "",
    ...lignesDuReleve(args.releve),
  );
  return `${lignes.join("\n").trimEnd()}\n`;
}
