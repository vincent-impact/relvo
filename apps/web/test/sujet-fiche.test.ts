import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FicheEntete } from "@/components/subject/fiche-entete";
import {
  etatsDeFiche,
  finDeFiche,
  gestesDuMenu,
  ongletDemande,
  ongletsDeFiche,
  proposeDeTerminer,
  nomDuRangement,
  provenanceDeFiche,
  sujetRange,
  rangementDeFiche,
} from "@/lib/sujet-fiche";

// L'EN-TÊTE DE LA FICHE D'UN SUJET (M40.1, planche `F-Taches`) : ses règles,
// puis ce qu'il rend.

describe("où le sujet est rangé", () => {
  it("« Activité › Dossier », avec l'icône du dossier", () => {
    const r = rangementDeFiche({
      activite: { name: "Le Comptoir des Arènes" },
      dossier: { name: "Clients", icon: "users" },
    });
    expect(r).toEqual({
      activite: "Le Comptoir des Arènes",
      dossier: "Clients",
      icone: "users",
    });
    expect(nomDuRangement(r)).toBe(
      "Activité : Le Comptoir des Arènes. Dossier : Clients. Changer",
    );
  });

  it("sans dossier, rien : la fiche invite à ranger, et ne redit pas l'activité", () => {
    const r = rangementDeFiche({
      activite: { name: "Le Comptoir des Arènes" },
      dossier: null,
    });
    expect(r).toBeNull();
    expect(nomDuRangement(r)).toBe("Ranger dans un dossier");
  });

  it("un compte sans activité montre le chemin de son dossier", () => {
    expect(
      rangementDeFiche({
        activite: null,
        dossier: { name: "Franchises", icon: null },
        chemin: "Clients › Franchises",
      }),
    ).toEqual({ activite: null, dossier: "Clients › Franchises", icone: null });
  });
});

describe("avec qui, et par où", () => {
  it("tous les interlocuteurs, puis toutes les boîtes", () => {
    expect(
      provenanceDeFiche(
        ["Atelier Lumen", "Me Roche"],
        ["contact@exemple.fr", "direction@exemple.fr"],
      ),
    ).toBe(
      "Atelier Lumen, Me Roche · contact@exemple.fr, direction@exemple.fr",
    );
  });

  it("sans redite, et sans ce qui manque", () => {
    expect(provenanceDeFiche(["Karim Benali"], ["WhatsApp", "WhatsApp"])).toBe(
      "Karim Benali · WhatsApp",
    );
    expect(provenanceDeFiche([], ["rh@exemple.fr"])).toBe("rh@exemple.fr");
    expect(provenanceDeFiche(["Chloé Martin"], [])).toBe("Chloé Martin");
    expect(provenanceDeFiche([], [])).toBeNull();
  });
});

describe("les états à côté de « Urgent »", () => {
  const BASE = {
    status: "open",
    waitingForReply: false,
    resolutionSuggested: false,
  };

  it("ce que Relvo propose, ce qu'on attend — jamais l'urgence ni « Nouveau »", () => {
    expect(etatsDeFiche(BASE)).toEqual([]);
    expect(etatsDeFiche({ ...BASE, resolutionSuggested: true })).toEqual([
      "a-terminer",
    ]);
    expect(
      etatsDeFiche({
        ...BASE,
        resolutionSuggested: true,
        waitingForReply: true,
      }),
    ).toEqual(["a-terminer", "attente"]);
  });

  it("aucun pour un sujet terminé ou à la corbeille", () => {
    for (const status of ["validated", "closed"]) {
      expect(
        etatsDeFiche({
          status,
          waitingForReply: true,
          resolutionSuggested: true,
        }),
      ).toEqual([]);
    }
  });
});

describe("ce que l'en-tête rend", () => {
  const html = renderToStaticMarkup(
    createElement(FicheEntete, {
      retour: "/fil",
      rangement: createElement("span", null, "RANGEMENT"),
      titre: createElement("h1", null, "Ouverture Nîmes"),
      provenance: "Atelier Lumen · contact@exemple.fr",
      urgent: createElement("button", null, "Urgent"),
      etats: ["a-terminer"],
      periode: "depuis le 2 déc.",
    }),
  );

  it("un retour de 44 px, en verre, qui ramène d'où l'on vient", () => {
    expect(html).toMatch(/<a[^>]*aria-label="Retour"[^>]*href="\/fil"/);
    expect(html).toContain("verre grid size-11");
  });

  it("le rangement, l'intitulé, la provenance, puis la rangée des états", () => {
    const ordre = [
      "RANGEMENT",
      "Ouverture Nîmes",
      "Atelier Lumen · contact@exemple.fr",
      "Urgent",
      "À terminer ?",
      "depuis le 2 déc.",
    ].map((mot) => html.indexOf(mot));
    expect(ordre.every((i) => i >= 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
  });

  it("n'a plus de ciel", () => {
    expect(html).not.toContain("ciel");
  });
});

describe("la fin d'un sujet, en tête de sa fiche", () => {
  const now = new Date("2026-12-18T15:00:00Z");

  it("un sujet en cours n'en a pas", () => {
    expect(
      finDeFiche({ status: "open", closedAt: null, effaceLe: null }, now),
    ).toBeNull();
  });

  it("terminé : quand il l'a été, d'une phrase qui se ferme une seule fois", () => {
    expect(
      finDeFiche(
        {
          status: "validated",
          closedAt: "2026-12-12T17:00:00Z",
          effaceLe: null,
        },
        now,
      ),
    ).toEqual({ etat: "termine", phrase: "Terminé le 12 déc." });
    expect(
      finDeFiche(
        {
          status: "validated",
          closedAt: "2026-05-12T17:00:00Z",
          effaceLe: null,
        },
        now,
      )?.phrase,
    ).toBe("Terminé le 12 mai.");
    expect(
      finDeFiche({ status: "validated", closedAt: null, effaceLe: null }, now)
        ?.phrase,
    ).toBe("Terminé.");
  });

  it("à la corbeille : les jours qu'il lui reste, d'après la date du nettoyage", () => {
    expect(
      finDeFiche(
        {
          status: "closed",
          closedAt: "2026-12-16T15:00:00Z",
          effaceLe: "2027-01-15T15:00:00Z",
        },
        now,
      ),
    ).toEqual({
      etat: "corbeille",
      phrase: "À la corbeille. Effacé dans 28 jours.",
    });
    expect(
      finDeFiche(
        {
          status: "closed",
          closedAt: "2026-11-19T10:00:00Z",
          effaceLe: "2026-12-19T10:00:00Z",
        },
        now,
      )?.phrase,
    ).toBe("À la corbeille. Effacé demain.");
  });

  it("à la corbeille, sans nettoyage : rien n'est promis", () => {
    expect(
      finDeFiche(
        { status: "closed", closedAt: "2026-12-16T15:00:00Z", effaceLe: null },
        now,
      )?.phrase,
    ).toBe("À la corbeille.");
  });
});

describe("les trois onglets de la fiche", () => {
  it("Tâches · Conversations · Documents, dans cet ordre, chacun avec son compte", () => {
    expect(
      ongletsDeFiche({ tachesOuvertes: 3, conversations: 2, documents: 4 }),
    ).toEqual([
      { cle: "informations", mot: "Tâches", compte: 3 },
      { cle: "conversations", mot: "Conversations", compte: 2 },
      { cle: "documents", mot: "Documents", compte: 4 },
    ]);
  });

  it("le mot s'accorde à son compte : au singulier jusqu'à un", () => {
    expect(
      ongletsDeFiche({ tachesOuvertes: 0, conversations: 1, documents: 0 }).map(
        (o) => o.mot,
      ),
    ).toEqual(["Tâche", "Conversation", "Document"]);
  });

  it("il n'y a pas d'onglet Journal", () => {
    const cles = ongletsDeFiche({
      tachesOuvertes: 1,
      conversations: 1,
      documents: 1,
    }).map((o) => o.cle);
    expect(cles).toHaveLength(3);
    expect(cles).not.toContain("journal");
  });

  it("une adresse ouvre l'onglet qu'elle nomme, sinon les tâches", () => {
    expect(ongletDemande("conversations")).toBe("conversations");
    expect(ongletDemande("documents")).toBe("documents");
    expect(ongletDemande("journal")).toBe("informations");
    expect(ongletDemande(undefined)).toBe("informations");
  });
});

describe("Relvo propose de terminer", () => {
  const sujet = {
    status: "open",
    resolutionSuggested: true,
    tachesOuvertes: 0,
  };

  it("quand il l'a proposé et que tout est fait", () => {
    expect(proposeDeTerminer(sujet)).toBe(true);
  });

  it("jamais devant une tâche à faire, ni sans proposition", () => {
    expect(proposeDeTerminer({ ...sujet, tachesOuvertes: 1 })).toBe(false);
    expect(proposeDeTerminer({ ...sujet, resolutionSuggested: false })).toBe(
      false,
    );
  });

  it("jamais sur un sujet terminé ou à la corbeille", () => {
    expect(proposeDeTerminer({ ...sujet, status: "validated" })).toBe(false);
    expect(proposeDeTerminer({ ...sujet, status: "closed" })).toBe(false);
  });
});

describe("le menu de la fiche", () => {
  it("un sujet en cours : renommer, fusionner, terminer, jeter — dans cet ordre", () => {
    expect(gestesDuMenu("open")).toEqual([
      "renommer",
      "fusionner",
      "terminer",
      "corbeille",
    ]);
  });

  it("terminé, il ne se termine ni ne se jette d'ici ; à la corbeille, il ne se fusionne plus", () => {
    expect(gestesDuMenu("validated")).toEqual(["renommer", "fusionner"]);
    expect(gestesDuMenu("closed")).toEqual(["renommer"]);
  });
});

describe("ce que le bandeau dit d'un sujet rangé", () => {
  it("dans son activité : le dossier, ou qu'il n'en a plus", () => {
    expect(
      sujetRange({
        activite: "Le Comptoir",
        dossier: "Clients",
        autreActivite: false,
      }),
    ).toBe("Sujet rangé dans Clients");
    expect(
      sujetRange({
        activite: "Le Comptoir",
        dossier: null,
        autreActivite: false,
      }),
    ).toBe("Sujet sans dossier");
  });

  it("passé dans une autre activité : elle est nommée, avec son dossier s'il en a un", () => {
    expect(
      sujetRange({
        activite: "VM Coaching",
        dossier: null,
        autreActivite: true,
      }),
    ).toBe("Sujet passé dans VM Coaching");
    expect(
      sujetRange({
        activite: "VM Coaching",
        dossier: "Clientes",
        autreActivite: true,
      }),
    ).toBe("Sujet passé dans VM Coaching › Clientes");
  });
});
