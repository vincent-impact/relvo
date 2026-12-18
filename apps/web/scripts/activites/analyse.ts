// LE DOSSIER D'ANALYSE D'UN COMPTE (M37.9) — ce qu'il faut lire de son
// organisation pour proposer la carte de ce qu'elle devrait devenir en
// activités : l'arbre de ses dossiers avec ce que chacun porte, ce que le
// dirigeant y a écrit (descriptions, instructions), ses boîtes et où vont
// leurs sujets, puis ce que la règle ferait sans ajustement. Avec les titres,
// de quoi parlent ses sujets, dossier par dossier.
//
// Pur : de l'instantané et du relevé du domaine à un texte. Aucun message,
// aucun nom de contact.
import type {
  InstantaneOrganisation,
  ReleveDuRangement,
  TitreDeSujet,
} from "@relvo/db";
import { lignesDuReleve } from "./releve";

/** Au plus tant de titres par dossier, les plus récents. */
export const TITRES_PAR_DOSSIER = 40;

const ETAT: Record<string, string> = {
  open: "en cours",
  validated: "validé",
  closed: "fermé",
};

export function dossierDAnalyse(args: {
  email: string;
  secteurs: readonly string[];
  instantane: InstantaneOrganisation;
  releve: ReleveDuRangement;
  /** Nul : l'analyse se fait sans les titres. */
  titres: readonly TitreDeSujet[] | null;
}): string {
  const { instantane: i, titres } = args;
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
    "## L'arbre des dossiers",
    "",
  ];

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

  lignes.push(
    "",
    "## Ce que la règle ferait sans ajustement",
    "",
    ...lignesDuReleve(args.releve),
  );

  if (titres) {
    const titreDe = new Map(titres.map((t) => [t.id, t]));
    const boiteDe = new Map(i.boites.map((b) => [b.id, b.identifiant]));
    lignes.push("", "## De quoi parlent les sujets", "");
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
      const dates = siens
        .map((s) => ({ s, t: titreDe.get(s.id) }))
        .filter((x): x is { s: typeof x.s; t: TitreDeSujet } => !!x.t)
        .sort((a, b) => b.t.creeLe.getTime() - a.t.creeLe.getTime());
      lignes.push(`### ${nom} (${siens.length})`, "");
      for (const { s, t } of dates.slice(0, TITRES_PAR_DOSSIER)) {
        lignes.push(
          `- [${ETAT[t.etat] ?? t.etat}] ${t.titre}${s.boite ? ` — ${boiteDe.get(s.boite) ?? "boîte inconnue"}` : ""}`,
        );
      }
      if (dates.length > TITRES_PAR_DOSSIER) {
        lignes.push(
          `- … et ${dates.length - TITRES_PAR_DOSSIER} autre(s), plus ancien(s).`,
        );
      }
      lignes.push("");
    }
  }
  return `${lignes.join("\n").trimEnd()}\n`;
}
