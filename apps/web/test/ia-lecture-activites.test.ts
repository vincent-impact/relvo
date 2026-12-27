import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import {
  boitePartagee,
  compteDuJeu,
  contexteDuCas,
  jeuSchema,
  jugerLeCas,
} from "../scripts/evaluation/lecture/cas";
import { lireMessages } from "../src/server/ia/lecture/appel";
import { estimerJetons } from "../src/server/ia/produit";
import {
  BUDGET_LECTURE,
  CONSIGNES_LECTURE,
  CONSIGNE_ACTIVITES,
  CONSIGNE_GROUPE,
  SortieLecture,
  SortieLectureActivites,
  SortieLectureGroupeActivites,
  assemblerLecture,
  blocCompteLecture,
  contexteLecture,
  deciderLecture,
  ecritureDeLecture,
  type CompteLecture,
} from "../src/server/ia/lecture";

// LA LECTURE DANS LE MONDE DES ACTIVITÉS (M36.6), sans base ni modèle : ce
// que le compte montre d'une boîte, la consigne d'une boîte partagée, la
// sortie qui nomme l'activité — et le jeu de cas d'une boîte partagée, tenu
// par la règle du domaine.

const lireJeu = (fichier: string) =>
  jeuSchema.parse(
    JSON.parse(
      readFileSync(
        resolve(
          import.meta.dirname,
          "../scripts/evaluation/jeu/lecture",
          fichier,
        ),
        "utf8",
      ),
    ),
  );
const partage = lireJeu("boite-partagee.json");
const ancien = lireJeu("cas.json");

const COMPTOIR = {
  nom: "Le Comptoir des Arènes",
  dossiers: ["Fournisseurs", "Clients"],
  instructions: [{ titre: "Devis", contenu: "Tout devis de froid se suit." }],
};
const COACHING = {
  nom: "Coaching",
  dossiers: [],
  instructions: [
    { titre: "Séances", contenu: "Une séance annulée se reporte." },
  ],
};
const compte = (activites: CompteLecture["activites"]): CompteLecture => ({
  ...compteDuJeu(ancien),
  instructionsGenerales: [
    { titre: "Urgences", contenu: "Le froid presse toujours." },
  ],
  activites,
});

const entree = (
  activites: CompteLecture["activites"],
  indicesActivite?: { contact: string | null; sujet: string | null },
) => ({
  compte: compte(activites),
  conversation: {
    genre: "email-personne" as const,
    nom: "Laurent Mercier",
    objet: null,
    participants: 1,
    nature: null,
  },
  actualite: null,
  sujetActu: null,
  precedents: [],
  sujetDuFil: null,
  candidats: [],
  taches: [],
  messages: [
    {
      sens: "incoming" as const,
      nom: "Laurent Mercier",
      objet: "Devis",
      texte: "Pouvez-vous confirmer avant vendredi ?",
      pieces: [],
      at: "2026-12-15T09:00:00.000Z",
    },
  ],
  ...(indicesActivite ? { indicesActivite } : {}),
  at: Date.parse("2026-12-15T09:00:00.000Z"),
});

describe("le compte montré à la lecture, quand il a des activités", () => {
  it("une boîte à une activité : elle, ses dossiers, ses instructions — et rien d'une autre", () => {
    const bloc = blocCompteLecture(compte([COMPTOIR]));

    expect(bloc).toContain("## L'activité de cette boîte");
    expect(bloc).toContain(
      "Tout ce que cette boîte reçoit relève de l'activité « Le Comptoir des Arènes ».",
    );
    // Les dossiers par nom, dans un ordre stable.
    expect(bloc).toMatch(/- Clients\n- Fournisseurs/);
    expect(bloc).toContain("## Instructions du dirigeant");
    expect(bloc).toContain(
      "## Instructions de l'activité « Le Comptoir des Arènes »",
    );
    expect(bloc).toContain("Tout devis de froid se suit.");
    expect(bloc).not.toContain("Coaching");
    expect(bloc).not.toContain("## Dossiers du compte");
  });

  it("une activité sans dossier le dit", () => {
    expect(blocCompteLecture(compte([COACHING]))).toContain(
      "Elle n'a encore aucun dossier : laisse « dossier » à null.",
    );
  });

  it("une boîte partagée : chaque activité avec ses dossiers, et ses instructions à son nom", () => {
    const bloc = blocCompteLecture(compte([COMPTOIR, COACHING]));

    expect(bloc).toContain("## Les activités de cette boîte");
    expect(bloc).toMatch(
      /### Le Comptoir des Arènes\n- Clients\n- Fournisseurs\n### Coaching\n\(aucun dossier\)/,
    );
    expect(bloc).toContain("## Instructions de l'activité « Coaching »");
    expect(bloc).toContain("elles ne valent QUE pour ce qui relève d'elle");
    // Dans l'ordre du dirigeant, pas par nom : le cache en dépend.
    expect(bloc.indexOf("### Le Comptoir")).toBeLessThan(
      bloc.indexOf("### Coaching"),
    );
  });

  it("un compte sans activité n'a aucun dossier, et le bloc le dit", () => {
    const sans = blocCompteLecture(compte(undefined));
    expect(blocCompteLecture(compte([]))).toBe(sans);
    expect(sans).toContain("## Dossiers du compte");
    expect(sans).toContain(
      "Ce compte n'a encore aucun dossier : laisse « dossier » à null.",
    );
    expect(sans).not.toContain("activité");
    // Ses instructions, elles, valent partout : elles y sont.
    expect(sans).toContain("Le froid presse toujours.");
  });

  it("les activités tiennent dans le budget du compte, même bavardes", () => {
    const bavarde = (nom: string) => ({
      nom,
      dossiers: Array.from({ length: 12 }, (_, i) => `Dossier numéro ${i}`),
      instructions: Array.from({ length: 12 }, (_, i) => ({
        titre: `Règle ${i}`,
        contenu: "Une réclamation de ce point de vente se suit. ".repeat(40),
      })),
    });
    const gros = blocCompteLecture({
      ...compte(
        ["Restaurant", "Coaching", "Immobilier", "Association"].map(bavarde),
      ),
      messageries: Array.from({ length: 10 }, (_, i) => `boite${i}@x.fr`),
      instructionsGenerales: Array.from({ length: 12 }, (_, i) => ({
        titre: `Règle ${i}`,
        contenu:
          "Toujours ouvrir un sujet pour une demande de franchise. ".repeat(40),
      })),
    });
    expect(estimerJetons(gros)).toBeLessThanOrEqual(BUDGET_LECTURE.compte);
  });
});

describe("la consigne d'une boîte partagée", () => {
  it("tient dans son budget", () => {
    expect(estimerJetons(CONSIGNE_ACTIVITES)).toBeLessThanOrEqual(
      BUDGET_LECTURE.activites,
    );
  });

  it("ne s'ajoute que là : une boîte à une activité lit les consignes de tous", () => {
    expect(contexteLecture(entree([COMPTOIR])).contexte.system).toBe(
      CONSIGNES_LECTURE,
    );
    expect(contexteLecture(entree(undefined)).contexte.system).toBe(
      CONSIGNES_LECTURE,
    );
    expect(contexteLecture(entree([COMPTOIR, COACHING])).contexte.system).toBe(
      `${CONSIGNES_LECTURE}\n\n${CONSIGNE_ACTIVITES}`,
    );
  });

  it("dans un groupe, elle vient après celle du groupe", () => {
    const e = entree([COMPTOIR, COACHING]);
    const c = contexteLecture({
      ...e,
      conversation: { ...e.conversation, genre: "whatsapp-groupe" },
    });
    expect(c.contexte.system).toBe(
      `${CONSIGNES_LECTURE}\n\n${CONSIGNE_GROUPE}\n\n${CONSIGNE_ACTIVITES}`,
    );
  });

  it("les indices du système sont donnés comme des faits, sur une boîte partagée seulement", () => {
    const indices = { contact: "Coaching", sujet: "Le Comptoir des Arènes" };
    const partagee = contexteLecture(entree([COMPTOIR, COACHING], indices));
    expect(partagee.prompt).toContain("# Faits établis");
    expect(partagee.prompt).toContain(
      "- L'interlocuteur relève de l'activité « Coaching ».",
    );
    expect(partagee.prompt).toContain(
      "- Le dernier sujet de cette conversation relève de l'activité « Le Comptoir des Arènes ».",
    );

    const seule = contexteLecture(entree([COMPTOIR], indices));
    expect(seule.prompt).not.toContain("relève de l'activité « Coaching »");
    expect(seule.prompt).not.toContain("# Faits établis");
  });
});

describe("la sortie qui nomme l'activité", () => {
  const reponse = partage.cas[0]!.reponse;

  it("porte le champ juste après « creux » ; la sortie de tous ne le porte pas", () => {
    expect(Object.keys(SortieLectureActivites.shape).slice(0, 2)).toEqual([
      "creux",
      "activite",
    ]);
    expect(Object.keys(SortieLectureGroupeActivites.shape).slice(0, 2)).toEqual(
      ["creux", "activite"],
    );
    expect(Object.keys(SortieLecture.shape)).not.toContain("activite");
    expect(SortieLectureActivites.parse(reponse).activite).toBe(
      "Le Comptoir des Arènes",
    );
  });

  it("l'appel d'une boîte partagée demande ce schéma, et rend l'activité", async () => {
    const modele = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: "text", text: JSON.stringify(reponse) }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: {
            total: 10,
            noCache: 10,
            cacheRead: 0,
            cacheWrite: undefined,
          },
          outputTokens: { total: 5, text: 5, reasoning: 0 },
        },
        warnings: [],
      }),
    });
    const { sortie } = await lireMessages({
      compteId: "compte-42",
      contexte: contexteDuCas(partage, partage.cas[0]!).contexte,
      partagee: true,
      modele,
    });

    expect(sortie.activite).toBe("Le Comptoir des Arènes");
    const format = modele.doGenerateCalls[0]!.responseFormat as {
      name?: string;
      schema?: { properties?: Record<string, unknown> };
    };
    expect(format.name).toBe("lecture-activites");
    expect(format.schema?.properties).toHaveProperty("activite");
  });

  it("l'écriture transmet au domaine ce que Relvo nomme — un indice, rien de plus", () => {
    const ecrire = (activite: string | null | undefined) => {
      const sortie = { ...SortieLecture.parse(reponse), activite };
      const decision = deciderLecture({
        natureTenue: null,
        aActualite: false,
        sujetActu: null,
        listes: new Map(),
        origine: new Map(),
        tacheDe: new Map(),
        tachesOuvertes: [],
        sortie,
      });
      return ecritureDeLecture({
        conversationId: "c-1",
        messageIds: ["m-1"],
        titreActualite: null,
        sortie,
        decision,
      });
    };

    expect(ecrire("  Coaching ").activite).toBe("Coaching");
    expect(ecrire(null).activite).toBeNull();
    // Hors d'une boîte partagée, le champ n'existe pas : rien n'est transmis.
    expect(ecrire(undefined)).not.toHaveProperty("activite");
  });
});

describe("assemblerLecture avec les indices du domaine", () => {
  const MAINTENANT = new Date("2026-12-15T09:00:00.000Z");
  const base = {
    compte: {
      dirigeant: "Vincent Morin",
      entreprise: null,
      messageries: ["vincent@morin.example"],
      secteurs: ["food" as const],
      domaines: [],
      instructionsGenerales: [],
      instructionsDossiers: [],
    },
    evenement: {
      conversation: {
        id: "c-1",
        canal: "email" as const,
        groupe: false,
        genre: "email-personne" as const,
        ignoree: false,
        titre: "Laurent Mercier",
        adresses: ["laurent@froid.example"],
        contacts: [],
        serie: 0,
        lectureUntil: null,
        connecteLe: null,
      },
      declencheur: {
        id: "m-1",
        createdAt: MAINTENANT,
        at: MAINTENANT,
        dejaLu: false,
      },
      dernierId: "m-1",
      messages: [
        {
          id: "m-1",
          sens: "incoming" as const,
          expediteur: "laurent@froid.example",
          nom: "Laurent Mercier",
          objet: "Devis",
          texte: "Pouvez-vous confirmer avant vendredi ?",
          pieces: [],
          at: MAINTENANT,
          createdAt: MAINTENANT,
        },
      ],
      taches: [],
      nouveauFil: true,
      sujetDuFilId: null,
    },
    conversation: {
      id: "c-1",
      nature: null,
      ignoree: false,
      actualite: null,
      sujetActualite: null,
      precedents: [],
      sujetsDelies: [],
    },
    sujets: [],
    large: false,
  };
  const candidate = (id: string, nom: string, dossiers: string[]) => ({
    id,
    nom,
    dossiers: dossiers.map((d, i) => ({ id: `${id}-d${i}`, nom: d })),
    instructions: [],
  });
  const a1 = candidate("a-1", "Le Comptoir des Arènes", ["Fournisseurs"]);
  const a2 = candidate("a-2", "Coaching", ["Clients"]);

  it("un compte sans activité : rien ne change", () => {
    const a = assemblerLecture({
      ...base,
      activites: {
        boite: "ancien",
        candidates: [],
        duContact: [],
        desSujets: [],
      },
    });
    expect(a.partagee).toBe(false);
    expect(a.ctx.prompt).toBe(assemblerLecture(base).ctx.prompt);
  });

  it("une boîte à une activité : elle entre dans le compte, le modèle n'a rien à nommer", () => {
    const a = assemblerLecture({
      ...base,
      activites: {
        boite: "une",
        candidates: [a1],
        duContact: ["a-1"],
        desSujets: [],
      },
    });
    expect(a.partagee).toBe(false);
    expect(a.ctx.prompt).toContain("## L'activité de cette boîte");
    expect(a.ctx.prompt).toContain("- Fournisseurs");
    expect(a.ctx.contexte.system).toBe(CONSIGNES_LECTURE);
  });

  it("une boîte partagée : les indices deviennent des faits, par le nom de l'activité", () => {
    const a = assemblerLecture({
      ...base,
      activites: {
        boite: "partagee",
        candidates: [a1, a2],
        duContact: ["a-2"],
        desSujets: ["a-1", "a-2"],
      },
    });
    expect(a.partagee).toBe(true);
    expect(a.ctx.prompt).toContain(
      "L'interlocuteur relève de l'activité « Coaching ».",
    );
    expect(a.ctx.prompt).toContain(
      "Le dernier sujet de cette conversation relève de l'activité « Le Comptoir des Arènes ».",
    );
  });

  it("un contact de deux activités de la boîte n'est pas donné comme un fait", () => {
    const a = assemblerLecture({
      ...base,
      activites: {
        boite: "partagee",
        candidates: [a1, a2],
        duContact: ["a-1", "a-2"],
        desSujets: [],
      },
    });
    expect(a.ctx.prompt).not.toContain("L'interlocuteur relève");
  });
});

describe("le jeu d'une boîte partagée", () => {
  it("la boîte du jeu sert plusieurs activités ; celle du jeu de la lecture, aucune", () => {
    expect(boitePartagee(partage)).toBe(true);
    expect(boitePartagee(ancien)).toBe(false);
  });

  it.each(partage.cas.map((c) => [c.id, c] as const))(
    "%s — la réponse type range dans la bonne activité",
    (_, cas) => {
      const v = jugerLeCas(partage, cas, cas.reponse);
      expect(v.ecarts).toEqual([]);
      expect(v.activite?.nom).toBe(cas.attendu.activite);
    },
  );

  it("si Relvo ne nomme rien, les faits tranchent encore : le contact, le dernier sujet, puis l'ordre", () => {
    const muet = (id: string) => {
      const cas = partage.cas.find((c) => c.id === id)!;
      return jugerLeCas(partage, cas, { ...cas.reponse, activite: null })
        .activite;
    };
    expect(muet("facture-cliente")).toEqual({
      nom: "Coaching",
      preuve: "contact",
    });
    expect(muet("rib-four")).toEqual({
      nom: "Le Comptoir des Arènes",
      preuve: "sujets",
    });
    expect(muet("rappel")).toEqual({
      nom: "Le Comptoir des Arènes",
      preuve: "ordre",
    });
  });

  it("une activité mal nommée est un écart", () => {
    const cas = partage.cas.find((c) => c.id === "mutuelle")!;
    const v = jugerLeCas(partage, cas, {
      ...cas.reponse,
      activite: "Le Comptoir des Arènes",
    });
    expect(v.juste).toBe(false);
    expect(v.ecarts[0]).toContain("attendu « Coaching »");
  });
});
