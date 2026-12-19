import { describe, expect, it } from "vitest";
import {
  CASES_DE_SUJETS,
  type ActiviteDeSujets,
  type SujetFiltrable,
  AUCUN_FILTRE,
  SANS_DOSSIER,
  activiteDesDossiers,
  activiteRegardee,
  adresseDesSujets,
  caseDemandee,
  compteDeSujets,
  compteursDesSujets,
  contactsDesSujets,
  deLActivite,
  filtrer,
  filtresDemandes,
  filtresPoses,
  listeRestreinte,
  normaliser,
  pastillesVisibles,
  resteAFaire,
  suggestions,
  listeVide,
} from "@/lib/sujets";

// LA PAGE SUJETS (M39) — ses règles pures : les trois cases, ce qu'elles
// comptent, et la case qu'une adresse ouvre.

describe("les trois cases de la page Sujets", () => {
  it("En cours, Terminés, Corbeille — dans cet ordre, avec ces mots", () => {
    expect(CASES_DE_SUJETS.map((c) => c.mot)).toEqual([
      "En cours",
      "Terminés",
      "Corbeille",
    ]);
  });

  it("chaque case compte ce que sa liste montre", () => {
    expect(
      compteursDesSujets({
        encours: ["a", "b", "c"],
        termines: ["d"],
        corbeille: [],
      }),
    ).toEqual({ encours: 3, termines: 1, corbeille: 0 });
  });

  it("une adresse peut ouvrir les terminés ou la corbeille ; sinon, ce qui est en cours", () => {
    expect(caseDemandee("valide")).toBe("termines");
    expect(caseDemandee("ferme")).toBe("corbeille");
    expect(caseDemandee(null)).toBe("encours");
    expect(caseDemandee("n'importe quoi")).toBe("encours");
  });
});

describe("les pastilles d'activité", () => {
  const comptoir = {
    id: "a1",
    name: "Le Comptoir",
    color: "teal",
    dossiers: [
      { id: "d-clients", name: "Clients", icon: "users" },
      { id: "d-fournisseurs", name: "Fournisseurs", icon: null },
    ],
  };
  const coaching = {
    id: "a2",
    name: "VM Coaching",
    color: "pink",
    dossiers: [{ id: "d-clients-vm", name: "Clients", icon: null }],
  };
  const sujets = [
    { id: "s1", activityId: "a1" },
    { id: "s2", activityId: "a2" },
    { id: "s3", activityId: "a1" },
    { id: "s4", activityId: null },
  ];

  it("se montrent à partir de deux activités : avec une seule, il n'y a rien à choisir", () => {
    expect(pastillesVisibles([])).toBe(false);
    expect(pastillesVisibles([comptoir])).toBe(false);
    expect(pastillesVisibles([comptoir, coaching])).toBe(true);
  });

  it("une activité choisie ne garde que ses sujets ; « Toutes » les garde tous", () => {
    expect(deLActivite(sujets, "a1").map((s) => s.id)).toEqual(["s1", "s3"]);
    expect(deLActivite(sujets, null)).toHaveLength(4);
  });

  it("les trois compteurs suivent l'activité", () => {
    const de = (a: string | null) =>
      compteursDesSujets({
        encours: deLActivite(sujets, a),
        termines: deLActivite([{ id: "t1", activityId: "a2" }], a),
        corbeille: [],
      });
    expect(de(null)).toEqual({ encours: 4, termines: 1, corbeille: 0 });
    expect(de("a1")).toEqual({ encours: 2, termines: 0, corbeille: 0 });
    expect(de("a2")).toEqual({ encours: 1, termines: 1, corbeille: 0 });
  });

  it("l'adresse nomme l'activité regardée ; une activité inconnue, ou une seule activité, c'est « Toutes »", () => {
    const deux = [comptoir, coaching];
    expect(activiteRegardee("a2", deux)).toBe("a2");
    expect(activiteRegardee("disparue", deux)).toBeNull();
    expect(activiteRegardee(null, deux)).toBeNull();
    expect(activiteRegardee("a1", [comptoir])).toBeNull();
  });

  it("l'adresse garde ce qu'on regarde, et rien pour ce qui est par défaut", () => {
    expect(adresseDesSujets({ ouverte: "encours", activite: null })).toBe(
      "/fil",
    );
    expect(adresseDesSujets({ ouverte: "termines", activite: "a2" })).toBe(
      "/fil?activite=a2&statut=valide",
    );
    expect(adresseDesSujets({ ouverte: "corbeille", activite: null })).toBe(
      "/fil?statut=ferme",
    );
  });
});

// LA RECHERCHE ET LES FILTRES (M39.5, planches `W-*`).

const comptoir: ActiviteDeSujets = {
  id: "a1",
  name: "Le Comptoir des Arènes",
  color: "teal",
  dossiers: [
    { id: "d-clients", name: "Clients", icon: "users" },
    { id: "d-fournisseurs", name: "Fournisseurs", icon: null },
  ],
};
const coaching: ActiviteDeSujets = {
  id: "a2",
  name: "VM Coaching",
  color: "pink",
  dossiers: [{ id: "d-clients-vm", name: "Clients", icon: null }],
};
const activites = [comptoir, coaching];

const lumen = { id: "c-lumen", name: "Atelier Lumen" };
const julie = { id: "c-julie", name: "Julie Lefèvre" };
const claire = { id: "c-claire", name: "Claire Fabre" };

type Sujet = SujetFiltrable & { id: string };
const sujet = (id: string, title: string, s: Partial<Sujet> = {}): Sujet => ({
  id,
  title,
  activityId: "a1",
  contacts: [],
  folderName: null,
  folderChainIds: [],
  urgent: false,
  isNew: false,
  waitingForReply: false,
  resolutionSuggested: false,
  ...s,
});

const nimes = sujet("s1", "Ouverture Nîmes", {
  contacts: [lumen],
  folderName: "Clients",
  folderChainIds: ["d-clients"],
});
const enseigne = sujet("s2", "Enseigne lumineuse", { contacts: [lumen] });
const mariage = sujet("s3", "Mariage Lefèvre", {
  contacts: [julie],
  folderName: "Clients",
  folderChainIds: ["d-clients"],
  urgent: true,
});
const cles = sujet("s4", "Clés du local", {
  contacts: [claire],
  waitingForReply: true,
});
const sujets = [nimes, enseigne, mariage, cles];
const titres = (liste: Sujet[]) => liste.map((s) => s.title);

describe("filtrer les sujets", () => {
  it("sans filtre, tout reste", () => {
    expect(filtrer(sujets, AUCUN_FILTRE)).toHaveLength(4);
    expect(listeRestreinte(AUCUN_FILTRE)).toBe(false);
    expect(filtresPoses(AUCUN_FILTRE)).toBe(0);
  });

  it("par contact : les sujets qui le nomment", () => {
    const f = { ...AUCUN_FILTRE, contact: "c-lumen" };
    expect(titres(filtrer(sujets, f))).toEqual([
      "Ouverture Nîmes",
      "Enseigne lumineuse",
    ]);
    expect(filtresPoses(f)).toBe(1);
  });

  it("par dossier : les siens ; « sans dossier » : ceux qui n'en ont pas", () => {
    expect(
      titres(filtrer(sujets, { ...AUCUN_FILTRE, dossier: "d-clients" })),
    ).toEqual(["Ouverture Nîmes", "Mariage Lefèvre"]);
    expect(
      titres(filtrer(sujets, { ...AUCUN_FILTRE, dossier: SANS_DOSSIER })),
    ).toEqual(["Enseigne lumineuse", "Clés du local"]);
  });

  it("par état : urgent, en attente", () => {
    expect(
      titres(filtrer(sujets, { ...AUCUN_FILTRE, etat: "urgent" })),
    ).toEqual(["Mariage Lefèvre"]);
    expect(
      titres(filtrer(sujets, { ...AUCUN_FILTRE, etat: "attente" })),
    ).toEqual(["Clés du local"]);
    expect(filtrer(sujets, { ...AUCUN_FILTRE, etat: "nouveau" })).toEqual([]);
  });

  it("les filtres se croisent", () => {
    const f = { ...AUCUN_FILTRE, contact: "c-lumen", dossier: "d-clients" };
    expect(titres(filtrer(sujets, f))).toEqual(["Ouverture Nîmes"]);
    expect(filtresPoses(f)).toBe(2);
  });

  it("ce qu'on tape se cherche dans l'intitulé, le contact et le dossier, sans casse ni accent", () => {
    const q = (texte: string) =>
      titres(filtrer(sujets, { ...AUCUN_FILTRE, q: texte }));
    expect(q("lum")).toEqual(["Ouverture Nîmes", "Enseigne lumineuse"]);
    expect(q("NIMES")).toEqual(["Ouverture Nîmes"]);
    expect(q("cles")).toEqual(["Clés du local"]);
    expect(q("clients")).toEqual(["Ouverture Nîmes", "Mariage Lefèvre"]);
    expect(q("   ")).toHaveLength(4);
    expect(normaliser("  Clés ")).toBe("cles");
  });

  it("la recherche restreint la liste sans être un filtre posé", () => {
    const f = { ...AUCUN_FILTRE, q: "lum" };
    expect(listeRestreinte(f)).toBe(true);
    expect(filtresPoses(f)).toBe(0);
  });

  it("la confirmation d'un geste dit combien de tâches restent", () => {
    expect(resteAFaire(3)).toBe("Il reste 3 tâches à faire dans ce sujet.");
    expect(resteAFaire(1)).toBe("Il reste 1 tâche à faire dans ce sujet.");
  });

  it("dit ce qu'il reste", () => {
    expect(compteDeSujets(2)).toBe("2 sujets");
    expect(compteDeSujets(1)).toBe("1 sujet");
    expect(compteDeSujets(0)).toBe("Aucun sujet");
  });
});

describe("le filtre Dossier n'existe que dans une activité", () => {
  it("l'activité regardée propose ses dossiers ; « Toutes » aucun ; la seule du compte, toujours", () => {
    expect(activiteDesDossiers("a1", activites)?.name).toBe(
      "Le Comptoir des Arènes",
    );
    expect(activiteDesDossiers(null, activites)).toBeNull();
    expect(activiteDesDossiers(null, [coaching])?.id).toBe("a2");
  });

  it("l'adresse ne pose un dossier que dans son activité", () => {
    const demande = { dossier: "d-clients" };
    expect(filtresDemandes(demande, "a1", activites).dossier).toBe("d-clients");
    // Sur « Toutes », ou dans une autre activité : il tombe.
    expect(filtresDemandes(demande, null, activites).dossier).toBeNull();
    expect(filtresDemandes(demande, "a2", activites).dossier).toBeNull();
    expect(
      filtresDemandes({ dossier: SANS_DOSSIER }, "a2", activites).dossier,
    ).toBe(SANS_DOSSIER);
  });

  it("l'adresse pose un contact, un état connu, et ce qu'on tape", () => {
    expect(
      filtresDemandes(
        { contact: "c-lumen", etat: "urgent", q: "lum" },
        null,
        activites,
      ),
    ).toEqual({ contact: "c-lumen", dossier: null, etat: "urgent", q: "lum" });
    expect(filtresDemandes({ etat: "inconnu" }, null, activites).etat).toBe(
      null,
    );
    expect(filtresDemandes({}, null, activites)).toEqual(AUCUN_FILTRE);
  });

  it("l'adresse garde les filtres posés", () => {
    expect(
      adresseDesSujets({
        ouverte: "encours",
        activite: "a1",
        filtres: {
          contact: "c-lumen",
          dossier: "d-clients",
          etat: "urgent",
          q: "",
        },
      }),
    ).toBe("/fil?activite=a1&dossier=d-clients&contact=c-lumen&etat=urgent");
    expect(
      adresseDesSujets({
        ouverte: "encours",
        activite: null,
        filtres: AUCUN_FILTRE,
      }),
    ).toBe("/fil");
  });
});

describe("ce que la recherche propose", () => {
  const matiere = {
    activites,
    contacts: contactsDesSujets(sujets),
    sujets,
  };

  it("les contacts des sujets, les plus présents d'abord", () => {
    expect(matiere.contacts).toEqual([
      { ...lumen, sujets: 2 },
      { ...claire, sujets: 1 },
      { ...julie, sujets: 1 },
    ]);
  });

  it("rien avant deux lettres", () => {
    expect(suggestions("c", matiere)).toEqual([]);
    expect(suggestions("  ", matiere)).toEqual([]);
  });

  it("un dossier se trouve depuis n'importe où, et vient avec son activité", () => {
    const trouvees = suggestions("cl", matiere);
    expect(
      trouvees.map((s) =>
        s.genre === "dossier"
          ? `${s.nom} · ${s.activite.name}`
          : `${s.nom} (${s.genre})`,
      ),
    ).toEqual([
      "Clients · Le Comptoir des Arènes",
      "Clients · VM Coaching",
      "Claire Fabre (contact)",
      "Clés du local (sujet)",
    ]);
  });

  it("des contacts puis des sujets ; ce qui commence par le texte passe devant", () => {
    expect(
      suggestions("lum", matiere).map((s) => `${s.genre}:${s.nom}`),
    ).toEqual(["contact:Atelier Lumen", "sujet:Enseigne lumineuse"]);
    expect(
      suggestions("le", matiere).map((s) => `${s.genre}:${s.nom}`),
    ).toEqual([
      "contact:Julie Lefèvre",
      "sujet:Mariage Lefèvre",
      "sujet:Clés du local",
    ]);
  });

  it("l'ordre des genres se choisit : la page Conversations nomme les sujets avant les contacts", () => {
    expect(
      suggestions("le", matiere, ["dossier", "sujet", "contact"]).map(
        (s) => `${s.genre}:${s.nom}`,
      ),
    ).toEqual([
      "sujet:Mariage Lefèvre",
      "sujet:Clés du local",
      "contact:Julie Lefèvre",
    ]);
  });
});

describe("ce qu'une liste vide dit", () => {
  it("rien en cours : Relvo ouvre les sujets", () => {
    expect(listeVide("encours", { boiteReliee: true })).toEqual({
      titre: "Aucun sujet en cours.",
      detail: "Relvo en ouvre un dès qu'un message le demande.",
    });
  });

  it("rien en cours et aucune boîte : on mène à la relier", () => {
    const vide = listeVide("encours", { boiteReliee: false });
    expect(vide.titre).toBe("Aucun sujet en cours.");
    expect(vide.lien).toEqual({ href: "/activites", mot: "Relier une boîte" });
  });

  it("les terminés et la corbeille apprennent le geste qui les remplit", () => {
    expect(listeVide("termines", { boiteReliee: true })).toEqual({
      titre: "Aucun sujet terminé.",
      detail: "Glissez un sujet vers la droite pour le terminer.",
    });
    expect(listeVide("corbeille", { boiteReliee: false })).toEqual({
      titre: "La corbeille est vide.",
      detail: "Glissez un sujet vers la gauche pour l'y mettre.",
    });
  });
});
