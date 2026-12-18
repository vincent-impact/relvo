import { describe, expect, it } from "vitest";
import {
  AUCUN_FILTRE,
  NATURES_A_FILTRER,
  adresseDesConversations,
  compteDeConversations,
  criteresDe,
  filtresPoses,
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
      filtresPoses({ boite: "b-contact", nature: null, sujet: "avec" }, BOITES),
    ).toEqual([
      { cle: "boite", mot: "contact@" },
      { cle: "sujet", mot: "Avec sujet" },
    ]);
    expect(
      filtresPoses(
        { boite: null, nature: "automatique", sujet: "sans" },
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
    });
    expect(criteresDe(regardDemande({}, BOITES))).toEqual({
      filter: "a_traiter",
      boite: undefined,
      nature: undefined,
      sujet: undefined,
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
