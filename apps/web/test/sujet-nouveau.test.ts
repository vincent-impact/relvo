import { describe, expect, it } from "vitest";
import {
  activiteDuNouveauSujet,
  dossierDuNouveauSujet,
  interlocuteursTrouves,
  nouveauSujet,
} from "@/lib/sujet-nouveau";
import type { ActiviteDeSujets } from "@/lib/sujets";

// Les règles de la feuille « Nouveau sujet » (M39.9) : un sujet a UNE activité,
// et son dossier est un dossier de cette activité.

const COMPTOIR: ActiviteDeSujets = {
  id: "a-comptoir",
  name: "Le Comptoir des Arènes",
  color: "sarcelle",
  dossiers: [
    { id: "d-clients", name: "Clients", icon: "users" },
    { id: "d-fournisseurs", name: "Fournisseurs", icon: null },
  ],
};
const COACHING: ActiviteDeSujets = {
  id: "a-coaching",
  name: "VM Coaching",
  color: "framboise",
  dossiers: [{ id: "d-programmes", name: "Programmes", icon: null }],
};
const DEUX = [COMPTOIR, COACHING];

describe("l'activité d'un sujet qu'on ouvre", () => {
  it("est celle qu'on regarde sur la page", () => {
    const choix = activiteDuNouveauSujet({
      activites: DEUX,
      regardee: COACHING.id,
      choisie: null,
    });
    expect(choix.activite).toBe(COACHING);
    expect(choix.aChoisir).toBe(true);
  });

  it("sous « Toutes », la première du compte", () => {
    expect(
      activiteDuNouveauSujet({ activites: DEUX, regardee: null, choisie: null })
        .activite,
    ).toBe(COMPTOIR);
  });

  it("celle qu'on prend dans la feuille l'emporte", () => {
    expect(
      activiteDuNouveauSujet({
        activites: DEUX,
        regardee: COACHING.id,
        choisie: COMPTOIR.id,
      }).activite,
    ).toBe(COMPTOIR);
  });

  it("une activité inconnue ne compte pas", () => {
    expect(
      activiteDuNouveauSujet({
        activites: DEUX,
        regardee: "ailleurs",
        choisie: "nulle-part",
      }).activite,
    ).toBe(COMPTOIR);
  });

  it("avec une seule activité, rien à choisir", () => {
    const choix = activiteDuNouveauSujet({
      activites: [COMPTOIR],
      regardee: null,
      choisie: null,
    });
    expect(choix.activite).toBe(COMPTOIR);
    expect(choix.aChoisir).toBe(false);
  });

  it("un compte sans activité ouvre un sujet sans activité", () => {
    const choix = activiteDuNouveauSujet({
      activites: [],
      regardee: null,
      choisie: null,
    });
    expect(choix.activite).toBeNull();
    expect(choix.aChoisir).toBe(false);
  });
});

describe("le dossier d'un sujet qu'on ouvre", () => {
  it("est un dossier de son activité", () => {
    expect(dossierDuNouveauSujet(COMPTOIR, "d-clients")?.name).toBe("Clients");
  });

  it("ne suit pas le sujet dans une autre activité", () => {
    expect(dossierDuNouveauSujet(COACHING, "d-clients")).toBeNull();
    expect(dossierDuNouveauSujet(null, "d-clients")).toBeNull();
    expect(dossierDuNouveauSujet(COMPTOIR, null)).toBeNull();
  });
});

describe("chercher un interlocuteur", () => {
  const CONTACTS = [
    { id: "c1", name: "Chloé Martin", company: null },
    { id: "c2", name: "Julie Lefèvre", company: "Régie Annuaires" },
  ];

  it("sans recherche, tous", () => {
    expect(interlocuteursTrouves(CONTACTS, "  ")).toHaveLength(2);
  });

  it("par le nom, sans tenir compte des accents ni de la casse", () => {
    expect(interlocuteursTrouves(CONTACTS, "CHLOE").map((c) => c.id)).toEqual([
      "c1",
    ]);
    expect(interlocuteursTrouves(CONTACTS, "lefevre").map((c) => c.id)).toEqual(
      ["c2"],
    );
  });

  it("par l'entreprise", () => {
    expect(interlocuteursTrouves(CONTACTS, "régie").map((c) => c.id)).toEqual([
      "c2",
    ]);
  });
});

describe("ce qui part au domaine", () => {
  const BASE = {
    activite: COMPTOIR,
    dossierId: null,
    interlocuteurId: null,
    urgent: false,
  };

  it("rien sans intitulé", () => {
    expect(nouveauSujet({ ...BASE, intitule: "   " })).toBeNull();
  });

  it("l'intitulé seul suffit : l'activité, pas de dossier, pas d'urgence", () => {
    expect(nouveauSujet({ ...BASE, intitule: "  Demande de stage " })).toEqual({
      title: "Demande de stage",
      activityId: COMPTOIR.id,
      folderId: null,
      contactIds: [],
      priority: "normal",
    });
  });

  it("le dossier, l'interlocuteur et l'urgence, quand ils sont posés", () => {
    expect(
      nouveauSujet({
        intitule: "Mariage Lefèvre",
        activite: COMPTOIR,
        dossierId: "d-clients",
        interlocuteurId: "c2",
        urgent: true,
      }),
    ).toEqual({
      title: "Mariage Lefèvre",
      activityId: COMPTOIR.id,
      folderId: "d-clients",
      contactIds: ["c2"],
      priority: "urgent",
    });
  });

  it("un dossier d'une autre activité ne part pas", () => {
    expect(
      nouveauSujet({ ...BASE, intitule: "Séance", dossierId: "d-programmes" })
        ?.folderId,
    ).toBeNull();
  });

  it("sans activité, le sujet part sans activité ni dossier", () => {
    expect(
      nouveauSujet({
        ...BASE,
        intitule: "Séance",
        activite: null,
        dossierId: "d-clients",
      }),
    ).toMatchObject({ activityId: null, folderId: null });
  });
});
