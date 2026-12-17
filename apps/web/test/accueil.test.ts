import { describe, expect, it } from "vitest";
import {
  adresseDuMois,
  bandeauDuGlisser,
  chargeDuJour,
  compteursDesCases,
  consigneDuGlisser,
  deplacerDansLesJours,
  fenetreDuMois,
  jourAuDepart,
  jourDit,
  libelleDuJour,
  moisDemande,
  motDesAutres,
  motDesRestantes,
  renvoiVersAFaire,
  repliDe,
  salutation,
  semaineDe,
} from "../src/lib/accueil";

// L'ACCUEIL EN TROIS CASES (M38.5) — chaque case compte ce que sa liste montre.

const ouverte = { status: "open" };
const faite = { status: "done" };

describe("les compteurs des trois cases", () => {
  it("viennent des trois listes que l'accueil montre", () => {
    expect(
      compteursDesCases({
        duJour: [ouverte, ouverte],
        aFaire: Array.from({ length: 12 }, () => ouverte),
        enRetard: [ouverte],
      }),
    ).toEqual({ aujourdhui: 2, afaire: 12, retard: 1 });
  });

  it("« Aujourd'hui » compte ce qui reste : une tâche cochée reste dans la liste, pas dans le compte", () => {
    expect(
      compteursDesCases({
        duJour: [ouverte, faite, faite],
        aFaire: [],
        enRetard: [],
      }),
    ).toEqual({ aujourdhui: 1, afaire: 0, retard: 0 });
  });
});

describe("les mots de l'accueil", () => {
  it("accorde ce qui reste", () => {
    expect(motDesRestantes(1)).toBe("1 restante");
    expect(motDesRestantes(8)).toBe("8 restantes");
  });

  it("salue selon l'heure", () => {
    expect(salutation(9)).toBe("Bonjour");
    expect(salutation(17)).toBe("Bonjour");
    expect(salutation(18)).toBe("Bonsoir");
  });

  it("sous une journée vide, renvoie vers « À faire » quand quelque chose y attend", () => {
    expect(renvoiVersAFaire(12)).toBe(
      "12 tâches vous attendent dans « À faire ».",
    );
    expect(renvoiVersAFaire(1)).toBe("1 tâche vous attend dans « À faire ».");
    expect(renvoiVersAFaire(0)).toBeNull();
  });
});

// LE CALENDRIER SOUS « AUJOURD'HUI » (M38.6) — une semaine, ou un mois.

describe("la semaine et le mois de l'accueil", () => {
  it("une semaine va du lundi au dimanche, quel que soit le jour choisi", () => {
    const semaine = [
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ];
    expect(semaineDe("2026-12-14")).toEqual(semaine);
    expect(semaineDe("2026-12-17")).toEqual(semaine);
    expect(semaineDe("2026-12-20")).toEqual(semaine);
    // À cheval sur deux années.
    expect(semaineDe("2027-01-01")[0]).toBe("2026-12-28");
  });

  it("un mois se charge avec ses semaines entières et une de plus de chaque côté", () => {
    // Décembre 2026 : du lundi 30 novembre au dimanche 3 janvier.
    expect(fenetreDuMois("2026-12")).toEqual({
      du: "2026-11-23",
      au: "2027-01-10",
    });
    // Toute semaine d'un jour du mois est donc chargée, et ses voisines aussi.
    const { du, au } = fenetreDuMois("2026-12");
    for (const jour of ["2026-12-01", "2026-12-31"]) {
      const semaine = semaineDe(jour);
      expect(semaine[0]! >= du && semaine[6]! <= au).toBe(true);
    }
  });

  it("l'adresse ne porte un mois que s'il n'est pas celui d'aujourd'hui", () => {
    expect(moisDemande(undefined, "2026-12-17")).toBe("2026-12");
    expect(moisDemande("2027-02", "2026-12-17")).toBe("2027-02");
    expect(moisDemande("2027-13", "2026-12-17")).toBe("2026-12");
    expect(moisDemande("n'importe quoi", "2026-12-17")).toBe("2026-12");
    expect(adresseDuMois("2026-12", "2026-12-17")).toBe("/");
    expect(adresseDuMois("2027-01", "2026-12-17")).toBe("/?m=2027-01");
  });

  it("on arrive sur aujourd'hui, sinon sur le premier du mois", () => {
    expect(jourAuDepart("2026-12", "2026-12-17")).toBe("2026-12-17");
    expect(jourAuDepart("2027-02", "2026-12-17")).toBe("2027-02-01");
  });

  it("le point d'un jour : rouge quand ce qui reste est passé, violet sinon, rien quand tout est fait", () => {
    expect(chargeDuJour([ouverte], "2026-12-14", "2026-12-17")).toBe("retard");
    expect(chargeDuJour([ouverte], "2026-12-17", "2026-12-17")).toBe("prevu");
    expect(chargeDuJour([ouverte], "2026-12-18", "2026-12-17")).toBe("prevu");
    expect(chargeDuJour([faite], "2026-12-14", "2026-12-17")).toBeNull();
    expect(chargeDuJour(undefined, "2026-12-14", "2026-12-17")).toBeNull();
  });

  it("un jour se dit en entier à qui ne le voit pas", () => {
    const etat = { aujourdhui: "2026-12-15", choisi: "2026-12-18" };
    expect(libelleDuJour("2026-12-14", { ...etat, restantes: 1 })).toBe(
      "Lundi 14, 1 tâche en retard",
    );
    expect(libelleDuJour("2026-12-15", { ...etat, restantes: 0 })).toBe(
      "Mardi 15, aujourd'hui",
    );
    expect(libelleDuJour("2026-12-17", { ...etat, restantes: 0 })).toBe(
      "Jeudi 17, aucune tâche",
    );
    expect(libelleDuJour("2026-12-18", { ...etat, restantes: 2 })).toBe(
      "Vendredi 18, 2 tâches, sélectionné",
    );
  });
});

// « À FAIRE » ET « EN RETARD » (M38.7) — une longue liste se replie.

describe("le repli d'une longue liste", () => {
  const liste = Array.from({ length: 47 }, (_, i) => i);

  it("montre les trente premières, et dit combien attendent derrière", () => {
    const { visibles, autres } = repliDe(liste, false);
    expect(visibles).toEqual(liste.slice(0, 30));
    expect(autres).toBe(17);
    expect(motDesAutres(autres)).toBe("17 autres tâches…");
    expect(motDesAutres(1)).toBe("1 autre tâche…");
  });

  it("dépliée, elle les montre toutes ; courte, elle n'a rien à déplier", () => {
    expect(repliDe(liste, true)).toEqual({ visibles: liste, autres: 0 });
    expect(repliDe([1, 2, 3], false)).toEqual({
      visibles: [1, 2, 3],
      autres: 0,
    });
  });
});

// GLISSER UNE TÂCHE SUR UN JOUR (M38.9) — la consigne, le bandeau, le déplacement.

describe("glisser une tâche sur un jour", () => {
  it("la consigne dit où ira la tâche ; sans jour sous le doigt, ce qu'il faut faire", () => {
    expect(consigneDuGlisser("deplacer", "2026-12-17")).toBe(
      "Relâchez pour déplacer au jeudi 17",
    );
    expect(consigneDuGlisser("dater", "2026-12-16")).toBe(
      "Relâchez pour dater au mercredi 16",
    );
    expect(consigneDuGlisser("deplacer", null)).toBe(
      "Glissez sur un jour pour déplacer",
    );
    expect(consigneDuGlisser("dater", null)).toBe(
      "Glissez sur un jour pour dater",
    );
  });

  it("le bandeau dit ce qui vient d'être fait ; le premier du mois se dit « 1er »", () => {
    expect(bandeauDuGlisser("deplacer", "2026-12-17")).toBe(
      "Tâche déplacée au jeudi 17",
    );
    expect(bandeauDuGlisser("dater", "2026-12-16")).toBe(
      "Tâche datée au mercredi 16",
    );
    expect(jourDit("2027-01-01")).toBe("vendredi 1er");
  });

  it("la tâche quitte son jour, prend sa place à son heure dans l'autre, et son retard suit sa date", () => {
    const devis = { id: "devis", startTime: "11:00", overdue: false };
    const parJour = {
      "2026-12-15": [{ id: "rdv", startTime: "10:30", overdue: false }, devis],
      "2026-12-17": [
        { id: "matin", startTime: "09:00", overdue: false },
        { id: "soir", startTime: "18:00", overdue: false },
      ],
    };
    const apres = deplacerDansLesJours(parJour, devis, {
      de: "2026-12-15",
      vers: "2026-12-17",
      aujourdhui: "2026-12-15",
    });
    expect(apres["2026-12-15"]!.map((t) => t.id)).toEqual(["rdv"]);
    expect(apres["2026-12-17"]!.map((t) => t.id)).toEqual([
      "matin",
      "devis",
      "soir",
    ]);
    // L'état d'avant n'est pas touché : c'est lui qu'on remet si le serveur refuse.
    expect(parJour["2026-12-15"]).toHaveLength(2);

    const versHier = deplacerDansLesJours(parJour, devis, {
      de: "2026-12-15",
      vers: "2026-12-14",
      aujourdhui: "2026-12-15",
    });
    expect(versHier["2026-12-14"]![0]!.overdue).toBe(true);
  });
});
