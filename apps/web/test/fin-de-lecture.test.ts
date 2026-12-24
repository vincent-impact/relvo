import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCUEIL,
  chiffresDeLaFin,
  finDeLaLecture,
  MOTS_DE_LA_FIN as MOTS,
  periodeLue,
  relierUneAutreBoite,
} from "@/lib/fin-de-lecture";

// LA FIN D'UNE LECTURE (M46.6, planches `B-Email-Fin`, `B-Email-Vide`) : ce
// que l'annonce dit — de quoi faire, ou rien —, puis ce qui la branche : la
// page d'un échange la montre à la place du fil, l'afficher la clôt, le
// pipeline la pose à la clôture d'une lecture.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const LUE = {
  nom: "contact@exemple.fr",
  messagesImported: 212,
  semaines: 2,
  taches: 9,
  subjectsOpened: 5,
  conversationsIgnored: 31,
};

describe("ce que l'annonce dit", () => {
  it("de quoi faire : « Voici ce que vous avez à faire », ce qui a été lu, trois chiffres — les tâches d'abord", () => {
    expect(finDeLaLecture(LUE)).toEqual({
      vide: false,
      titre: "C’est lu. Voici ce que vous avez à faire.",
      texte:
        "212 messages sur contact@exemple.fr, les deux dernières semaines.",
    });
    expect(chiffresDeLaFin(LUE)).toEqual([
      { n: 9, un: "tâche", des: "tâches" },
      { n: 5, un: "sujet ouvert", des: "sujets ouverts" },
      { n: 31, un: "ignorée", des: "ignorées" },
    ]);
    expect(MOTS.premieres).toBe("À faire en premier");
    expect(MOTS.taches).toBe("Voir mes tâches");
    // L'accueil est la page des tâches.
    expect(ACCUEIL).toBe("/");
  });

  it("rien à faire : « Rien ne vous attend », et pourquoi", () => {
    expect(finDeLaLecture({ ...LUE, messagesImported: 38, taches: 0 })).toEqual(
      {
        vide: true,
        titre: "C’est lu. Rien ne vous attend.",
        texte:
          "38 messages sur contact@exemple.fr, les deux dernières semaines : aucun ne vous demande quelque chose.",
      },
    );
    expect(
      finDeLaLecture({ ...LUE, messagesImported: 1, taches: 0 }).texte,
    ).toBe(
      "1 message sur contact@exemple.fr, les deux dernières semaines : il ne vous demande rien.",
    );
    expect(
      finDeLaLecture({ ...LUE, messagesImported: 0, taches: 0 }).texte,
    ).toBe(
      "Aucun message sur contact@exemple.fr, les deux dernières semaines.",
    );
    expect(MOTS.plusLoin).toEqual({
      mot: "Lire deux semaines de plus",
      dire: "Les deux semaines d’avant",
    });
    expect(MOTS.autreBoite.dire).toBe(
      "Une boîte par activité, si vous en avez plusieurs",
    );
    expect(MOTS.accueil).toBe("Aller à l’accueil");
  });

  it("la période suit ce que la lecture a couvert", () => {
    expect(periodeLue(2)).toBe("les deux dernières semaines");
    expect(periodeLue(4)).toBe("les quatre dernières semaines");
    expect(periodeLue(1)).toBe("la dernière semaine");
    expect(periodeLue(12)).toBe("les 12 dernières semaines");
    expect(finDeLaLecture({ ...LUE, semaines: 4 }).texte).toBe(
      "212 messages sur contact@exemple.fr, les quatre dernières semaines.",
    );
  });

  it("« Relier une autre boîte » lance le parcours pour une boîte neuve, et ramène d'où l'on vient", () => {
    expect(relierUneAutreBoite("/relvo")).toBe(
      "/parcours/boite?retour=%2Frelvo&nouvelle=1",
    );
    expect(relierUneAutreBoite("/")).toBe(
      "/parcours/boite?retour=%2F&nouvelle=1",
    );
  });
});

describe("ce qui la branche", () => {
  it("la lecture finie, la page de son échange montre l'annonce — pas le fil, pas de saisie", () => {
    const page = lire("src/app/(shell)/relvo/echanges/[cle]/page.tsx");
    // D'après la clé de l'échange, qu'il attende encore ou non : rouverte
    // depuis l'historique, une lecture finie montre le même écran.
    expect(page).toMatch(/await bilanDeLecture\(db, lectureDeLaCle\)/);
    expect(page).toMatch(/if \(bilan\?\.finie\) \{/);
    expect(page).toMatch(/<FinDeLecture/);
    // L'annonce n'a pas encore été vue : c'est l'écran qui le dira.
    expect(page).toMatch(
      /aVoir=\{\(echange\?\.ouvertes\.length \?\? 0\) > 0\}/,
    );
    const ecran = lire("src/components/relvo-chat/fin-de-lecture.tsx");
    expect(ecran).not.toMatch(/SaisieRelvo|QuestionsRelvoVue/);
    // Les tâches sont celles de partout, les chiffres ceux de la carte.
    expect(ecran).toMatch(/<TaskItem key=\{t\.id\} task=\{t\} flat \/>/);
    expect(ecran).toMatch(/<Chiffre key=\{c\.des\} \{\.\.\.c\} \/>/);
    // « Lire deux semaines de plus » ne s'offre que s'il reste du courrier.
    expect(ecran).toMatch(/\{plusLoin \? \(/);
  });

  it("elle montre ce que montre le dernier écran du parcours : les sujets ouverts et ce que la lecture propose, lus une fois", () => {
    const page = lire("src/app/(shell)/relvo/echanges/[cle]/page.tsx");
    const parcours = lire("src/server/parcours-boite.ts");
    for (const source of [page, parcours]) {
      expect(source).toMatch(/ceQueLaLectureADonne\(db, rattrapage\)/);
    }
    // Ce qu'elle propose se lit du domaine, qui ne rend rien avant la fin.
    expect(lire("src/server/lecture-donnee.ts")).toMatch(
      /propositionsDeLecture\(db, lecture\.id\)/,
    );
    const ecran = lire("src/components/relvo-chat/fin-de-lecture.tsx");
    const dernier = lire("src/components/parcours/boite-lecture.tsx");
    // Le même composant sur les deux écrans.
    for (const source of [ecran, dernier]) {
      expect(source).toMatch(/<PropositionsDeLecture/);
    }
    expect(ecran).toMatch(/<SubjectRow key=\{s\.id\} data=\{s\} \/>/);
    expect(MOTS.sujets).toBe("Les sujets que j’ai ouverts");
    // Sans tâche, mais avec des sujets ou des propositions : elle n'est pas vide.
    expect(finDeLaLecture({ ...LUE, taches: 0, autre: true })).toEqual({
      vide: false,
      titre: "C’est lu. Voici ce que j’en ai tiré.",
      texte:
        "212 messages sur contact@exemple.fr, les deux dernières semaines.",
    });
  });

  it("UNE LECTURE FINIE NE RESTE PAS À L'ÉCRAN D'ELLE-MÊME : c'est son annonce qui l'y tient, et la voir l'éteint", () => {
    const echanges = lire("src/server/echanges-relvo.ts");
    // Plus de délai pendant lequel elle resterait quoi qu'on fasse.
    expect(echanges).not.toMatch(/LECTURE_FINIE_MS|finishedAt: \{ gte/);
    expect(echanges).toMatch(
      /\{ status: \{ in: \["pending", "running"\] \} \},\s+\{ id: \{ in: lecturesAnnoncees\(questions\) \} \},/,
    );
  });

  it("l'afficher la clôt — un effet, jamais le rendu du serveur, qu'une adresse préchargée déclencherait", () => {
    const ecran = lire("src/components/relvo-chat/fin-de-lecture.tsx");
    expect(ecran).toMatch(
      /useEffect\(\(\) => \{\s+if \(aVoir\) void voirLaFinDeLectureAction\(lectureId\);/,
    );
    const page = lire("src/app/(shell)/relvo/echanges/[cle]/page.tsx");
    expect(page).not.toMatch(/voirLAnnonceDeLecture/);
    const actions = lire("src/server/actions/relvo.ts");
    expect(actions).toMatch(/voirLAnnonceDeLecture\(db, lectureId, CHAT\)/);
    // Le badge ne se recalcule que si une annonce a été close.
    expect(actions).toMatch(/if \(result\.ok && result\.data > 0\) \{/);
  });

  it("« deux semaines de plus » demande la lecture par le domaine, la lance, et mène à son échange", () => {
    const actions = lire("src/server/actions/relvo.ts");
    expect(actions).toMatch(/await lireDeuxSemainesDePlus\(db, lectureId\)/);
    expect(actions).toMatch(/await lancerTranche\(result\.data\.id\)/);
    expect(actions).toMatch(/cle: `lecture:\$\{lecture\.id\}`/);
    const ecran = lire("src/components/relvo-chat/fin-de-lecture.tsx");
    expect(ecran).toMatch(
      /router\.push\(urlEchangeRelvo\(r\.data\.cle, backHref\)\)/,
    );
    // Ce n'est plus la réponse à une question.
    expect(actions).not.toMatch(/lecture-etendue/);
    expect(lire("src/components/relvo-chat/questions-relvo.tsx")).not.toMatch(
      /lecture-etendue/,
    );
  });

  it("le pipeline pose l'annonce quand une lecture se clôt pour de bon, et la pousse", () => {
    const pipeline = lire("src/server/ia/pipeline/rattrapage.ts");
    expect(pipeline).toMatch(/await poserFinDeLecture\(db, due\.id\)/);
    expect(pipeline.split("await finDeLecture();")).toHaveLength(4);
    expect(pipeline).toMatch(/echange: cleDeLaQuestion\(q\)/);
  });
});
