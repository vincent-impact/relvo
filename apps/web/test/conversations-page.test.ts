import { describe, expect, it } from "vitest";
import {
  AUCUN_FILTRE,
  DELAI_DE_RECHERCHE_MS,
  NATURES_A_FILTRER,
  adresseDesConversations,
  compteDeConversations,
  coutDIgnorer,
  criteresDe,
  filtresPoses,
  listeRestreinte,
  listeVide,
  motDeNature,
  phraseDuCompte,
  regardDemande,
} from "@/lib/conversations";

// CE QU'ON REGARDE SUR LA PAGE CONVERSATIONS (M41) — les règles pures que la
// page, la feuille des filtres et l'action du défilement lisent toutes.

const BOITES = [
  { id: "b-contact", mot: "contact@exemple.fr" },
  { id: "b-rh", mot: "rh@exemple.fr" },
  { id: "whatsapp", mot: "WhatsApp" },
];

describe("ce que l'adresse demande", () => {
  it("sans rien : toute la liste, aucun filtre", () => {
    expect(regardDemande({}, BOITES)).toEqual({
      filtres: AUCUN_FILTRE,
      q: "",
    });
  });

  it("« Afficher » restreint à ce qui est à traiter, ou montre les ignorées ; tout autre lien mène à la liste entière", () => {
    const affiche = (filtre: string) =>
      regardDemande({ filtre }, BOITES).filtres.afficher;
    expect(affiche("a-traiter")).toBe("a-traiter");
    expect(affiche("ignorees")).toBe("ignorees");
    // les liens d'avant la liste unique, et n'importe quoi
    for (const ancien of ["a-classer", "sans-sujet", "suivies", "nimporte"]) {
      expect(affiche(ancien), ancien).toBeNull();
    }
  });

  it("une boîte que le compte n'a pas ne filtre rien ; l'ancien canal WhatsApp vaut la messagerie", () => {
    expect(regardDemande({ boite: "b-rh" }, BOITES).filtres.boite).toBe("b-rh");
    expect(
      regardDemande({ boite: "ailleurs" }, BOITES).filtres.boite,
    ).toBeNull();
    expect(regardDemande({ canal: "whatsapp" }, BOITES).filtres.boite).toBe(
      "whatsapp",
    );
    expect(regardDemande({ canal: "email" }, BOITES).filtres.boite).toBeNull();
    // un compte sans messagerie : l'ancien lien ne filtre rien
    expect(
      regardDemande({ canal: "whatsapp" }, BOITES.slice(0, 2)).filtres.boite,
    ).toBeNull();
  });

  it("une nature ou une présence inconnue ne filtre rien", () => {
    const r = regardDemande({ nature: "publicite", sujet: "avec" }, BOITES);
    expect(r.filtres).toMatchObject({ nature: "publicite", sujet: "avec" });
    expect(
      regardDemande({ nature: "bruit", sujet: "peut-etre" }, BOITES).filtres,
    ).toEqual(AUCUN_FILTRE);
  });
});

describe("les filtres posés", () => {
  it("se lisent dans l'ordre de la feuille, chacun par son mot", () => {
    expect(
      filtresPoses(
        { ...AUCUN_FILTRE, boite: "b-contact", sujet: "avec" },
        BOITES,
      ),
    ).toEqual([
      { cle: "boite", mot: "contact@exemple.fr" },
      { cle: "sujet", mot: "Avec sujet" },
    ]);
    expect(
      filtresPoses(
        { ...AUCUN_FILTRE, nature: "automatique", sujet: "sans" },
        BOITES,
      ),
    ).toEqual([
      { cle: "nature", mot: "E-mail automatique" },
      { cle: "sujet", mot: "Sans sujet" },
    ]);
    expect(filtresPoses(AUCUN_FILTRE, BOITES)).toEqual([]);
    // « Afficher » se pose comme un filtre, et se retire comme eux
    expect(
      filtresPoses(
        { ...AUCUN_FILTRE, afficher: "ignorees", boite: "b-rh" },
        BOITES,
      ),
    ).toEqual([
      { cle: "afficher", mot: "Ignorées" },
      { cle: "boite", mot: "rh@exemple.fr" },
    ]);
    expect(
      filtresPoses({ ...AUCUN_FILTRE, afficher: "a-traiter" }, BOITES),
    ).toEqual([{ cle: "afficher", mot: "À traiter" }]);
  });

  it("la feuille propose les cinq natures, par leurs mots", () => {
    expect(NATURES_A_FILTRER.map(motDeNature)).toEqual([
      "Professionnel",
      "Personnel",
      "Publicité",
      "E-mail automatique",
      "Indésirable",
    ]);
  });
});

describe("ce que la base reçoit, et l'adresse qui le porte", () => {
  const regard = regardDemande(
    { filtre: "a-traiter", boite: "b-rh", nature: "publicite", sujet: "sans" },
    BOITES,
  );

  it("le rang et les filtres, dans les mots du domaine", () => {
    expect(criteresDe(regard)).toEqual({
      filter: "a_traiter",
      boite: "b-rh",
      nature: "advertising",
      sujet: "sans",
      q: undefined,
      contactId: undefined,
      subjectId: undefined,
      folderId: undefined,
    });
    expect(
      criteresDe(regardDemande({ filtre: "ignorees" }, BOITES)).filter,
    ).toBe("ignored");
    // sans rien : la liste, toutes les conversations sauf les ignorées
    expect(criteresDe(regardDemande({}, BOITES))).toEqual({
      filter: "toutes",
      boite: undefined,
      nature: undefined,
      sujet: undefined,
      q: undefined,
      contactId: undefined,
      subjectId: undefined,
      folderId: undefined,
    });
  });

  it("l'adresse n'écrit que ce qui filtre, et se relit telle quelle", () => {
    expect(adresseDesConversations(regardDemande({}, BOITES))).toBe(
      "/conversations",
    );
    const adresse = adresseDesConversations(regard);
    expect(adresse).toBe(
      "/conversations?filtre=a-traiter&boite=b-rh&nature=publicite&sujet=sans",
    );
    const relue = Object.fromEntries(new URL(adresse, "http://x").searchParams);
    expect(regardDemande(relue, BOITES)).toEqual(regard);
  });

  it("« 54 conversations », « 1 conversation », « Aucune conversation »", () => {
    expect(compteDeConversations(54)).toBe("54 conversations");
    expect(compteDeConversations(1)).toBe("1 conversation");
    expect(compteDeConversations(0)).toBe("Aucune conversation");
  });

  it("la ligne de compte dit ce que la liste montre — et, pour les ignorées, ce que c'est", () => {
    expect(phraseDuCompte(54, null)).toBe("54 conversations");
    expect(phraseDuCompte(6, "a-traiter")).toBe("6 conversations");
    expect(phraseDuCompte(23, "ignorees")).toBe(
      "23 conversations ignorées. Elles ne reçoivent plus rien.",
    );
    expect(phraseDuCompte(1, "ignorees")).toBe(
      "1 conversation ignorée. Elle ne reçoit plus rien.",
    );
    // rien à compter : l'état vide parle à sa place
    expect(phraseDuCompte(0, null)).toBeNull();
    expect(phraseDuCompte(0, "ignorees")).toBeNull();
  });
});

describe("la recherche de la page (M41.3)", () => {
  const NOMS = { contact: "Karim Haddad", sujet: null, dossier: "Clients" };

  it("ce qu'on tape vit dans l'adresse, et la base le reçoit sans ses blancs", () => {
    const r = regardDemande({ q: " nim " }, BOITES);
    expect(r.q).toBe(" nim ");
    expect(criteresDe(r).q).toBe("nim");
    expect(adresseDesConversations(r)).toBe("/conversations?q=+nim+");
    // rien que des blancs : rien à chercher, rien dans l'adresse
    const vide = regardDemande({ q: "  " }, BOITES);
    expect(criteresDe(vide).q).toBeUndefined();
    expect(adresseDesConversations(vide)).toBe("/conversations");
  });

  it("un choix de la recherche ne se pose que si la page sait le nommer", () => {
    const demande = { contact: "c-1", nourrit: "s-1", dossier: "d-1" };
    const r = regardDemande(demande, BOITES, NOMS);
    expect(r.filtres).toMatchObject({
      contact: "c-1",
      nourrit: null, // le compte n'a pas ce sujet
      dossier: "d-1",
    });
    expect(criteresDe(r)).toMatchObject({
      contactId: "c-1",
      subjectId: undefined,
      folderId: "d-1",
    });
    // sans les noms, rien ne se pose
    expect(regardDemande(demande, BOITES).filtres).toEqual(AUCUN_FILTRE);
  });

  it("ses pastilles disent ce qu'elles sont, avant celles de la feuille", () => {
    const r = regardDemande(
      { contact: "c-1", dossier: "d-1", boite: "b-rh" },
      BOITES,
      NOMS,
    );
    expect(filtresPoses(r.filtres, BOITES, NOMS)).toEqual([
      { cle: "dossier", mot: "Dossier : Clients" },
      { cle: "contact", mot: "Contact : Karim Haddad" },
      { cle: "boite", mot: "rh@exemple.fr" },
    ]);
    expect(
      filtresPoses({ ...AUCUN_FILTRE, nourrit: "s-1" }, BOITES, {
        ...NOMS,
        sujet: "Devis toiture",
      }),
    ).toEqual([{ cle: "nourrit", mot: "Sujet : Devis toiture" }]);
  });

  it("l'adresse porte ses choix, et se relit telle quelle", () => {
    const r = regardDemande(
      { filtre: "a-traiter", contact: "c-1", dossier: "d-1", q: "dev" },
      BOITES,
      NOMS,
    );
    const adresse = adresseDesConversations(r);
    expect(adresse).toBe(
      "/conversations?filtre=a-traiter&dossier=d-1&contact=c-1&q=dev",
    );
    const relue = Object.fromEntries(new URL(adresse, "http://x").searchParams);
    expect(regardDemande(relue, BOITES, NOMS)).toEqual(r);
  });

  it("la liste est restreinte dès qu'on tape ou qu'un filtre est posé", () => {
    expect(listeRestreinte(regardDemande({}, BOITES))).toBe(false);
    expect(listeRestreinte(regardDemande({ q: "  " }, BOITES))).toBe(false);
    expect(listeRestreinte(regardDemande({ q: "ni" }, BOITES))).toBe(true);
    expect(listeRestreinte(regardDemande({ sujet: "avec" }, BOITES))).toBe(
      true,
    );
  });

  it("la recherche attend la fin de la frappe, sans se faire attendre", () => {
    expect(DELAI_DE_RECHERCHE_MS).toBeGreaterThanOrEqual(150);
    expect(DELAI_DE_RECHERCHE_MS).toBeLessThanOrEqual(400);
  });
});

describe("ce que coûte d'ignorer une conversation (M41.6)", () => {
  const sujets = (...titres: string[]) => titres.map((title) => ({ title }));

  it("aucun sujet ne s'en nourrit : le geste part sans question", () => {
    expect(coutDIgnorer([])).toBeNull();
  });

  it("un sujet : la feuille le nomme, et dit que rien n'est supprimé", () => {
    expect(coutDIgnorer(sujets("Ouverture Nîmes"))).toBe(
      "Le sujet « Ouverture Nîmes » ne recevra plus ses messages. Rien n'est supprimé.",
    );
  });

  it("plusieurs : tous nommés — au-delà de trois, les autres sont comptés", () => {
    expect(coutDIgnorer(sujets("Bail", "Enseigne"))).toBe(
      "Les sujets « Bail » et « Enseigne » ne recevront plus ses messages. Rien n'est supprimé.",
    );
    expect(coutDIgnorer(sujets("Bail", "Enseigne", "Travaux"))).toBe(
      "Les sujets « Bail », « Enseigne » et « Travaux » ne recevront plus ses messages. Rien n'est supprimé.",
    );
    expect(coutDIgnorer(sujets("Bail", "Enseigne", "Travaux", "Devis"))).toBe(
      "Les sujets « Bail », « Enseigne », « Travaux » et 1 autre ne recevront plus ses messages. Rien n'est supprimé.",
    );
    expect(
      coutDIgnorer(sujets("Bail", "Enseigne", "Travaux", "Devis", "RIB")),
    ).toContain("et 2 autres ne recevront plus");
  });
});

describe("ce qu'une liste vide dit (M41.7)", () => {
  const vide = (
    demande: Parameters<typeof regardDemande>[0],
    boiteReliee = true,
  ) => listeVide(regardDemande(demande, BOITES), { boiteReliee });

  it("rien à traiter : le travail est fait, Relvo préviendra", () => {
    expect(vide({ filtre: "a-traiter" })).toEqual({
      genre: "a-traiter",
      titre: "Rien à traiter.",
      detail: "Relvo vous prévient dès qu'un message demande quelque chose.",
    });
  });

  it("un filtre ou une recherche de trop : on invite à le retirer, quoi qu'on affiche", () => {
    const attendu = {
      genre: "filtre",
      titre: "Aucune conversation ne correspond.",
      detail: "Retirez un filtre pour en voir davantage.",
    };
    expect(vide({ boite: "b-rh", nature: "publicite" })).toEqual(attendu);
    expect(vide({ filtre: "a-traiter", sujet: "avec" })).toEqual(attendu);
    expect(vide({ filtre: "ignorees", q: "nim" })).toEqual(attendu);
  });

  it("aucune ignorée : la liste apprend le geste qui la remplit", () => {
    expect(vide({ filtre: "ignorees" })).toEqual({
      genre: "ignorees",
      titre: "Aucune conversation ignorée.",
      detail: "Glissez une conversation vers la gauche pour l'ignorer.",
    });
  });

  it("rien du tout : les conversations arrivent avec le courrier — sans boîte, on mène à en relier une", () => {
    expect(vide({})).toEqual({
      genre: "tout",
      titre: "Aucune conversation.",
      detail: "Elles apparaissent ici dès qu'un message arrive.",
    });
    expect(vide({}, false)).toEqual({
      genre: "tout",
      titre: "Aucune conversation.",
      detail: "Elles arrivent avec votre courrier : reliez une boîte.",
      lien: { href: "/activites", mot: "Relier une boîte" },
    });
  });
});
