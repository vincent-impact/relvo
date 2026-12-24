import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PropositionsDeLecture } from "@/components/relvo-chat/propositions-de-lecture";
import {
  AUCUNE_PROPOSITION,
  cleDeLaProposition,
  detailDeLaProposition,
  direLeGeste,
  MOTS_DES_PROPOSITIONS as MOTS,
  type Proposition,
  propositionsParGenre,
  sujetsDeLaProposition,
} from "@/lib/propositions-de-lecture";
import {
  CONSIGNE_D_ANALYSE,
  matiereEnClair,
  SortieAnalyse,
  sujetsDesignes,
} from "@/server/ia/analyse/consignes";

// CE QU'UNE LECTURE PROPOSE (M46.5, 05 §9.6) : à sa fin, Relvo relit ce qu'il a
// trouvé et propose d'ajuster l'activité — des dossiers à ajouter ou à
// retirer, des mots à ajouter ou à retirer à son métier. Ici : ce qu'on dit au
// modèle, comment on montre ce qu'il propose, et ce qui le branche. Ce qui se
// garde et se propose vraiment est tenu dans le domaine
// (`analyse-de-lecture.test.ts`).

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const p = (suite: Partial<Proposition>): Proposition => ({
  genre: "dossier-a-ajouter",
  nom: "Assurances",
  raison: null,
  sujets: 0,
  activityId: "a1",
  lectureId: "l1",
  icone: null,
  ...suite,
});

describe("ce qu'on dit au modèle", () => {
  it("il propose, le dirigeant décide ; rien pour proposer ; jamais un nom de personne", () => {
    expect(CONSIGNE_D_ANALYSE).toContain("Tu PROPOSES : le dirigeant décide");
    expect(CONSIGNE_D_ANALYSE).toContain("ne propose rien pour proposer");
    expect(CONSIGNE_D_ANALYSE).toContain("Jamais le nom d'une personne");
    // Ce qui est ignoré ne décrit pas l'activité.
    expect(CONSIGNE_D_ANALYSE).toContain("n'en tire ni dossier ni mot");
    // Les quatre sortes de propositions, et le constat.
    for (const champ of [
      "constat",
      "dossiers_a_ajouter",
      "dossiers_a_retirer",
      "mots_a_ajouter",
      "mots_a_retirer",
    ]) {
      expect(CONSIGNE_D_ANALYSE, champ).toContain(`${champ} —`);
      expect(Object.keys(SortieAnalyse.shape), champ).toContain(champ);
    }
    // Le vocabulaire du produit : un sujet, jamais une affaire.
    expect(CONSIGNE_D_ANALYSE).not.toMatch(/affaire/i);
  });

  it("la matière dit l'activité telle qu'elle est, puis ce qui a été lu — l'expéditeur par son enseigne", () => {
    const texte = matiereEnClair({
      lectureId: "l1",
      activite: {
        id: "a1",
        nom: "Le Comptoir des Arènes",
        mots: ["Restauration"],
        dossiers: [
          { nom: "Fournisseurs", sujets: 3 },
          { nom: "Équipe", sujets: 0 },
        ],
      },
      messages: 71,
      sujets: [
        {
          id: "s1",
          titre: "Contrat de climatisation",
          resume: "Reconduction tacite.",
          dossier: null,
          dossierPropose: "Maintenance",
        },
      ],
      conversations: [
        { titre: "Offre du mois", de: "metro.fr", ignoree: true },
        { titre: "Devis friteuse", de: "ClimaPro", ignoree: false },
      ],
    });
    expect(texte).toContain("L'ACTIVITÉ : Le Comptoir des Arènes");
    expect(texte).toContain("Son métier : Restauration");
    expect(texte).toContain("- Fournisseurs (3 sujets)");
    expect(texte).toContain("- Équipe (0 sujet)");
    expect(texte).toContain("CE QUE J'AI LU : 71 messages.");
    expect(texte).toContain("il lui faudrait « Maintenance »");
    // Chaque sujet porte un numéro : c'est par lui que le modèle le désigne.
    expect(texte).toContain("- S1 — Contrat de climatisation");
    expect(texte).toContain("- [ignorée] metro.fr — Offre du mois");
    expect(texte).toContain("- ClimaPro — Devis friteuse");
  });

  it("un dossier à ajouter désigne les sujets qui y entreraient, par leur numéro — rendus à leur identifiant", () => {
    expect(CONSIGNE_D_ANALYSE).toContain("ils y seront rangés");
    expect(CONSIGNE_D_ANALYSE).toContain(
      "Un sujet n'entre que dans UN dossier",
    );
    const sujets = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(sujetsDesignes([1, 3], sujets)).toEqual(["a", "c"]);
    // Un numéro qui ne nomme rien ne désigne rien ; un sujet, une fois.
    expect(sujetsDesignes([0, 2, 2, 9, -1], sujets)).toEqual(["b"]);
    expect(
      SortieAnalyse.safeParse({
        constat: "…",
        dossiers_a_ajouter: [{ nom: "Maintenance", raison: "…", sujets: [1] }],
        dossiers_a_retirer: [],
        mots_a_ajouter: [],
        mots_a_retirer: [],
      }).success,
    ).toBe(true);
    expect(lire("src/server/ia/pipeline/analyse-de-lecture.ts")).toMatch(
      /sujets: sujetsDesignes\(p\.sujets, matiere\.sujets\)/,
    );
  });

  it("un appel, juste AVANT que la lecture se close, journalisé ; un échec ne la retient pas", () => {
    const pipeline = lire("src/server/ia/pipeline/rattrapage.ts");
    expect(pipeline).toMatch(
      /await analyser\(\);\s+await finishCatchup\(db, due\.id, \{\s+status: "done",/,
    );
    const analyse = lire("src/server/ia/pipeline/analyse-de-lecture.ts");
    expect(analyse).toMatch(/sollicitation: "analyse-de-lecture"/);
    expect(analyse).toMatch(/await logAiSolicitation\(db, mesure\)/);
    // Le domaine passe au crible ce que le modèle rend.
    expect(analyse).toMatch(
      /await garderLAnalyse\(db, lectureId, matiere\.activite\.id,/,
    );
    expect(analyse).toMatch(/return \{ issue: "echec", coutEur: 0 \};/);
  });
});

describe("ce que l'écran en montre", () => {
  it("rangé par genre : ce qu'on ajoute, ce qu'on retire, puis les mots ; chaque geste dit ce qu'il fait", () => {
    const toutes = [
      p({ genre: "mot-a-retirer", nom: "Coaching" }),
      p({ genre: "dossier-a-retirer", nom: "Équipe" }),
      p({ genre: "mot-a-ajouter", nom: "Traiteur" }),
      p({ nom: "Assurances", sujets: 2 }),
    ];
    expect(propositionsParGenre(toutes).map((g) => g.genre)).toEqual([
      "dossier-a-ajouter",
      "dossier-a-retirer",
      "mot-a-ajouter",
      "mot-a-retirer",
    ]);
    expect(propositionsParGenre([])).toEqual([]);
    expect(toutes.map(direLeGeste)).toEqual([
      "Retirer le mot Coaching",
      "Retirer le dossier Équipe",
      "Ajouter le mot Traiteur",
      "Créer le dossier Assurances",
    ]);
    expect(MOTS.gestes["dossier-a-ajouter"]).toEqual({
      mot: "Créer",
      fait: "Créé",
    });
    expect(new Set(toutes.map(cleDeLaProposition)).size).toBe(4);
  });

  it("sous le nom : la raison de Relvo, puis les sujets qui entreront dans le dossier — et, créé, ceux qui y sont rangés", () => {
    expect(
      detailDeLaProposition(p({ raison: "Trois conversations en parlent." })),
    ).toBe("Trois conversations en parlent.");
    expect(detailDeLaProposition(p({ sujets: 2 }))).toBeNull();
    expect(sujetsDeLaProposition(p({ sujets: 2 }), false)).toBe(
      "2 sujets y entreront",
    );
    expect(sujetsDeLaProposition(p({ sujets: 1 }), false)).toBe(
      "1 sujet y entrera",
    );
    expect(sujetsDeLaProposition(p({ sujets: 2 }), true)).toBe(
      "2 sujets rangés",
    );
    expect(sujetsDeLaProposition(p({ sujets: 1 }), true)).toBe("1 sujet rangé");
    // Un dossier qui naît vide n'en dit rien ; un mot, un retrait non plus.
    expect(sujetsDeLaProposition(p({}), false)).toBeNull();
    expect(
      sujetsDeLaProposition(p({ genre: "mot-a-ajouter", sujets: 2 }), false),
    ).toBeNull();
  });

  it("le constat, puis les propositions, chacune avec son bouton ; sans rien à dire, rien ne s'affiche", () => {
    const rendre = (
      donne: Parameters<typeof PropositionsDeLecture>[0]["propositions"],
    ) =>
      renderToStaticMarkup(
        createElement(PropositionsDeLecture, {
          propositions: donne,
          onPrendre: async () => ({ ok: true as const }),
        }),
      );
    expect(rendre(AUCUNE_PROPOSITION)).toBe("");
    const html = rendre({
      activite: { id: "a1", nom: "Le Comptoir", couleur: "teal" },
      constat: "Vous tenez un restaurant et son équipe.",
      propositions: [
        p({
          nom: "Maintenance",
          raison: "Plusieurs interventions.",
          sujets: 3,
        }),
        p({
          genre: "dossier-a-retirer",
          nom: "Événements",
          raison: "Rien n’y entre.",
        }),
        p({
          genre: "mot-a-ajouter",
          nom: "Traiteur",
          raison: "Vos devis en parlent.",
        }),
      ],
    });
    expect(html).toContain("Ce que j’ai compris de Le Comptoir");
    expect(html).toContain("Vous tenez un restaurant et son équipe.");
    // La raison ET ce qui y entrera.
    expect(html).toContain("Plusieurs interventions.");
    expect(html).toContain("3 sujets y entreront");
    expect(html).toContain(MOTS.groupes["dossier-a-ajouter"]);
    expect(html).toContain(MOTS.groupes["dossier-a-retirer"]);
    expect(html).toContain(MOTS.groupes["mot-a-ajouter"]);
    expect(html.split("<button")).toHaveLength(4);
    expect(html).toContain('aria-label="Créer le dossier Maintenance"');
    expect(html).toContain('aria-label="Retirer le dossier Événements"');
    expect(html).toContain('aria-label="Ajouter le mot Traiteur"');
    // La couleur de l'activité sur ce qu'on ajoute ; ce qu'on retire la perd.
    expect(html).toContain("var(--activite-sarcelle)");
    // L'écran ne tient pas l'action : chaque écran la lui donne.
    expect(
      lire("src/components/relvo-chat/propositions-de-lecture.tsx"),
    ).not.toMatch(/@\/server\//);
  });
});
