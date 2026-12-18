import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { MessageTrouve } from "@relvo/db";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessagesRetrouves } from "@/components/relvo-chat/message-retrouve";
import {
  BlocDAction,
  CarteDeLignes,
  EnTrainDe,
} from "@/components/relvo-chat/tour";
import {
  EN_COURS,
  blocsDuTour,
  jourCourt,
  ligneDeConversation,
  motDesRecherches,
  objetsDesGestes,
  phraseEnCours,
  titresConnus,
} from "@/lib/echange-fil";
import type { RelvoUIMessage, SortieOutil } from "@/server/ia/echange/outils";

// RELVO AGIT, RELVO RETROUVE UN MESSAGE (M43.5, planches `R-Action`,
// `R-Messages`) — ce que le fil montre d'un tour : ce qu'il est en train de
// faire, ses recherches comptées en une ligne, ses gestes en blocs avec « Voir »
// et « Annuler », et la carte d'un message qu'il désigne.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const A = "2026-12-18T09:00:00.000Z";
const sujet = (id: string, title: string, priority = "normal") =>
  ({ id, title, priority }) as unknown as Extract<
    SortieOutil,
    { type: "affaire-creee" }
  >["sujet"];
const tache = (id: string, title: string) =>
  ({ id, title, subjectId: "s1", subjectTitle: "Ouverture Nîmes" }) as Extract<
    SortieOutil,
    { type: "tache-creee" }
  >["tache"];

const urgent: SortieOutil = {
  type: "affaire-modifiee",
  sujet: sujet("s1", "Ouverture Nîmes", "urgent"),
  geste: "est maintenant urgent",
  annulation: { type: "priorite", id: "s1", precedent: "normal", a: A },
};
const range: SortieOutil = {
  type: "affaire-modifiee",
  sujet: sujet("s2", "Réassort de janvier"),
  geste: "est rangé dans Fournisseurs",
  annulation: { type: "affaire-rangee", id: "s2", precedent: null, a: A },
};
const fiche: SortieOutil = {
  type: "affaire",
  sujet: sujet("s1", "Ouverture Nîmes"),
  fiche: "…",
  taches: [],
};
const trouves: SortieOutil = { type: "messages", messages: [] };

const texte = (text: string) => ({ type: "text", text });
const outil = (
  nom: string,
  toolCallId: string,
  output?: SortieOutil,
  input: unknown = {},
) => ({
  type: `tool-${nom}`,
  toolCallId,
  state: output ? "output-available" : "input-available",
  input,
  ...(output ? { output } : {}),
});

describe("ce que Relvo est en train de faire", () => {
  it("chaque outil a sa phrase, sans points : l'anneau les pose", () => {
    for (const phrase of Object.values(EN_COURS)) {
      expect(phrase).toMatch(/^J(e |’)/);
      expect(phrase).not.toMatch(/[.…]$/);
    }
    expect(phraseEnCours("list_tasks", {})).toBe("Je regarde vos tâches");
    expect(phraseEnCours("outil_inconnu", {})).toBe("Je regarde");
  });

  it("il nomme le sujet qu'il rouvre, quand l'échange le connaît déjà", () => {
    const titres = ["Ouverture Nîmes", "Réassort de janvier"];
    expect(
      phraseEnCours("get_subject", { titre: "ouverture nimes" }, titres),
    ).toBe("Je regarde le sujet Ouverture Nîmes");
    expect(phraseEnCours("get_subject", { titre: "Réassort" }, titres)).toBe(
      "Je regarde le sujet Réassort de janvier",
    );
  });

  it("jamais d'après un bout de titre : inconnu, ambigu ou pas encore écrit, il lit la fiche", () => {
    const titres = ["Ouverture Nîmes", "Ouverture Alès"];
    expect(phraseEnCours("get_subject", { titre: "bail" }, titres)).toBe(
      "Je lis la fiche",
    );
    expect(phraseEnCours("get_subject", { titre: "Ouverture" }, titres)).toBe(
      "Je lis la fiche",
    );
    expect(phraseEnCours("get_subject", { titre: null }, titres)).toBe(
      "Je lis la fiche",
    );
    expect(phraseEnCours("get_subject", undefined, titres)).toBe(
      "Je lis la fiche",
    );
  });

  it("les sujets connus : ceux que l'échange a montrés ou touchés", () => {
    const messages = [
      {
        id: "a1",
        role: "assistant",
        parts: [
          outil("list_subjects", "o1", {
            type: "affaires",
            titre: "En cours",
            sujets: [sujet("s3", "Bail du local")],
          }),
          outil("update_subject_priority", "o2", urgent),
          outil("get_subject", "o3"),
        ],
      },
    ] as unknown as RelvoUIMessage[];
    expect(titresConnus(messages)).toEqual([
      "Bail du local",
      "Ouverture Nîmes",
    ]);
  });

  it("la ligne : un anneau, la phrase, et ses points de suspension", () => {
    const html = renderToStaticMarkup(
      createElement(EnTrainDe, null, "Je regarde le sujet Ouverture Nîmes"),
    );
    expect(html).toContain("Je regarde le sujet Ouverture Nîmes…");
    expect(html).toContain("animate-spin");
    expect(html).toContain('aria-hidden="true"');
  });
});

describe("un tour, en blocs", () => {
  it("les recherches qui se suivent se fondent, et se comptent", () => {
    const blocs = blocsDuTour([
      outil("search_messages", "o1", trouves),
      outil("search_messages", "o2", trouves),
      outil("get_message", "o3", trouves),
      texte("Le voici, reçu le 13 décembre."),
      outil("show_messages", "o4", { type: "messages-montres", messages: [] }),
    ]);
    expect(blocs.map((b) => b.genre)).toEqual(["recherches", "texte", "outil"]);
    expect(blocs[0]).toMatchObject({ parts: { length: 3 } });
    expect(motDesRecherches(3)).toBe("3 recherches dans vos messages");
    expect(motDesRecherches(1)).toBe("1 recherche dans vos messages");
  });

  it("une recherche en cours garde sa ligne à elle", () => {
    const blocs = blocsDuTour([
      outil("search_messages", "o1", trouves),
      outil("search_messages", "o2"),
    ]);
    expect(blocs.map((b) => b.genre)).toEqual(["recherches", "outil"]);
  });

  it("les gestes qui se suivent font un bloc ; une lecture n'en est pas un", () => {
    const blocs = blocsDuTour([
      outil("update_subject_priority", "o1", urgent),
      outil("move_subject", "o2", range),
      outil("get_subject", "o3", fiche),
      texte("  "),
      texte("C'est fait."),
    ]);
    expect(blocs.map((b) => b.genre)).toEqual(["gestes", "outil", "texte"]);
    expect(blocs[0]).toMatchObject({ parts: { length: 2 } });
  });

  it("ce que les gestes ont touché se montre une fois, dans son dernier état", () => {
    const { sujets, taches } = objetsDesGestes([
      { ...urgent, sujet: sujet("s1", "Ouverture Nîmes", "normal") },
      range,
      urgent,
      {
        type: "tache-creee",
        tache: tache("t1", "Rappeler le plombier"),
        annulation: { type: "tache", id: "t1", a: A },
      },
      {
        type: "tache-cochee",
        tache: tache("t1", "Rappeler le plombier"),
        annulation: { type: "tache", id: "t1", a: A },
      } as SortieOutil,
    ]);
    expect(sujets.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect((sujets[0] as unknown as { priority: string }).priority).toBe(
      "urgent",
    );
    expect(taches.map((t) => t.id)).toEqual(["t1"]);
  });

  it("ce qui a été effacé depuis, ou seulement retiré, ne se montre plus", () => {
    expect(
      objetsDesGestes([
        { ...urgent, efface: true },
        {
          type: "tache-supprimee",
          titre: "Relancer",
          annulation: { type: "tache-supprimee", id: "t9", a: A },
        } as SortieOutil,
      ]),
    ).toEqual({ sujets: [], taches: [] });
  });
});

describe("ce que Relvo a fait — un bloc, à voir ou à annuler", () => {
  it("le bloc : la coche, la phrase, les pilules dessous", () => {
    const html = renderToStaticMarkup(
      createElement(
        BlocDAction,
        { phrase: "Ouverture Nîmes est maintenant urgent." },
        createElement("a", { href: "/sujets/s1" }, "Voir"),
      ),
    );
    expect(html).toContain("Ouverture Nîmes est maintenant urgent.");
    expect(html).toContain("border-relvo-filet");
    expect(html).toContain("bg-relvo-voile");
    expect(html).toContain(">Voir</a>");
    // sans geste possible, il ne dit que ce qui est fait
    expect(
      renderToStaticMarkup(
        createElement(BlocDAction, { phrase: "J’ai retiré la tâche." }),
      ),
    ).not.toContain("mt-2");
  });

  it("le fil : la phrase du geste est celle de l'échange relu, et « Annuler » n'est là que tant qu'il sert", () => {
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    expect(fil).toContain("const geste = gesteDeLaSortie(appel.output);");
    expect(fil).toContain("<BlocDAction phrase={geste.phrase}>");
    expect(fil).toContain("annulation && annulable(annulation) ? (");
    // ni signe, ni lien souligné, ni bouton grisé : l'ancien rendu d'un geste
    expect(fil).not.toContain("✦");
    expect(fil).not.toContain("RELVO_LINK");
    expect(fil).not.toContain("disabled={!actif");
    // un message parti ne s'annule pas : son geste n'a pas d'annulation
    expect(lire("src/lib/echange-resultats.ts")).toContain("annulation: null,");
  });

  it("annulé, un geste ne montre plus ce qu'il avait touché", () => {
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    expect(fil).toContain(
      "const vivants = appels.filter((a) => !annules.has(a.toolCallId));",
    );
    expect(fil).toContain("objetsDesGestes(vivants.map((a) => a.output))");
    expect(fil.indexOf("<BlocAction")).toBeLessThan(
      fil.indexOf("<Sujets sujets={sujets} />"),
    );
  });
});

describe("Relvo retrouve un message", () => {
  const devis: MessageTrouve = {
    id: "m1",
    conversationId: "c1",
    conversation: "Hugo Baron",
    canal: "email",
    subjectId: null,
    sujet: null,
    sens: "entrant",
    expediteur: "Hugo Baron",
    recuLe: "2026-12-13 10:42",
    objet: "Devis de l’enseigne, deux finitions",
    extrait: "Bonjour, voici le devis. Deux finitions sont possibles.",
    pieces: ["Devis enseigne.pdf"],
  };

  it("sa carte : qui, quand, l'objet, les premiers mots, la pièce jointe", () => {
    const html = renderToStaticMarkup(
      createElement(MessagesRetrouves, { messages: [devis], from: "/relvo" }),
    );
    expect(html).toContain(">HB<");
    expect(html).toContain("Hugo Baron");
    expect(html).toContain("13 déc.");
    expect(html).toContain("Devis de l’enseigne, deux finitions");
    expect(html).toContain("Devis enseigne.pdf");
    expect(html).toContain("verre");
    expect(html).toContain(
      'href="/conversations/c1?message=m1&amp;from=%2Frelvo"',
    );
    expect(html).toContain("Un appui ouvre le message dans sa conversation.");
  });

  it("un message qu'on a écrit, sans objet ni pièce ; à plusieurs, la phrase s'accorde", () => {
    const html = renderToStaticMarkup(
      createElement(MessagesRetrouves, {
        messages: [
          devis,
          {
            ...devis,
            id: "m2",
            sens: "sortant",
            expediteur: null,
            objet: null,
            pieces: undefined,
          },
        ],
        from: "/relvo",
      }),
    );
    expect(html.split("<a ")).toHaveLength(3);
    expect(html).toContain(">Moi<");
    expect(html.split("Devis enseigne.pdf")).toHaveLength(2);
    expect(html).toContain("Un appui ouvre un message dans sa conversation.");
  });

  it("aucun message : rien", () => {
    expect(
      renderToStaticMarkup(
        createElement(MessagesRetrouves, { messages: [], from: "/relvo" }),
      ),
    ).toBe("");
  });

  it("« 13 déc. » se lit de l'heure française, sans parser d'instant", () => {
    expect(jourCourt("2026-12-13 23:59")).toBe("13 déc.");
    expect(jourCourt("2026-01-01 00:05")).toBe("1 janv.");
  });
});

describe("ce que Relvo liste — les composants du produit, sinon du verre", () => {
  it("une conversation est la ligne de la page Conversations", () => {
    const ligne = ligneDeConversation({
      id: "c1",
      titre: "Chantier Lumen",
      canal: "whatsapp",
      interlocuteur: null,
      dernierMessageLe: "2026-12-17 18:20",
      apercu: "On livre jeudi.",
      nonLus: 2,
      sujets: ["Ouverture Nîmes"],
      boite: "WhatsApp",
      genre: "groupe",
    });
    expect(ligne).toMatchObject({
      id: "c1",
      title: "Chantier Lumen",
      preview: "On livre jeudi.",
      time: "17 déc.",
      boite: "WhatsApp",
      genre: "groupe",
      unreadCount: 2,
      ignored: false,
      tache: null,
    });
    expect(ligne.sujets.map((s) => s.title)).toEqual(["Ouverture Nîmes"]);
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    expect(fil).toContain(
      "<LigneDeConversation data={ligneDeConversation(c)} />",
    );
  });

  it("un échange d'avant ne disait ni la boîte ni le genre : la ligne tient quand même", () => {
    const ligne = ligneDeConversation({
      id: "c2",
      titre: "Hugo Baron",
      canal: "email",
      interlocuteur: "Hugo Baron",
      dernierMessageLe: null,
      apercu: "",
      nonLus: 0,
      sujets: [],
    });
    expect(ligne).toMatchObject({
      boite: "E-mail",
      genre: "personne",
      time: "",
    });
  });

  it("le reste tient dans une carte de verre, plus rien de l'ancien rendu", () => {
    const html = renderToStaticMarkup(
      createElement(CarteDeLignes, null, createElement("div", null, "Rang")),
    );
    expect(html).toContain("verre");
    expect(html).toContain("divide-contour-clair");
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    for (const ancien of ["text-noir", "text-gris", "--filet", "SousCarte"]) {
      expect(fil).not.toContain(ancien);
    }
  });
});
