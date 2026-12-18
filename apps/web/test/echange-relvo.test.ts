import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EchangeEntete } from "@/components/relvo-chat/echange-entete";
import {
  introDeLecture,
  LectureDeRelvo,
  LectureVivante,
} from "@/components/relvo-chat/lecture-vivante";
import {
  QuestionAChoix,
  QuestionACocher,
} from "@/components/relvo-chat/question-de-relvo";
import { BlocDAction } from "@/components/relvo-chat/tour";
import type { CarteVivanteData } from "@/components/shared/carte-vivante";
import {
  etatDeLEchange,
  motDeCreation,
  motDeLecture,
  motDuRetour,
} from "@/lib/echange-relvo";

// UN ÉCHANGE DE RELVO (M43.2, planches `R-Echange`, `R-Echange-Fin`,
// `R-Lecture`) — à part et nommé : où il en est sous son nom, sa question en
// formulaire, son terme, et la lecture d'une boîte en carte vivante.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const LECTURE = {
  nature: "lecture",
  sousTitre: "2 questions",
  enCours: false,
  ouvertes: 1,
  passees: 1,
  rang: 0,
};

describe("un échange de Relvo — où il en est, sous son nom", () => {
  it("dit quelle question, sur combien", () => {
    expect(etatDeLEchange(LECTURE)).toBe("Question 2 sur 2");
    expect(
      etatDeLEchange({ ...LECTURE, ouvertes: 3, passees: 0, rang: 0 }),
    ).toBe("Question 1 sur 3");
    // « Plus tard » fait passer à la suivante : le rang suit ce qui est à l'écran
    expect(
      etatDeLEchange({ ...LECTURE, ouvertes: 3, passees: 0, rang: 1 }),
    ).toBe("Question 2 sur 3");
  });

  it("une seule question ne se numérote pas", () => {
    expect(
      etatDeLEchange({ ...LECTURE, ouvertes: 1, passees: 0, rang: 0 }),
    ).toBe("Une question");
  });

  it("Relvo y travaille, c'est remis à plus tard, ou c'est terminé", () => {
    expect(
      etatDeLEchange({
        ...LECTURE,
        enCours: true,
        ouvertes: 0,
        passees: 0,
        rang: null,
      }),
    ).toBe("En cours");
    expect(etatDeLEchange({ ...LECTURE, rang: null })).toBe(
      "Remis à plus tard",
    );
    expect(
      etatDeLEchange({ ...LECTURE, ouvertes: 0, passees: 2, rang: null }),
    ).toBe("Terminé");
    expect(etatDeLEchange(null)).toBe("Terminé");
  });

  it("la prise en main dit elle-même ce qu'il lui reste", () => {
    expect(
      etatDeLEchange({
        nature: "prise-en-main",
        sousTitre: "Il reste 2 étapes · la boîte à lire en dernier",
        enCours: false,
        ouvertes: 2,
        passees: 1,
        rang: 0,
      }),
    ).toBe("Il reste 2 étapes · la boîte à lire en dernier");
  });

  it("son en-tête : la flèche, son nom, où on en est", () => {
    const html = renderToStaticMarkup(
      createElement(EchangeEntete, {
        retour: "/relvo",
        titre: "Lecture de rh@",
        etat: "Question 2 sur 2",
      }),
    );
    expect(html).toContain('aria-label="Retour"');
    expect(html).toContain('href="/relvo"');
    expect(html).toContain("<h1");
    expect(html).toContain("Lecture de rh@");
    expect(html).toContain("Question 2 sur 2");
  });
});

describe("un échange de Relvo — sa question en formulaire", () => {
  it("on en choisit une : des réponses complètes, puis ce qui n'engage rien en liens", () => {
    const html = renderToStaticMarkup(
      createElement(QuestionAChoix, {
        question:
          "Chloé Martin vous écrit depuis deux adresses. Est-ce la même personne ?",
        about: "Chloé Martin",
        options: [
          { key: "oui", label: "Oui, la même", hint: "Je réunis ses messages" },
          { key: "non", label: "Non, deux personnes" },
          { key: "autre", label: "Je vous l’écris", secondary: true },
          { key: "tard", label: "Plus tard", secondary: true },
        ],
        onChoose: () => {},
      }),
    );
    // le bloc violet cerné de ce que Relvo demande
    expect(html).toContain("border-relvo-filet bg-relvo-voile");
    expect(html).toContain("À propos de Chloé Martin");
    expect(html).toContain("Est-ce la même personne ?");
    expect(html).toContain("Je réunis ses messages");
    expect(html.split("<button")).toHaveLength(5);
    // les réponses d'abord, les liens ensuite
    expect(html.indexOf("Non, deux personnes")).toBeLessThan(
      html.indexOf("Je vous l’écris"),
    );
    expect(html).not.toContain('role="checkbox"');
  });

  it("la réponse en cours tourne, les autres attendent, et un échec se dit", () => {
    const html = renderToStaticMarkup(
      createElement(QuestionAChoix, {
        question: "On relie ?",
        options: [
          { key: "a", label: "Relier" },
          { key: "b", label: "Non" },
        ],
        onChoose: () => {},
        busyKey: "a",
        error: "Je n’ai pas pu ouvrir la page de Google.",
      }),
    );
    expect(html.split('disabled=""')).toHaveLength(3);
    expect(html).toContain("animate-spin");
    expect(html).toContain('role="alert"');
    expect(html).toContain("Je n’ai pas pu ouvrir la page de Google.");
  });

  it("on en garde plusieurs : des cases, et un bouton plein qui attend qu'on coche", () => {
    const html = renderToStaticMarkup(
      createElement(QuestionACocher, {
        question: "Voulez-vous un dossier pour chacune ?",
        options: [
          { key: "clients", label: "Clients" },
          { key: "fournisseurs", label: "Fournisseurs" },
          { key: "banque", label: "Banque" },
          { key: "tard", label: "Plus tard", secondary: true },
        ],
        onChoose: () => {},
        confirmer: motDeCreation,
      }),
    );
    expect(html.split('role="checkbox"')).toHaveLength(4);
    expect(html.split('aria-checked="false"')).toHaveLength(4);
    expect(html).toContain("Créer ces dossiers");
    // rien de coché : le bouton plein n'engage rien encore
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*bg-relvo[^>]*>/);
    expect(html).toContain("Plus tard");
  });

  it("le bouton dit ce qu'il crée", () => {
    expect(motDeCreation(0)).toBe("Créer ces dossiers");
    expect(motDeCreation(1)).toBe("Créer ce dossier");
    expect(motDeCreation(2)).toBe("Créer ces 2 dossiers");
  });

  it("« Je vous l'écris » amène dans la saisie du bas, qui reste là", () => {
    const questions = lire("src/components/relvo-chat/questions-relvo.tsx");
    expect(questions).toContain('?? "Je vous l’écris"');
    expect(questions).toContain("return opts.onEcrire?.();");
    // plus de second champ dans le bloc, ni de curseur posé d'office
    expect(questions).not.toContain("<textarea");
    expect(questions).not.toContain("autoFocus");
    const ecran = lire("src/components/relvo-chat/echange-relvo.tsx");
    expect(ecran).toContain("onEcrire: () => champ.current?.focus()");
    expect(ecran).toContain("<SaisieRelvo");
    // sans question qui s'écrive, c'est à Relvo qu'on parle
    expect(ecran).toContain(
      "if (q.question && q.accepteTexteLibre) return q.repondreLibre(texte);",
    );
    expect(ecran).toContain("urlEchangeDicte(texte, backHref)");
  });
});

describe("un échange de Relvo — son terme", () => {
  it("ce que Relvo a fait tient dans un bloc d'action ; ce qu'il a noté, dans une phrase", () => {
    const html = renderToStaticMarkup(
      createElement(BlocDAction, {
        phrase: "C’est fait : les dossiers Clients, Fournisseurs sont créés.",
      }),
    );
    expect(html).toContain("border-relvo-filet bg-relvo-voile");
    expect(html).toContain("les dossiers Clients, Fournisseurs sont créés");
    expect(html).not.toContain("<button");
    const questions = lire("src/components/relvo-chat/questions-relvo.tsx");
    expect(questions).toContain("<BlocDAction phrase={reponduEn.phrase} />");
    expect(questions).toContain("<Phrase>{reponduEn.phrase}</Phrase>");
    expect(questions).toContain("C’était ma dernière question.");
  });

  it("terminé, il rend la page d'où l'on vient, et la nomme", () => {
    expect(motDuRetour("/fil")).toBe("Revenir aux sujets");
    expect(motDuRetour("/fil?statut=termines")).toBe("Revenir aux sujets");
    expect(motDuRetour("/")).toBe("Revenir à l’accueil");
    expect(motDuRetour("/relvo")).toBe("Revenir à Relvo");
    expect(motDuRetour("/conversations")).toBe("Revenir aux conversations");
    expect(motDuRetour("/sujets/abc")).toBe("Revenir");
    const ecran = lire("src/components/relvo-chat/echange-relvo.tsx");
    expect(ecran).toContain(
      "const termine = !q.question && !lectureEnCours && !relu;",
    );
    expect(ecran).toContain("{motDuRetour(backHref)}");
    // le nom reste quand la dernière réponse le fait sortir de la liste
    expect(ecran).toContain(
      'const [titre] = useState(echange?.titre ?? relu?.titre ?? "Relvo");',
    );
  });
});

const QUI_TOURNE: CarteVivanteData = {
  status: "running",
  messagesImported: 640,
  messagesTriaged: 128,
  subjectsOpened: 5,
  conversationsIgnored: 31,
  candidatesTotal: 212,
  importDone: true,
  channelName: "contact@atelier.fr",
};

describe("un échange de Relvo — la lecture d'une boîte", () => {
  it("Relvo dit ce qu'il fait, et qu'on peut fermer l'écran", () => {
    expect(introDeLecture(QUI_TOURNE)).toBe(
      "Je lis votre boîte contact@atelier.fr, sur les deux dernières semaines. Vous pouvez fermer cet écran : je continue, et je vous préviens à la fin.",
    );
    expect(introDeLecture({ ...QUI_TOURNE, channelName: null })).toContain(
      "Je lis votre courrier,",
    );
    // finie, il ne dit plus qu'il continue
    expect(introDeLecture({ ...QUI_TOURNE, status: "done" })).not.toContain(
      "je continue",
    );
  });

  it("une carte vivante : où elle en est, les points, la barre, trois chiffres", () => {
    const html = renderToStaticMarkup(
      createElement(LectureVivante, { data: QUI_TOURNE }),
    );
    expect(html).toContain("128 fils lus sur 212");
    expect(html).toContain("respire");
    expect(html).toContain('aria-valuenow="60"');
    expect(html).toContain("sujets ouverts");
    expect(html).toContain("messages");
    expect(html).toContain("ignorées");
    expect(html).toContain("border-relvo-filet bg-relvo-voile");
  });

  it("sans total, pas de barre ; pas commencée, pas de chiffres", () => {
    const sync = renderToStaticMarkup(
      createElement(LectureVivante, {
        data: { ...QUI_TOURNE, importDone: false, candidatesTotal: null },
      }),
    );
    expect(sync).not.toContain("progressbar");
    expect(sync).toContain("640 messages reçus");
    const attente = renderToStaticMarkup(
      createElement(LectureVivante, {
        data: { ...QUI_TOURNE, status: "pending", messagesImported: 0 },
      }),
    );
    expect(attente).toContain("Ça commence");
    expect(attente).not.toContain("sujets ouverts");
  });

  it("finie, elle ne respire plus et s'accorde", () => {
    const html = renderToStaticMarkup(
      createElement(LectureVivante, {
        data: {
          ...QUI_TOURNE,
          status: "done",
          subjectsOpened: 1,
          conversationsIgnored: 1,
          messagesImported: 1,
          channelName: null,
        },
      }),
    );
    expect(html).toContain("Lecture terminée");
    expect(html).not.toContain("respire");
    expect(html).not.toContain("progressbar");
    expect(html).toContain("sujet ouvert");
    expect(html).toContain("ignorée<");
    expect(motDeLecture("capped")).toBe("Lecture en pause");
    expect(motDeLecture("error")).toBe("Lecture interrompue");
  });

  it("sans sujet ouvert encore, elle n'annonce pas de sujets", () => {
    const html = renderToStaticMarkup(
      createElement(LectureDeRelvo, { lecture: QUI_TOURNE, sujets: [] }),
    );
    expect(html).toContain("Je lis votre boîte contact@atelier.fr");
    expect(html).not.toContain("Voici les premiers sujets");
  });

  it("c'est la même carte quand Relvo en parle dans le fil", () => {
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    expect(fil).toContain("<LectureVivante");
    expect(fil).not.toContain("CarteVivante");
  });
});
