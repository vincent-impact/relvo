import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { dejaFaitsDuCompte } from "@/lib/parcours-liste";
import {
  EcranDeLaCouleur,
  EcranDeLaFin,
  EcranDeLaMessagerie,
} from "@/components/parcours/activite-ecrans";
import {
  COULEURS_ACTIVITE_CSS,
  NOMS_DES_COULEURS_D_ACTIVITE,
} from "@/lib/activites";
import { AJOUTER_UNE_ACTIVITE, AUCUNE_ACTIVITE } from "@/lib/construction";
import { FOLDER_ICONS } from "@/lib/folders";
import { ACTIVITE, DECOUVRIR, PARCOURS, parcoursSuivant } from "@/lib/parcours";
import {
  activiteACreer,
  adresseEcrite,
  bilanDeLActivite,
  BROUILLON_VIDE,
  type BrouillonDActivite,
  couleurProposee,
  dossierAAjouter,
  dossiersALEcran,
  ECRANS_DE_L_ACTIVITE,
  ecranDeReprise,
  lireLeBrouillon,
  METIER_ECRIT,
  metierEnClair,
  metierPret,
  type MetierPropose,
  metiersTrouves,
  MOTS_DE_L_ACTIVITE as MOTS,
  nomPret,
  nomPris,
  noterLAdresse,
  numeroEcrit,
  rangDeLEcran,
  SANS_METIER,
  titreDeLaFin,
  titreDuNom,
} from "@/lib/parcours-activite";

// « CRÉER UNE ACTIVITÉ » (M46.4, planches `B-Activite-*`) : ce que le parcours
// décide sans écran — le brouillon, ce que chaque écran laisse passer, ce qui
// part à la création, ce que la fin en dit —, puis ce qui le branche.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

// Les métiers du domaine, lus de sa SOURCE : importer `@relvo/db` ici ouvrirait
// une connexion à la base, et ce test n'en a pas.
const SOURCE_DES_METIERS = readFileSync(
  join(ROOT, "../../packages/db/src/domain/metiers.ts"),
  "utf8",
);

const METIERS: MetierPropose[] = [
  {
    cle: "restauration",
    nom: "Restauration",
    dossiers: [
      { nom: "Clients", icone: "utensils" },
      { nom: "Fournisseurs", icone: "boxes" },
      { nom: "Équipe", icone: "users" },
      { nom: "Administratif", icone: "files" },
    ],
  },
  {
    cle: "batiment",
    nom: "Bâtiment",
    dossiers: [{ nom: "Chantiers", icone: "wrench" }],
  },
  { cle: "bien-etre", nom: "Bien-être", dossiers: [] },
];
const RIEN_DE_RELIE = { adresses: [], whatsapp: null };
const b = (suite: Partial<BrouillonDActivite>): BrouillonDActivite => ({
  ...BROUILLON_VIDE,
  ...suite,
});

describe("le parcours et sa place", () => {
  it("six écrans, après « Découvrir Relvo » ; un compte qui a déjà une activité ne se le voit pas proposer", () => {
    expect(ECRANS_DE_L_ACTIVITE).toEqual([
      "nom",
      "couleur",
      "metier",
      "messagerie",
      "dossiers",
      "prete",
    ]);
    expect(ACTIVITE.ecrans).toBe(ECRANS_DE_L_ACTIVITE.length);
    expect(PARCOURS.map((p) => p.cle).slice(0, 2)).toEqual([
      "decouvrir",
      "activite",
    ]);
    expect(parcoursSuivant(DECOUVRIR.cle, [])?.cle).toBe("activite");
    expect(
      parcoursSuivant(DECOUVRIR.cle, [], PARCOURS, [ACTIVITE.cle])?.cle,
    ).not.toBe("activite");
    const ecrans = lire("src/app/(shell)/parcours/[cle]/ecrans.tsx");
    // Ce que le compte a déjà vaut un parcours joué : une seule règle le dit.
    expect(ecrans).toContain(
      "aNePasProposer(faitsDe(activites, relie, attend, etats))",
    );
    expect(
      dejaFaitsDuCompte({ activites: 1, boites: [], whatsapp: false }),
    ).toEqual([ACTIVITE.cle]);
    expect(ecrans).toMatch(/^\s+activite,$/m);
  });

  it("« Ajouter une activité » lance le parcours, et y ramène (M45.9) ; un lien vers un parcours ne se précharge pas", () => {
    expect(AJOUTER_UNE_ACTIVITE.href).toBe(
      "/parcours/activite?retour=%2Factivites",
    );
    expect(AUCUNE_ACTIVITE.lien.href).toBe(AJOUTER_UNE_ACTIVITE.href);
    const page = lire("src/app/(shell)/(app)/activites/page.tsx");
    expect(page).toContain("AJOUTER_UNE_ACTIVITE.href");
    expect(page.split("prefetch={false}")).toHaveLength(3);
  });

  it("le brouillon se relit sans confiance, et on ne crée pas deux fois", () => {
    expect(lireLeBrouillon(null)).toEqual(BROUILLON_VIDE);
    expect(lireLeBrouillon("n'importe quoi")).toEqual(BROUILLON_VIDE);
    expect(lireLeBrouillon({ nom: 12 })).toEqual(BROUILLON_VIDE);
    expect(lireLeBrouillon({ nom: "Coaching", inconnu: 1 }).nom).toBe(
      "Coaching",
    );
    const dernier = rangDeLEcran("prete");
    // Sans activité créée, jamais le dernier écran ; créée, que lui.
    expect(ecranDeReprise(3, BROUILLON_VIDE)).toBe(3);
    expect(ecranDeReprise(dernier, BROUILLON_VIDE)).toBe(0);
    expect(ecranDeReprise(99, BROUILLON_VIDE)).toBe(0);
    const creee = b({
      creee: { id: "a", nom: "Coaching", dossiers: 0, reliees: [], notees: [] },
    });
    expect(ecranDeReprise(0, creee)).toBe(dernier);
    expect(ecranDeReprise(2, creee)).toBe(dernier);
  });
});

describe("son nom, sa couleur", () => {
  it("le titre dit si c'est la première ; un nom déjà porté se refuse, sans casse ni accent", () => {
    expect(titreDuNom(false)).toBe("Créons votre première activité.");
    expect(titreDuNom(true)).toBe("Une nouvelle activité.");
    const prises = ["Le Comptoir des Arènes"];
    expect(nomPris("le comptoir des arenes ", prises)).toBe(true);
    expect(nomPris("Le Comptoir", prises)).toBe(false);
    expect(nomPret("  ", prises)).toBe(false);
    expect(nomPret("VM Coaching", prises)).toBe(true);
    expect(nomPret("LE COMPTOIR DES ARÈNES", prises)).toBe(false);
    expect(nomPret("x".repeat(81), [])).toBe(false);
  });

  it("la première couleur libre se propose ; chaque couleur a un nom pour qui ne la voit pas", () => {
    const palette = Object.keys(COULEURS_ACTIVITE_CSS);
    expect(couleurProposee(palette, [])).toBe("teal");
    expect(couleurProposee(palette, ["teal", "blue"])).toBe("ochre");
    expect(couleurProposee(palette, palette)).toBe("teal");
    expect(Object.keys(NOMS_DES_COULEURS_D_ACTIVITE)).toEqual(palette);
    const html = renderToStaticMarkup(
      createElement(EcranDeLaCouleur, {
        couleur: "pink",
        apercu: {
          tache: "Valider le devis",
          jour: "ven.",
          sujet: "Ouverture Nîmes",
          depuis: new Date().toISOString(),
        },
        onCouleur: () => {},
      }),
    );
    expect(html.split('role="radio"')).toHaveLength(palette.length + 1);
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Rose"/);
    // L'aperçu : une tâche et un sujet à cette couleur, qui ne se touchent pas.
    expect(html).toContain("var(--activite-rose)");
    expect(html).toContain("Ouverture Nîmes");
    expect(html).not.toContain("<a ");
  });
});

describe("son métier", () => {
  it("se cherche sans casse ni accent ; un autre s'écrit ; « ce n'est pas un métier » n'en garde aucun", () => {
    expect(metiersTrouves(METIERS, "")).toHaveLength(3);
    expect(metiersTrouves(METIERS, "bat").map((m) => m.cle)).toEqual([
      "batiment",
    ]);
    expect(metiersTrouves(METIERS, "ETRE").map((m) => m.cle)).toEqual([
      "bien-etre",
    ]);
    expect(metiersTrouves(METIERS, "paysagiste")).toEqual([]);

    expect(metierPret(b({}))).toBe(false);
    expect(metierPret(b({ metier: "restauration" }))).toBe(true);
    expect(metierPret(b({ metier: METIER_ECRIT, metierEcrit: " " }))).toBe(
      false,
    );
    expect(
      metierPret(b({ metier: METIER_ECRIT, metierEcrit: "Paysagiste" })),
    ).toBe(true);

    expect(metierEnClair(b({ metier: "batiment" }), METIERS)).toBe("Bâtiment");
    expect(
      metierEnClair(
        b({ metier: METIER_ECRIT, metierEcrit: " Paysagiste " }),
        METIERS,
      ),
    ).toBe("Paysagiste");
    expect(metierEnClair(b({ metier: SANS_METIER }), METIERS)).toBeNull();
    expect(metierEnClair(b({}), METIERS)).toBeNull();
  });

  it("les dossiers types du domaine portent des icônes du jeu de dossiers, et rien d'autre", () => {
    const icones = [...SOURCE_DES_METIERS.matchAll(/icone: "([a-z-]+)"/g)].map(
      (m) => m[1],
    );
    expect(icones.length).toBeGreaterThan(30);
    const jeu = new Set(FOLDER_ICONS.map((i) => i.key));
    expect(icones.filter((i) => !jeu.has(i!))).toEqual([]);
  });
});

describe("sa messagerie — on note, on ne relie pas", () => {
  it("une adresse se note en minuscules ; mal écrite, elle est refusée ; vide ou déjà notée, rien ne change", () => {
    expect(adresseEcrite(" Contact@Comptoir-Arenes.FR ")).toBe(
      "contact@comptoir-arenes.fr",
    );
    expect(adresseEcrite("compta@comptoir-ar")).toBeNull();
    expect(adresseEcrite("pas une adresse")).toBeNull();
    expect(noterLAdresse([], "")).toEqual({ ok: true, adresses: [] });
    expect(noterLAdresse(["a@b.fr"], "C@d.fr")).toEqual({
      ok: true,
      adresses: ["a@b.fr", "c@d.fr"],
    });
    expect(noterLAdresse(["a@b.fr"], "A@B.fr")).toEqual({
      ok: true,
      adresses: ["a@b.fr"],
    });
    expect(noterLAdresse([], "compta@")).toEqual({
      ok: false,
      erreur: MOTS.messagerie.pasUneAdresse,
    });
  });

  it("un numéro plausible passe, le domaine le met en forme", () => {
    expect(numeroEcrit("+33 6 12 34 56 78")).toBe("+33 6 12 34 56 78");
    expect(numeroEcrit("06.12.34.56.78")).toBe("06.12.34.56.78");
    expect(numeroEcrit("")).toBeNull();
    expect(numeroEcrit("12345")).toBeNull();
    expect(numeroEcrit("mon numéro")).toBeNull();
  });

  it("ce qui est déjà relié se voit ; le reste est « À relier » ; aucune connexion ne part de cet écran", () => {
    const html = renderToStaticMarkup(
      createElement(EcranDeLaMessagerie, {
        adresses: ["coach@vm-coaching.fr", "contact@comptoir.fr"],
        saisie: "",
        refus: null,
        numero: "",
        whatsapp: true,
        relie: { adresses: ["contact@comptoir.fr"], whatsapp: "+33612345678" },
        plusieurs: true,
        onSaisie: () => {},
        onAjouter: () => {},
        onReprendre: () => {},
        changer: () => {},
      }),
    );
    expect(html.split("À relier")).toHaveLength(2);
    expect(html.split("Déjà relié")).toHaveLength(3);
    expect(html).toContain("+33612345678");
    expect(html).toContain(MOTS.messagerie.plusieurs);
    // WhatsApp relié : pas de champ où écrire un numéro.
    expect(html).not.toContain('type="tel"');
    const ecrans = lire("src/components/parcours/activite-ecrans.tsx");
    const parcours = lire("src/components/parcours/creer-une-activite.tsx");
    for (const source of [ecrans, parcours]) {
      expect(source).not.toMatch(/connect[A-Z]\w+Action|relierUneBoite/);
      expect(source).not.toMatch(/autoFocus/);
    }
  });
});

describe("ses dossiers", () => {
  it("ceux du métier se proposent la première fois, et de nouveau si le métier change ; retouchés, ils restent", () => {
    const arrivee = dossiersALEcran(b({ metier: "restauration" }), METIERS);
    expect(arrivee.dossiers.map((d) => d.nom)).toEqual([
      "Clients",
      "Fournisseurs",
      "Équipe",
      "Administratif",
    ]);
    expect(arrivee.dossiersDe).toBe("restauration");
    const retouches = b({
      metier: "restauration",
      dossiersDe: "restauration",
      dossiers: [{ nom: "Clients", icone: "users" }],
    });
    expect(dossiersALEcran(retouches, METIERS).dossiers).toEqual([
      { nom: "Clients", icone: "users" },
    ]);
    expect(
      dossiersALEcran({ ...retouches, metier: "batiment" }, METIERS).dossiers,
    ).toEqual([{ nom: "Chantiers", icone: "wrench" }]);
    // Un métier écrit, ou pas de métier : rien n'est proposé.
    expect(
      dossiersALEcran(b({ metier: METIER_ECRIT }), METIERS).dossiers,
    ).toEqual([]);
    expect(
      dossiersALEcran(b({ metier: SANS_METIER }), METIERS).dossiers,
    ).toEqual([]);
  });

  it("un dossier s'ajoute avec un nom, une fois", () => {
    const la = [{ nom: "Équipe", icone: "users" }];
    expect(
      dossierAAjouter(la, { nom: " Livraisons ", icone: "truck" }),
    ).toEqual({
      dossier: { nom: "Livraisons", icone: "truck" },
    });
    expect(dossierAAjouter(la, { nom: "  ", icone: null })).toEqual({
      refus: null,
    });
    expect(dossierAAjouter(la, { nom: "equipe", icone: null })).toEqual({
      refus: MOTS.dossiers.dejaLa,
    });
  });
});

describe("la création, et la fin", () => {
  it("ce qui part : le nom, la couleur, le métier en clair, les dossiers, ce qui est noté", () => {
    expect(activiteACreer(b({ nom: " " }), METIERS, RIEN_DE_RELIE)).toBeNull();
    expect(
      activiteACreer(b({ nom: "Coaching" }), METIERS, RIEN_DE_RELIE),
    ).toBeNull();
    const plein = b({
      nom: " Le Comptoir des Arènes ",
      couleur: "teal",
      metier: "restauration",
      adresses: ["contact@comptoir.fr"],
      numero: "06 12 34 56 78",
      dossiers: [{ nom: "Clients", icone: "utensils" }],
    });
    expect(activiteACreer(plein, METIERS, RIEN_DE_RELIE)).toEqual({
      name: "Le Comptoir des Arènes",
      color: "teal",
      metier: "Restauration",
      dossiers: [{ name: "Clients", icon: "utensils" }],
      adresses: ["contact@comptoir.fr"],
      whatsapp: "06 12 34 56 78",
    });
    // « Aucun dossier pour l'instant ».
    expect(
      activiteACreer(plein, METIERS, RIEN_DE_RELIE, false)?.dossiers,
    ).toEqual([]);
    // WhatsApp déjà relié : c'est lui qui la sert — ou personne, si on l'a retiré.
    const relie = { adresses: [], whatsapp: "+33600000000" };
    expect(activiteACreer(plein, METIERS, relie)?.whatsapp).toBe(
      "+33600000000",
    );
    expect(
      activiteACreer({ ...plein, whatsapp: false }, METIERS, relie)?.whatsapp,
    ).toBeNull();
  });

  it("la fin dit ce qui est noté, ce qui est déjà relié, et les dossiers", () => {
    expect(titreDeLaFin("Le Comptoir des Arènes")).toBe(
      "Le Comptoir des Arènes est prête.",
    );
    const creee = (reliees: number, notees: number, dossiers: number) => ({
      id: "a",
      nom: "x",
      dossiers,
      reliees: Array.from({ length: reliees }, (_, i) => `r${i}`),
      notees: Array.from({ length: notees }, (_, i) => ({
        type: "email" as const,
        value: `n${i}@x.fr`,
      })),
    });
    expect(bilanDeLActivite(creee(0, 3, 4))).toEqual([
      "3 messageries notées. Aucune n’est encore reliée : c’est l’étape suivante.",
      "4 dossiers prêts, à sa couleur.",
    ]);
    expect(bilanDeLActivite(creee(0, 1, 1))).toEqual([
      "1 messagerie notée. Elle n’est pas encore reliée : c’est l’étape suivante.",
      "1 dossier prêt, à sa couleur.",
    ]);
    expect(bilanDeLActivite(creee(1, 2, 0))[0]).toBe(
      "3 messageries, dont 1 déjà reliée. Le reste se relie à l’étape suivante.",
    );
    expect(bilanDeLActivite(creee(2, 0, 0))).toEqual([
      "Ses 2 messageries sont déjà reliées.",
      "Aucun dossier pour l’instant : vous en ajouterez depuis sa fiche.",
    ]);
    expect(bilanDeLActivite(creee(1, 0, 2))[0]).toBe(
      "Sa messagerie est déjà reliée.",
    );
    expect(bilanDeLActivite(creee(0, 0, 2))[0]).toBe(
      "Aucune messagerie pour l’instant : vous la relierez depuis sa fiche.",
    );
    const html = renderToStaticMarkup(
      createElement(EcranDeLaFin, { lignes: bilanDeLActivite(creee(0, 3, 4)) }),
    );
    expect(html.split("<li")).toHaveLength(3);
    expect(html).toContain("Paramètres › Activités");
  });

  it("l'activité se crée d'un geste, par le domaine, et le parcours garde la trace ; créée, la flèche n'y ramène plus", () => {
    const action = lire("src/server/actions/parcours.ts");
    expect(action).toMatch(/fonderLActivite\(db, input/);
    expect(action).toMatch(/etape: rangDeLEcran\("prete"\)/);
    expect(action).not.toMatch(/from "next\/navigation"/);
    const parcours = lire("src/components/parcours/creer-une-activite.tsx");
    // Le dernier écran : pas de retour, la croix termine.
    expect(parcours).toMatch(/onQuitter=\{p\.croixQuiTermine\}/);
    // L'activité se crée d'un bouton, qui le dit — pas d'un glissé.
    expect(parcours).toMatch(
      /mot: MOTS\.dossiers\.creer,\s+enCours: enCreation,\s+onClick: \(\) => fonder\(true\)/,
    );
    expect(MOTS.dossiers.creer).toBe("Créer l’activité");
    // Un nom pris entre-temps ramène au premier écran.
    expect(parcours).toMatch(
      /r\.code === "CONFLICT"\) p\.aller\(rangDeLEcran\("nom"\)\)/,
    );
  });

  it("une messagerie notée qu'on relie sert son activité : les deux retours de connexion l'honorent", () => {
    for (const route of [
      "src/app/api/gmail/retour/route.ts",
      "src/app/api/webhooks/unipile/route.ts",
    ]) {
      expect(lire(route), route).toMatch(/await honorerLesNotes\(/);
    }
  });
});
