import { describe, expect, it } from "vitest";
import {
  cleDeLaQuestion,
  compterEchangesEnAttente,
  echangesTerminesDeRelvo,
  ETAPES,
  etapeDeMigration,
  regrouperEchangesRelvo,
  resumeDeLecture,
  titreDeQuestion,
  type QuestionPourEchange,
} from "../src/index";

// Les ÉCHANGES DE RELVO (05 §11.12) : chaque chose que Relvo a à dire est un
// échange à part, regroupé par son origine ; la clé se lit sur la question
// seule, le badge compte les échanges, pas les questions.

const t0 = new Date("2026-11-01T08:00:00Z");
const plus = (min: number) => new Date(t0.getTime() + min * 60_000);

function q(
  partial: Partial<QuestionPourEchange> & { id: string; text: string },
): QuestionPourEchange {
  return {
    status: "open",
    answer: null,
    originStep: null,
    subjectId: null,
    originSubjectId: null,
    askedAt: t0,
    answeredAt: null,
    ...partial,
  };
}

describe("la clé d'un échange de Relvo", () => {
  it("se lit sur la question seule", () => {
    expect(
      cleDeLaQuestion({
        id: "a",
        originStep: ETAPES.secteurs,
        subjectId: null,
        originSubjectId: null,
      }),
    ).toBe("prise-en-main");
    expect(
      cleDeLaQuestion({
        id: "b",
        originStep: `${ETAPES.finDeLecture}/catchup-1`,
        subjectId: null,
        originSubjectId: null,
      }),
    ).toBe("lecture:catchup-1");
    expect(
      cleDeLaQuestion({
        id: "c",
        originStep: "domaine-propose/kiloutou",
        subjectId: null,
        originSubjectId: null,
      }),
    ).toBe("dossiers");
    expect(
      cleDeLaQuestion({
        id: "d",
        originStep: etapeDeMigration("canal-9"),
        subjectId: null,
        originSubjectId: null,
      }),
    ).toBe("boite:canal-9");
    expect(
      cleDeLaQuestion({
        id: "e",
        originStep: null,
        subjectId: null,
        originSubjectId: "sujet-3",
      }),
    ).toBe("sujet:sujet-3");
    expect(
      cleDeLaQuestion({
        id: "f",
        originStep: null,
        subjectId: null,
        originSubjectId: null,
      }),
    ).toBe("question:f");
  });
});

describe("regrouper les échanges de Relvo", () => {
  it("une ligne par chose à dire, dans l'ordre où on les ouvre", () => {
    const echanges = regrouperEchangesRelvo({
      questions: [
        q({
          id: "narbonne",
          text: "Narbonne est-il une franchise ?",
          originSubjectId: "sujet-1",
          subjectTitle: "Devis Kiloutou",
          askedAt: plus(1),
        }),
        q({
          id: "regle",
          text: "Une règle ?",
          originStep: ETAPES.premiereInstruction,
          askedAt: plus(2),
        }),
        q({
          id: "boite",
          text: "Une boîte ?",
          originStep: ETAPES.premiereBoite,
          askedAt: plus(3),
        }),
        q({
          id: "metier",
          text: "Votre métier ?",
          originStep: ETAPES.secteurs,
          status: "answered",
          answer: "Restauration rapide",
          answeredAt: plus(1),
        }),
        q({
          id: "kiloutou",
          text: "Un dossier Kiloutou ?",
          originStep: "domaine-propose/kiloutou",
          askedAt: plus(4),
        }),
        q({
          id: "migration",
          text: "Relier à nouveau ?",
          originStep: etapeDeMigration("canal-9"),
          askedAt: plus(5),
        }),
      ],
      lectures: [
        {
          id: "catchup-1",
          channelName: "vincent@tastycrousty.fr",
          status: "running",
          messagesImported: 41,
          subjectsOpened: 3,
          requestedAt: plus(2),
        },
      ],
      boites: { "canal-9": "contact@tastycrousty.fr" },
    });
    expect(echanges.map((e) => e.cle)).toEqual([
      "boite:canal-9",
      "prise-en-main",
      "lecture:catchup-1",
      "dossiers",
      "sujet:sujet-1",
    ]);
    const prise = echanges[1]!;
    expect(prise.titre).toBe("Prise en main");
    expect(prise.sousTitre).toBe(
      "Il reste 2 étapes · la boîte à lire en dernier",
    );
    expect(prise.ouvertes).toEqual(["regle", "boite"]);
    expect(prise.passees).toEqual(["metier"]);
    expect(echanges[0]!.titre).toBe("Votre boîte contact@tastycrousty.fr");
    expect(echanges[2]!.sousTitre).toBe(
      "En cours · 3 sujets ouverts, 41 messages lus",
    );
    expect(echanges[2]!.enCours).toBe(true);
    expect(prise.enCours).toBe(false);
    const sujet = echanges[4]!;
    // Nommé par son sujet, il dit combien de questions l'attendent.
    expect(sujet.titre).toBe("Devis Kiloutou");
    expect(sujet.sousTitre).toBe("1 question sur ce sujet");
    expect(sujet.subjectId).toBe("sujet-1");
  });

  it("une lecture vivante porte sa question de fin ; une lecture finie sans question disparaît", () => {
    const echanges = regrouperEchangesRelvo({
      questions: [
        q({
          id: "fin",
          text: "Ça ressemble ?",
          originStep: `${ETAPES.finDeLecture}/catchup-1`,
        }),
      ],
      lectures: [
        {
          id: "catchup-1",
          channelName: "boîte",
          status: "done",
          messagesImported: 10,
          subjectsOpened: 2,
          requestedAt: t0,
        },
        {
          id: "catchup-2",
          channelName: "autre",
          status: "done",
          messagesImported: 0,
          subjectsOpened: 0,
          requestedAt: t0,
        },
      ],
    });
    expect(echanges.map((e) => e.cle)).toEqual([
      "lecture:catchup-1",
      "lecture:catchup-2",
    ]);
    expect(echanges[0]!.ouvertes).toEqual(["fin"]);
    expect(echanges[0]!.enCours).toBe(false);
    // Finie, elle dit ce qu'elle attend ; sans question, ce qu'elle a compté.
    expect(echanges[0]!.sousTitre).toBe("1 question");
    expect(echanges[1]!.sousTitre).toBe(
      "Terminée · 0 sujet ouvert, 0 message lu",
    );
  });

  it("une chose finie ne se montre plus", () => {
    const echanges = regrouperEchangesRelvo({
      questions: [
        q({
          id: "metier",
          text: "Votre métier ?",
          originStep: ETAPES.secteurs,
          status: "answered",
          answer: "Food",
        }),
      ],
      lectures: [],
    });
    expect(echanges).toEqual([]);
  });

  it("le badge compte les échanges, pas les questions", () => {
    expect(
      compterEchangesEnAttente([
        {
          id: "a",
          originStep: ETAPES.secteurs,
          subjectId: null,
          originSubjectId: null,
        },
        {
          id: "b",
          originStep: ETAPES.premiereBoite,
          subjectId: null,
          originSubjectId: null,
        },
        { id: "c", originStep: null, subjectId: "s1", originSubjectId: null },
      ]),
    ).toBe(2);
  });

  it("la pastille du disque et « Relvo vous demande » comptent la même chose", () => {
    // Deux questions du script, une sur un sujet, une lecture qui tourne sans
    // rien demander, une lecture finie qui pose sa question : le portail montre
    // quatre échanges, trois attendent — et c'est ce que la pastille compte.
    const questions = [
      q({ id: "a", text: "Votre métier ?", originStep: ETAPES.secteurs }),
      q({
        id: "b",
        text: "Une première boîte ?",
        originStep: ETAPES.premiereBoite,
        askedAt: plus(1),
      }),
      q({
        id: "c",
        text: "Narbonne est-il une franchise ?",
        subjectId: "s1",
        askedAt: plus(2),
      }),
      q({
        id: "d",
        text: "Je range ces sujets ?",
        originStep: `${ETAPES.finDeLecture}/catchup-2`,
        askedAt: plus(3),
      }),
    ];
    const echanges = regrouperEchangesRelvo({
      questions,
      lectures: [
        {
          id: "catchup-1",
          channelName: "compta@atelier.fr",
          status: "running",
          messagesImported: 41,
          subjectsOpened: 3,
          requestedAt: plus(4),
        },
        {
          id: "catchup-2",
          channelName: "contact@atelier.fr",
          status: "done",
          messagesImported: 96,
          subjectsOpened: 2,
          requestedAt: t0,
        },
      ],
    });
    expect(echanges).toHaveLength(4);
    const attendent = echanges.filter((e) => e.ouvertes.length > 0);
    expect(attendent).toHaveLength(3);
    expect(compterEchangesEnAttente(questions)).toBe(attendent.length);
    // Ce où Relvo travaille sans rien attendre fait partir les ondes, pas la pastille.
    const travaille = echanges.filter((e) => e.enCours);
    expect(travaille.map((e) => e.cle)).toEqual(["lecture:catchup-1"]);
    expect(travaille[0]!.ouvertes).toEqual([]);
  });

  it("un titre se borne au dernier mot entier", () => {
    expect(titreDeQuestion("Narbonne est-il une franchise ?")).toBe(
      "Narbonne est-il une franchise ?",
    );
    expect(titreDeQuestion("a ".repeat(60).trim(), 20)).toMatch(/…$/);
  });
});

describe("terminé, un échange de Relvo rejoint l'historique", () => {
  const repondue = (id: string, min: number, extra = {}) =>
    q({
      id,
      text: `Question ${id} ?`,
      status: "answered",
      answer: "Oui",
      askedAt: plus(min),
      answeredAt: plus(min + 1),
      ...extra,
    });

  it("un échange où une question attend encore n'y est pas", () => {
    const termines = echangesTerminesDeRelvo({
      questions: [
        repondue("metier", 0, { originStep: ETAPES.secteurs }),
        q({
          id: "regle",
          text: "Une règle ?",
          originStep: ETAPES.premiereInstruction,
        }),
      ],
      lectures: [],
    });
    expect(termines).toEqual([]);
  });

  it("la prise en main répondue dit combien de réponses sont notées", () => {
    const [prise] = echangesTerminesDeRelvo({
      questions: [
        repondue("metier", 0, { originStep: ETAPES.secteurs }),
        repondue("regle", 10, { originStep: ETAPES.premiereInstruction }),
        q({
          id: "boite",
          text: "Une boîte ?",
          originStep: ETAPES.premiereBoite,
          status: "dismissed",
          askedAt: plus(20),
        }),
      ],
      lectures: [],
    });
    expect(prise!.cle).toBe("prise-en-main");
    expect(prise!.titre).toBe("Prise en main");
    expect(prise!.resume).toBe("2 réponses notées");
    expect(prise!.passees).toEqual(["metier", "regle", "boite"]);
    // sa fin : la dernière chose qui s'y est passée
    expect(prise!.finLe).toBe(plus(20).toISOString());
  });

  it("une question écartée sans réponse le dit", () => {
    const [seule] = echangesTerminesDeRelvo({
      questions: [
        q({
          id: "x",
          text: "Narbonne est-il une franchise ?",
          status: "dismissed",
        }),
      ],
      lectures: [],
    });
    expect(seule!.cle).toBe("question:x");
    expect(seule!.titre).toBe("Narbonne est-il une franchise ?");
    expect(seule!.resume).toBe("Sans réponse");
  });

  it("l'échange d'un sujet garde le nom du sujet", () => {
    const [sujet] = echangesTerminesDeRelvo({
      questions: [
        repondue("a", 0, { subjectId: "s1", subjectTitle: "Devis Kiloutou" }),
      ],
      lectures: [],
    });
    expect(sujet!.cle).toBe("sujet:s1");
    expect(sujet!.titre).toBe("Devis Kiloutou");
    expect(sujet!.subjectId).toBe("s1");
    expect(sujet!.resume).toBe("1 réponse notée");
  });

  it("une lecture finie dit ce qu'elle a compté ; une lecture qui tourne n'y est pas", () => {
    const termines = echangesTerminesDeRelvo({
      questions: [
        repondue("fin", 100, {
          originStep: `${ETAPES.finDeLecture}/catchup-1`,
        }),
      ],
      lectures: [
        {
          id: "catchup-1",
          channelName: "compta@atelier.fr",
          status: "done",
          messagesImported: 96,
          subjectsOpened: 4,
          conversationsIgnored: 12,
          requestedAt: t0,
          finishedAt: plus(60),
        },
        {
          id: "catchup-2",
          channelName: "rh@atelier.fr",
          status: "running",
          messagesImported: 10,
          subjectsOpened: 1,
          requestedAt: plus(5),
        },
      ],
    });
    expect(termines.map((e) => e.cle)).toEqual(["lecture:catchup-1"]);
    const lecture = termines[0]!;
    expect(lecture.titre).toBe("Lecture de compta@atelier.fr");
    expect(lecture.resume).toBe("4 sujets ouverts, 12 conversations ignorées");
    expect(lecture.lecture).toMatchObject({
      id: "catchup-1",
      messagesImported: 96,
      subjectsOpened: 4,
      conversationsIgnored: 12,
    });
    expect(lecture.passees).toEqual(["fin"]);
    // la réponse à sa question de fin est venue après la fin de la lecture
    expect(lecture.finLe).toBe(plus(101).toISOString());
  });

  it("une lecture finie dont la question attend reste un échange vivant", () => {
    const entree = {
      questions: [
        q({
          id: "fin",
          text: "Ça ressemble ?",
          originStep: `${ETAPES.finDeLecture}/catchup-1`,
        }),
      ],
      lectures: [
        {
          id: "catchup-1",
          channelName: "boîte",
          status: "done",
          messagesImported: 10,
          subjectsOpened: 2,
          requestedAt: t0,
          finishedAt: plus(30),
        },
      ],
    };
    expect(echangesTerminesDeRelvo(entree)).toEqual([]);
    expect(regrouperEchangesRelvo(entree).map((e) => e.cle)).toEqual([
      "lecture:catchup-1",
    ]);
  });

  it("le résumé d'une lecture s'accorde, et dit quand il n'y avait rien", () => {
    expect(
      resumeDeLecture({ subjectsOpened: 1, conversationsIgnored: 1 }),
    ).toBe("1 sujet ouvert, 1 conversation ignorée");
    expect(
      resumeDeLecture({ subjectsOpened: 0, conversationsIgnored: 3 }),
    ).toBe("3 conversations ignorées");
    expect(
      resumeDeLecture({ subjectsOpened: 0, conversationsIgnored: 0 }),
    ).toBe("Rien à ouvrir");
  });

  it("les plus récents d'abord", () => {
    const termines = echangesTerminesDeRelvo({
      questions: [
        repondue("vieux", 0),
        repondue("recent", 500),
        repondue("milieu", 100, { originStep: ETAPES.secteurs }),
      ],
      lectures: [],
    });
    expect(termines.map((e) => e.cle)).toEqual([
      "question:recent",
      "prise-en-main",
      "question:vieux",
    ]);
  });
});
