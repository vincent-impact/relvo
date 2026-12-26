import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChoixDeCouleur } from "@/components/activites/choix-de-couleur";
import { LigneDeDossier } from "@/components/activites/ligne-de-dossier";
import { CorpsDeLigne } from "@/components/parametres/ligne";
import {
  ECHEC_DE_LA_SUPPRESSION,
  ECHEC_DU_RETRAIT,
  ACTIVITES_EN_CHEMIN,
  ACTIVITES,
  activiteModifiee,
  activitePrete,
  bandeauDeLaSuppression,
  bandeauDuDeplacement,
  bandeauDuDossierSupprime,
  CHANGER_D_ACTIVITE,
  consigneDuDossier,
  aChangeDActivites,
  aLActivite,
  aReconnecter,
  depuisLeDernierMessage,
  auxActivites,
  type BoiteDeFiche,
  direDeLActivite,
  direDeLaBoite,
  direDeLaMessagerie,
  direDeWhatsApp,
  dossierModifie,
  estDepliee,
  etiquetteDeLActivite,
  etatDeLaBoite,
  etatDeWhatsApp,
  FEUILLE_DE_BOITE,
  FEUILLE_DE_WHATSAPP,
  gestesDeLActivite,
  gestesDuDossier,
  ficheDeLActivite,
  relierAvecGoogleDepuis,
  relierUneBoiteDepuis,
  relierWhatsAppDepuis,
  MENU_DE_DOSSIER,
  metierSaisi,
  MODIFIER_L_ACTIVITE,
  MESSAGERIES_EN_ATTENTE,
  MOT_A_RELIER,
  MOT_DU_MAINTIEN,
  motDeLaPoignee,
  motDeLaReconnexion,
  motDeLInterrupteur,
  motDuPli,
  nomsDesActivites,
  NOUVEAU_DOSSIER,
  nouveauDossier,
  ongletDemande,
  ongletsDeLActivite,
  RETRAIT_DE_WHATSAPP,
  retraitDeLaBoite,
  SANS_MESSAGERIE,
  sansMessagerie,
  suiteDuDeplacement,
  suppressionDeLActivite,
  suppressionDuDossier,
  sujetsDuDossier,
  titreDuSertA,
} from "@/lib/construction";
import { FOLDER_ICONS, iconeDuDossierEcrit } from "@/lib/folders";
import { ICONES_DE_LA_REGLE } from "@relvo/db/icone-de-dossier";

// L'ESPACE DE CONSTRUCTION (M45, planches `A-*`) : ce que la page Activités
// dit et où elle mène.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

describe("l'arborescence activités › dossiers (M45.1)", () => {
  const boites = (...courtes: string[]) => courtes.map((nom) => ({ nom }));

  it("la bande d'une activité dit ses messageries, puis ses dossiers", () => {
    expect(
      direDeLActivite({
        boites: boites(
          "contact@exemple.fr",
          "compta@exemple.fr",
          "rh@exemple.fr",
          "direction@exemple.fr",
        ),
        whatsapp: true,
        dossiers: 3,
      }),
    ).toBe("4 boîtes · WhatsApp · 3 dossiers");
    // Une seule boîte se nomme.
    expect(
      direDeLActivite({
        boites: boites("coach@exemple.fr"),
        whatsapp: true,
        dossiers: 2,
      }),
    ).toBe("coach@exemple.fr · WhatsApp · 2 dossiers");
    expect(
      direDeLActivite({
        boites: boites("perso@exemple.fr"),
        whatsapp: false,
        dossiers: 1,
      }),
    ).toBe("perso@exemple.fr · 1 dossier");
    expect(direDeLActivite({ boites: [], whatsapp: true, dossiers: 0 })).toBe(
      "WhatsApp · Aucun dossier",
    );
  });

  it("sans boîte ni WhatsApp, elle le dit", () => {
    expect(direDeLActivite({ boites: [], whatsapp: false, dossiers: 1 })).toBe(
      "Aucune messagerie · 1 dossier",
    );
  });

  it("toucher un dossier ouvre la page Sujets filtrée sur lui", () => {
    expect(sujetsDuDossier("act-1", "dos-9")).toBe(
      "/fil?activite=act-1&dossier=dos-9",
    );
    const html = renderToStaticMarkup(
      createElement(LigneDeDossier, {
        href: sujetsDuDossier("act-1", "dos-9"),
        nom: "Fournisseurs",
        icone: "boxes",
        couleur: "var(--activite-sarcelle)",
        enCours: 3,
      }),
    );
    expect(html).toContain('href="/fil?activite=act-1&amp;dossier=dos-9"');
    expect(html).toContain("Fournisseurs");
    expect(html).toContain("3 sujets");
    // La couleur est celle de l'activité : la tranche la porte.
    expect(html).toContain("background:var(--activite-sarcelle)");
  });

  it("la bande ouvre la fiche de l'activité", () => {
    expect(ACTIVITES).toBe("/activites");
    expect(ficheDeLActivite("act-1")).toBe("/activites/act-1");
    expect(lire("src/components/activites/arbre.tsx")).toMatch(
      /href=\{ficheDeLActivite\(a\.id\)\}/,
    );
  });

  it("la première activité est dépliée, les autres non — et tout se replie", () => {
    const rien = new Set<string>();
    expect(estDepliee("a", "a", rien)).toBe(true);
    expect(estDepliee("b", "a", rien)).toBe(false);
    // Ce qu'on a touché depuis s'inverse : tout peut être replié, ou déplié.
    expect(estDepliee("a", "a", new Set(["a"]))).toBe(false);
    expect(estDepliee("b", "a", new Set(["a", "b"]))).toBe(true);
    expect(motDuPli("VM Coaching", false)).toBe("Déplier VM Coaching");
    expect(motDuPli("VM Coaching", true)).toBe("Replier VM Coaching");
  });

  it("la page s'ouvre depuis Paramètres et lit le domaine", () => {
    const page = lire("src/app/(shell)/(app)/activites/page.tsx");
    expect(page).toMatch(
      /EnteteDEcran\s+retour=\{PARAMETRES\}\s+titre="Activités"/,
    );
    // « Ajouter une activité » est le « + » de l'en-tête, jamais une ligne de
    // la liste — et un compte qui attend son passage ne l'a pas.
    expect(page).toMatch(/attend \? null : \(\s+<BoutonAjouter/);
    expect(page).not.toContain("ligne-ajouter");
    expect(page).toMatch(/arbreDesActivites\(db\)/);
    // Sans cases chiffrées : c'est l'espace de construction, pas celui de travail.
    expect(page).not.toMatch(/CasesDeSujets|cases-de-sujets/);
  });
});

// La fiche d'une activité (M45.3, planches `A-Fiche-Messageries`,
// `A-Fiche-Dossiers`, `A-Fiche-Instructions`).
describe("la fiche d'une activité (M45.3)", () => {
  const comptoir = { id: "c", name: "Le Comptoir des Arènes" };
  const coaching = { id: "v", name: "VM Coaching" };
  const perso = { id: "p", name: "Personnel" };
  const now = new Date("2026-12-19T10:00:00+01:00");
  const boite = (b: Partial<BoiteDeFiche> = {}): BoiteDeFiche => ({
    nom: "contact@exemple.fr",
    activites: [comptoir],
    dernierMessage: null,
    enLecture: false,
    statut: "connected",
    provider: "gmail",
    ...b,
  });

  it("a trois onglets, et s'ouvre sur ses messageries", () => {
    expect(ongletDemande(undefined)).toBe("messageries");
    expect(ongletDemande("dossiers")).toBe("dossiers");
    expect(ongletDemande("instructions")).toBe("instructions");
    expect(ongletDemande("journal")).toBe("messageries");
    expect(ficheDeLActivite("c")).toBe("/activites/c");
    expect(ficheDeLActivite("c", "messageries")).toBe("/activites/c");
    expect(ficheDeLActivite("c", "instructions")).toBe(
      "/activites/c?onglet=instructions",
    );
  });

  it("compte ce que chaque onglet tient : les messageries qui la servent, ses dossiers, ses instructions", () => {
    const onglets = ongletsDeLActivite(
      {
        boites: [
          boite(),
          boite({ nom: "compta@exemple.fr", activites: [comptoir, coaching] }),
          // Une boîte qui ne sert aucune activité se montre, sans compter.
          boite({ nom: "perdue@exemple.fr", activites: [] }),
        ],
        whatsapp: boite({ nom: "WhatsApp", activites: [comptoir] }),
        dossiers: [1, 2, 3],
        instructions: [1, 2],
      },
      "c",
    );
    expect(onglets.map((o) => [o.mot, o.compte])).toEqual([
      ["Messageries", 3],
      ["Dossiers", 3],
      ["Instructions", 2],
    ]);
    // WhatsApp ne compte que s'il sert cette activité.
    expect(
      ongletsDeLActivite(
        {
          boites: [],
          whatsapp: boite({ activites: [coaching] }),
          dossiers: [],
          instructions: [],
        },
        "c",
      )[0]!.compte,
    ).toBe(0);
  });

  it("fond l'article d'un nom derrière « à »", () => {
    expect(aLActivite("VM Coaching")).toBe("à VM Coaching");
    expect(aLActivite("Le Comptoir des Arènes")).toBe("au Comptoir des Arènes");
    expect(aLActivite("Les Halles")).toBe("aux Halles");
    expect(aLActivite("La Table")).toBe("à La Table");
    expect(auxActivites([comptoir, coaching])).toBe(
      "au Comptoir des Arènes et à VM Coaching",
    );
    expect(auxActivites([comptoir, coaching, perso])).toBe(
      "au Comptoir des Arènes, à VM Coaching et à Personnel",
    );
  });

  it("une boîte partagée le dit dans la liste", () => {
    expect(
      direDeLaBoite(boite({ activites: [comptoir, coaching] }), "c", now),
    ).toMatchObject({
      dire: "E-mail · sert aussi à VM Coaching",
      alerte: false,
    });
    // Vue de l'autre activité, c'est l'autre nom.
    expect(
      direDeLaBoite(boite({ activites: [comptoir, coaching] }), "v", now).dire,
    ).toBe("E-mail · sert aussi au Comptoir des Arènes");
  });

  it("sinon une boîte dit qu'elle est lue, ou quand elle a reçu son dernier message", () => {
    expect(direDeLaBoite(boite({ enLecture: true }), "c", now).dire).toBe(
      "E-mail · lecture en cours",
    );
    expect(
      direDeLaBoite(
        boite({ dernierMessage: new Date("2026-12-19T08:12:00+01:00") }),
        "c",
        now,
      ).dire,
    ).toBe("E-mail · dernier message à 8 h 12");
    expect(
      direDeLaBoite(
        boite({ dernierMessage: new Date("2026-12-18T18:00:00+01:00") }),
        "c",
        now,
      ).dire,
    ).toBe("E-mail · dernier message hier");
    // Aucune date qu'on n'ait pas : elle ne dit que ce qu'elle est.
    expect(direDeLaBoite(boite(), "c", now).dire).toBe("E-mail");
  });

  it("une boîte à relier avec Google le dit à la place d'« E-mail », sans alerte (M45.10)", () => {
    const aRelier = (plus: Partial<BoiteDeFiche> = {}) =>
      boite({ aPasserAuRelais: true, ...plus });
    expect(
      direDeLaBoite(
        aRelier({ dernierMessage: new Date("2026-12-19T08:12:00+01:00") }),
        "c",
        now,
      ),
    ).toEqual({
      dire: "dernier message à 8 h 12",
      alerte: false,
      aReconnecter: false,
      avecGoogle: true,
      empeche: null,
    });
    expect(
      direDeLaBoite(aRelier({ activites: [comptoir, coaching] }), "c", now)
        .dire,
    ).toBe("sert aussi à VM Coaching");
    // Rien à ajouter : le mot violet suffit.
    expect(direDeLaBoite(aRelier(), "c", now).dire).toBe("");
    // Ce qui presse passe devant : elle ne se lit plus, elle ne range rien.
    expect(
      direDeLaBoite(aRelier({ statut: "disconnected" }), "c", now),
    ).toMatchObject({ aReconnecter: true, avecGoogle: false });
    expect(direDeLaBoite(aRelier({ activites: [] }), "c", now)).toMatchObject({
      alerte: true,
      avecGoogle: false,
    });
    // Une boîte ordinaire ne le dit pas.
    expect(direDeLaBoite(boite(), "c", now).avecGoogle).toBe(false);
    // Son geste lance le parcours pour CETTE boîte, et ramène à la fiche.
    expect(relierAvecGoogleDepuis("act-1", "canal-1")).toBe(
      "/parcours/boite?retour=%2Factivites%2Fact-1&relais=canal-1",
    );
  });

  it("une boîte qui ne sert aucune activité demande l'attention", () => {
    expect(direDeLaBoite(boite({ activites: [] }), "c", now)).toMatchObject({
      dire: "Ne sert aucune activité",
      alerte: true,
    });
  });

  it("WhatsApp dit qui d'autre il sert, qu'il serve cette activité ou non", () => {
    const w = (activites: BoiteDeFiche["activites"]) =>
      boite({ nom: "WhatsApp", activites });
    expect(direDeWhatsApp(w([comptoir, coaching]), "c", now)).toMatchObject({
      sert: true,
      dire: "Sert aussi à VM Coaching",
      alerte: false,
    });
    expect(direDeWhatsApp(w([comptoir, coaching]), "p", now)).toMatchObject({
      sert: false,
      dire: "Sert au Comptoir des Arènes et à VM Coaching",
      alerte: false,
    });
    expect(direDeWhatsApp(w([comptoir]), "c", now).dire).toBe(
      "Ne sert que cette activité",
    );
    expect(direDeWhatsApp(w([]), "c", now)).toMatchObject({
      sert: false,
      dire: "Ne sert aucune activité",
      alerte: true,
    });
  });

  it("la ligne d'une messagerie est celle des réglages, un cran plus serrée", () => {
    const html = renderToStaticMarkup(
      createElement(CorpsDeLigne, {
        serree: true,
        icone: null,
        label: "perdue@exemple.fr",
        dire: "Ne sert aucune activité",
        alerte: true,
      }),
    );
    expect(html).toContain("perdue@exemple.fr");
    expect(html).toContain("text-attente-texte");
    expect(html).toContain("size-10");
  });

  it("lit le domaine, réconcilie l'état des boîtes, et relie une boîte à l'activité d'où l'on part", () => {
    const page = lire("src/app/(shell)/(app)/activites/[id]/page.tsx");
    expect(page).toMatch(/ouvrirLActivite\(db, id\)/);
    expect(page).toMatch(/avecLeurEtat\(db, fiche\.boites\)/);
    expect(page).toMatch(/notFound\(\)/);
    // « Relier une boîte e-mail » lance le parcours (M46.5), qui sait de
    // quelle activité on part et y ramène.
    expect(relierUneBoiteDepuis("75714856-b7a5-4543-b482-202aa0407daf")).toBe(
      "/parcours/boite?retour=%2Factivites%2F75714856-b7a5-4543-b482-202aa0407daf&activite=75714856-b7a5-4543-b482-202aa0407daf",
    );
    expect(lire("src/server/actions/activites.ts")).not.toMatch(
      /relierUneBoiteAction/,
    );
    // La boîte sert l'activité, et elle seule : le lien se pose avec le canal préparé.
    expect(lire("src/server/gmail/relier.ts")).toMatch(
      /setChannelActivities\(db, \{\s+channelId: prepare\.channel\.id,\s+activityIds: \[activite\],/,
    );
  });

  it("les instructions d'une activité s'écrivent dans sa fiche, l'ajout après la liste", () => {
    const fiche = lire("src/components/activites/fiche.tsx");
    expect(fiche).toMatch(/domicile=\{\{ activityId: activite\.id \}\}/);
    expect(fiche).toMatch(/ajoutEnFin/);
  });
});

// Une activité sans messagerie (M45.2, planches `A-Arbre-Relier`,
// `A-Fiche-Relier`) : « À relier », sans blocage.
describe("une activité sans messagerie (M45.2)", () => {
  it("porte « À relier » quand ni boîte ni WhatsApp ne la sert", () => {
    expect(sansMessagerie({ boites: [], whatsapp: false })).toBe(true);
    expect(sansMessagerie({ boites: [], whatsapp: true })).toBe(false);
    expect(
      sansMessagerie({
        boites: [{ nom: "perso@exemple.fr" }],
        whatsapp: false,
      }),
    ).toBe(false);
    expect(MOT_A_RELIER).toBe("À relier");
    const sans = { boites: [], whatsapp: false, aReconnecter: false };
    expect(etiquetteDeLActivite(sans)).toBe("À relier");
    expect(etiquetteDeLActivite({ ...sans, whatsapp: true })).toBeNull();
    const arbre = lire("src/components/activites/arbre.tsx");
    expect(arbre).toMatch(/etiquetteDeLActivite\(a\)/);
    expect(arbre).toMatch(/bg-attente-fond[^"]*text-attente-texte/);
  });

  it("une messagerie à reconnecter passe devant : la bande mène de Paramètres à la fiche où elle se reconnecte", () => {
    expect(
      etiquetteDeLActivite({
        boites: [{ nom: "perso@exemple.fr" }],
        whatsapp: false,
        aReconnecter: true,
      }),
    ).toBe("À reconnecter");
    expect(
      etiquetteDeLActivite({ boites: [], whatsapp: false, aReconnecter: true }),
    ).toBe("À reconnecter");
  });

  it("sa fiche le dit dans la voix de Relvo, avec le geste qui y remédie — rien n'est bloqué", () => {
    expect(SANS_MESSAGERIE).toEqual({
      titre: "Aucune messagerie",
      phrase:
        "Sans boîte ni WhatsApp, je ne peux rien ranger dans cette activité.",
    });
    const messageries = lire("src/components/activites/messageries.tsx");
    // La carte remplace la phrase de l'onglet, et porte le bouton.
    expect(messageries).toMatch(
      /aRelier \? \(\s+<div className="[^"]*bg-attente-fond/,
    );
    // Le geste mène au parcours « Relier une boîte e-mail » — plus de feuille.
    expect(
      messageries.split("href={relierUneBoiteDepuis(activityId)}"),
    ).toHaveLength(3);
    expect(messageries).not.toMatch(/setFeuille\(|<Sheet\b/);
    // Les deux autres onglets restent ouverts : la fiche ne dépend pas d'elle.
    expect(lire("src/components/activites/fiche.tsx")).not.toMatch(
      /sansMessagerie|aRelier/,
    );
  });
});

// La feuille d'une boîte (M45.4, planches `A-Boite`, `A-Boite-Changer`,
// `A-Boite-Retirer`).
describe("la feuille d'une boîte (M45.4)", () => {
  const now = new Date("2026-12-19T10:00:00+01:00");

  it("dit son état : reliée, et ce qu'on sait d'elle de plus récent", () => {
    expect(
      etatDeLaBoite(
        {
          statut: "connected",
          provider: "gmail",
          enLecture: false,
          dernierMessage: new Date("2026-12-19T08:12:00+01:00"),
        },
        now,
      ),
    ).toEqual({
      ton: "ok",
      titre: "Connectée",
      phrase: "Dernier message à 8 h 12",
      aReconnecter: false,
    });
    expect(
      etatDeLaBoite(
        {
          statut: "connected",
          provider: "gmail",
          enLecture: true,
          dernierMessage: null,
        },
        now,
      ).phrase,
    ).toBe("Je lis son courrier récent.");
    // Une boîte sans configuration n'a rien à reconnecter.
    expect(aReconnecter({ statut: null })).toBe(false);
    expect(aReconnecter({ statut: "connected" })).toBe(false);
    expect(aReconnecter({ statut: "error" })).toBe(true);
    expect(
      etatDeLaBoite(
        {
          statut: null,
          provider: null,
          enLecture: false,
          dernierMessage: null,
        },
        now,
      ),
    ).toEqual({
      ton: "ok",
      titre: "Connectée",
      phrase: "Aucun message reçu pour l’instant.",
      aReconnecter: false,
    });
  });

  it("nomme ce qu'elle sert, et « Modifier » ouvre un interrupteur par activité", () => {
    expect(FEUILLE_DE_BOITE.sertA).toBe("Elle sert à");
    expect(
      nomsDesActivites([{ id: "c", name: "Le Comptoir des Arènes" }]),
    ).toBe("Le Comptoir des Arènes");
    expect(
      nomsDesActivites([
        { id: "c", name: "Le Comptoir des Arènes" },
        { id: "v", name: "VM Coaching" },
      ]),
    ).toBe("Le Comptoir des Arènes et VM Coaching");
    expect(nomsDesActivites([])).toBe("Aucune activité");
    expect(titreDuSertA("contact@exemple.fr")).toBe(
      "contact@exemple.fr sert à",
    );
    const feuille = lire("src/components/activites/feuille-de-boite.tsx");
    expect(feuille).toMatch(/<InterrupteursDActivites/);
    // L'interrupteur est celui du registre, jamais un dessin de plus.
    expect(feuille).toMatch(/from "@\/components\/ui\/switch"/);
  });

  it("le jeu part en entier, seulement s'il a changé, et ce qui est déjà rangé ne bouge pas", () => {
    expect(aChangeDActivites(["c"], new Set(["c"]))).toBe(false);
    expect(aChangeDActivites(["c", "v"], new Set(["v", "c"]))).toBe(false);
    expect(aChangeDActivites(["c"], new Set(["c", "v"]))).toBe(true);
    expect(aChangeDActivites(["c"], new Set(["v"]))).toBe(true);
    expect(aChangeDActivites(["c"], new Set())).toBe(true);
    expect(FEUILLE_DE_BOITE.regle).toContain(
      "Ce qui est déjà rangé ne bouge pas.",
    );
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /setChannelActivities\(db, \{ channelId, activityIds \}\)/,
    );
  });

  it("retirer une boîte se confirme, en rouge, en disant ce que cela efface", () => {
    expect(retraitDeLaBoite("contact@exemple.fr")).toMatchObject({
      question: "Retirer contact@exemple.fr ?",
      phrase:
        "Les messages et les pièces reçus par cette boîte seront effacés de Relvo, et la boîte sera déconnectée. Cela ne se défait pas.",
      confirmer: "Retirer la boîte",
      garder: "Annuler",
    });
    const feuille = lire("src/components/activites/feuille-de-boite.tsx");
    expect(feuille).toMatch(/<FeuilleDeConfirmation/);
    expect(feuille).toMatch(/ton="efface"/);
    // Le retrait est celui de toujours : la ligne part, la file efface les fichiers.
    expect(feuille).toMatch(/deleteChannelAction\(channelId\)/);
  });
});

// Une boîte à reconnecter (M45.5, planches `A-Boite-Alerte`,
// `A-Boite-Reconnecter`).
describe("les messageries d'un compte qui attend ses activités (M37)", () => {
  const now = new Date("2026-12-19T10:00:00+01:00");
  const hier = new Date("2026-12-18T18:00:00+01:00");
  const seule = (b: Partial<BoiteDeFiche> = {}): BoiteDeFiche => ({
    nom: "rh@exemple.fr",
    activites: [],
    dernierMessage: hier,
    enLecture: false,
    statut: "connected",
    provider: "unipile",
    ...b,
  });

  it("disent ce que Relvo en sait, jamais ce qu'elles servent : rien n'est encore à servir", () => {
    expect(direDeLaMessagerie(seule(), now)).toEqual({
      dire: "Dernier message hier",
      alerte: false,
      aReconnecter: false,
      avecGoogle: false,
      empeche: null,
    });
    expect(direDeLaMessagerie(seule({ enLecture: true }), now).dire).toBe(
      "Lecture en cours",
    );
    expect(direDeLaMessagerie(seule({ dernierMessage: null }), now).dire).toBe(
      "Aucun message reçu",
    );
    // Sur une fiche, la même boîte alerterait : « Ne sert aucune activité ».
    expect(direDeLaBoite(seule(), "c", now).alerte).toBe(true);
  });

  it("celle qui se tait le dit — « À reconnecter · plus rien depuis hier » —, s'ouvre, et se reconnecte chez son fournisseur ; le retour ramène à la page Activités", () => {
    expect(direDeLaMessagerie(seule({ statut: "error" }), now)).toEqual({
      dire: "plus rien depuis hier",
      alerte: false,
      aReconnecter: true,
      avecGoogle: false,
      empeche: null,
    });
    const liste = lire("src/components/activites/messageries-du-compte.tsx");
    expect(liste).toContain("d.aReconnecter ?");
    expect(liste).toContain("useGestesDeBoite(null)");
    expect(liste).toContain("motDeLaReconnexion(vue)");
    // Rien d'autre ne s'y règle : ni ce qu'elle sert, ni son retrait.
    expect(liste).not.toContain("deleteChannelAction");
    expect(liste).not.toContain("servirLesActivitesAction");
    expect(lire("src/server/actions/activites.ts")).toContain(
      'activityId ? retourVersLActivite(activityId) : "activites"',
    );
    // La page ne les montre qu'au compte qui attend son passage.
    const page = lire("src/app/(shell)/(app)/activites/page.tsx");
    expect(page).toContain(
      "const messageries = attend ? await messageriesEnAttente(db) : null;",
    );
    expect(MESSAGERIES_EN_ATTENTE.titre).toBe("Vos messageries");
  });
});

describe("une boîte à reconnecter (M45.5)", () => {
  const now = new Date("2026-12-19T10:00:00+01:00");
  const hier = new Date("2026-12-18T18:00:00+01:00");
  const enPanne = (b: Partial<BoiteDeFiche> = {}): BoiteDeFiche => ({
    nom: "rh@exemple.fr",
    activites: [{ id: "c", name: "Le Comptoir des Arènes" }],
    dernierMessage: hier,
    enLecture: false,
    statut: "error",
    provider: "gmail",
    ...b,
  });

  it("le dit dans la liste, avant tout le reste : « À reconnecter · plus rien depuis hier »", () => {
    expect(direDeLaBoite(enPanne(), "c", now)).toEqual({
      dire: "plus rien depuis hier",
      alerte: false,
      aReconnecter: true,
      avecGoogle: false,
      empeche: null,
    });
    // Même partagée, même sans activité : c'est la panne qui se dit.
    expect(
      direDeLaBoite(enPanne({ activites: [] }), "c", now).aReconnecter,
    ).toBe(true);
    // Sans message connu, le mot suffit.
    expect(
      direDeLaBoite(enPanne({ dernierMessage: null }), "c", now).dire,
    ).toBe("");
    expect(
      depuisLeDernierMessage(new Date("2026-12-19T09:12:00+01:00"), now),
    ).toBe("9 h 12");
    const liste = lire("src/components/activites/messageries.tsx");
    // Le point d'exclamation cerclé prend la place du chevron.
    expect(liste).toMatch(/d\.aReconnecter \? \(\s+<WarningCircleTrait/);
  });

  it("sa feuille dit qui ne laisse plus lire, depuis quand, et offre de la reconnecter", () => {
    expect(etatDeLaBoite(enPanne(), now)).toEqual({
      ton: "alerte",
      titre: "À reconnecter",
      phrase:
        "Google ne me laisse plus lire cette boîte. Je n’ai rien reçu d’elle depuis hier.",
      aReconnecter: true,
    });
    expect(motDeLaReconnexion(enPanne())).toBe("Reconnecter avec Google");
    // Une boîte que l'agrégateur lit encore ne nomme pas Google.
    const agregee = enPanne({ provider: "unipile", dernierMessage: null });
    expect(etatDeLaBoite(agregee, now).phrase).toBe(
      "Je ne peux plus lire cette boîte.",
    );
    expect(motDeLaReconnexion(agregee)).toBe("Reconnecter");
  });

  it("la reconnexion ramène à la fiche d'où l'on est parti, sans rien supprimer", () => {
    // La fiche d'où l'on part — ou la page Activités, pour un compte qui
    // attend les siennes.
    expect(lire("src/server/actions/activites.ts")).toContain(
      'activityId ? retourVersLActivite(activityId) : "activites"',
    );
    const action = lire("src/server/actions/channels.ts");
    // Ce qui arrive du navigateur se vérifie.
    expect(action).toMatch(/estUnRetour\(depuis\) \? depuis : "activites"/);
    // L'agrégateur ne reconnecte plus rien : ce qu'il sert encore et qui se
    // tait ouvre le parcours qui le fait PASSER — WhatsApp au serveur, une
    // boîte au relais Gmail —, et ce parcours ramène à la fiche.
    expect(action).not.toMatch(
      /createReconnectHostedAuthLink|@\/server\/unipile/,
    );
    expect(action).toMatch(
      /found\.data\.provider === "unipile"[\s\S]+?const page = activite \? ficheDeLActivite\(activite\) : ACTIVITES;[\s\S]+?adresseDuPassage\(channelId, page\)[\s\S]+?adresseDuRelais\(channelId, page\)/,
    );
  });
});

// WhatsApp (M45.6, planche `A-WhatsApp`) : un interrupteur par activité.
describe("WhatsApp, un interrupteur par activité (M45.6)", () => {
  const now = new Date("2026-12-19T10:00:00+01:00");

  it("sa ligne porte l'interrupteur de l'activité qu'on regarde, et ouvre sa feuille", () => {
    expect(motDeLInterrupteur("Le Comptoir des Arènes")).toBe(
      "WhatsApp sert au Comptoir des Arènes",
    );
    const liste = lire("src/components/activites/messageries.tsx");
    expect(liste).toMatch(/<Switch[^>]*\s+aria-label=\{motDeLInterrupteur/);
    expect(liste).toMatch(/checked=\{dW\.sert\}/);
    expect(liste).toMatch(/<FeuilleWhatsApp/);
  });

  it("un interrupteur agit tout de suite : branché il y range, débranché il n'y range plus rien", () => {
    expect(FEUILLE_DE_WHATSAPP.sertA).toBe("Il sert à");
    expect(FEUILLE_DE_WHATSAPP.regle).toBe(
      "Un seul WhatsApp par compte. Débranché d’une activité, il n’y range plus rien.",
    );
    const feuille = lire("src/components/activites/feuille-whatsapp.tsx");
    // Les interrupteurs sont ceux d'une boîte, écrits une fois ; aucun « Enregistrer ».
    expect(feuille).toMatch(/<InterrupteursDActivites/);
    expect(feuille).not.toMatch(/FEUILLE_DE_BOITE\.enregistrer/);
    expect(feuille).toMatch(/useOptimistic/);
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /serveActivity\(db, \{ channelId, activityId, sert \}\)/,
    );
  });

  it("sa feuille dit son état : connecté, son numéro, son dernier message", () => {
    expect(
      etatDeWhatsApp(
        {
          statut: "connected",
          numero: "+33 6 12 34 56 78",
          dernierMessage: new Date("2026-12-19T09:12:00+01:00"),
        },
        now,
      ),
    ).toEqual({
      ton: "ok",
      titre: "Connecté",
      phrase: "+33 6 12 34 56 78 · dernier message à 9 h 12",
      aReconnecter: false,
    });
    expect(
      etatDeWhatsApp(
        { statut: "connected", numero: null, dernierMessage: null },
        now,
      ).phrase,
    ).toBeNull();
    // À reconnecter, il le dit comme une boîte — dans sa ligne aussi.
    expect(
      etatDeWhatsApp(
        {
          statut: "error",
          numero: null,
          dernierMessage: new Date("2026-12-18T18:00:00+01:00"),
        },
        now,
      ),
    ).toEqual({
      ton: "alerte",
      titre: "À reconnecter",
      phrase:
        "Je ne peux plus lire vos messages WhatsApp. Je n’ai rien reçu depuis hier.",
      aReconnecter: true,
    });
    expect(
      direDeWhatsApp(
        {
          nom: "WhatsApp",
          activites: [{ id: "c", name: "Le Comptoir" }],
          dernierMessage: new Date("2026-12-18T18:00:00+01:00"),
          enLecture: false,
          statut: "error",
          provider: "unipile",
        },
        "c",
        now,
      ),
    ).toEqual({
      sert: true,
      dire: "plus rien depuis hier",
      alerte: false,
      aReconnecter: true,
      avecGoogle: false,
      empeche: null,
    });
  });

  it("un geste qui efface beaucoup se voit travailler, et un échec se dit — jamais un écran figé ni une page cassée", () => {
    // Les mots : ce que le bouton dit pendant le geste, et qu'il faut attendre.
    for (const mots of [
      RETRAIT_DE_WHATSAPP,
      retraitDeLaBoite("contact@comptoir-arenes.fr"),
    ]) {
      expect(mots.enCours).toBe("Retrait en cours…");
      expect(mots.attente).toContain("Gardez Relvo ouvert.");
    }
    const suppression = suppressionDeLActivite("Le Comptoir", {
      dossiers: 0,
      sujets: 0,
      taches: 0,
      instructions: 0,
      conversations: 0,
      contacts: 0,
      messageries: [],
    });
    expect(suppression.enCours).toBe("Suppression en cours…");
    expect(suppression.attente).toContain("Gardez Relvo ouvert.");
    // Un retrait est UNE transaction : en échec, rien n'est effacé — et on le dit.
    expect(ECHEC_DU_RETRAIT).toContain("rien n’a été effacé");
    // Une suppression d'activité retire d'abord ses messageries : on ne le promet pas.
    expect(ECHEC_DE_LA_SUPPRESSION).not.toContain("rien n’a été effacé");

    // La feuille de confirmation : le bouton tourne, dit ce qu'il fait, et la
    // phrase d'attente prend la place du lien qui renonce.
    const feuille = lire("src/components/shared/feuille-de-confirmation.tsx");
    expect(feuille).toMatch(/aria-busy=\{enCours\}/);
    expect(feuille).toMatch(
      /\{enCours && enCoursMot \? enCoursMot : confirmer\}/,
    );
    expect(feuille).toMatch(/\{enCours && attente \? \(\s+<p\s+role="status"/);
    for (const ecran of ["feuille-whatsapp", "feuille-de-boite"]) {
      const source = lire(`src/components/activites/${ecran}.tsx`);
      expect(source, ecran).toMatch(/enCoursMot=\{/);
      expect(source, ecran).toMatch(/attente=\{/);
    }
    const menu = lire("src/components/activites/menu-d-activite.tsx");
    expect(menu).toMatch(/\{enCours \? mots\.enCours : mots\.confirmer\}/);
    expect(menu).toMatch(/\{mots\.attente\}/);

    // Un échec ne casse pas la page : l'action le rend, l'écran le dit.
    expect(lire("src/server/actions/channels.ts")).toMatch(
      /return err\("INVALID_STATE", ECHEC_DU_RETRAIT\);/,
    );
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /return err\("INVALID_STATE", ECHEC_DE_LA_SUPPRESSION\);/,
    );
    expect(lire("src/components/activites/feuille-de-boite.tsx")).toMatch(
      /\} catch \{[\s\S]{0,200}toast\.error\(ECHEC_DU_RETRAIT\);/,
    );
    expect(menu).toMatch(
      /\} catch \{[\s\S]{0,200}toast\.error\(ECHEC_DE_LA_SUPPRESSION\);/,
    );
  });

  it("se retire comme une boîte, confirmé en rouge ; et se relie depuis une fiche, qu'il sert alors", () => {
    expect(RETRAIT_DE_WHATSAPP).toMatchObject({
      question: "Retirer WhatsApp ?",
      confirmer: "Retirer WhatsApp",
      garder: "Annuler",
    });
    expect(RETRAIT_DE_WHATSAPP.phrase).toContain("Cela ne se défait pas.");
    const feuille = lire("src/components/activites/feuille-whatsapp.tsx");
    expect(feuille).toMatch(/ton="efface"/);
    // Reconnecter et retirer : les gestes d'une boîte, écrits une fois.
    expect(feuille).toMatch(/useGestesDeBoite\(activityId\)/);
    // « Relier WhatsApp » lance son parcours (M46.7), qui sait de quelle
    // activité on part et y ramène.
    expect(relierWhatsAppDepuis("75714856-b7a5-4543-b482-202aa0407daf")).toBe(
      "/parcours/whatsapp?retour=%2Factivites%2F75714856-b7a5-4543-b482-202aa0407daf&activite=75714856-b7a5-4543-b482-202aa0407daf",
    );
    expect(lire("src/components/activites/messageries.tsx")).toMatch(
      /href=\{relierWhatsAppDepuis\(activityId\)\}/,
    );
    expect(lire("src/server/actions/activites.ts")).not.toMatch(
      /relierWhatsAppAction/,
    );
  });
});

// Créer un dossier, le changer d'activité (M45.7, planches `A-Creer-Dossier`,
// `A-Deplacer`, `A-Glisser`, `A-Fiche-Dossiers`).
describe("les dossiers se construisent ici (M45.7)", () => {
  it("un nouveau dossier a un nom, une activité, une icône — pas de couleur", () => {
    expect(NOUVEAU_DOSSIER).toMatchObject({
      geste: "Ajouter un dossier",
      titre: "Nouveau dossier",
      bouton: "Créer le dossier",
    });
    expect(
      nouveauDossier({ nom: "  Livraisons ", activityId: "c", icone: "truck" }),
    ).toEqual({ activityId: "c", name: "Livraisons", icon: "truck" });
    // Une icône n'est pas obligée ; un nom et une activité, si.
    expect(
      nouveauDossier({ nom: "Livraisons", activityId: "c", icone: null }),
    ).toEqual({ activityId: "c", name: "Livraisons", icon: null });
    expect(
      nouveauDossier({ nom: "  ", activityId: "c", icone: null }),
    ).toBeNull();
    expect(
      nouveauDossier({ nom: "Livraisons", activityId: null, icone: null }),
    ).toBeNull();
    expect(
      nouveauDossier({ nom: "x".repeat(81), activityId: "c", icone: null }),
    ).toBeNull();
    // Une grille pleine, sept par rangée ; chaque icône a le nom qu'un lecteur
    // d'écran en dit, et sa clé n'est donnée qu'une fois.
    expect(FOLDER_ICONS.length % 7).toBe(0);
    expect(lire("src/components/activites/saisie-de-dossier.tsx")).toMatch(
      /grid-cols-7/,
    );
    expect(FOLDER_ICONS.every((i) => i.nom.length > 0)).toBe(true);
    const cles = new Set(FOLDER_ICONS.map((i) => i.key));
    expect(cles.size).toBe(FOLDER_ICONS.length);
    // Toute icône que le titre d'un dossier peut appeler se dessine.
    expect(ICONES_DE_LA_REGLE.filter((c) => !cles.has(c))).toEqual([]);
    // Tant qu'on n'a pas touché la grille, l'icône est celle du titre qu'on écrit.
    expect(iconeDuDossierEcrit("Administratif", null)).toBe("files");
    expect(iconeDuDossierEcrit("Fournisseurs", null)).toBe("boxes");
    expect(iconeDuDossierEcrit("Fournisseurs", "truck")).toBe("truck");
    expect(iconeDuDossierEcrit("À venir", null)).toBeNull();
    const feuille = lire("src/components/activites/dossiers.tsx");
    // Le champ et la grille sont ceux du parcours « Créer une activité » (M46.4).
    const saisie = lire("src/components/activites/saisie-de-dossier.tsx");
    expect(saisie).toMatch(/aria-label=\{i\.nom\}/);
    expect(saisie).not.toMatch(/autoFocus/);
    expect(feuille).toMatch(/<ChampDeDossier/);
    expect(feuille).toMatch(/<GrilleDIcones/);
    // L'activité se choisit par la ligne de choix commune, jamais un rond de plus.
    expect(feuille).toMatch(/<LigneDeChoix/);
    expect(feuille).not.toMatch(/autoFocus/);
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /createFolderInActivity\(db, input\)/,
    );
  });

  it("« Ajouter un dossier » suit les dossiers, dans l'arbre et sur la fiche", () => {
    expect(lire("src/components/activites/arbre.tsx")).toMatch(
      /\{NOUVEAU_DOSSIER\.geste\}/,
    );
    expect(lire("src/components/activites/dossiers-de-fiche.tsx")).toMatch(
      /<LigneAjouter[\s\S]{0,80}\{NOUVEAU_DOSSIER\.geste\}/,
    );
  });

  it("changer d'activité dit ce que cela emporte", () => {
    expect(CHANGER_D_ACTIVITE).toEqual({
      titre: "Changer d’activité",
      bouton: "Déplacer le dossier",
    });
    expect(suiteDuDeplacement(3)).toBe(
      "prend la couleur de sa nouvelle activité. Ses 3 sujets le suivent.",
    );
    expect(suiteDuDeplacement(1)).toBe(
      "prend la couleur de sa nouvelle activité. Son sujet le suit.",
    );
    expect(suiteDuDeplacement(0)).toBe(
      "prend la couleur de sa nouvelle activité.",
    );
    expect(bandeauDuDeplacement("VM Coaching")).toBe("Passé dans VM Coaching");
    const feuilles = lire("src/components/activites/dossiers.tsx");
    // Le même geste depuis la feuille et depuis le glisser, et il s'annule.
    expect(feuilles).toMatch(/export function useDeplacement/);
    expect(feuilles).toMatch(
      /changerDActiviteAction\(dossier\.id, dossier\.activityId\)/,
    );
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /moveFolderToActivity\(db, folderId, activityId\)/,
    );
  });

  it("un dossier porte une poignée dès qu'il a où aller, et se glisse dans l'arbre", () => {
    expect(motDeLaPoignee("Fournisseurs")).toBe(
      "Changer Fournisseurs d’activité",
    );
    const avec = renderToStaticMarkup(
      createElement(LigneDeDossier, {
        href: "/fil?activite=c&dossier=d",
        nom: "Fournisseurs",
        icone: "boxes",
        couleur: "#0f9f8f",
        enCours: 3,
        poignee: { mot: motDeLaPoignee("Fournisseurs"), onToucher: () => {} },
      }),
    );
    expect(avec).toContain('aria-label="Changer Fournisseurs d’activité"');
    // La poignée est à côté du lien, jamais dedans.
    expect(avec).toMatch(/<\/a><button/);
    const sans = renderToStaticMarkup(
      createElement(LigneDeDossier, {
        href: "/fil",
        nom: "Clients",
        icone: null,
        couleur: "#0f9f8f",
        enCours: 0,
      }),
    );
    expect(sans).not.toContain("<button");
    const arbre = lire("src/components/activites/arbre.tsx");
    // Avec une seule activité, rien ne se déplace : ni poignée, ni glisser.
    expect(arbre).toMatch(/const plusieurs = activites\.length > 1/);
    expect(arbre).toMatch(/plusieurs \? \(\s+<DossierGlissable/);
    // Une activité ne reçoit que le dossier d'une AUTRE.
    expect(arbre).toMatch(
      /recoit=\{pris != null && pris\.activityId !== a\.id\}/,
    );
    // Les capteurs sont ceux du glisser de l'accueil, écrits une fois.
    expect(arbre).toMatch(/useGlisser\(/);
  });

  it("la consigne dit où ira le dossier qu'on tient", () => {
    expect(consigneDuDossier("VM Coaching")).toBe(
      "Relâchez pour passer dans VM Coaching",
    );
    expect(consigneDuDossier(null)).toBe("Glissez-le sur une autre activité");
  });

  it("sur la fiche, rien ne se glisse : la poignée ouvre « Changer d'activité »", () => {
    const onglet = lire("src/components/activites/dossiers-de-fiche.tsx");
    expect(onglet).not.toMatch(/dnd-kit/);
    expect(onglet).toMatch(
      /plusieurs \? \(\) => menu\.ouvrir\(dossier, "deplacer"\)/,
    );
  });
});

// Le menu d'un dossier (M45.11) : non dessiné, tranché avec le dirigeant quand
// l'ancienne fiche d'un dossier est partie.
describe("le menu d'un dossier (M45.11)", () => {
  it("modifie et supprime toujours, déplace dès qu'il y a une autre activité", () => {
    expect(gestesDuDossier(2)).toEqual(["modifier", "deplacer", "supprimer"]);
    expect(gestesDuDossier(0)).toEqual(["modifier", "supprimer"]);
    expect(MENU_DE_DOSSIER).toMatchObject({
      modifier: "Modifier le dossier",
      deplacer: "Changer d’activité",
      supprimer: "Supprimer le dossier",
    });
    const menu = lire("src/components/activites/menu-de-dossier.tsx");
    // La feuille de toutes les fiches, et les feuilles qui existent déjà.
    expect(menu).toMatch(/<FeuilleDeMenu/);
    expect(menu).toMatch(/<ChangerDActivite/);
    expect(menu).toMatch(/<ChampDeDossier/);
    expect(menu).toMatch(/<GrilleDIcones/);
    expect(menu).toMatch(/danger: geste === "supprimer"/);
    expect(menu).not.toMatch(/autoFocus/);
  });

  it("un dossier maintenu ouvre son menu — sur la fiche, et dans l'arbre", () => {
    expect(MOT_DU_MAINTIEN).toBe("Maintenez un dossier pour le modifier.");
    const onglet = lire("src/components/activites/dossiers-de-fiche.tsx");
    expect(onglet).toMatch(/useAppuiLong\(onMenu\)/);
    // Le maintien vaut même avec une seule activité : la phrase le dit toujours.
    expect(onglet).toMatch(/dossiers\.length > 0 \? ` \$\{MOT_DU_MAINTIEN\}`/);
    const arbre = lire("src/components/activites/arbre.tsx");
    // Là où un dossier se glisse, tenu puis lâché sur place ouvre son menu.
    expect(arbre).toMatch(/if \(dossier\) menu\.ouvrir\(dossier\);/);
    expect(lire("src/components/home/glisser.tsx")).toMatch(
      /Math\.hypot\(e\.delta\.x, e\.delta\.y\) <= SUR_PLACE_PX/,
    );
    // Sans autre activité rien ne se glisse : la ligne se maintient.
    expect(arbre).toMatch(/<DossierTenu/);
  });

  it("le doigt qui se lève après un maintien ne clique sur rien", () => {
    const hook = lire("src/hooks/use-appui-long.ts");
    // Sans cela, son clic tombe sur le voile de la feuille et la referme.
    expect(hook).toMatch(
      /onTouchEnd\(e: React\.TouchEvent\) \{\s+if \(vientDeTenir\.current\) e\.preventDefault\(\);/,
    );
    // Un long maintien ne fait pas toujours naître un clic : la garde se relâche.
    expect(hook).toMatch(
      /vientDeTenir\.current = false;\s+\}, APRES_LE_LACHER_MS\)/,
    );
  });

  it("la souris n'a pas de maintien : elle a son clic droit", () => {
    const hook = lire("src/hooks/use-appui-long.ts");
    // Un clic un peu lent n'est pas un maintien.
    expect(hook).toMatch(/if \(e\.pointerType === "mouse"\) return;/);
    // Le même évènement suit un doigt resté posé : il n'y ouvre rien.
    expect(hook).toMatch(/if \(souris\.current\) auClicDroit\(\);/);
  });

  it("n'écrit que ce qui a changé, et rien sans nom", () => {
    const avant = { name: "Clients", icon: "users" };
    expect(
      dossierModifie(avant, { nom: "Clients", icone: "users" }),
    ).toBeNull();
    expect(
      dossierModifie(avant, { nom: "  Clientèle ", icone: "users" }),
    ).toEqual({ name: "Clientèle" });
    expect(dossierModifie(avant, { nom: "Clients", icone: null })).toEqual({
      icon: null,
    });
    expect(dossierModifie(avant, { nom: "Clientèle", icone: "boxes" })).toEqual(
      {
        name: "Clientèle",
        icon: "boxes",
      },
    );
    expect(dossierModifie(avant, { nom: "   ", icone: "boxes" })).toBeNull();
    expect(
      dossierModifie(avant, { nom: "x".repeat(81), icone: "users" }),
    ).toBeNull();
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /updateFolderInActivity\(db, folderId, change\)/,
    );
  });

  it("supprimer n'efface rien : la feuille dit où restent ses sujets, et confirme toujours", () => {
    expect(suppressionDuDossier("Clients", 3, "VM Coaching")).toEqual({
      question: "Supprimer Clients ?",
      phrase:
        "Ses 3 sujets ne sont pas effacés : ils restent dans VM Coaching, sans dossier.",
      confirmer: "Supprimer le dossier",
      garder: "Annuler",
    });
    expect(suppressionDuDossier("Clients", 1, "VM Coaching").phrase).toBe(
      "Son sujet n’est pas effacé : il reste dans VM Coaching, sans dossier.",
    );
    expect(suppressionDuDossier("Clients", 0, "VM Coaching").phrase).toBe(
      "Il ne range aucun sujet.",
    );
    expect(bandeauDuDossierSupprime("Clients")).toBe("Clients est supprimé");
    const menu = lire("src/components/activites/menu-de-dossier.tsx");
    expect(menu).toMatch(/role="alertdialog"/);
    expect(menu).toMatch(/className="bg-urgent"/);
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /deleteFolderInActivity\(db, folderId\)/,
    );
  });
});

// Modifier une activité (M45.12) : non dessiné, tranché avec le dirigeant — son
// nom, sa couleur, son métier, avec les pièces du parcours qui la crée.
describe("modifier une activité (M45.12)", () => {
  const METIERS = [
    { cle: "restauration", nom: "Restauration", dossiers: [] },
    { cle: "batiment", nom: "Bâtiment", dossiers: [] },
  ];
  const avant = { name: "Tasty Crousty", color: "pink", metier: null };
  const saisie = {
    nom: "Tasty Crousty",
    couleur: "pink",
    metiers: [] as string[],
    mots: [] as string[],
    sansMetier: false,
  };

  it("une seule feuille, depuis le menu : le nom, la palette, les métiers du parcours", () => {
    expect(MODIFIER_L_ACTIVITE).toMatchObject({
      geste: "Modifier l’activité",
      nom: "Son nom",
      couleur: "Sa couleur",
      metier: "Son métier",
      bouton: "Enregistrer",
    });
    const menu = lire("src/components/activites/menu-d-activite.tsx");
    expect(menu).toMatch(/<ChoixDeCouleur\s+serree/);
    expect(menu).toMatch(/<EcranDuMetier\s+dansUneFeuille/);
    // Le parcours pose la même palette : elle n'est écrite qu'une fois.
    expect(lire("src/components/parcours/activite-ecrans.tsx")).toMatch(
      /<ChoixDeCouleur/,
    );
    const html = renderToStaticMarkup(
      createElement(ChoixDeCouleur, {
        nom: "Couleur de l’activité",
        couleur: "cyan",
        onCouleur: () => {},
        serree: true,
      }),
    );
    expect(html.split('role="radio"')).toHaveLength(17);
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Cyan"/);
    // Serrée : huit teintes par ligne.
    expect(html).toContain("grid-cols-8");
  });

  it("montre le métier qu'elle a : ses métiers proposés, ses mots — et rien quand rien n'est dit", () => {
    expect(metierSaisi("Bâtiment", METIERS)).toEqual({
      metiers: ["batiment"],
      mots: [],
      sansMetier: false,
    });
    expect(metierSaisi("Bâtiment, Traiteur", METIERS)).toEqual({
      metiers: ["batiment"],
      mots: ["Traiteur"],
      sansMetier: false,
    });
    // Ne pas avoir dit son métier n'est pas avoir dit « ce n'est pas un métier ».
    expect(metierSaisi(null, METIERS)).toEqual({
      metiers: [],
      mots: [],
      sansMetier: false,
    });
  });

  it("ne part que ce qui a changé", () => {
    expect(activiteModifiee(avant, saisie, METIERS)).toBeNull();
    expect(
      activiteModifiee(avant, { ...saisie, nom: " Tasty " }, METIERS),
    ).toEqual({ name: "Tasty" });
    expect(
      activiteModifiee(avant, { ...saisie, couleur: "cyan" }, METIERS),
    ).toEqual({ color: "cyan" });
    expect(
      activiteModifiee(avant, { ...saisie, metiers: ["batiment"] }, METIERS),
    ).toEqual({ metier: "Bâtiment" });
    // Plusieurs mots : ses métiers, puis ceux qu'on a ajoutés.
    expect(
      activiteModifiee(
        avant,
        { ...saisie, metiers: ["batiment"], mots: ["Traiteur"] },
        METIERS,
      ),
    ).toEqual({ metier: "Bâtiment, Traiteur" });
    // « Ce n'est pas un métier » le retire ; sans métier, il n'y a rien à retirer.
    expect(
      activiteModifiee(avant, { ...saisie, sansMetier: true }, METIERS),
    ).toBeNull();
    const batiment = { ...avant, metier: "Bâtiment" };
    expect(
      activiteModifiee(batiment, { ...saisie, sansMetier: true }, METIERS),
    ).toEqual({ metier: null });
    // Rendre son dernier mot, c'est ne plus avoir de métier.
    expect(activiteModifiee(batiment, saisie, METIERS)).toEqual({
      metier: null,
    });
    // Ouverte puis enregistrée sans y toucher, elle garde son métier tel quel.
    const ancien = { ...avant, metier: "bâtiment ,  Traiteur" };
    expect(
      activiteModifiee(
        ancien,
        { ...saisie, ...metierSaisi(ancien.metier, METIERS) },
        METIERS,
      ),
    ).toBeNull();
    // La couleur change la tranche des sujets et le point des tâches : tout se relit.
    expect(lire("src/server/actions/activites.ts")).toMatch(
      /if \(change\.color !== undefined\) revalidatePath\("\/", "layout"\)/,
    );
  });

  it("il faut un nom que nulle autre ne porte ; le métier, lui, peut manquer", () => {
    const autres = ["VM Coaching"];
    expect(activitePrete(saisie, autres)).toBe(true);
    expect(activitePrete({ ...saisie, nom: "  " }, autres)).toBe(false);
    expect(activitePrete({ ...saisie, nom: "vm coaching" }, autres)).toBe(
      false,
    );
    expect(activitePrete({ ...saisie, nom: "x".repeat(81) }, autres)).toBe(
      false,
    );
    expect(activitePrete({ ...saisie, sansMetier: true }, autres)).toBe(true);
  });
});

// Supprimer une activité (M45.8, planche `A-Supprimer`) : rien n'est effacé.
describe("le menu d'une activité, sa suppression (M45.8)", () => {
  it("le menu modifie, et supprime tant qu'il reste une autre activité", () => {
    // La dernière activité d'un compte se supprime comme les autres.
    expect(gestesDeLActivite()).toEqual(["modifier", "supprimer"]);
    const menu = lire("src/components/activites/menu-d-activite.tsx");
    // La feuille de toutes les fiches, jamais un menu de plus.
    expect(menu).toMatch(/<LignesDeMenu/);
    expect(menu).toMatch(/danger: geste === "supprimer"/);
    expect(menu).not.toMatch(/autoFocus/);
  });

  it("la suppression dit ce qu'elle EFFACE, compté, les messageries qui partent, et comment garder quelque chose", () => {
    const plein = {
      dossiers: 2,
      sujets: 5,
      taches: 1,
      instructions: 3,
      conversations: 34,
      contacts: 0,
      messageries: ["coach@vm-coaching.fr", "WhatsApp"],
    };
    expect(suppressionDeLActivite("VM Coaching", plein)).toEqual({
      question: "Supprimer VM Coaching ?",
      avertissement: "Tout ce qu’elle porte est effacé, sans retour possible.",
      efface: [
        "2 dossiers",
        "5 sujets",
        "1 tâche",
        "34 conversations",
        "3 instructions",
      ],
      messageries:
        "coach@vm-coaching.fr et WhatsApp ne servent qu’elle : ces messageries sont retirées de Relvo, avec toutes leurs conversations.",
      avant:
        "Pour garder un sujet, un dossier ou un contact, déplacez-le d’abord dans une autre activité.",
      confirmer: "Supprimer, et tout effacer",
      garder: "Annuler",
      enCours: "Suppression en cours…",
      attente:
        "J’efface tout ce qu’elle porte : cela peut prendre une minute. Gardez Relvo ouvert.",
    });
    // Une seule messagerie : au singulier. Aucune : la feuille n'en parle pas.
    expect(
      suppressionDeLActivite("X", { ...plein, messageries: ["a@b.fr"] })
        .messageries,
    ).toBe(
      "a@b.fr ne sert qu’elle : cette messagerie est retirée de Relvo, avec toutes ses conversations.",
    );
    expect(
      suppressionDeLActivite("X", { ...plein, messageries: [] }).messageries,
    ).toBeNull();
    // Vide : rien à effacer, et rien à déplacer avant.
    const vide = suppressionDeLActivite("X", {
      dossiers: 0,
      sujets: 0,
      taches: 0,
      instructions: 0,
      conversations: 0,
      contacts: 0,
      messageries: [],
    });
    expect(vide.avertissement).toBe(
      "Elle ne porte rien : il n’y a rien à effacer.",
    );
    expect(vide.efface).toEqual([]);
    expect(vide.avant).toBeNull();
  });

  it("rien ne se déplace : pas d'activité d'arrivée ; le bouton est rouge, et l'on revient à l'arborescence", () => {
    const menu = lire("src/components/activites/menu-d-activite.tsx");
    expect(menu).not.toMatch(/ChoixDActivite|arrivee|versActivityId/);
    expect(menu).toMatch(/supprimerLActiviteAction\(activite\.id\)/);
    expect(menu).toMatch(/className="bg-urgent"/);
    expect(menu).toMatch(/role="alertdialog"/);
    expect(menu).toMatch(/router\.replace\(ACTIVITES\)/);
    expect(bandeauDeLaSuppression("VM Coaching")).toEqual({
      mot: "VM Coaching est supprimée",
      detail: "Tout ce qu’elle portait est effacé",
    });
    const action = lire("src/server/actions/activites.ts");
    expect(action).toMatch(/supprimerLActivite\(db, id\)/);
    // Les messageries qui ne servaient qu'elle sont déconnectées chez leur
    // fournisseur ; leurs données de connexion ne sortent pas de l'action.
    // (M51.5 : par la frontière de ce que le canal porte, `server/comptes.ts`).
    expect(action).toMatch(/compteChezLeFournisseur\(boite\.provider\)/);
    expect(action).toMatch(/compte\.retirer\(boite\)/);
    expect(action).toMatch(
      /return \{ ok: true, data: \{ nom: r\.data\.nom \} \};/,
    );
    // Défaire une activité que Relvo vient de créer ne détruit rien.
    expect(
      readFileSync(
        join(ROOT, "../../packages/db/src/domain/echange.ts"),
        "utf8",
      ),
    ).toMatch(
      /verserLActivite\(db, \{ id: g\.id, versActivityId: autre\.id \}, CHAT\)/,
    );
  });
});

// La page Canaux est partie (M44.9) : ce qu'elle faisait en passant, la fiche
// d'une activité le fait.
describe("ce que la page des messageries faisait en passant", () => {
  const page = lire("src/app/(shell)/(app)/activites/[id]/page.tsx");
  const boites = lire("src/server/boites.ts");

  it("reprend une lecture en panne et demande celle qui manque, après la réponse", () => {
    expect(page).toMatch(/after\(\(\) => veillerSurLesLectures\(db\)\)/);
    expect(boites).toMatch(/await relancerLignesEnPanne\(db\)/);
    expect(boites).toMatch(/await demanderLecturesManquantes\(db\)/);
  });

  it("se rafraîchit au retour du fournisseur, et tant que Relvo lit une de ses boîtes", () => {
    expect(page).toMatch(/boites\.some\(\(b\) => b\.enLecture\)/);
    expect(page).toMatch(
      /connected === "1" && \(await messagerieEnRoute\(db\)\)/,
    );
    expect(page).toMatch(/seMetEnRoute \? <PollRefresh \/> : null/);
    // Borné : une connexion abandonnée ne fait pas tourner la page pour toujours.
    expect(boites).toMatch(/RETOUR_FOURNISSEUR_MS = 2 \* 60 \* 1000/);
    expect(boites).toMatch(/boiteEnMiseEnRoute\(c, maintenant\)/);
  });

  it("un retour dont on a perdu l'origine dit son motif sur la page Activités", () => {
    expect(lire("src/app/api/gmail/retour/route.ts")).toMatch(
      /if \(!etat\) return retour\("activites", "perdu"\)/,
    );
    expect(lire("src/app/(shell)/(app)/activites/page.tsx")).toMatch(
      /<ErreurDeConnexion/,
    );
  });

  it("un canal resté sans compte se reprend du geste qui relie : plus de bouton à part (PITFALLS #70)", () => {
    expect(lire("src/server/actions/channels.ts")).not.toMatch(
      /reprendreConnexionAction/,
    );
    expect(lire("src/server/gmail/relier.ts")).toMatch(
      /prepareChannelConnection\(db, \{/,
    );
  });
});

describe("un compte qui attend son passage aux activités (M37)", () => {
  it("lit que ses activités arrivent, sans geste pour en créer", () => {
    expect(ACTIVITES_EN_CHEMIN.titre).toBe("Vos activités arrivent");
    expect(ACTIVITES_EN_CHEMIN).not.toHaveProperty("lien");
    // La page le demande au domaine, et ce cas passe avant l'état vide.
    const page = lire("src/app/(shell)/(app)/activites/page.tsx");
    expect(page).toContain("passageAttendu(db)");
    expect(page.indexOf("attend ? (")).toBeLessThan(
      page.indexOf("activites.length === 0 ? ("),
    );
    expect(page.indexOf("attend ? (")).toBeGreaterThan(-1);
  });

  it("n'ouvre pas le parcours « Créer une activité », même par son adresse", () => {
    const ouverture = lire("src/app/(shell)/parcours/[cle]/page.tsx");
    expect(ouverture).toContain(
      "parcours.cle === ACTIVITE.cle && (await passageAttendu(db))",
    );
    expect(ouverture).toContain("redirect(ACTIVITES)");
  });
});
