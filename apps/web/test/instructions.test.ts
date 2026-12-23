import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  instructionAEcrire,
  introDesInstructions,
  nomDInstruction,
  texteDInstruction,
} from "@/lib/instructions";

// LES INSTRUCTIONS QUI VALENT PARTOUT (M43.7, planche `R-Instructions`) — une
// instruction est une phrase : ce que Relvo doit savoir ou faire. Elles
// s'écrivent sur la page de Relvo et n'ont ni dossier ni activité (invariant
// 42) ; ce que le domaine en lit et en garde est tenu par ses tests
// d'intégration (`instructions-activite.test.ts`, `migration-passage.test.ts`).

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

describe("ce qu'une instruction dit", () => {
  it("son texte ; à défaut, son titre — c'est alors lui, l'instruction", () => {
    expect(
      texteDInstruction({
        name: "Devis",
        content: "Les devis au-dessus de 5 000 € passent par moi.",
      }),
    ).toBe("Les devis au-dessus de 5 000 € passent par moi.");
    expect(
      texteDInstruction({ name: "Toujours vouvoyer", content: null }),
    ).toBe("Toujours vouvoyer");
    expect(
      texteDInstruction({ name: "Toujours vouvoyer", content: "  " }),
    ).toBe("Toujours vouvoyer");
  });
});

describe("ce qu'on enregistre de ce qui est saisi", () => {
  it("une instruction neuve prend pour nom ses premiers mots", () => {
    expect(instructionAEcrire("  Toujours vouvoyer.  ")).toEqual({
      name: "Toujours vouvoyer.",
      content: "Toujours vouvoyer.",
    });
  });

  it("un texte long garde un nom court, que le modèle borne", () => {
    const long =
      "Quand un fournisseur annonce un retard de livraison, me prévenir tout de suite et proposer un autre créneau dans la semaine.";
    const ecrit = instructionAEcrire(long)!;
    expect(ecrit.content).toBe(long);
    expect(ecrit.name).toBe(nomDInstruction(long));
    expect(ecrit.name.length).toBeLessThanOrEqual(120);
    expect(ecrit.name.endsWith("…")).toBe(true);
  });

  it("rien de saisi : rien à enregistrer", () => {
    expect(instructionAEcrire("   ")).toBeNull();
  });

  it("modifiée, son nom suit le texte tant qu'il n'était que ses premiers mots", () => {
    expect(
      instructionAEcrire("Toujours tutoyer.", {
        name: "Toujours vouvoyer.",
        content: "Toujours vouvoyer.",
      }),
    ).toEqual({ name: "Toujours tutoyer.", content: "Toujours tutoyer." });
  });

  it("un titre écrit à part — autrefois, ou par Relvo dans un échange — reste", () => {
    expect(
      instructionAEcrire("Les devis au-dessus de 8 000 € passent par moi.", {
        name: "Devis",
        content: "Les devis au-dessus de 5 000 € passent par moi.",
      }),
    ).toEqual({
      name: "Devis",
      content: "Les devis au-dessus de 8 000 € passent par moi.",
    });
  });

  it("une instruction qui n'avait qu'un titre prend le nom de ce qu'on écrit", () => {
    expect(
      instructionAEcrire("Toujours vouvoyer les clients.", {
        name: "Toujours vouvoyer",
        content: null,
      }),
    ).toEqual({
      name: "Toujours vouvoyer les clients.",
      content: "Toujours vouvoyer les clients.",
    });
  });
});

describe("la phrase qui dit ce qu'elles sont", () => {
  it("dit qu'elles valent partout, et où sont les autres", () => {
    expect(introDesInstructions(true)).toBe(
      "Ce que Relvo doit savoir ou faire partout. Une activité peut avoir les siennes en plus.",
    );
    expect(introDesInstructions(false)).toContain("Un dossier peut avoir");
  });
});

describe("la page des instructions (`/relvo/instructions`)", () => {
  const page = lire("src/app/(shell)/relvo/instructions/page.tsx");

  it("lit ce qui vaut partout par le domaine, et écrit hors de tout dossier", () => {
    expect(page).toContain("listerInstructionsPartout(db)");
    expect(page).toContain('domicile="partout"');
    // « Général » n'est plus son support : un compte passé aux activités n'en a plus.
    expect(page).not.toContain("getDefaultFolder");
  });

  it("est un écran poussé depuis le portail, sans ciel", () => {
    expect(page).toMatch(/<EnteteDEcran\s+retour="\/relvo"/);
    // On en ajoute une par le « + » de l'en-tête : la liste n'a pas de ligne d'ajout.
    expect(page).toContain(
      'action={<BoutonAjouter libelle="Ajouter une instruction" />}',
    );
    expect(page).toContain("ajoutEnEntete");
    expect(page).not.toContain("Sky");
  });
});

describe("la liste et sa feuille (`shared/instructions.tsx`)", () => {
  const source = lire("src/components/shared/instructions.tsx");

  it("ajoute par le « + » de l'en-tête sur sa page, par une ligne après la liste sur une fiche, et ouvre chaque instruction par son crayon", () => {
    expect(source).toContain(
      'useAjout(() => setOuverte("neuve"), ajoutEnEntete)',
    );
    expect(source).toContain("const ajouter = ajoutEnEntete ? null : (");
    expect(source).toContain("<LigneAjouter");
    expect(source).toContain("Ajouter une instruction");
    expect(source).toContain('aria-label="Modifier cette instruction"');
    expect(source).toContain("<PencilSimpleTrait");
  });

  it("sans domicile, n'envoie ni dossier ni activité", () => {
    expect(source).toContain('...(domicile === "partout" ? {} : domicile)');
  });

  it("désactive sans effacer, et ne supprime qu'après confirmation", () => {
    expect(source).toContain("setNoteActiveAction(instruction.id, active)");
    expect(source).toContain("<FeuilleDeConfirmation");
    expect(source).toContain("Désactivée");
  });

  it("n'ouvre pas le clavier d'elle-même : pas d'autofocus dans une feuille du bas", () => {
    expect(source).not.toMatch(/autoFocus/);
  });

  it("ne porte pas le signe de Relvo : c'est le dirigeant qui écrit (invariant 20)", () => {
    expect(source).not.toContain("RelvoMark");
    expect(source).not.toContain("✦");
  });
});
