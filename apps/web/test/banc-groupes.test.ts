import { describe, expect, it } from "vitest";
import type { Donnees } from "../scripts/evaluation/lecture/donnees";
import type {
  DonneesGroupes,
  Groupe,
  MsgGroupe,
} from "../scripts/evaluation/lecture/donnees-groupes";
import { construireEtat } from "../scripts/evaluation/lecture/etat";
import {
  construireGroupes,
  jouerGroupes,
  lecturesDuJour,
  type DetailGroupe,
  type LigneGroupeAppel,
  type LireGroupe,
} from "../scripts/evaluation/lecture/groupes";
import { rapportDesGroupes } from "../scripts/evaluation/lecture/rapport-groupes";
import {
  BUDGET_LECTURE,
  CONSIGNES_LECTURE,
  CONSIGNE_GROUPE,
  GROUPE_MONTRE,
  SortieLectureGroupe,
  assemblerLecture,
  contexteLecture,
  deciderLecture,
  ecritureDeLecture,
  raisonDeLireAussitot,
  sansOuverture,
  serieFaitIgnorer,
  tacheDansLeSujet,
  type CompteLecture,
} from "../src/server/ia/lecture";
import { estimerJetons } from "../src/server/ia/produit";

// LES GROUPES À LA LECTURE (M34.1, M34.2, M34.4), sans base ni modèle : ce que
// la décision fait des messages désignés, ce que le contexte montre d'un
// groupe, ce que la production en assemble et en écrit, et une passe du banc
// jouée avec un faux modèle — quand un groupe se lit, le garde-fou, le
// silence —, dont le rapport ne porte que des agrégats.

const NEUTRE: SortieLectureGroupe = {
  creux: false,
  continuite: "nulle",
  lien: null,
  precedent: null,
  preuve_precedent: null,
  liaison_sujet: null,
  liaison_force: "nul",
  liaison_commun: null,
  merite_sujet: false,
  critere: null,
  titre_sujet: null,
  dossier: null,
  dossier_propose: null,
  question: null,
  messages_du_sujet: [],
  taches: [],
  action: "a_considerer",
  urgent: false,
  taches_reglees: [],
  taches_sans_objet: [],
  etat_sujet: "en_cours",
  attente: null,
  nature: "professionnel",
  actualite: null,
  resume_sujet: null,
  contact: null,
};

function tache(
  titre: string,
  message: number,
): SortieLectureGroupe["taches"][number] {
  return {
    titre,
    type: "reply",
    date: null,
    heure: null,
    date_fin: null,
    heure_fin: null,
    raison: "Demandé dans le message.",
    decisions: [],
    message,
  };
}

type S = { ref: string; etat: "open" | "validated" };
const LIVRAISON: S = { ref: "SUB-0101", etat: "open" };

function decider(
  sortie: Partial<SortieLectureGroupe>,
  o: {
    natureTenue?: "professionnel" | "personnel" | "publicite" | null;
    sujetActu?: S | null;
    montres?: number;
  } = {},
) {
  const sujetActu = o.sujetActu === undefined ? null : o.sujetActu;
  return deciderLecture<S, { id: string }>({
    natureTenue: o.natureTenue === undefined ? "professionnel" : o.natureTenue,
    aActualite: true,
    sujetActu,
    listes: new Map(sujetActu ? [[sujetActu.ref, sujetActu]] : []),
    origine: new Map(),
    tacheDe: new Map(),
    groupe: { montres: o.montres ?? 5 },
    sortie: { ...NEUTRE, ...sortie },
  });
}

describe("la décision, dans un groupe", () => {
  it("seuls les messages désignés entrent dans le sujet, et une tâche suit son message", () => {
    const d = decider(
      {
        continuite: "forte",
        lien: "La livraison bloquée à Narbonne.",
        // 9 n'a pas été montré, 2 est dit deux fois.
        messages_du_sujet: [4, 2, 2, 9],
        taches: [
          tache("Envoyer le BL signé", 2),
          tache("Dire si samedi convient", 5),
          tache("Rappeler le transporteur", 12),
        ],
      },
      { sujetActu: LIVRAISON },
    );
    expect(d.chemin).toBe("entre-c0");
    expect(d.sujet).toBe(LIVRAISON);
    expect(d.designes).toEqual([2, 4]);
    expect(d.taches.map((t) => t.message)).toEqual([2, 5, null]);
    expect(d.taches.map((t) => tacheDansLeSujet(t, d.designes))).toEqual([
      true,
      false,
      false,
    ]);
    // Hors d'un groupe, toute tâche suit le sujet de ses messages.
    expect(tacheDansLeSujet(d.taches[1]!, null)).toBe(true);
  });

  it("sans message désigné, rien n'est rangé — les tâches naissent quand même", () => {
    const rejoint = decider(
      {
        continuite: "forte",
        lien: "La même livraison.",
        messages_du_sujet: [],
        taches: [tache("Répondre à Karim", 1)],
      },
      { sujetActu: LIVRAISON },
    );
    expect(rejoint.chemin).toBe("sans-sujet");
    expect(rejoint.sujet).toBeNull();
    expect(rejoint.sansDesignation).toBe(true);
    expect(rejoint.designes).toEqual([]);
    expect(rejoint.taches).toHaveLength(1);

    const ouvre = decider({
      merite_sujet: true,
      critere: "suivi",
      titre_sujet: "Recrutement d'un livreur",
      messages_du_sujet: [0, 6],
    });
    expect(ouvre.ouvre).toBeNull();
    expect(ouvre.sansDesignation).toBe(true);
    // Le modèle voulait un sujet : la décision le garde pour la mesure.
    expect(ouvre.merite).toBe(true);
  });

  it("un sujet né dans un groupe n'emporte pas l'actualité sans sujet", () => {
    const d = decider({
      continuite: "forte",
      lien: "La suite du planning.",
      merite_sujet: true,
      critere: "suivi",
      titre_sujet: "Planning de décembre",
      messages_du_sujet: [1, 3],
    });
    // Avec une personne, ce serait « nouveau-actualite », messages emportés.
    expect(d.chemin).toBe("nouveau");
    expect(d.emporteActualite).toBe(false);
    expect(d.designes).toEqual([1, 3]);
  });

  it("à sa première lecture, un groupe personnel ou indésirable est ignoré aussitôt — jamais un groupe déjà tenu", () => {
    expect(
      decider({ nature: "personnel" }, { natureTenue: null }).ignorer,
    ).toBe(true);
    expect(
      decider({ nature: "indesirable" }, { natureTenue: null }).ignorer,
    ).toBe(true);
    expect(
      decider({ nature: "professionnel" }, { natureTenue: null }).ignorer,
    ).toBe(false);
    expect(
      decider({ nature: "publicite" }, { natureTenue: null }).ignorer,
    ).toBe(false);
    // Tenu pour professionnel, il le reste, quoi que dise une lecture.
    const tenu = decider({ nature: "personnel" });
    expect(tenu.ignorer).toBe(false);
    expect(tenu.nature).toBe("professionnel");
  });

  it("la série qui fait taire : toute lecture hors du champ professionnel, sans sujet ni tâche", () => {
    expect(decider({ action: "rien_a_faire" }).rienASur).toBe(false);
    expect(
      decider({ action: "a_considerer" }, { natureTenue: "publicite" })
        .rienASur,
    ).toBe(true);
    expect(decider({}, { natureTenue: "personnel" }).rienASur).toBe(true);
    // Une tâche née de la lecture : ce n'est pas un pas vers le silence.
    expect(
      decider({ taches: [tache("Répondre", 1)] }, { natureTenue: "publicite" })
        .rienASur,
    ).toBe(false);
    // Trois lectures, et jamais avec un sujet suivi ou une tâche ouverte.
    const base = { genre: "whatsapp-groupe" as const, serie: 3 };
    expect(
      serieFaitIgnorer({ ...base, sujetsSuivis: 0, tachesOuvertes: 0 }),
    ).toBe(true);
    expect(
      serieFaitIgnorer({
        ...base,
        serie: 2,
        sujetsSuivis: 0,
        tachesOuvertes: 0,
      }),
    ).toBe(false);
    expect(
      serieFaitIgnorer({ ...base, sujetsSuivis: 1, tachesOuvertes: 0 }),
    ).toBe(false);
    expect(
      serieFaitIgnorer({ ...base, sujetsSuivis: 0, tachesOuvertes: 1 }),
    ).toBe(false);
  });

  it("le garde-fou retient une ouverture, jamais un rattachement : les tâches restent, portées par la conversation", () => {
    const ouvre = decider({
      merite_sujet: true,
      critere: "urgence",
      titre_sujet: "Panne de la chambre froide",
      messages_du_sujet: [1, 2],
      urgent: true,
      taches: [tache("Appeler le frigoriste", 1)],
    });
    expect(ouvre.ouvre?.titre).toBe("Panne de la chambre froide");
    const retenu = sansOuverture(ouvre);
    expect(retenu.chemin).toBe("sans-sujet");
    expect(retenu.ouvre).toBeNull();
    expect(retenu.designes).toEqual([]);
    expect(retenu.urgent).toBeNull();
    expect(retenu.taches).toHaveLength(1);
    expect(tacheDansLeSujet(retenu.taches[0]!, retenu.designes)).toBe(false);

    const rejoint = decider(
      {
        continuite: "forte",
        lien: "La même livraison.",
        messages_du_sujet: [1],
      },
      { sujetActu: LIVRAISON },
    );
    expect(sansOuverture(rejoint)).toBe(rejoint);
  });
});

const COMPTE_LU: CompteLecture = {
  dirigeant: "Mam's Diallo",
  entreprise: null,
  messageries: ["+33600000000"],
  secteurs: ["food"],
  domaines: [{ nom: "Équipe", description: "Planning et vie du restaurant" }],
  instructionsGenerales: [],
  instructionsDossiers: [],
};

function contexte(messages: number, o: { membres?: number | null } = {}) {
  return contexteLecture({
    compte: COMPTE_LU,
    conversation: {
      genre: "whatsapp-groupe",
      nom: "Équipe Tasty Crousty",
      objet: null,
      participants: 0,
      membres: o.membres,
      nature: null,
    },
    actualite: null,
    sujetActu: null,
    precedents: [],
    sujetDuFil: null,
    candidats: [],
    taches: [],
    messages: Array.from({ length: messages }, (_, i) => ({
      sens: "incoming" as const,
      nom: i % 2 ? "Sophie Martin" : "Karim Benali",
      objet: null,
      texte: `Message numéro ${i + 1}`,
      pieces: [],
      at: `2026-12-01T09:${String(i % 60).padStart(2, "0")}:00.000Z`,
    })),
    at: Date.parse("2026-12-01T11:00:00.000Z"),
  });
}

describe("ce que la lecture montre d'un groupe", () => {
  it("le titre et la taille en tête, les messages numérotés avec leur auteur, la consigne du groupe à la suite des cinq questions", () => {
    const c = contexte(3, { membres: 12 });
    expect(c.prompt).toContain(
      "Canal : WhatsApp, groupe « Équipe Tasty Crousty » (12 membres).",
    );
    expect(c.prompt).toContain("c'est ta première lecture de ce groupe");
    expect(c.prompt).toContain(
      "# Nouveaux messages (depuis ta dernière lecture)",
    );
    expect(c.prompt).toMatch(/<<<MESSAGE 2\nDe : Sophie Martin/);
    expect(c.contexte.system).toBe(
      `${CONSIGNES_LECTURE}\n\n${CONSIGNE_GROUPE}`,
    );
    expect(c.premier).toBe(0);
    expect(c.messagesMontres).toBe(3);
    // Sans taille connue, elle n'est pas inventée.
    expect(contexte(1).prompt).toContain(
      "groupe « Équipe Tasty Crousty ». L'auteur",
    );
  });

  it("au-delà de quarante messages, seuls les derniers sont montrés, et leur numéro repart de un", () => {
    const c = contexte(GROUPE_MONTRE.messages + 7);
    expect(c.messagesMontres).toBe(GROUPE_MONTRE.messages);
    expect(c.premier).toBe(7);
    expect(c.prompt).toContain("<<<MESSAGE 1\n");
    expect(c.prompt).toContain("Message numéro 8");
    expect(c.prompt).not.toContain("Message numéro 7\n");
    expect(c.prompt).not.toContain(
      `<<<MESSAGE ${GROUPE_MONTRE.messages + 1}\n`,
    );
  });

  it("la consigne d'un groupe tient dans son budget, et ne touche pas celle des autres conversations", () => {
    expect(estimerJetons(CONSIGNE_GROUPE)).toBeLessThanOrEqual(
      BUDGET_LECTURE.groupe,
    );
    const personne = contexteLecture({
      compte: COMPTE_LU,
      conversation: {
        genre: "whatsapp",
        nom: "Karim Benali",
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
      messages: [],
      at: Date.parse("2026-12-01T11:00:00.000Z"),
    });
    expect(personne.contexte.system).toBe(CONSIGNES_LECTURE);
  });

  it("la sortie d'un groupe : les messages désignés suivent les trois premières questions, et chaque tâche dit son message", () => {
    const cles = Object.keys(SortieLectureGroupe.shape);
    expect(cles.indexOf("messages_du_sujet")).toBe(
      cles.indexOf("question") + 1,
    );
    expect(cles.indexOf("messages_du_sujet")).toBeLessThan(
      cles.indexOf("taches"),
    );
    expect(SortieLectureGroupe.safeParse(NEUTRE).success).toBe(true);
    expect(
      SortieLectureGroupe.safeParse({
        ...NEUTRE,
        taches: [{ ...tache("Répondre", 1), message: undefined }],
      }).success,
    ).toBe(false);
  });
});

// ── Un petit monde : un compte, des groupes, deux jours ─────────────────────

const COMPTE = "c1";
const KARIM = "33600000001@s.whatsapp.net";
const SOPHIE = "33600000002@s.whatsapp.net";
let n = 0;

function groupe(id: string, o: Partial<Groupe> = {}): Groupe {
  return {
    id,
    compte: COMPTE,
    titre: `Groupe ${id}`,
    etat: "active",
    ignorePar: null,
    nature: "professional",
    jugeLe: "2026-11-01T00:00:00.000Z",
    cree: "2026-10-01T00:00:00.000Z",
    connecteLe: "2026-10-01T00:00:00.000Z",
    ...o,
  };
}
function dit(
  conv: string,
  at: string,
  texte: string,
  o: Partial<MsgGroupe> = {},
): MsgGroupe {
  n++;
  return {
    id: `g${n}`,
    compte: COMPTE,
    conv,
    sens: "incoming",
    exp: KARIM,
    nom: "Karim Benali",
    texte,
    at,
    mention: false,
    sujetProd: null,
    pieces: [],
    ...o,
  };
}

function monde(o: {
  groupes: Groupe[];
  messages: MsgGroupe[];
  avant?: DonneesGroupes["avant"];
  taches?: DonneesGroupes["taches"];
  sujets?: Donnees["sujets"];
}): { d: Donnees; g: DonneesGroupes } {
  const d: Donnees = {
    debut: new Date("2026-12-01T00:00:00.000Z"),
    fin: new Date("2026-12-03T00:00:00.000Z"),
    comptes: [
      {
        id: COMPTE,
        email: "moi@relvo.test",
        role: "admin",
        secteurs: ["food"],
        boites: ["moi@relvo.test"],
        boitesAvecFil: [],
        dirigeant: "Mam's Diallo",
        messageries: ["+33600000000"],
        instructions: [],
        instructionsDossiers: [],
      },
    ],
    conversations: [],
    emailsAvant: [],
    messages: [],
    avant: [],
    sujets: o.sujets ?? [],
    dossiers: [],
    taches: [],
    production: {
      appels: 0,
      eur: 0,
      tachesCreees: 0,
      tachesAvecSujet: 0,
      tachesTerminees: 0,
      tachesTermineesParRelvo: 0,
    },
  };
  const g: DonneesGroupes = {
    groupes: o.groupes,
    messages: [...o.messages].sort((a, b) => a.at.localeCompare(b.at)),
    avant: o.avant ?? [],
    taches: o.taches ?? [],
    production: {
      appels: 4,
      eur: 0.003,
      tachesCreees: 1,
      tachesAvecSujet: 1,
      ignores: 0,
    },
  };
  return { d, g };
}

/** Les nouveaux messages d'un appel, par leur numéro. */
function nouveaux(prompt: string): { n: number; texte: string }[] {
  const partie = prompt.split("# Nouveaux messages")[1] ?? "";
  return [
    ...partie.matchAll(/<<<MESSAGE (\d+)\n([\s\S]*?)\nMESSAGE>>> \d+/g),
  ].map((m) => ({ n: Number(m[1]), texte: m[2] ?? "" }));
}

/**
 * Un faux modèle : la livraison bloquée mérite un sujet, et il ne désigne que
 * les messages qui en parlent ; « @vous » fait une tâche sur son message ; un
 * groupe qui parle du match est personnel.
 */
function fauxModele(
  appels: { prompt: string; lot: boolean }[] = [],
): LireGroupe {
  return async ({ contexte: c, lot }) => {
    appels.push({ prompt: c.prompt, lot });
    const ms = nouveaux(c.prompt);
    const de = (mot: string) =>
      ms.filter((m) => m.texte.includes(mot)).map((m) => m.n);
    let sortie: SortieLectureGroupe = { ...NEUTRE };
    const livraison = de("palette");
    const interpelle = ms.filter((m) => m.texte.includes("@vous"));
    if (ms.some((m) => m.texte.includes("match"))) {
      sortie = { ...sortie, nature: "personnel", action: "rien_a_faire" };
    } else if (ms.some((m) => m.texte.includes("promo"))) {
      sortie = { ...sortie, nature: "publicite", action: "rien_a_faire" };
    }
    if (livraison.length) {
      const suite = c.prompt.includes("Sujet de l'actualité : SUB-");
      const dejaNe = c.prompt.includes("Sujet de l'actualité : N-");
      sortie = {
        ...sortie,
        ...(suite || dejaNe
          ? { continuite: "forte", lien: "La même palette bloquée." }
          : {
              merite_sujet: true,
              critere: "urgence",
              titre_sujet: "Palette bloquée à Narbonne",
            }),
        messages_du_sujet: livraison,
        actualite: {
          titre: "Palette bloquée à Narbonne",
          resume: "Une palette de frites est bloquée chez le transporteur.",
        },
      };
    }
    if (interpelle.length) {
      sortie = {
        ...sortie,
        action: "a_traiter",
        taches: interpelle.map((m) => tache(`Répondre au message ${m.n}`, m.n)),
      };
    }
    return {
      sortie,
      eur: lot ? 0.0004 : 0.0008,
      jetons: {
        entree: 700,
        cacheLecture: 2400,
        cacheEcriture: 0,
        sortie: 320,
        raisonnement: 90,
      },
      ms: 1500,
    };
  };
}

async function jouer(
  m: { d: Donnees; g: DonneesGroupes },
  lire: LireGroupe = fauxModele(),
  detail?: (x: DetailGroupe) => void,
) {
  const etat = construireEtat(m.d);
  const eg = construireGroupes(m.d, m.g, etat);
  const r = await jouerGroupes(m.d, eg, etat, { lire, attenteMs: 0, detail });
  return { etat, eg, r };
}
const appelsDe = (r: { lignes: { issue: string }[] }) =>
  r.lignes.filter((l): l is LigneGroupeAppel => l.issue === "appel");

describe("quand un groupe se lit", () => {
  it("les deux lectures du jour : six heures et onze heures, en temps universel", () => {
    expect(
      lecturesDuJour(
        new Date("2026-12-01T00:00:00.000Z"),
        new Date("2026-12-02T08:00:00.000Z"),
      ).map((t) => new Date(t).toISOString().slice(0, 16)),
    ).toEqual(["2026-12-01T06:00", "2026-12-01T11:00", "2026-12-02T06:00"]);
  });

  it("sans mention ni sujet, il attend le matin ou la mi-journée, et se lit en une fois, au tarif différé", async () => {
    n = 0;
    const appels: { prompt: string; lot: boolean }[] = [];
    const m = monde({
      groupes: [groupe("equipe")],
      messages: [
        dit("equipe", "2026-12-01T07:10:00.000Z", "Qui ouvre samedi ?"),
        dit("equipe", "2026-12-01T08:30:00.000Z", "Je peux ouvrir.", {
          exp: SOPHIE,
          nom: "Sophie Martin",
        }),
        dit("equipe", "2026-12-01T09:45:00.000Z", "Parfait, on fait comme ça."),
      ],
    });
    const { r } = await jouer(m, fauxModele(appels));
    // Trois salves, une seule lecture : celle de onze heures.
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatchObject({
      raison: "jour",
      lus: 3,
      issue: "appel",
      chemin: "sans-sujet",
      lot: true,
    });
    expect(new Date(r.lignes[0]!.at).toISOString()).toBe(
      "2026-12-01T11:00:00.000Z",
    );
    expect(appels).toHaveLength(1);
    expect(appels[0]!.lot).toBe(true);
    expect(nouveaux(appels[0]!.prompt).map((x) => x.n)).toEqual([1, 2, 3]);
  });

  it("une mention le fait lire aussitôt, avec tout ce qui attendait — et la tâche suit son message", async () => {
    n = 0;
    const details: DetailGroupe[] = [];
    const m = monde({
      groupes: [groupe("equipe")],
      messages: [
        dit("equipe", "2026-12-01T07:10:00.000Z", "Qui ouvre samedi ?"),
        dit(
          "equipe",
          "2026-12-01T08:30:00.000Z",
          "@vous vous validez les congés de Sophie ?",
          { mention: true },
        ),
      ],
    });
    const { r, eg } = await jouer(m, fauxModele(), (x) => details.push(x));
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatchObject({
      raison: "mention",
      lus: 2,
      taches: 1,
      tachesDansLeSujet: 0,
      lot: false,
    });
    // Une minute après le dernier message de la salve.
    expect(new Date(r.lignes[0]!.at).toISOString()).toBe(
      "2026-12-01T08:31:00.000Z",
    );
    expect(details[0]!.taches).toEqual([
      { titre: "Répondre au message 2", message: 2, dansLeSujet: false },
    ]);
    // La tâche est portée par la conversation : le groupe se lira à la salve.
    const f = [...eg.groupes.values()][0]!;
    expect(f.taches.map((t) => t.sujet)).toEqual([null]);
  });

  it("un groupe qui porte un sujet en cours se lit à la fin de chaque salve, et seuls les messages désignés y entrent", async () => {
    n = 0;
    const details: DetailGroupe[] = [];
    const m = monde({
      groupes: [groupe("equipe")],
      messages: [
        // Le matin : la palette, et le déjeuner.
        dit(
          "equipe",
          "2026-12-01T07:10:00.000Z",
          "La palette de frites est bloquée à Narbonne.",
        ),
        dit("equipe", "2026-12-01T07:10:20.000Z", "On mange où ce midi ?", {
          exp: SOPHIE,
          nom: "Sophie Martin",
        }),
        dit(
          "equipe",
          "2026-12-01T07:10:40.000Z",
          "Le transporteur dit que la palette repart demain.",
        ),
        // L'après-midi : deux salves, lues chacune à sa fin.
        dit("equipe", "2026-12-01T14:00:00.000Z", "La palette est repartie."),
        dit("equipe", "2026-12-01T16:00:00.000Z", "Bonne soirée à tous"),
      ],
    });
    const { r, etat } = await jouer(m, fauxModele(), (x) => details.push(x));
    const A = appelsDe(r);
    expect(A.map((l) => l.raison)).toEqual(["jour", "salve", "salve"]);
    // La lecture du matin ouvre le sujet, avec deux messages sur trois.
    expect(A[0]).toMatchObject({
      chemin: "nouveau",
      designes: 2,
      montres: 3,
      simule: true,
    });
    expect(details[0]!.designes).toEqual([1, 3]);
    // La salve de 14 h rejoint le sujet né le matin.
    expect(A[1]).toMatchObject({ chemin: "entre-c0", designes: 1, lot: false });
    expect(new Date(A[1]!.at).toISOString()).toBe("2026-12-01T14:01:00.000Z");
    // Celle de 16 h est lue aussi — et ne range rien.
    expect(A[2]).toMatchObject({ chemin: "sans-sujet", designes: 0 });
    const nes = [...etat.sujets.values()].filter((s) => s.simule);
    expect(nes).toHaveLength(1);
    // Le sujet porte l'auteur des messages qu'il a pris, pas celui du déjeuner.
    expect([...nes[0]!.adresses]).toEqual([KARIM]);
  });

  it("au passage, un groupe qu'un sujet portait prend son titre comme actualité de départ, et se lit à la salve", async () => {
    n = 0;
    const appels: { prompt: string; lot: boolean }[] = [];
    const m = monde({
      groupes: [groupe("equipe")],
      messages: [
        dit(
          "equipe",
          "2026-12-01T07:10:00.000Z",
          "La palette est toujours à Narbonne.",
        ),
      ],
      avant: [
        {
          conv: "equipe",
          sujet: "s-palette",
          dernier: "2026-11-30T10:00:00.000Z",
          n: 6,
        },
      ],
      sujets: [
        {
          id: "s-palette",
          compte: COMPTE,
          ref: "SUB-0101",
          titre: "Palette bloquée à Narbonne",
          resume: "Une palette de frites est bloquée chez le transporteur.",
          etat: "open",
          cree: "2026-11-28T08:00:00.000Z",
        },
      ],
    });
    const { r } = await jouer(m, fauxModele(appels));
    expect(appelsDe(r)[0]).toMatchObject({
      raison: "salve",
      chemin: "entre-c0",
      sujet: "s-palette",
      simule: false,
    });
    expect(appels[0]!.prompt).toContain("Titre : Palette bloquée à Narbonne");
    expect(appels[0]!.prompt).toContain("Sujet de l'actualité : SUB-0101");
  });

  it("des messages qui n'apportent rien ne coûtent aucun appel ; l'historique d'avant la connexion ne se lit pas", async () => {
    n = 0;
    const m = monde({
      groupes: [
        groupe("equipe"),
        groupe("ancien", { connecteLe: "2026-12-02T00:00:00.000Z" }),
        groupe("sans-date", { connecteLe: null }),
      ],
      messages: [
        dit("equipe", "2026-12-01T07:10:00.000Z", "Merci !"),
        dit("equipe", "2026-12-01T07:30:00.000Z", "👍"),
        dit("ancien", "2026-12-01T09:00:00.000Z", "La palette est bloquée."),
        dit("sans-date", "2026-12-01T09:00:00.000Z", "La palette est bloquée."),
      ],
    });
    const { r } = await jouer(m);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatchObject({ issue: "creux", lus: 2 });
    expect(r.appels).toBe(0);
    expect(r.historique).toBe(2);
  });
});

describe("le garde-fou et le silence", () => {
  it("six sujets nés des groupes au plus par lecture du jour ; au-delà les messages restent sans sujet, et une mention n'est jamais retenue", async () => {
    n = 0;
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const m = monde({
      groupes: ids.map((id) => groupe(id)),
      messages: [
        ...ids.map((id, i) =>
          dit(
            id,
            `2026-12-01T07:${String(10 + i).padStart(2, "0")}:00.000Z`,
            "La palette de frites est bloquée.",
          ),
        ),
        // Le lendemain, sur mention : le garde-fou ne joue pas.
        dit("h", "2026-12-01T15:00:00.000Z", "@vous la palette est perdue", {
          mention: true,
        }),
      ],
    });
    const { r } = await jouer(m);
    const A = appelsDe(r);
    const duJour = A.filter((l) => l.raison === "jour");
    expect(duJour).toHaveLength(8);
    expect(duJour.filter((l) => l.chemin === "nouveau")).toHaveLength(6);
    expect(duJour.filter((l) => l.garde)).toHaveLength(2);
    expect(duJour.filter((l) => l.garde).every((l) => l.sujet === null)).toBe(
      true,
    );
    // Les plus récemment actifs passent d'abord : « h » est de ceux qui ouvrent.
    const h = A.filter((l) => l.cle.endsWith("grp:h"));
    expect(h[0]).toMatchObject({ raison: "jour", chemin: "nouveau" });
    expect(h[1]).toMatchObject({ raison: "mention", garde: false, taches: 1 });
    expect(r.sujetsSimules).toHaveLength(6);
  });

  it("un groupe personnel à sa première lecture est ignoré aussitôt : la suite n'est plus importée", async () => {
    n = 0;
    const m = monde({
      groupes: [groupe("foot", { nature: null, jugeLe: null })],
      messages: [
        dit("foot", "2026-12-01T07:10:00.000Z", "Qui vient au match jeudi ?"),
        dit("foot", "2026-12-01T13:00:00.000Z", "Moi !"),
        dit("foot", "2026-12-02T09:00:00.000Z", "Le match est annulé."),
      ],
    });
    const { r, eg } = await jouer(m);
    expect(appelsDe(r)).toHaveLength(1);
    expect(appelsDe(r)[0]).toMatchObject({
      premiere: true,
      nature: "personnel",
      silence: "aussitot",
    });
    expect(r.ignores).toEqual([{ compte: COMPTE, comment: "aussitot" }]);
    expect(r.nonImportes).toBe(2);
    expect([...eg.groupes.values()][0]!.ignoree).toBe(true);
  });

  it("un groupe gardé se tait après trois lectures de suite hors du champ professionnel — jamais un groupe professionnel", async () => {
    n = 0;
    const quatre = (id: string) => [
      dit(id, "2026-12-01T05:00:00.000Z", "Grande promo sur les friteuses"),
      dit(id, "2026-12-01T09:00:00.000Z", "Encore une promo"),
      dit(id, "2026-12-02T05:00:00.000Z", "Dernière promo de l'année"),
      dit(id, "2026-12-02T09:00:00.000Z", "Promo prolongée"),
    ];
    const m = monde({
      groupes: [
        groupe("annonces", { nature: "advertising" }),
        groupe("equipe"),
      ],
      messages: [...quatre("annonces"), ...quatre("equipe")],
    });
    const { r, eg } = await jouer(m);
    const de = (id: string) =>
      appelsDe(r).filter((l) => l.cle.endsWith(`grp:${id}`));
    expect(de("annonces").map((l) => l.silence)).toEqual([null, null, "serie"]);
    expect(de("equipe").map((l) => l.silence)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(r.ignores).toEqual([{ compte: COMPTE, comment: "serie" }]);
    expect(r.nonImportes).toBe(1);
    const f = (id: string) =>
      [...eg.groupes.values()].find((x) => x.conv === id)!;
    expect(f("annonces").ignoree).toBe(true);
    expect(f("equipe").ignoree).toBe(false);
  });

  it("un modèle en panne laisse la lecture en échec, sans rien inventer ; le plafond arrête les appels", async () => {
    n = 0;
    const m = monde({
      groupes: [groupe("a"), groupe("b")],
      messages: [
        dit("a", "2026-12-01T07:00:00.000Z", "La palette est bloquée."),
        dit("b", "2026-12-01T07:05:00.000Z", "La palette est bloquée."),
      ],
    });
    const panne: LireGroupe = async () => {
      throw new Error("modèle indisponible");
    };
    const { r, etat } = await jouer(m, panne);
    expect(r.lignes.map((l) => l.issue)).toEqual(["echec", "echec"]);
    expect([...etat.sujets.values()].filter((s) => s.simule)).toEqual([]);

    const etat2 = construireEtat(m.d);
    const eg2 = construireGroupes(m.d, m.g, etat2);
    const r2 = await jouerGroupes(m.d, eg2, etat2, {
      lire: fauxModele(),
      plafondEur: 0.0001,
      parallele: 1,
    });
    expect(r2.lignes.map((l) => l.issue)).toEqual(["appel", "echec"]);
  });
});

describe("en production : quand un groupe se lit, ce qu'on en assemble, ce qu'on en écrit (M34.4)", () => {
  it("un groupe se lit sans attendre sur une mention, sinon s'il porte un sujet en cours ou une tâche ouverte", () => {
    const rien = { mentions: 0, sujetsEnCours: 0, tachesOuvertes: 0 };
    expect(raisonDeLireAussitot(rien)).toBeNull();
    expect(raisonDeLireAussitot({ ...rien, sujetsEnCours: 1 })).toBe("salve");
    expect(raisonDeLireAussitot({ ...rien, tachesOuvertes: 2 })).toBe("salve");
    // La mention prime : c'est elle que le rapport et le journal nomment.
    expect(
      raisonDeLireAussitot({
        mentions: 1,
        sujetsEnCours: 1,
        tachesOuvertes: 1,
      }),
    ).toBe("mention");
  });

  const MAINTENANT = new Date("2026-12-15T09:00:00Z");
  const sujetDuCompte = (
    id: string,
    reference: string,
    title: string,
    adresses: string[] = [],
  ) => ({
    id,
    reference,
    title,
    summary: `Résumé de ${title}.`,
    status: "open" as const,
    adresses,
    contacts: [],
    objets: [],
    dernierAt: new Date(MAINTENANT.getTime() - 86_400_000),
  });
  const chantier = sujetDuCompte("s-1", "SUB-0400", "Chantier Dupont");
  const devis = sujetDuCompte("s-2", "SUB-0401", "Devis toiture", [
    "33600000002@s.whatsapp.net",
  ]);
  const messageDe = (id: string, expediteur: string, texte: string) => ({
    id,
    sens: "incoming" as const,
    expediteur,
    nom: expediteur === KARIM ? "Karim Benali" : "Sophie Martin",
    objet: null,
    texte,
    pieces: [],
    at: MAINTENANT,
    createdAt: MAINTENANT,
    mention: false,
  });
  const evenement = () => ({
    conversation: {
      id: "c-1",
      canal: "whatsapp" as const,
      groupe: true,
      genre: "whatsapp-groupe" as const,
      ignoree: false,
      titre: "Équipe chantier",
      adresses: [],
      contacts: [],
      serie: 0,
      lectureUntil: null,
      connecteLe: new Date("2026-10-01T00:00:00Z"),
    },
    declencheur: {
      id: "m-2",
      createdAt: MAINTENANT,
      at: MAINTENANT,
      dejaLu: false,
    },
    dernierId: "m-2",
    messages: [
      messageDe("m-1", KARIM, "La dalle est coulée."),
      messageDe("m-2", SOPHIE, "Le devis de la toiture arrive demain."),
    ],
    taches: [],
    nouveauFil: false,
    sujetDuFilId: null,
  });
  const conversation = (precedents: (typeof chantier)[] = []) => ({
    id: "c-1",
    nature: null,
    ignoree: false,
    actualite: null,
    sujetActualite: null,
    precedents,
    sujetsDelies: [],
  });
  const assembler = (precedents: (typeof chantier)[] = []) =>
    assemblerLecture({
      compte: {
        dirigeant: "Sabrina Haddad",
        entreprise: null,
        messageries: ["33600000000"],
        secteurs: ["construction" as const],
        domaines: [],
        instructionsGenerales: [],
        instructionsDossiers: [],
      },
      evenement: evenement(),
      conversation: conversation(precedents),
      sujets: [chantier, devis],
      large: true,
      membres: 12,
    });

  it("l'assemblage d'un groupe : son titre et sa taille, la consigne du groupe, et l'auteur d'un message comme « même contact »", () => {
    const a = assembler();
    expect(a.ctx.contexte.system).toContain(CONSIGNE_GROUPE);
    expect(a.ctx.prompt).toContain("groupe « Équipe chantier » (12 membres)");
    expect(a.ctx.prompt).toContain("c'est ta première lecture de ce groupe");
    expect(a.ctx.messagesMontres).toBe(2);
    // Sophie écrit dans le groupe : le sujet qui la connaît est candidat.
    expect(a.candidats.map((k) => k.sujet.ref)).toEqual(["SUB-0401"]);
    expect(a.depart.actualite).toBeNull();
  });

  it("un groupe sans actualité qui porte un sujet en cours part de ce sujet (M34.5) — sans se dire « e-mail d'un fil »", () => {
    const a = assembler([chantier]);
    expect(a.sujetActu?.ref).toBe("SUB-0400");
    expect(a.depart.actualite).toMatchObject({ titre: "Chantier Dupont" });
    expect(a.ctx.prompt).toContain("SUB-0400");
    expect(a.ctx.prompt).not.toContain("Cet e-mail répond dans un fil");
    expect(a.ctx.faitFil).toBe(false);
  });

  const ecrire = (
    sortie: Partial<SortieLectureGroupe>,
    montres = ["m-3", "m-4", "m-5"],
  ) => {
    const s = { ...NEUTRE, ...sortie };
    return ecritureDeLecture({
      conversationId: "c-1",
      messageIds: ["m-1", "m-2", "m-3", "m-4", "m-5"],
      titreActualite: null,
      montres,
      sortie: s,
      decision: deciderLecture<S & { id: string }, { id: string }>({
        natureTenue: "professionnel",
        aActualite: false,
        sujetActu: null,
        listes: new Map(),
        origine: new Map(),
        tacheDe: new Map(),
        groupe: { montres: montres.length },
        sortie: s,
      }),
    });
  };

  it("l'écriture : les numéros deviennent des messages — ceux du sujet, et celui de chaque tâche", () => {
    // Cinq messages lus, les trois derniers montrés : le n° 1 est « m-3 ».
    const e = ecrire({
      merite_sujet: true,
      critere: "suivi",
      titre_sujet: "Camion de béton bloqué",
      messages_du_sujet: [1, 3],
      taches: [tache("Appeler la centrale", 3), tache("Signer le PV", 2)],
      action: "a_traiter",
    });
    expect(e.rattachement).toMatchObject({
      vers: "nouveau",
      title: "Camion de béton bloqué",
      emporteActualite: false,
    });
    expect(e.messageIds).toEqual(["m-1", "m-2", "m-3", "m-4", "m-5"]);
    expect(e.designatedMessageIds).toEqual(["m-3", "m-5"]);
    expect(e.tasks.map((t) => [t.title, t.messageId])).toEqual([
      ["Appeler la centrale", "m-5"],
      ["Signer le PV", "m-4"],
    ]);
    // Un groupe n'a pas de fiche contact.
    expect(e.contact).toBeNull();
  });

  it("l'écriture : sans sujet, rien n'est désigné ; la tâche garde son message", () => {
    const e = ecrire({
      taches: [tache("Rappeler le notaire", 2)],
      action: "a_traiter",
    });
    expect(e.rattachement).toBeNull();
    expect(e.designatedMessageIds).toEqual([]);
    expect(e.tasks.map((t) => [t.title, t.messageId])).toEqual([
      ["Rappeler le notaire", "m-4"],
    ]);
  });

  it("l'écriture, hors d'un groupe, ne désigne rien : tous les messages lus entrent", () => {
    const s = { ...NEUTRE, merite_sujet: true, critere: "suivi" as const };
    const e = ecritureDeLecture({
      conversationId: "c-1",
      messageIds: ["m-1"],
      titreActualite: "Palette bloquée",
      sortie: s,
      decision: deciderLecture<S & { id: string }, { id: string }>({
        natureTenue: "professionnel",
        aActualite: false,
        sujetActu: null,
        listes: new Map(),
        origine: new Map(),
        tacheDe: new Map(),
        sortie: s,
      }),
    });
    expect(e.designatedMessageIds).toBeNull();
    expect(e.rattachement?.vers).toBe("nouveau");
  });
});

describe("le rapport des groupes", () => {
  it("ne porte que des agrégats : aucun titre de groupe, aucun nom, aucun texte de message", async () => {
    n = 0;
    const m = monde({
      groupes: [
        groupe("equipe", { titre: "Équipe Tasty Crousty" }),
        groupe("foot", { titre: "Foot du jeudi", nature: null, jugeLe: null }),
      ],
      messages: [
        dit(
          "equipe",
          "2026-12-01T07:10:00.000Z",
          "La palette de frites est bloquée à Narbonne.",
          { sujetProd: "s-prod" },
        ),
        dit("equipe", "2026-12-01T07:10:30.000Z", "On mange où ce midi ?", {
          sujetProd: "s-prod",
        }),
        dit(
          "equipe",
          "2026-12-01T14:00:00.000Z",
          "@vous vous envoyez le BL ?",
          {
            mention: true,
          },
        ),
        dit("foot", "2026-12-01T08:00:00.000Z", "Qui vient au match ?"),
      ],
      sujets: [
        {
          id: "s-prod",
          compte: COMPTE,
          ref: "SUB-0200",
          titre: "Livraison de frites",
          resume: "",
          etat: "open",
          cree: "2026-12-01T11:00:00.000Z",
        },
      ],
    });
    const { r, eg } = await jouer(m);
    const texte = rapportDesGroupes(m.d, m.g, eg, r).join("\n");
    for (const interdit of [
      "Tasty",
      "Foot",
      "Karim",
      "palette",
      "Narbonne",
      "match",
      "moi@relvo.test",
      "Livraison de frites",
    ]) {
      expect(texte, interdit).not.toContain(interdit);
    }
    expect(texte).toContain("groupes connus : 2");
    expect(texte).toContain("sujets nés des groupes : 1");
    expect(texte).toContain("messages désignés : 1 sur 4 montrés");
    expect(texte).toContain(
      "PRODUCTION : 1 sujets ouverts depuis un groupe sur la fenêtre",
    );
    expect(texte).toContain("groupes ignorés aussitôt");
    expect(texte).toMatch(/sur mention : 1 lectures/);
  });
});
