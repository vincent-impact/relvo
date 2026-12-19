import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { MOTS_DE_CE_QUI_CHANGE } from "@/lib/parcours-change";

// Le vocabulaire (M35.7, `01-principes.md` §13) : les mots d'avant ne reviennent
// pas dans ce que l'utilisateur lit. On ne cherche pas dans le code — `open`,
// `validated`, `closed`, `Channel` y restent, un nom de code n'est pas un mot du
// client — mais dans les TEXTES : littéraux, gabarits et texte JSX des écrans,
// des actions et des messages du domaine.

const ROOT = join(__dirname, "..");
const DOSSIERS = [
  "src/app",
  "src/components",
  "src/hooks",
  "src/lib",
  "src/server/actions",
  "../../packages/db/src/domain",
];

const INTERDITS: { mot: RegExp; dire: string }[] = [
  { mot: /\bsujets? (validé|fermé)s?\b/i, dire: "terminé · à la corbeille" },
  { mot: /^(Ouvert|Validé|Fermé)s?$/, dire: "En cours · Terminé · Corbeille" },
  // (« ouverts », sans accent, est aussi une clé d'onglet : on ne le cherche pas)
  { mot: /^(validés|fermés)$/, dire: "terminés · corbeille" },
  {
    mot: /à valider$|(valider|fermer) (le|ce|un) sujet|(valider|fermer) malgré|fermer quand même/i,
    dire: "terminer · mettre à la corbeille",
  },
  { mot: /\bCanaux\b|^Canal$/, dire: "Messageries · Messagerie" },
  {
    mot: /\b(ce|le|un|du|au|aucun|quel|par|chaque) canal\b|\b(les|des|vos|ses|aux) canaux\b/i,
    dire: "messagerie",
  },
  // la PAGE : « vos préférences », en prose, reste un mot de tous les jours
  { mot: /\bPréférences\b|page préférences/, dire: "Assistant" },
  { mot: /sourdine/i, dire: "conversation ignorée" },
  // (« brouillon », seul et en minuscules, est une clé du code : on la laisse)
  { mot: /^(?!brouillon$).*[Bb]rouillon/, dire: "réponse préparée" },
];

// LA SEULE EXCEPTION : le parcours « Ce qui change » (M46.9) nomme les mots
// d'avant pour dire où ils sont passés — « Canaux », « Préférences »,
// « Valider, fermer un sujet ». Ces phrases-là, et elles seules.
const NOMMES_EXPRES: ReadonlySet<string> = new Set(
  MOTS_DE_CE_QUI_CHANGE.reperes.lignes.map((l) => l.avant),
);

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.tsx?$/.test(nom) && !/\.test\./.test(nom) ? [chemin] : [];
  });
}

/** Les textes d'un fichier : ce qui s'écrit, pas ce qui se nomme. */
function textes(chemin: string): { ligne: number; texte: string }[] {
  const source = ts.createSourceFile(
    chemin,
    readFileSync(chemin, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const trouves: { ligne: number; texte: string }[] = [];
  const voir = (noeud: ts.Node) => {
    const estTexte =
      ts.isStringLiteral(noeud) ||
      ts.isNoSubstitutionTemplateLiteral(noeud) ||
      ts.isTemplateHead(noeud) ||
      ts.isTemplateMiddle(noeud) ||
      ts.isTemplateTail(noeud) ||
      ts.isJsxText(noeud);
    const estImport =
      noeud.parent &&
      (ts.isImportDeclaration(noeud.parent) ||
        ts.isExportDeclaration(noeud.parent));
    if (estTexte && !estImport) {
      trouves.push({
        ligne: source.getLineAndCharacterOfPosition(noeud.getStart()).line + 1,
        texte: noeud.text.replace(/\s+/g, " ").trim(),
      });
    }
    ts.forEachChild(noeud, voir);
  };
  voir(source);
  return trouves;
}

describe("le vocabulaire — les mots d'avant ne reviennent pas", () => {
  const tous = DOSSIERS.flatMap((d) => fichiers(join(ROOT, d))).flatMap((f) =>
    textes(f).map((t) => ({ ...t, fichier: f.slice(ROOT.length + 1) })),
  );

  it("lit bien les écrans, les actions et le domaine", () => {
    expect(tous.length).toBeGreaterThan(3000);
  });

  for (const { mot, dire } of INTERDITS) {
    it(`ne trouve plus ${mot} — on dit : ${dire}`, () => {
      const restes = tous
        .filter((t) => mot.test(t.texte) && !NOMMES_EXPRES.has(t.texte))
        .map((t) => `${t.fichier}:${t.ligne} — ${t.texte.slice(0, 80)}`);
      expect(restes).toEqual([]);
    });
  }

  it("les mots d'avant ne se nomment qu'à un endroit : là où Relvo dit où ils sont passés", () => {
    const nommes = tous.filter((t) => NOMMES_EXPRES.has(t.texte));
    expect(new Set(nommes.map((t) => t.fichier))).toEqual(
      new Set(["src/lib/parcours-change.ts"]),
    );
    // Et chacun y est suivi de son nom d'aujourd'hui.
    for (const l of MOTS_DE_CE_QUI_CHANGE.reperes.lignes) {
      expect(INTERDITS.some(({ mot }) => mot.test(l.maintenant))).toBe(false);
    }
  });

  it("donne à Relvo les mots du dirigeant pour l'état d'un sujet", () => {
    const socle = readFileSync(
      join(ROOT, "src/server/ia/produit/socle.ts"),
      "utf8",
    );
    expect(socle).toContain("« en cours », « terminé » ou « à la corbeille »");
    expect(socle).toContain("jamais « validé » ni « fermé »");
  });

  it("fait dire « réponse préparée » à Relvo, dans l'échange", () => {
    const lire = (f: string) => readFileSync(join(ROOT, f), "utf8");
    expect(lire("src/server/ia/produit/echange.ts")).toContain(
      "une RÉPONSE PRÉPARÉE (create_message_draft)",
    );
    // ce que l'outil rend à Relvo, il le redit au dirigeant
    const outils = textes(join(ROOT, "src/server/ia/echange/outils.ts"))
      .map((t) => t.texte)
      .filter((t) => /^(?!brouillon$).*[Bb]rouillon/.test(t));
    expect(outils).toEqual([]);
  });
});
