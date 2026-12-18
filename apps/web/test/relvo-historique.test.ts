import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CeQuiEnEstSorti } from "@/components/relvo-chat/ce-qui-en-est-sorti";
import { ListeDEchanges } from "@/components/relvo-chat/ligne-d-echange";
import {
  etatDuRelu,
  finDeLecture,
  resultatsDeLecture,
} from "@/lib/echange-relvo";
import { historiqueFondu } from "@/lib/relvo-portail";

// RELIRE UN ÉCHANGE (M43.4, planches `R-Historique`, `R-Relu`,
// `R-Relu-Lecture`) — l'historique garde tout échange, ceux du dirigeant et
// ceux de Relvo une fois terminés ; relu, un échange montre d'abord ce qui en
// est sorti.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const MAINTENANT = new Date("2026-12-18T10:00:00Z");
const A_SOI = [
  {
    id: "e-matin",
    title: "Qu'est-ce que j'ai à faire aujourd'hui ?",
    summary: "Une réponse, rien de modifié",
    page: null,
    lastTurnAt: new Date("2026-12-18T08:40:00Z"),
  },
  {
    id: "e-urgent",
    title: "Passe Ouverture Nîmes en urgent",
    summary: "2 sujets modifiés",
    page: "/sujets/s1",
    lastTurnAt: new Date("2026-12-17T09:00:00Z"),
  },
];
const DE_RELVO = [
  {
    cle: "lecture:c1",
    titre: "Lecture de compta@",
    resume: "4 sujets ouverts, 12 conversations ignorées",
    finLe: "2026-12-17T15:00:00.000Z",
  },
  {
    cle: "prise-en-main",
    titre: "Prise en main",
    resume: "3 réponses notées",
    finLe: "2026-12-09T10:00:00.000Z",
  },
];

describe("l'historique — tout échange, avec ce qui en est sorti", () => {
  it("fond les échanges du dirigeant et ceux de Relvo, les plus récents d'abord", () => {
    const lignes = historiqueFondu(A_SOI, DE_RELVO, MAINTENANT);
    expect(lignes.map((l) => l.titre)).toEqual([
      "Qu'est-ce que j'ai à faire aujourd'hui ?",
      "Lecture de compta@",
      "Passe Ouverture Nîmes en urgent",
      "Prise en main",
    ]);
    expect(lignes.map((l) => l.quand)).toEqual([
      "9:40",
      "hier",
      "hier",
      "9 déc.",
    ]);
    expect(lignes[1]!.resume).toBe(
      "4 sujets ouverts, 12 conversations ignorées",
    );
  });

  it("un échange à soi se rouvre, avec sa page ; un échange de Relvo se relit à son adresse", () => {
    const lignes = historiqueFondu(A_SOI, DE_RELVO, MAINTENANT);
    expect(lignes[0]!.href).toBe("/relvo?reprendre=e-matin");
    expect(lignes[2]!.href).toBe(
      "/relvo?reprendre=e-urgent&from=%2Fsujets%2Fs1",
    );
    expect(lignes[1]!.href).toBe("/relvo/echanges/lecture%3Ac1?from=%2Frelvo");
  });

  it("depuis l'historique, la flèche y ramène", () => {
    const lignes = historiqueFondu(A_SOI, DE_RELVO, MAINTENANT, {
      retour: "historique",
    });
    expect(lignes[0]!.href).toBe("/relvo?reprendre=e-matin&retour=historique");
    expect(lignes[1]!.href).toBe(
      "/relvo/echanges/lecture%3Ac1?from=%2Frelvo%2Fhistorique",
    );
  });

  it("le portail n'en montre que les derniers", () => {
    const lignes = historiqueFondu(A_SOI, DE_RELVO, MAINTENANT, { limite: 2 });
    expect(lignes.map((l) => l.cle)).toEqual(["e-matin", "lecture:c1"]);
  });

  it("une ligne : son nom, ce qui en est sorti, quand", () => {
    const html = renderToStaticMarkup(
      createElement(ListeDEchanges, {
        echanges: historiqueFondu(A_SOI, DE_RELVO, MAINTENANT),
      }),
    );
    expect(html.split("<a ")).toHaveLength(5);
    expect(html).toContain("Lecture de compta@");
    expect(html).toContain("3 réponses notées");
    expect(html).toContain("9 déc.");
    expect(html).toContain("verre");
  });

  it("la page : « Nouvel échange » en première ligne, et rien de ce qui attend encore", () => {
    const page = lire("src/app/(shell)/relvo/historique/page.tsx");
    expect(page).toContain('href="/relvo?nouveau=1"');
    expect(page).toContain("<LigneAjouterContenu>Nouvel échange");
    expect(page.indexOf("Nouvel échange")).toBeLessThan(
      page.indexOf("<ListeDEchanges"),
    );
    // un échange de Relvo encore en tête du portail n'est pas passé
    expect(page).toContain(
      "deRelvo.termines.filter((e) => !enTete.has(e.cle))",
    );
    // sans ciel, et rien ne s'y efface
    expect(page).not.toContain("RelvoHeader");
    expect(page).not.toContain("Effacer");
  });
});

describe("un échange relu — ses résultats d'abord", () => {
  it("dit quand, et ce qui en est sorti, sous son nom", () => {
    expect(etatDuRelu("hier", "2 sujets modifiés")).toBe(
      "Hier · 2 sujets modifiés",
    );
    expect(etatDuRelu("9:40", "Une réponse, rien de modifié")).toBe(
      "9:40 · Une réponse, rien de modifié",
    );
    expect(etatDuRelu("12 déc.", "terminée")).toBe("12 déc. · terminée");
  });

  it("« Ce qui en est sorti » : une ligne par chose faite, et « Voir » quand il y a où aller", () => {
    const html = renderToStaticMarkup(
      createElement(CeQuiEnEstSorti, {
        resultats: [
          {
            texte: "Ouverture Nîmes est maintenant urgent",
            href: "/sujets/s1",
          },
          { texte: "J’ai retiré la tâche « Relancer »", href: null },
        ],
      }),
    );
    expect(html).toContain("Ce qui en est sorti");
    expect(html.split("<li")).toHaveLength(3);
    expect(html.split("<a ")).toHaveLength(2);
    expect(html).toContain('href="/sujets/s1"');
    expect(html).toContain(
      'aria-label="Voir : Ouverture Nîmes est maintenant urgent"',
    );
  });

  it("rien n'en est sorti : pas de carte", () => {
    expect(
      renderToStaticMarkup(createElement(CeQuiEnEstSorti, { resultats: [] })),
    ).toBe("");
  });

  it("l'échange du dirigeant : un écran poussé, la carte avant le fil, la saisie toujours là", () => {
    const ecran = lire("src/components/relvo-chat/relvo-chat-shell.tsx");
    expect(ecran).toContain("retour={relu.retour}");
    expect(ecran).toContain(
      "{relu ? <CeQuiEnEstSorti resultats={initial.resultats} /> : null}",
    );
    expect(ecran.indexOf("<CeQuiEnEstSorti")).toBeLessThan(
      ecran.indexOf("<RelvoFil"),
    );
    // relu, ce que Relvo demande ne s'y épingle pas
    expect(ecran).toContain("{!vide && !relu ? <DemandesRepliees");
    const page = lire("src/app/(shell)/relvo/page.tsx");
    expect(page).toContain("reprise && echange.dernierTourLe");
    expect(page).toContain(
      'retour === "historique" ? "/relvo/historique" : "/relvo"',
    );
  });

  it("une lecture finie : ce qu'elle a donné, et où le voir", () => {
    expect(
      resultatsDeLecture({ subjectsOpened: 4, conversationsIgnored: 12 }),
    ).toEqual([
      { texte: "4 sujets ouverts", href: "/fil" },
      {
        texte: "12 conversations ignorées",
        href: "/conversations?filtre=ignorees",
      },
    ]);
    expect(
      resultatsDeLecture({ subjectsOpened: 1, conversationsIgnored: 0 }),
    ).toEqual([{ texte: "1 sujet ouvert", href: "/fil" }]);
    expect(
      resultatsDeLecture({ subjectsOpened: 0, conversationsIgnored: 0 }),
    ).toEqual([]);
  });

  it("Relvo redit ce qu'il a lu, et s'il n'avait pas de question", () => {
    expect(
      finDeLecture({
        titre: "Lecture de compta@atelier.fr",
        messagesImported: 96,
        questions: 0,
      }),
    ).toEqual([
      "J’ai fini de lire compta@atelier.fr : 96 messages sur les deux dernières semaines.",
      "Je n’avais aucune question sur cette boîte.",
    ]);
    expect(
      finDeLecture({
        titre: "Lecture de votre boîte",
        messagesImported: 1,
        questions: 2,
      }),
    ).toEqual([
      "J’ai fini de lire votre boîte : 1 message sur les deux dernières semaines.",
    ]);
  });

  it("un échange de Relvo terminé se relit à son adresse, depuis l'historique", () => {
    const page = lire("src/app/(shell)/relvo/echanges/[cle]/page.tsx");
    expect(page).toContain(
      "const passe = echange ? null : await historiqueDeRelvo(db);",
    );
    expect(page).toContain('termine.lecture ? "terminée" : termine.resume');
    const ecran = lire("src/components/relvo-chat/echange-relvo.tsx");
    expect(ecran).toContain(
      "{relu ? <CeQuiEnEstSorti resultats={relu.resultats} /> : null}",
    );
    // relu, il n'offre pas de « Revenir » : la flèche suffit
    expect(ecran).toContain(
      "const termine = !q.question && !lectureEnCours && !relu;",
    );
  });
});
