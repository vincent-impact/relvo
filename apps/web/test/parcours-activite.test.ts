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
  EcranDuMetier,
  EcranDuNom,
} from "@/components/parcours/activite-ecrans";
import {
  COULEURS_ACTIVITE_CSS,
  couleursPrises,
  NOMS_DES_COULEURS_D_ACTIVITE,
} from "@/lib/activites";
import { AJOUTER_UNE_ACTIVITE, AUCUNE_ACTIVITE } from "@/lib/construction";
import { FOLDER_ICONS } from "@/lib/folders";
import { ACTIVITE, DECOUVRIR, PARCOURS, parcoursSuivant } from "@/lib/parcours";
import {
  activiteACreer,
  adresseEcrite,
  adressesARelier,
  ajouterLeMot,
  basculerLeMetier,
  bilanDeLActivite,
  brancherLAdresse,
  BROUILLON_VIDE,
  type BrouillonDActivite,
  couleurProposee,
  dossierAAjouter,
  dossiersALEcran,
  ECRANS_DE_L_ACTIVITE,
  ecranDeReprise,
  gesteDeLaFin,
  lireLeBrouillon,
  metierEnClair,
  metierPlein,
  metierPret,
  type MetierPropose,
  metierRelu,
  metiersTrouves,
  MOT_DU_METIER_MAX,
  motAAjouter,
  MOTS_DE_L_ACTIVITE as MOTS,
  MOTS_DU_METIER_MAX,
  nomPret,
  nomPris,
  noterLAdresse,
  numeroEcrit,
  rangDeLEcran,
  retirerLeMot,
  SANS_METIER,
  signatureDuMetier,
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

describe("un parcours de formulaires : chaque écran se valide", () => {
  const parcours = lire("src/components/parcours/creer-une-activite.tsx");

  it("aucun écran ne se glisse : tous sont des formulaires, et un bouton les valide", () => {
    // Tous ses écrans, le dernier compris.
    expect(parcours).toMatch(/const commun = \{[^}]*formulaire: true,/);
    expect(parcours.split("<EcranDeParcours")).toHaveLength(7);
    expect(parcours).toMatch(
      /courant=\{rangDeLEcran\("prete"\)\}[\s\S]*?formulaire\n/,
    );
    // On n'y avance que par un bouton : rien ne passe par le glissé.
    expect(parcours).not.toMatch(/onSuivant/);
    expect(MOTS.continuer).toBe("Continuer");
    expect(parcours.split("mot: MOTS.continuer")).toHaveLength(5);
  });

  it("rien ne s'y remet à plus tard", () => {
    expect(parcours).not.toMatch(/plusTard|Plus tard/);
    expect(JSON.stringify(MOTS.messagerie)).not.toContain("Plus tard");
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

  it("des exemples à lire sous le champ — pas des noms tout faits à toucher", () => {
    expect(MOTS.nom.exemple).toBe(
      "Exemple : Personnel, Mon association, Mon entreprise.",
    );
    const html = renderToStaticMarkup(
      createElement(EcranDuNom, { nom: "", refus: null, onNom: () => {} }),
    );
    expect(html).toContain(MOTS.nom.exemple);
    expect(html).not.toContain("<button");
    expect(html).not.toContain("toucher");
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
    // Seize couleurs au moins.
    expect(palette.length).toBeGreaterThanOrEqual(16);
    // L'aperçu : une tâche et un sujet à cette couleur, qui ne se touchent pas.
    expect(html).toContain("var(--activite-rose)");
    expect(html).toContain("Ouverture Nîmes");
    expect(html).not.toContain("<a ");
  });
});

describe("une couleur déjà prise se voit, et ne se prend pas", () => {
  const palette = Object.keys(COULEURS_ACTIVITE_CSS);

  it("celles des autres activités sont retenues ; la sienne reste à soi ; la palette épuisée, plus rien ne l'est", () => {
    expect([...couleursPrises(["teal", "blue"])]).toEqual(["teal", "blue"]);
    expect([...couleursPrises(["teal", "blue"], "blue")]).toEqual(["teal"]);
    // Une clé qui n'est pas de la palette ne retient rien.
    expect([...couleursPrises(["purple"])]).toEqual([]);
    expect(couleursPrises(palette).size).toBe(0);
    expect(couleursPrises(palette, "teal").size).toBe(0);
  });

  it("à l'écran : pâlie, sous un cadenas, et le bouton ne répond pas", () => {
    const html = renderToStaticMarkup(
      createElement(EcranDeLaCouleur, {
        couleur: "ochre",
        dejaPrises: ["teal", "blue"],
        apercu: {
          tache: "Valider le devis",
          jour: "ven.",
          sujet: "Ouverture Nîmes",
          depuis: new Date().toISOString(),
        },
        onCouleur: () => {},
      }),
    );
    // Toutes se voient.
    expect(html.split('role="radio"')).toHaveLength(palette.length + 1);
    expect(html.split("disabled").length - 1).toBe(2);
    expect(html).toMatch(/aria-label="Vert d’eau — déjà prise"[^>]*disabled/);
    expect(html).toMatch(/aria-label="Bleu — déjà prise"[^>]*disabled/);
    expect(html).toContain("opacity-30");
    // Le parcours et la feuille « Modifier l'activité » la lui disent.
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toContain(
      "couleursPrises={activites.map((a) => a.color)}",
    );
    expect(lire("src/components/activites/menu-d-activite.tsx")).toMatch(
      /dejaPrises=\{autres\s+\.map\(\(a\) => a\.color\)\s+\.filter\(\(c\) => c !== activite\.color\)\}/,
    );
  });
});

describe("son métier", () => {
  const RIEN = { metiers: [], mots: [], sansMetier: false };

  it("se cherche sans casse ni accent", () => {
    expect(metiersTrouves(METIERS, "")).toHaveLength(3);
    expect(metiersTrouves(METIERS, "bat").map((m) => m.cle)).toEqual([
      "batiment",
    ]);
    expect(metiersTrouves(METIERS, "ETRE").map((m) => m.cle)).toEqual([
      "bien-etre",
    ]);
    expect(metiersTrouves(METIERS, "paysagiste")).toEqual([]);
  });

  it("on en prend PLUSIEURS, on en rend ; il en faut un pour valider", () => {
    expect(metierPret(RIEN)).toBe(false);
    const un = basculerLeMetier(RIEN, "restauration");
    expect(un.metiers).toEqual(["restauration"]);
    expect(metierPret(un)).toBe(true);
    const deux = basculerLeMetier(un, "batiment");
    expect(deux.metiers).toEqual(["restauration", "batiment"]);
    expect(metierEnClair(deux, METIERS)).toBe("Restauration, Bâtiment");
    // Le toucher de nouveau le rend.
    expect(basculerLeMetier(deux, "restauration").metiers).toEqual([
      "batiment",
    ]);
    // En prendre un, c'est dire que c'en est un.
    expect(basculerLeMetier(SANS_METIER, "batiment").sansMetier).toBe(false);
  });

  it("on ajoute SES PROPRES MOTS : une fois chacun, sans virgule ; un métier proposé est pris, pas recopié", () => {
    const avec = ajouterLeMot(RIEN, "  Traiteur ", METIERS);
    expect(avec.mots).toEqual(["Traiteur"]);
    expect(metierPret(avec)).toBe(true);
    expect(ajouterLeMot(avec, "traiteur", METIERS)).toBe(avec);
    expect(ajouterLeMot(avec, "   ", METIERS)).toBe(avec);
    // La virgule sépare les mots sur l'activité : un mot n'en porte pas.
    expect(ajouterLeMot(RIEN, "Épicerie, fine", METIERS).mots).toEqual([
      "Épicerie fine",
    ]);
    expect(ajouterLeMot(RIEN, "x".repeat(80), METIERS).mots[0]).toHaveLength(
      MOT_DU_METIER_MAX,
    );
    const pris = ajouterLeMot(avec, "batiment", METIERS);
    expect(pris).toMatchObject({ metiers: ["batiment"], mots: ["Traiteur"] });
    expect(metierEnClair(pris, METIERS)).toBe("Bâtiment, Traiteur");
    expect(retirerLeMot(pris, "Traiteur").mots).toEqual([]);
    // Ce qu'on a écrit dans la recherche s'ajoute — si rien ne le porte déjà.
    expect(motAAjouter(avec, "Paysagiste", METIERS)).toBe("Paysagiste");
    expect(motAAjouter(avec, "bâtiment", METIERS)).toBeNull();
    expect(motAAjouter(avec, "TRAITEUR", METIERS)).toBeNull();
    expect(motAAjouter(avec, "  ", METIERS)).toBeNull();
  });

  it("six mots au plus, proposés et ajoutés confondus", () => {
    expect(MOTS_DU_METIER_MAX).toBe(6);
    let c = basculerLeMetier(RIEN, "restauration");
    for (const mot of ["a", "b", "c", "d", "e"]) {
      c = ajouterLeMot(c, mot, METIERS);
    }
    expect(metierPlein(c)).toBe(true);
    expect(ajouterLeMot(c, "f", METIERS)).toBe(c);
    expect(basculerLeMetier(c, "batiment")).toBe(c);
    // Plein, on peut encore en rendre un.
    expect(basculerLeMetier(c, "restauration").metiers).toEqual([]);
    // Ce que l'activité portera tient dans ce que le domaine garde.
    const domaine = readFileSync(
      join(ROOT, "../../packages/db/src/domain/activities.ts"),
      "utf8",
    );
    const max = Number(domaine.match(/METIER_MAX = (\d+)/)![1]);
    expect(MOTS_DU_METIER_MAX * (MOT_DU_METIER_MAX + 2)).toBeLessThanOrEqual(
      max,
    );
  });

  it("« ce n'est pas un métier » n'en garde aucun ; rien de pris n'écrit rien", () => {
    expect(metierEnClair(SANS_METIER, METIERS)).toBeNull();
    expect(metierEnClair(RIEN, METIERS)).toBeNull();
    expect(
      metierEnClair(
        { metiers: ["batiment"], mots: [], sansMetier: true },
        METIERS,
      ),
    ).toBeNull();
  });

  it("le métier qu'une activité porte se relit : ses métiers proposés, ses mots — sans rien abréger", () => {
    expect(metierRelu("Bâtiment", METIERS)).toEqual({
      metiers: ["batiment"],
      mots: [],
      sansMetier: false,
    });
    expect(metierRelu("Restauration, Traiteur , bien-être", METIERS)).toEqual({
      metiers: ["restauration", "bien-etre"],
      mots: ["Traiteur"],
      sansMetier: false,
    });
    // Ne pas avoir dit son métier n'est pas avoir dit « ce n'est pas un métier ».
    expect(metierRelu(null, METIERS)).toEqual(RIEN);
    const long = "Vente et location de matériel de plongée sous-marine";
    expect(metierRelu(long, METIERS).mots).toEqual([long]);
    expect(metierEnClair(metierRelu(long, METIERS), METIERS)).toBe(long);
  });

  it("à l'écran : des puces qu'on prend, ses mots qui se retirent, et de quoi en ajouter", () => {
    const html = renderToStaticMarkup(
      createElement(EcranDuMetier, {
        metiers: METIERS,
        choix: { metiers: ["batiment"], mots: ["Traiteur"], sansMetier: false },
        changer: () => {},
      }),
    );
    // Plusieurs se prennent : des puces qu'on enfonce, pas un choix unique.
    expect(html).not.toContain('role="radio"');
    expect(html.split('aria-pressed="true"')).toHaveLength(3);
    expect(html).toContain('aria-label="Retirer Traiteur"');
    expect(html).toContain(MOTS.metier.ajouter);
    expect(html).toContain(MOTS.metier.chercher);
    // Dans la feuille : pas de recherche, et « ce n'est pas un métier » en puce.
    const feuille = renderToStaticMarkup(
      createElement(EcranDuMetier, {
        metiers: METIERS,
        choix: SANS_METIER,
        changer: () => {},
        dansUneFeuille: true,
      }),
    );
    expect(feuille).not.toContain('role="search"');
    expect(feuille).toMatch(/aria-pressed="true"[^>]*>Ce n’est pas un métier/);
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

describe("ses messageries — on note, on ne relie pas", () => {
  it("l'écran dit de TOUTES les renseigner", () => {
    expect(MOTS.messagerie.titre).toBe("Ses messageries.");
    expect(MOTS.messagerie.texte).toBe(
      "Renseignez ici toutes les boîtes de messagerie de votre activité.",
    );
  });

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

  it("ce qui est déjà relié se branche d'un interrupteur ; le reste est « À relier » ; aucune connexion ne part de cet écran", () => {
    const relie = {
      adresses: ["contact@comptoir.fr", "compta@comptoir.fr"],
      whatsapp: "+33612345678",
    };
    const html = renderToStaticMarkup(
      createElement(EcranDeLaMessagerie, {
        adresses: ["coach@vm-coaching.fr", "contact@comptoir.fr"],
        saisie: "",
        refus: null,
        numero: "",
        whatsapp: true,
        relie,
        plusieurs: true,
        onSaisie: () => {},
        onAjouter: () => {},
        onReprendre: () => {},
        onBrancher: () => {},
        changer: () => {},
      }),
    );
    // Les deux boîtes reliées et WhatsApp : trois interrupteurs — la boîte
    // prise et WhatsApp allumés, l'autre boîte éteinte, mais proposée.
    expect(html.split('role="switch"')).toHaveLength(4);
    expect(html.split('aria-checked="true"')).toHaveLength(3);
    expect(html).toContain("compta@comptoir.fr sert cette activité");
    expect(html.split("Déjà relié")).toHaveLength(4);
    // L'adresse qu'aucune boîte ne porte : notée, à relier.
    expect(html.split("À relier")).toHaveLength(2);
    expect(
      adressesARelier(["coach@vm-coaching.fr", "contact@comptoir.fr"], relie),
    ).toEqual(["coach@vm-coaching.fr"]);
    expect(html).toContain("+33612345678");
    // Une adresse se valide là où on l'écrit : aucune ligne « Ajouter une
    // adresse » sous le champ ; un « + » au bout du champ, dès qu'on a écrit.
    expect(html).not.toContain('data-slot="ligne-ajouter"');
    expect(html).not.toContain(MOTS.messagerie.ajouter);
    const ecrit = renderToStaticMarkup(
      createElement(EcranDeLaMessagerie, {
        adresses: [],
        saisie: "contact@comptoir.fr",
        refus: null,
        numero: "",
        whatsapp: true,
        relie,
        plusieurs: false,
        onSaisie: () => {},
        onAjouter: () => {},
        onReprendre: () => {},
        onBrancher: () => {},
        changer: () => {},
      }),
    );
    expect(ecrit).toMatch(/<button[^>]*aria-label="Ajouter une adresse"/);
    expect(ecrit).not.toContain('data-slot="ligne-ajouter"');
    // Un numéro relié ne se barre plus : il se branche.
    expect(html).not.toContain("line-through");
    expect(html).toContain(MOTS.messagerie.plusieurs);
    // WhatsApp relié : pas de champ où écrire un numéro.
    expect(html).not.toContain('type="tel"');
    expect(brancherLAdresse(["a@b.fr"], "c@d.fr", true)).toEqual([
      "a@b.fr",
      "c@d.fr",
    ]);
    expect(brancherLAdresse(["a@b.fr", "c@d.fr"], "a@b.fr", false)).toEqual([
      "c@d.fr",
    ]);
    expect(brancherLAdresse(["a@b.fr"], "a@b.fr", true)).toEqual(["a@b.fr"]);
    const ecrans = lire("src/components/parcours/activite-ecrans.tsx");
    const parcours = lire("src/components/parcours/creer-une-activite.tsx");
    for (const source of [ecrans, parcours]) {
      expect(source).not.toMatch(/connect[A-Z]\w+Action|relierUneBoite/);
      expect(source).not.toMatch(/autoFocus/);
    }
  });
});

describe("ses dossiers", () => {
  it("ceux de ses métiers se proposent la première fois, et de nouveau s'ils changent ; retouchés, ils restent", () => {
    const arrivee = dossiersALEcran(b({ metiers: ["restauration"] }), METIERS);
    expect(arrivee.dossiers.map((d) => d.nom)).toEqual([
      "Clients",
      "Fournisseurs",
      "Équipe",
      "Administratif",
    ]);
    expect(arrivee.dossiersDe).toBe("restauration");
    const retouches = b({
      metiers: ["restauration"],
      dossiersDe: "restauration",
      dossiers: [{ nom: "Clients", icone: "users" }],
    });
    expect(dossiersALEcran(retouches, METIERS).dossiers).toEqual([
      { nom: "Clients", icone: "users" },
    ]);
    // Un mot ajouté ne propose rien, et ne défait pas ce qu'on a retouché.
    expect(
      dossiersALEcran({ ...retouches, mots: ["Traiteur"] }, METIERS).dossiers,
    ).toEqual([{ nom: "Clients", icone: "users" }]);
    expect(
      dossiersALEcran({ ...retouches, metiers: ["batiment"] }, METIERS)
        .dossiers,
    ).toEqual([{ nom: "Chantiers", icone: "wrench" }]);
    // Plusieurs métiers : les dossiers de chacun, une fois chacun.
    const deux = dossiersALEcran(
      b({ metiers: ["batiment", "restauration"] }),
      METIERS,
    );
    expect(deux.dossiers.map((d) => d.nom)).toEqual([
      "Chantiers",
      "Clients",
      "Fournisseurs",
      "Équipe",
      "Administratif",
    ]);
    // L'ordre où on les a pris ne les repropose pas.
    expect(
      signatureDuMetier(b({ metiers: ["batiment", "restauration"] })),
    ).toBe(signatureDuMetier(b({ metiers: ["restauration", "batiment"] })));
    // Des mots à soi seulement, ou pas de métier : rien n'est proposé.
    expect(
      dossiersALEcran(b({ mots: ["Traiteur"] }), METIERS).dossiers,
    ).toEqual([]);
    expect(dossiersALEcran(b(SANS_METIER), METIERS).dossiers).toEqual([]);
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
      metiers: ["restauration"],
      mots: ["Traiteur"],
      adresses: ["contact@comptoir.fr"],
      numero: "06 12 34 56 78",
      dossiers: [{ nom: "Clients", icone: "utensils" }],
    });
    expect(activiteACreer(plein, METIERS, RIEN_DE_RELIE)).toEqual({
      name: "Le Comptoir des Arènes",
      color: "teal",
      metier: "Restauration, Traiteur",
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

  it("le bouton du dernier écran dit ce qu'il fait — pas de « Passer à la suite » sous une carte qui l'annonce", () => {
    expect(
      gesteDeLaFin("contact@comptoir.fr", { nom: "Relier WhatsApp" }),
    ).toBe("Relier contact@comptoir.fr");
    expect(gesteDeLaFin(null, { nom: "Relier WhatsApp" })).toBe(
      "Relier WhatsApp",
    );
    expect(gesteDeLaFin(null, null)).toBe("Terminer");
    expect(JSON.stringify(MOTS.prete)).not.toContain("Passer à la suite");
    const parcours = lire("src/components/parcours/creer-une-activite.tsx");
    expect(parcours).toContain("mot: gesteDeLaFin(aRelier, suite)");
    expect(parcours).not.toContain("ParcoursSuivant");
    // Deux gestes, pas trois : la suite, ou une autre activité.
    expect(parcours).toMatch(/mot: MOTS\.prete\.autre/);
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
