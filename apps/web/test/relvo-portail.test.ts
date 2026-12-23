import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortailAccueil } from "@/components/relvo-chat/portail-accueil";
import { PortailEntete } from "@/components/relvo-chat/portail-entete";
import {
  DemandesRepliees,
  RelvoVousDemande,
} from "@/components/relvo-chat/relvo-demande";
import {
  BulleDuDirigeant,
  Phrase,
  TourDeRelvo,
} from "@/components/relvo-chat/tour";
import {
  avancementDeLecture,
  mesureDuPortail,
  quandLEchange,
  resumeDesDemandes,
  suggestionsGenerales,
  type LigneDeDemande,
  motDeLAttente,
} from "@/lib/relvo-portail";

// LE PORTAIL DE RELVO (M43.1, planches `R-Nouveau`, `R-Calme`, `R-Fil`) — un
// seul écran pour lui parler : ce qu'il demande en tête, une ligne par échange
// et une ligne vivante pour ce qu'il fait ; repliées en une seule dès qu'on lui
// parle, jamais dans le fil.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const QUESTIONS: LigneDeDemande = {
  cle: "lecture:rh",
  href: "/relvo/echanges/lecture%3Arh?from=%2Frelvo",
  titre: "Lecture de rh@exemple.fr",
  sousTitre: "2 questions",
  enCours: false,
  part: null,
  attend: true,
};
const SUJET: LigneDeDemande = {
  cle: "sujet:nimes",
  href: "/relvo/echanges/sujet%3Animes?from=%2Frelvo",
  titre: "Ouverture Nîmes",
  sousTitre: "1 question sur ce sujet",
  enCours: false,
  part: null,
  attend: true,
};
const VIVANTE: LigneDeDemande = {
  cle: "lecture:contact",
  href: "/relvo/echanges/lecture%3Acontact?from=%2Frelvo",
  titre: "Lecture de contact@exemple.fr",
  sousTitre: "128 fils lus sur 212",
  enCours: true,
  part: 128 / 212,
  attend: false,
};

describe("le portail — une lecture qui tourne dit où elle en est", () => {
  it("le total connu : ce qui est lu sur ce qu'il y a à lire, et la part faite", () => {
    expect(
      avancementDeLecture({
        messagesImported: 640,
        messagesTriaged: 128,
        candidatesTotal: 212,
        importDone: true,
      }),
    ).toEqual({ sousTitre: "128 fils lus sur 212", part: 128 / 212 });
  });

  it("ne dépasse jamais le total, et s'accorde", () => {
    expect(
      avancementDeLecture({
        messagesImported: 3,
        messagesTriaged: 4,
        candidatesTotal: 1,
        importDone: true,
      }),
    ).toEqual({ sousTitre: "1 fil lu sur 1", part: 1 });
  });

  it("tant que la boîte se synchronise, pas de total : pas de barre", () => {
    expect(
      avancementDeLecture({ messagesImported: 0, messagesTriaged: 0 }),
    ).toEqual({ sousTitre: "Ça commence", part: null });
    expect(
      avancementDeLecture({
        messagesImported: 41,
        messagesTriaged: 5,
        candidatesTotal: null,
        importDone: false,
      }),
    ).toEqual({
      sousTitre: "41 messages reçus, la boîte se synchronise",
      part: null,
    });
    expect(
      avancementDeLecture({ messagesImported: 1, messagesTriaged: 0 })
        .sousTitre,
    ).toBe("1 message reçu, la boîte se synchronise");
  });
});

describe("le portail — ce que la ligne repliée résume", () => {
  it("la pastille se dit des mêmes mots sur le disque du dock et sur la ligne repliée", () => {
    expect(motDeLAttente(1)).toBe("1 échange attend votre réponse");
    expect(motDeLAttente(2)).toBe("2 échanges attendent votre réponse");
    const dock = lire("src/components/layout/relvo-dock-button.tsx");
    const ligne = lire("src/components/relvo-chat/relvo-demande.tsx");
    expect(dock).toContain("aria-label={motDeLAttente(pending)}");
    expect(ligne).toContain("aria-label={motDeLAttente(attendent)}");
    // le disque compte ce qui attend une réponse, et rien d'autre
    const coquille = lire("src/app/(shell)/(app)/layout.tsx");
    expect(coquille).toContain("countEchangesEnAttente(db),");
    expect(coquille).toContain("reading={lecturesActives > 0}");
  });

  it("compte les échanges qui attendent une réponse, pas ceux où Relvo travaille", () => {
    expect(resumeDesDemandes([QUESTIONS, SUJET, VIVANTE])).toEqual({
      attendent: 2,
      travaille: true,
    });
    expect(resumeDesDemandes([VIVANTE])).toEqual({
      attendent: 0,
      travaille: true,
    });
    expect(resumeDesDemandes([SUJET])).toEqual({
      attendent: 1,
      travaille: false,
    });
  });
});

describe("le portail — l'échange vide", () => {
  it("quand Relvo demande, ses lignes passent devant : moins de suggestions, moins d'échanges", () => {
    expect(mesureDuPortail(0)).toEqual({ suggestions: 4, derniers: 3 });
    expect(mesureDuPortail(1)).toEqual({ suggestions: 2, derniers: 2 });
    expect(mesureDuPortail(5)).toEqual({ suggestions: 2, derniers: 2 });
  });

  it("propose des phrases qu'on dirait, dont une nomme un sujet en cours", () => {
    expect(suggestionsGenerales("Ouverture Nîmes")).toEqual([
      "Qu’ai-je à faire aujourd’hui ?",
      "Où en est Ouverture Nîmes ?",
      "Quels sujets attendent une réponse ?",
      "Qu’est-ce qui est urgent aujourd’hui ?",
    ]);
    expect(suggestionsGenerales(null)).toHaveLength(3);
    expect(suggestionsGenerales(null).join(" ")).not.toContain("Où en est");
  });

  it("date un échange au plus court, en jours français", () => {
    const maintenant = new Date("2026-12-18T10:00:00Z");
    expect(quandLEchange(new Date("2026-12-18T08:40:00Z"), maintenant)).toBe(
      "9:40",
    );
    expect(quandLEchange(new Date("2026-12-17T21:00:00Z"), maintenant)).toBe(
      "hier",
    );
    // 23 h 30 à Paris la veille, c'est encore « hier » — pas le jour UTC.
    expect(quandLEchange(new Date("2026-12-17T22:30:00Z"), maintenant)).toBe(
      "hier",
    );
    // Passé minuit à Paris, c'est aujourd'hui.
    expect(quandLEchange(new Date("2026-12-17T23:30:00Z"), maintenant)).toBe(
      "0:30",
    );
    expect(quandLEchange(new Date("2026-12-12T09:00:00Z"), maintenant)).toBe(
      "12 déc.",
    );
    expect(quandLEchange(new Date("2025-11-03T09:00:00Z"), maintenant)).toBe(
      "3 nov. 2025",
    );
  });
});

describe("le portail — « Relvo vous demande »", () => {
  const html = renderToStaticMarkup(
    createElement(RelvoVousDemande, { lignes: [QUESTIONS, SUJET, VIVANTE] }),
  );

  it("une ligne par échange, qui ouvre l'échange à part", () => {
    expect(html).toContain("Relvo vous demande");
    expect(html.split("<a ")).toHaveLength(4);
    expect(html).toContain('href="/relvo/echanges/lecture%3Arh?from=%2Frelvo"');
    expect(html).toContain("2 questions");
    expect(html).toContain("1 question sur ce sujet");
    // violette, cernée : ce que Relvo dit ne ressemble pas à ce qu'on liste
    expect(html).toContain("border-relvo-filet bg-relvo-voile");
  });

  it("une ligne vivante : les points, et la barre de ce qui est fait", () => {
    expect(html.split('role="progressbar"')).toHaveLength(2);
    expect(html).toContain('aria-valuenow="60"');
    expect(html).toContain("width:60%");
    expect(html.split("respire")).toHaveLength(2);
    expect(html).toContain("128 fils lus sur 212");
  });

  it("une lecture dont le total n'est pas connu respire sans barre", () => {
    const sans = renderToStaticMarkup(
      createElement(RelvoVousDemande, {
        lignes: [{ ...VIVANTE, sousTitre: "Ça commence", part: null }],
      }),
    );
    expect(sans).toContain("respire");
    expect(sans).not.toContain("progressbar");
  });

  it("rien à dire : rien à l'écran", () => {
    expect(
      renderToStaticMarkup(createElement(RelvoVousDemande, { lignes: [] })),
    ).toBe("");
    expect(
      renderToStaticMarkup(createElement(DemandesRepliees, { lignes: [] })),
    ).toBe("");
  });
});

describe("le portail — dès qu'on lui parle, une seule ligne", () => {
  const html = renderToStaticMarkup(
    createElement(DemandesRepliees, { lignes: [QUESTIONS, SUJET, VIVANTE] }),
  );

  it("repliée : le nombre qui attend en pastille rouge, les points s'il travaille", () => {
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Relvo vous demande");
    expect(html).toContain("bg-urgent");
    expect(html).toContain('aria-label="2 échanges attendent votre réponse"');
    expect(html.split("respire")).toHaveLength(2);
    // repliée, aucune ligne ne se montre
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("Lecture de rh@exemple.fr");
  });

  it("sans rien qui attende, pas de pastille ; sans travail, pas de points", () => {
    const travail = renderToStaticMarkup(
      createElement(DemandesRepliees, { lignes: [VIVANTE] }),
    );
    expect(travail).not.toContain("bg-urgent");
    expect(travail).toContain("respire");
    const question = renderToStaticMarkup(
      createElement(DemandesRepliees, { lignes: [SUJET] }),
    );
    expect(question).toContain('aria-label="1 échange attend votre réponse"');
    expect(question).not.toContain("respire");
  });

  it("l'écran la pose sous l'en-tête, hors du fil, et seulement quand on a parlé", () => {
    const ecran = lire("src/components/relvo-chat/relvo-chat-shell.tsx");
    expect(ecran).toContain(
      "{!vide && !relu ? <DemandesRepliees lignes={demandes} />",
    );
    expect(ecran.indexOf("<DemandesRepliees")).toBeLessThan(
      ecran.indexOf("<main"),
    );
    expect(ecran).toMatch(/<RelvoVousDemande\s+lignes=\{demandes\}/);
    // le fil ne connaît pas ce que Relvo demande
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    expect(fil).not.toContain("relvo-demande");
    expect(fil).not.toContain("LigneDeDemande");
  });
});

describe("le portail — son en-tête et son échange vide", () => {
  it("sans ciel : la croix rend la page d'où l'on vient, l'historique et les instructions à droite", () => {
    const html = renderToStaticMarkup(
      createElement(PortailEntete, { fermer: "/sujets/abc" }),
    );
    expect(html).toContain('aria-label="Fermer l’échange"');
    expect(html).toContain('href="/sujets/abc"');
    expect(html).toContain('href="/relvo/historique"');
    expect(html).toContain('aria-label="Historique"');
    expect(html).toContain('href="/relvo/instructions"');
    expect(html).toContain('aria-label="Vos instructions"');
    const ecran = lire("src/components/relvo-chat/relvo-chat-shell.tsx");
    expect(ecran).not.toContain("relvo-header");
    expect(ecran).not.toContain("RelvoBlock");
  });

  it("des phrases à toucher, puis les derniers échanges et « Tout voir »", () => {
    const html = renderToStaticMarkup(
      createElement(PortailAccueil, {
        suggestions: ["Qu’ai-je à faire aujourd’hui ?"],
        derniers: [
          {
            cle: "e1",
            href: "/relvo?reprendre=e1",
            titre: "Passe Ouverture Nîmes en urgent",
            resume: "2 sujets modifiés",
            quand: "hier",
          },
        ],
        onSuggestion: () => {},
      }),
    );
    expect(html).toContain("Que puis-je faire pour vous ?");
    expect(html).toContain("Qu’ai-je à faire aujourd’hui ?");
    expect(html).toContain('href="/relvo?reprendre=e1"');
    expect(html).toContain("2 sujets modifiés");
    expect(html).toContain("hier");
    expect(html).toContain("Tout voir");
  });

  it("sans échange passé, pas de titre orphelin", () => {
    const html = renderToStaticMarkup(
      createElement(PortailAccueil, {
        suggestions: ["Bonjour"],
        derniers: [],
        onSuggestion: () => {},
      }),
    );
    expect(html).not.toContain("Derniers échanges");
    expect(html).not.toContain("Tout voir");
  });
});

describe("le portail — le fil et la saisie", () => {
  const fil = lire("src/components/relvo-chat/relvo-fil.tsx");

  it("le dirigeant parle en bulle violette, Relvo à nu sous son étiquette", () => {
    const bulle = renderToStaticMarkup(
      createElement(BulleDuDirigeant, null, "Qu’ai-je à faire ?"),
    );
    expect(bulle).toContain("self-end rounded-[20px_20px_4px_20px] bg-relvo");
    const tour = renderToStaticMarkup(
      createElement(
        TourDeRelvo,
        null,
        createElement(Phrase, null, "Deux choses."),
      ),
    );
    expect(tour).toContain('aria-label="Relvo"');
    expect(tour).toContain("Deux choses.");
    // à nu : ni fond, ni bord autour de ce que Relvo dit
    expect(tour).not.toMatch(/bg-relvo-(voile|pale)/);
    expect(fil).toContain("<BulleDuDirigeant>{texte}</BulleDuDirigeant>");
    expect(fil).not.toContain("RelvoBlock");
    expect(fil).not.toContain("MessageBubble");
  });

  it("la saisie : le micro tant que le champ est vide, l'avion dès qu'on écrit", () => {
    const saisie = lire("src/components/relvo-chat/saisie-relvo.tsx");
    expect(saisie).toContain('placeholder="Écrire à Relvo"');
    expect(saisie).toContain(
      "const micro = d.disponible && (enregistre || ecoute || !aEnvoyer);",
    );
    expect(saisie).toContain('"Maintenir pour dicter"');
    expect(saisie).toContain("Maintenez le micro pour dicter");
    // un champ de saisie à 16 px : iOS ne zoome pas
    expect(saisie).toContain("text-[16px]");
    // pas d'autofocus : le clavier ne s'ouvre pas tout seul
    expect(saisie).not.toContain("autoFocus");
  });
});
