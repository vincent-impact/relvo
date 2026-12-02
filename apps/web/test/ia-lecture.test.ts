import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  contexteDuCas,
  jeuSchema,
  jugerLeCas,
} from "../scripts/evaluation/lecture/cas";
import {
  CANDIDATS_MAX,
  CONSIGNES_LECTURE,
  contexteLecture,
  deciderLecture,
  estCreux,
  identifiantsDeTaches,
  proposerCandidats,
  referenceDans,
  type SortieLecture,
  type SujetCandidat,
} from "../src/server/ia/lecture";

// LA LECTURE EN CINQ QUESTIONS (M31), sans base ni modèle : ce qui ne coûte
// aucun appel, la proposition des candidats, le contexte de l'appel, et la
// DÉCISION — tenue par les six cas écrits du jeu et par quelques cas limites.

const jeu = jeuSchema.parse(
  JSON.parse(
    readFileSync(
      resolve(
        import.meta.dirname,
        "../scripts/evaluation/jeu/lecture/cas.json",
      ),
      "utf8",
    ),
  ),
);

/** Une sortie neutre — rien ne continue, rien ne se relie, rien ne s'ouvre —, que chaque test précise. */
function sortie(s: Partial<SortieLecture> = {}): SortieLecture {
  return {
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
    taches: [],
    action: "a_considerer",
    taches_reglees: [],
    taches_sans_objet: [],
    sujet_regle: false,
    nature: "professionnel",
    actualite: null,
    resume_sujet: null,
    ...s,
  };
}

type S = { ref: string; etat: "open" | "validated" };
const palette: S = { ref: "SUB-0102", etat: "open" };
const sauce: S = { ref: "SUB-0101", etat: "open" };

function decider(args: {
  sortie: SortieLecture;
  sujetActu?: S | null;
  aActualite?: boolean;
  nature?: "professionnel" | "personnel" | "indesirable" | "publicite" | null;
  precedents?: S[];
  fil?: S[];
  candidats?: S[];
  taches?: string[];
}) {
  const sujetActu = args.sujetActu ?? null;
  const listes = new Map<string, S>();
  const origine = new Map<string, "precedent" | "fil" | "liaison">();
  if (sujetActu) listes.set(sujetActu.ref, sujetActu);
  for (const [liste, o] of [
    [args.precedents ?? [], "precedent"],
    [args.fil ?? [], "fil"],
    [args.candidats ?? [], "liaison"],
  ] as const) {
    for (const s of liste) {
      listes.set(s.ref, s);
      origine.set(s.ref, o);
    }
  }
  return deciderLecture<S, string>({
    natureTenue: args.nature === undefined ? "professionnel" : args.nature,
    aActualite: args.aActualite ?? sujetActu !== null,
    sujetActu,
    listes,
    origine,
    tacheDe: new Map((args.taches ?? []).map((t, i) => [`T${i + 1}`, t])),
    sortie: args.sortie,
  });
}

describe("le jeu de cas écrits", () => {
  it("porte les six cas de l'étude", () => {
    expect(jeu.cas.map((c) => c.id)).toEqual([
      "palette",
      "depannage",
      "rib",
      "facture",
      "attestation",
      "transporteur",
    ]);
  });

  it.each(jeu.cas.map((c) => [c.id, c] as const))(
    "%s : la réponse type mène à la décision attendue",
    (_id, cas) => {
      const v = jugerLeCas(jeu, cas, cas.reponse);
      expect(v.ecarts).toEqual([]);
      expect(v.juste).toBe(true);
    },
  );

  it("une réponse qui se trompe est dite fausse, et dit en quoi", () => {
    const rib = jeu.cas.find((c) => c.id === "rib")!;
    // Le modèle ouvrirait un sujet pour une simple demande de RIB.
    const v = jugerLeCas(jeu, rib, {
      ...rib.reponse,
      merite_sujet: true,
      critere: "suivi",
      titre_sujet: "RIB à jour",
    });
    expect(v.juste).toBe(false);
    expect(v.ecarts[0]).toContain("chemin « nouveau »");
  });

  it("le contexte d'un cas montre ce que la lecture doit lire, dans l'ordre de l'appel", () => {
    const depannage = jeu.cas.find((c) => c.id === "depannage")!;
    const { prompt, tacheDe, origine } = contexteDuCas(jeu, depannage);
    const ordre = [
      "# Le compte",
      "# La conversation",
      "# Son actualité",
      "# Sujets précédents de la conversation",
      "# Tâches ouvertes de la conversation",
      "# Nouveaux messages",
    ].map((titre) => prompt.indexOf(titre));
    expect(ordre.every((i) => i >= 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
    expect(prompt).toContain("Sujet de l'actualité : SUB-0102");
    expect(prompt).toContain("- T1 · Envoyer le BL signé à Karim");
    expect(tacheDe.get("T1")?.titre).toBe("Envoyer le BL signé à Karim");
    expect(origine.get("SUB-0101")).toBe("precedent");
    // Sans candidat ni fait, ces sections ne sont pas écrites.
    expect(prompt).not.toContain("candidats à la liaison");
    expect(prompt).not.toContain("# Faits établis");
  });
});

describe("la décision", () => {
  it("la continuité forte fait entrer dans le sujet de l'actualité, et garde le lien cité", () => {
    const d = decider({
      sujetActu: palette,
      sortie: sortie({ continuite: "forte", lien: "Le BL de la palette." }),
    });
    expect(d.chemin).toBe("entre-c0");
    expect(d.sujet).toBe(palette);
    expect(d.preuve).toBe("Le BL de la palette.");
  });

  it("sans actualité, une continuité « forte » ne compte pas", () => {
    const d = decider({
      aActualite: false,
      sortie: sortie({ continuite: "forte", lien: "…" }),
    });
    expect(d.forte).toBe(false);
    expect(d.chemin).toBe("sans-sujet");
  });

  it("chaque question n'est écoutée que si la précédente a échoué", () => {
    // Forte sur l'actualité ET un précédent désigné ET une liaison forte : la continuité l'emporte.
    const tout = sortie({
      continuite: "forte",
      lien: "…",
      precedent: "SUB-0101",
      preuve_precedent: "…",
      liaison_sujet: "SUB-0300",
      liaison_force: "fort",
      liaison_commun: "…",
      merite_sujet: true,
      critere: "suivi",
    });
    const ailleurs: S = { ref: "SUB-0300", etat: "open" };
    expect(
      decider({
        sujetActu: palette,
        precedents: [sauce],
        candidats: [ailleurs],
        sortie: tout,
      }).chemin,
    ).toBe("entre-c0");
    // Sans continuité forte : le précédent passe avant la liaison.
    expect(
      decider({
        sujetActu: palette,
        precedents: [sauce],
        candidats: [ailleurs],
        sortie: { ...tout, continuite: "faible" },
      }).chemin,
    ).toBe("entre-precedent");
    // Sans précédent : la liaison passe avant l'ouverture.
    expect(
      decider({
        sujetActu: palette,
        candidats: [ailleurs],
        sortie: { ...tout, continuite: "nulle", precedent: null },
      }).chemin,
    ).toBe("entre-liaison");
  });

  it("un précédent sans preuve, ou qui n'a pas été montré comme tel, ne rattache pas", () => {
    expect(
      decider({
        precedents: [sauce],
        aActualite: true,
        sortie: sortie({ precedent: "SUB-0101", preuve_precedent: null }),
      }).chemin,
    ).toBe("sans-sujet");
    // Un candidat de la liaison cité comme « précédent » n'entre pas par là.
    expect(
      decider({
        candidats: [sauce],
        aActualite: true,
        sortie: sortie({ precedent: "SUB-0101", preuve_precedent: "…" }),
      }).chemin,
    ).toBe("sans-sujet");
    // Une référence qui n'a jamais été montrée n'existe pas.
    expect(
      decider({
        aActualite: true,
        sortie: sortie({ precedent: "SUB-9999", preuve_precedent: "…" }),
      }).chemin,
    ).toBe("sans-sujet");
  });

  it("le sujet du fil d'e-mails se rejoint par son propre chemin", () => {
    const d = decider({
      fil: [sauce],
      aActualite: true,
      sortie: sortie({ precedent: "SUB-0101", preuve_precedent: "Même fil." }),
    });
    expect(d.chemin).toBe("entre-fil");
  });

  it("un lien fort sans chose commune nommée ne rattache pas ; un lien faible marque « proche de »", () => {
    const sansNom = decider({
      candidats: [palette],
      sortie: sortie({
        liaison_sujet: "SUB-0102",
        liaison_force: "fort",
        liaison_commun: null,
      }),
    });
    expect(sansNom.chemin).toBe("sans-sujet");
    const faible = decider({
      candidats: [palette],
      sortie: sortie({
        liaison_sujet: "SUB-0102",
        liaison_force: "faible",
        merite_sujet: true,
        critere: "suivi",
        titre_sujet: "Autre palette",
      }),
    });
    expect(faible.chemin).toBe("nouveau-proche");
    expect(faible.sujet).toBeNull();
    expect(faible.ouvre?.procheDe).toBe(palette);
  });

  it("un sujet né d'une actualité sans sujet emporte ses messages", () => {
    const d = decider({
      aActualite: true,
      sujetActu: null,
      sortie: sortie({
        continuite: "forte",
        lien: "…",
        merite_sujet: true,
        critere: "engagement",
      }),
    });
    expect(d.chemin).toBe("nouveau-actualite");
    expect(d.emporteActualite).toBe(true);
  });

  it("une conversation personnelle ou indésirable n'ouvre ni ne rejoint aucun sujet, et ne crée aucune tâche", () => {
    for (const nature of ["personnel", "indesirable"] as const) {
      const d = decider({
        nature,
        sujetActu: palette,
        candidats: [sauce],
        sortie: sortie({
          continuite: "forte",
          lien: "…",
          liaison_sujet: "SUB-0101",
          liaison_force: "fort",
          liaison_commun: "…",
          merite_sujet: true,
          critere: "suivi",
          taches: [{ titre: "Rappeler", date: null }],
        }),
      });
      expect(d.chemin).toBe("sans-sujet");
      expect(d.taches).toEqual([]);
      expect(d.nature).toBe(nature);
    }
  });

  it("la nature tenue l'emporte sur celle que le modèle rend ; sans nature tenue, c'est la sienne", () => {
    const s = sortie({ nature: "publicite" });
    expect(decider({ sortie: s }).nature).toBe("professionnel");
    expect(decider({ nature: null, sortie: s }).nature).toBe("publicite");
  });

  it("un message creux ne crée rien, et n'entre que s'il prolonge une actualité portée par un sujet", () => {
    const creux = sortie({
      creux: true,
      continuite: "forte",
      lien: "…",
      merite_sujet: true,
      critere: "suivi",
      taches: [{ titre: "Répondre", date: null }],
    });
    const avec = decider({ sujetActu: palette, sortie: creux });
    expect(avec.chemin).toBe("entre-c0");
    expect(avec.taches).toEqual([]);
    const sans = decider({ aActualite: true, sujetActu: null, sortie: creux });
    expect(sans.chemin).toBe("sans-sujet");
    expect(sans.merite).toBe(false);
  });

  it("la résolution ne retient que les tâches montrées, et jamais la même deux fois", () => {
    const d = decider({
      taches: ["Envoyer le BL", "Rappeler Karim"],
      sortie: sortie({
        taches_reglees: ["T1", "T1 (envoyé)", "T9"],
        taches_sans_objet: ["T1", "T2"],
      }),
    });
    expect(d.reglees).toEqual(["Envoyer le BL"]);
    expect(d.sansObjet).toEqual(["Rappeler Karim"]);
  });

  it("un sujet validé se rouvre quand une tâche y naît, pas autrement", () => {
    const valide: S = { ref: "SUB-0050", etat: "validated" };
    const entre = sortie({ continuite: "forte", lien: "…" });
    expect(decider({ sujetActu: valide, sortie: entre }).rouvre).toBe(false);
    expect(
      decider({
        sujetActu: valide,
        sortie: { ...entre, taches: [{ titre: "Répondre", date: null }] },
      }).rouvre,
    ).toBe(true);
  });

  it("un « rien à faire » de bruit, sans sujet ni tâche, allonge la série d'ignorance", () => {
    const rien = sortie({ action: "rien_a_faire" });
    expect(decider({ nature: "publicite", sortie: rien }).rienASur).toBe(true);
    expect(decider({ nature: "professionnel", sortie: rien }).rienASur).toBe(
      false,
    );
    expect(
      decider({
        nature: "publicite",
        sortie: { ...rien, action: "a_considerer" },
      }).rienASur,
    ).toBe(false);
  });

  it("lit une référence et des identifiants de tâche dans ce que le modèle écrit", () => {
    expect(referenceDans("SUB-0102 · Palette bloquée")).toBe("SUB-0102");
    expect(referenceDans("le sujet N-0007")).toBe("N-0007");
    expect(referenceDans("aucun")).toBeNull();
    expect(identifiantsDeTaches(["T2", "t3", "T2 réglée", "tâche 4"])).toEqual([
      "T2",
    ]);
  });
});

describe("ce qui ne coûte aucun appel : le message creux", () => {
  it("tient pour creux une formule brève, des émojis, un message vide sans pièce", () => {
    for (const texte of [
      "Merci !",
      "ok",
      "D'accord",
      "👍",
      "à demain",
      "",
      "  ",
    ]) {
      expect(estCreux({ texte, pieces: 0 }), texte).toBe(true);
    }
  });

  it("ne tient pas pour creux une pièce sans texte, une question, un message long", () => {
    expect(estCreux({ texte: "", pieces: 1 })).toBe(false);
    expect(estCreux({ texte: "Vous avez le BL ?", pieces: 0 })).toBe(false);
    expect(
      estCreux({
        texte:
          "Merci beaucoup pour votre retour, je regarde et je reviens vers vous",
        pieces: 0,
      }),
    ).toBe(false);
  });
});

describe("la liaison, premier temps : les candidats", () => {
  const JOUR = 86_400_000;
  const maintenant = Date.parse("2026-12-02T08:30:00.000Z");
  const sujet = (
    titre: string,
    o: Partial<SujetCandidat> & { ilYA?: number } = {},
  ): SujetCandidat => ({
    titre,
    adresses: o.adresses ?? new Set(),
    contacts: o.contacts ?? new Set(),
    objets: o.objets ?? new Set(),
    at: maintenant - (o.ilYA ?? 1) * JOUR,
  });
  const proposer = (
    sujets: SujetCandidat[],
    o: { large?: boolean; objets?: string[]; adresses?: string[] } = {},
  ) =>
    proposerCandidats({
      adresses: o.adresses ?? ["quai@transports-occitans.exemple.fr"],
      contacts: [],
      objets: o.objets ?? ["BL manquant, palette Narbonne"],
      at: maintenant,
      sujets,
      exclus: new Set<SujetCandidat>(),
      large: o.large ?? true,
    });

  it("le fil du transporteur : l'objet proche fait monter le sujet de la palette", () => {
    const palette = sujet("Palette bloquée à Narbonne");
    const autre = sujet("Recrutement d'un cuisinier");
    const trouves = proposer([autre, palette]);
    expect(trouves.map((c) => c.sujet)).toEqual([palette]);
    expect(trouves[0]!.indices).toEqual(["objet proche", "actif hier"]);
  });

  it("le même contact monte toujours, même sans objet proche et même après trente jours", () => {
    const vieux = sujet("Contrat annuel", {
      adresses: new Set(["quai@transports-occitans.exemple.fr"]),
      ilYA: 90,
    });
    const trouves = proposer([vieux], { large: false });
    expect(trouves).toHaveLength(1);
    expect(trouves[0]!.indices[0]).toBe("même contact");
  });

  it("hors du même contact : rien quand la conversation a une actualité, rien passé trente jours", () => {
    const palette = sujet("Palette bloquée à Narbonne");
    expect(proposer([palette], { large: false })).toEqual([]);
    const ancienne = sujet("Palette bloquée à Narbonne", { ilYA: 31 });
    expect(proposer([ancienne])).toEqual([]);
  });

  it("la même société rapproche, pas une messagerie grand public", () => {
    const societe = sujet("Tarifs 2027", {
      adresses: new Set(["commercial@transports-occitans.exemple.fr"]),
    });
    expect(proposer([societe], { objets: [] })[0]?.indices).toContain(
      "même société",
    );
    const gmail = sujet("Tarifs 2027", { adresses: new Set(["a@gmail.com"]) });
    expect(
      proposer([gmail], { objets: [], adresses: ["b@gmail.com"] }),
    ).toEqual([]);
  });

  it("un mot commun trop banal ne rapproche pas, et les candidats sont plafonnés", () => {
    const banal = sujet("Demande d'informations");
    expect(proposer([banal], { objets: ["Demande de devis"] })).toEqual([]);
    const beaucoup = Array.from({ length: 12 }, (_, i) =>
      sujet(`Palette Narbonne ${i}`, { ilYA: i }),
    );
    expect(proposer(beaucoup)).toHaveLength(CANDIDATS_MAX);
  });
});

describe("le contexte de l'appel", () => {
  it("dit qu'il n'y a pas d'actualité, et donne le fait du fil quand il existe", () => {
    const fil = {
      ref: "SUB-0200",
      titre: "Devis Montréal",
      resume: "",
      etat: "open" as const,
    };
    const c = contexteLecture({
      blocCompte: "# Le compte",
      conversation: {
        genre: "email-fil",
        nom: "a@x.fr, b@y.fr",
        objet: "Devis Montréal",
        participants: 2,
        nature: null,
      },
      actualite: null,
      sujetActu: null,
      precedents: [],
      sujetDuFil: fil,
      candidats: [],
      taches: [],
      messages: [
        {
          sens: "outgoing",
          nom: null,
          objet: "Re: Devis Montréal",
          texte: "",
          pieces: 1,
          at: "2026-12-01T10:00:00.000Z",
        },
      ],
      at: Date.parse("2026-12-01T10:00:00.000Z"),
    });
    expect(c.prompt).toContain(
      "Aucune : cette conversation n'a pas encore d'actualité.",
    );
    expect(c.prompt).toContain(
      "fil à plusieurs « Devis Montréal » (2 participants)",
    );
    expect(c.prompt).toContain("Nature tenue : inconnue.");
    expect(c.prompt).toContain(
      "Cet e-mail répond dans un fil dont les messages précédents sont dans le sujet SUB-0200.",
    );
    expect(c.prompt).toContain(
      "[envoyé par le dirigeant, le 2026-12-01 10:00]",
    );
    expect(c.prompt).toContain("(pièce jointe sans texte)");
    expect(c.origine.get("SUB-0200")).toBe("fil");
    expect(c.faitFil).toBe(true);
  });
});

describe("les consignes", () => {
  it("portent les cinq questions et la mémoire", () => {
    for (const titre of [
      "QUESTION 1 — CONTINUITÉ",
      "QUESTION 2 — LIAISON",
      "QUESTION 3 — OUVERTURE",
      "QUESTION 4 — ACTION",
      "QUESTION 5 — RÉSOLUTION",
      "MÉMOIRE",
    ]) {
      expect(CONSIGNES_LECTURE).toContain(titre);
    }
  });

  it("annoncent au modèle les bornes de l'actualité que le domaine tient", () => {
    // Les bornes vivent dans le domaine (`fiche-conversation.ts`) ; les
    // consignes les répètent au modèle. Lues dans le source : importer une
    // valeur de `@relvo/db` ici instancierait le client de base (PITFALLS #73).
    const domaine = readFileSync(
      resolve(
        import.meta.dirname,
        "../../../packages/db/src/domain/fiche-conversation.ts",
      ),
      "utf8",
    );
    const borne = (nom: string) =>
      Number(new RegExp(`${nom} = (\\d+);`).exec(domaine)?.[1]);
    const titre = borne("ACTUALITE_TITLE_MAX");
    const resume = borne("ACTUALITE_SUMMARY_MAX");
    expect(titre).toBeGreaterThan(0);
    expect(resume).toBeGreaterThan(0);
    expect(CONSIGNES_LECTURE).toContain(`titre (${titre} caractères au plus)`);
    expect(CONSIGNES_LECTURE).toContain(`resume (${resume} caractères au plus`);
  });
});
