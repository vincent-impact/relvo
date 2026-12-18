import { describe, expect, it } from "vitest";
import {
  AUCUN_FILTRE,
  DELAI_DE_RECHERCHE_MS,
  NATURES_A_FILTRER,
  adresseDesConversations,
  compteDeConversations,
  criteresDe,
  filtresPoses,
  listeRestreinte,
  motDeNature,
  regardDemande,
} from "@/lib/conversations";

// CE QU'ON REGARDE SUR LA PAGE CONVERSATIONS (M41) — les règles pures que la
// page, la feuille des filtres et l'action du défilement lisent toutes.

const BOITES = [
  { id: "b-contact", mot: "contact@" },
  { id: "b-rh", mot: "rh@" },
  { id: "whatsapp", mot: "WhatsApp" },
];

describe("ce que l'adresse demande", () => {
  it("sans rien : à traiter, aucun filtre", () => {
    expect(regardDemande({}, BOITES)).toEqual({
      rang: "a-traiter",
      filtres: AUCUN_FILTRE,
      q: "",
    });
  });

  it("un rang inconnu ouvre « à traiter », les anciens liens mènent à « à classer »", () => {
    expect(regardDemande({ filtre: "nimporte" }, BOITES).rang).toBe(
      "a-traiter",
    );
    expect(regardDemande({ filtre: "ignorees" }, BOITES).rang).toBe("ignorees");
    expect(regardDemande({ filtre: "sans-sujet" }, BOITES).rang).toBe(
      "a-classer",
    );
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
      { cle: "boite", mot: "contact@" },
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
    { filtre: "a-classer", boite: "b-rh", nature: "publicite", sujet: "sans" },
    BOITES,
  );

  it("le rang et les filtres, dans les mots du domaine", () => {
    expect(criteresDe(regard)).toEqual({
      filter: "a_classer",
      boite: "b-rh",
      nature: "advertising",
      sujet: "sans",
      q: undefined,
      contactId: undefined,
      subjectId: undefined,
      folderId: undefined,
    });
    expect(criteresDe(regardDemande({}, BOITES))).toEqual({
      filter: "a_traiter",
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
      "/conversations?filtre=a-traiter",
    );
    const adresse = adresseDesConversations(regard);
    expect(adresse).toBe(
      "/conversations?filtre=a-classer&boite=b-rh&nature=publicite&sujet=sans",
    );
    const relue = Object.fromEntries(new URL(adresse, "http://x").searchParams);
    expect(regardDemande(relue, BOITES)).toEqual(regard);
  });

  it("« 54 conversations », « 1 conversation », « Aucune conversation »", () => {
    expect(compteDeConversations(54)).toBe("54 conversations");
    expect(compteDeConversations(1)).toBe("1 conversation");
    expect(compteDeConversations(0)).toBe("Aucune conversation");
  });
});

describe("la recherche de la page (M41.3)", () => {
  const NOMS = { contact: "Karim Haddad", sujet: null, dossier: "Clients" };

  it("ce qu'on tape vit dans l'adresse, et la base le reçoit sans ses blancs", () => {
    const r = regardDemande({ q: " nim " }, BOITES);
    expect(r.q).toBe(" nim ");
    expect(criteresDe(r).q).toBe("nim");
    expect(adresseDesConversations(r)).toBe(
      "/conversations?filtre=a-traiter&q=+nim+",
    );
    // rien que des blancs : rien à chercher, rien dans l'adresse
    const vide = regardDemande({ q: "  " }, BOITES);
    expect(criteresDe(vide).q).toBeUndefined();
    expect(adresseDesConversations(vide)).toBe(
      "/conversations?filtre=a-traiter",
    );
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
      { cle: "boite", mot: "rh@" },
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
      { filtre: "a-classer", contact: "c-1", dossier: "d-1", q: "dev" },
      BOITES,
      NOMS,
    );
    const adresse = adresseDesConversations(r);
    expect(adresse).toBe(
      "/conversations?filtre=a-classer&dossier=d-1&contact=c-1&q=dev",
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
