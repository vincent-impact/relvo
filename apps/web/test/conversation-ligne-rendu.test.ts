import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LigneDeConversation } from "@/components/conversations/ligne-de-conversation";
import {
  type ConversationRowData,
  type IgnoreData,
  apercuDeLigne,
  etiquettesDIgnoree,
} from "@/lib/conversation-row";

// LA LIGNE D'UNE CONVERSATION, toutes ses formes (M41.2, planche `C-Formes`).
// Rendue hors navigateur : ce qui se teste ici est ce que la ligne ÉCRIT — pas
// le geste, vérifié à l'écran.

const base: ConversationRowData = {
  id: "c1",
  title: "Me Roche",
  preview: "Le bail est prêt, à 17 h 30.",
  time: "hier",
  channelType: "email",
  boite: "direction@exemple.fr",
  type: "email",
  contactId: "k1",
  interlocutorName: "Me Roche",
  interlocutorRaw: "roche@cabinet.example",
  unreadCount: 0,
  mentioned: false,
  ignored: false,
  sujets: [],
  tache: null,
  genre: "personne",
  participants: [],
  ignore: null,
};

const ligne = (c: Partial<ConversationRowData> = {}) =>
  renderToStaticMarkup(
    createElement(LigneDeConversation, { data: { ...base, ...c } }),
  );

const ignoree = (i: Partial<IgnoreData>): IgnoreData => ({
  byRelvo: true,
  nature: null,
  note: null,
  unimported: null,
  ...i,
});

describe("la ligne d'une conversation", () => {
  it("avec une personne : ses initiales, sa boîte, le dernier message", () => {
    const html = ligne();
    expect(html).toContain(">MR<");
    expect(html).toContain("direction@exemple.fr");
    expect(html).toContain("· Le bail est prêt, à 17 h 30.");
    expect(html).toContain("hier");
    expect(html).toContain("verre");
    // lue, sans tâche ni sujet : rien d'autre
    expect(html).not.toContain("Non lu");
    expect(html).not.toContain("Tâche à faire");
    expect(html).not.toContain("border-l-4");
  });

  it("non lue : son nom s'épaissit et un point le suit ; une mention y ajoute l'arobase", () => {
    expect(ligne()).toContain("font-bold");
    const html = ligne({ unreadCount: 1, mentioned: true });
    expect(html).toContain('aria-label="Non lu"');
    expect(html).toContain("font-extrabold");
    expect(html).toContain('aria-label="On vous y mentionne"');
    expect(ligne({ unreadCount: 4 })).toContain(
      'aria-label="4 messages non lus"',
    );
  });

  it("un fil d'e-mails à plusieurs : son objet, puis ses participants", () => {
    const fil = {
      genre: "fil" as const,
      title: "Devis traiteur, mariage du 6 juin",
      participants: ["Julie Lefèvre", "Paul Lefèvre"],
    };
    expect(ligne(fil)).toContain("· Julie Lefèvre, Paul Lefèvre");
    expect(ligne(fil)).not.toContain("Le bail est prêt");
    expect(apercuDeLigne({ ...base, genre: "fil", participants: [] })).toBe(
      base.preview,
    );
  });

  it("une tâche attend : la conversation la nomme", () => {
    const html = ligne({ tache: "Envoyer le RIB" });
    expect(html).toContain("Tâche à faire : ");
    expect(html).toContain("Envoyer le RIB");
  });

  it("elle nourrit des sujets : leur nom, à la couleur de leur activité", () => {
    const html = ligne({
      sujets: [
        {
          id: "s1",
          title: "Ouverture Nîmes",
          folderSlug: "le-comptoir",
          folderColor: "activite:teal",
        },
      ],
    });
    expect(html).toContain("Ouverture Nîmes");
    expect(html).toMatch(/border-left-color:[^;"]+/);
    // au-delà de trois, elle compte le reste
    const beaucoup = ligne({
      sujets: [1, 2, 3, 4, 5].map((n) => ({
        id: `s${n}`,
        title: `Sujet ${n}`,
        folderSlug: null,
        folderColor: null,
      })),
    });
    expect(beaucoup).toContain("Sujet 3");
    expect(beaucoup).not.toContain("Sujet 4");
    expect(beaucoup).toContain("+2");
  });

  it("ignorée : qui l'a fait taire et sa nature, à la place de ses sujets et de sa tâche", () => {
    const html = ligne({
      ignored: true,
      ignore: ignoree({ byRelvo: false, nature: "personal" }),
      tache: "Répondre",
      sujets: [
        { id: "s1", title: "Vacances", folderSlug: null, folderColor: null },
      ],
    });
    expect(html).toContain("Ignorée par vous");
    expect(html).toContain("Personnel");
    expect(html).not.toContain("Vacances");
    expect(html).not.toContain("Répondre");
  });
});

describe("ce qu'une conversation ignorée dit d'elle", () => {
  it("par Relvo : la nature qu'il lui a donnée, ou qu'il n'a pas d'avis", () => {
    expect(
      etiquettesDIgnoree(ignoree({ nature: "advertising" }), "email"),
    ).toEqual([{ mot: "Publicité", ton: "relvo" }]);
    expect(etiquettesDIgnoree(ignoree({}), "email")).toEqual([
      { mot: "Sans avis", ton: "neutre" },
    ]);
    // la nature se dit pour le canal
    expect(
      etiquettesDIgnoree(ignoree({ nature: "automatic" }), "whatsapp")[0]?.mot,
    ).toBe("Message automatique");
  });

  it("par l'utilisateur : elle le dit, puis sa nature s'il y en a une", () => {
    expect(etiquettesDIgnoree(ignoree({ byRelvo: false }), "email")).toEqual([
      { mot: "Ignorée par vous", ton: "moi" },
    ]);
    expect(
      etiquettesDIgnoree(
        ignoree({ byRelvo: false, nature: "personal" }),
        "whatsapp",
      ),
    ).toEqual([
      { mot: "Ignorée par vous", ton: "moi" },
      { mot: "Personnel", ton: "relvo" },
    ]);
  });
});
