import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BOITE } from "@/lib/parcours";
import {
  BROUILLON_DE_BOITE_VIDE,
  lireLeBrouillonDeBoite,
} from "@/lib/parcours-boite";
import {
  AU_RELAIS,
  ECRANS_DU_RELAIS,
  MOTS_DU_RELAIS as MOTS,
  adresseDuRelais,
  boiteDuRelais,
  echecDuRelais,
  pointsDuRelais,
  rangDeLEcranDuRelais,
  repriseDuRelais,
  resteARelier,
  sortieDuRelais,
  texteDeLAdresse,
  titreDeLaBoiteAuRelais,
  titreDuRelais,
} from "@/lib/parcours-relais";
import { MOTIFS_DE_RETOUR } from "@/server/courrier/retour";

// « RELIER UNE BOÎTE E-MAIL », POUR UNE BOÎTE QUE LE COMPTE A DÉJÀ (M45.10,
// planches `B-Email-Google-*`) : ce que le passage décide sans écran — où l'on
// reprend, ce qu'on dit d'une autre adresse choisie chez Google, où l'on va
// ensuite —, puis ce qui y mène : la question de Relvo, la feuille de la boîte.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const PARTIR = rangDeLEcranDuRelais("cases");
const FAIT = rangDeLEcranDuRelais("reliee");
const BOITE_ = {
  nom: "contact@exemple.fr",
  adresse: "contact@comptoir-arenes.fr",
};

describe("le passage", () => {
  it("est le même parcours, plus court : six écrans, cinq étapes", () => {
    expect(ECRANS_DU_RELAIS).toEqual([
      "presentation",
      "adresse",
      "avertissement",
      "continuer",
      "cases",
      "reliee",
    ]);
    expect(AU_RELAIS).toMatchObject({
      cle: BOITE.cle,
      nom: BOITE.nom,
      ecrans: 6,
      taille: "5 étapes",
    });
    // Ni question sur les activités, ni lecture : rien de cela ne change.
    const ecran = lire("src/components/parcours/relier-a-nouveau.tsx");
    expect(ecran).not.toMatch(
      /ActivitesServies|LectureDeLaBoite|servirLesActivites/,
    );
    // Les captures sont celles du parcours, écrites une fois.
    expect(ecran).toMatch(/<EcranDeCapture/);
    expect(lire("src/components/parcours/relier-une-boite.tsx")).toMatch(
      /<EcranDeCapture/,
    );
  });

  it("dit que c'est la même boîte, que rien ne se perd, et ce qu'elle sert toujours", () => {
    expect(titreDuRelais("contact@exemple.fr")).toBe(
      "Relions contact@exemple.fr avec Google.",
    );
    expect(
      pointsDuRelais({ ...BOITE_, sert: "Le Comptoir des Arènes" }),
    ).toEqual([
      "C’est la même boîte : chez Google, gardez bien contact@comptoir-arenes.fr.",
      "Rien n’est relu, rien ne se perd : vos conversations, vos sujets et vos tâches restent.",
      "Elle sert toujours Le Comptoir des Arènes. Rien ne part sans votre accord.",
    ]);
    // Une boîte qui ne sert aucune activité ne nomme rien.
    expect(pointsDuRelais({ ...BOITE_, sert: null })[2]).toBe(
      "Rien ne part sans votre accord.",
    );
    // Google s'ouvre déjà sur son adresse : on la vérifie, on ne la saisit pas.
    expect(MOTS.adresse.titre).toBe("Vérifiez l’adresse.");
    expect(texteDeLAdresse(BOITE_.adresse)).toBe(
      "Google ouvre une page à lui, sur contact@comptoir-arenes.fr. C’est elle qu’il faut relier, pas une autre.",
    );
  });

  it("reprend au début, ou là où ce passage s'était arrêté — jamais après le départ chez Google", () => {
    const aRelier = (etape: number, duPassage: boolean) =>
      repriseDuRelais({ etape, etat: "a-relier", duPassage });
    // L'étape d'un autre passage — une boîte neuve, une autre boîte — ne vaut rien ici.
    expect(aRelier(3, false)).toBe(0);
    expect(aRelier(0, true)).toBe(0);
    expect(aRelier(2, true)).toBe(2);
    // Revenu de Google sans que ce soit fait : l'écran qui y part.
    expect(aRelier(PARTIR, true)).toBe(PARTIR);
    expect(aRelier(6, true)).toBe(PARTIR);
    expect(aRelier(Number.NaN, true)).toBe(0);
  });

  it("reliée par ce passage : « c'est fait » ; reliée avant lui : rien à montrer", () => {
    expect(
      repriseDuRelais({ etape: PARTIR, etat: "reliee", duPassage: true }),
    ).toBe(FAIT);
    expect(
      repriseDuRelais({ etape: 0, etat: "reliee", duPassage: false }),
    ).toBeNull();
    expect(titreDeLaBoiteAuRelais("contact@exemple.fr")).toBe(
      "contact@exemple.fr est reliée avec Google.",
    );
    expect(MOTS.reliee.faits).toEqual([
      "Je la lis moi-même, dès maintenant.",
      "Vos conversations, vos sujets et vos tâches n’ont pas bougé.",
    ]);
    // Rien à reprendre : la croix termine, et on ne recule pas vers Google.
    const ecran = lire("src/components/parcours/relier-a-nouveau.tsx");
    expect(ecran).toMatch(
      /onRetour=\{undefined\}\s+onQuitter=\{p\.croixQuiTermine\}/,
    );
  });

  it("la boîte du passage : celle que l'adresse nomme, sinon celle gardée en partant chez Google", () => {
    const garde = {
      ...BROUILLON_DE_BOITE_VIDE,
      channelId: "canal-1",
      relais: true,
    };
    expect(
      boiteDuRelais({
        demandee: "canal-2",
        brouillon: garde,
        pourUneAutre: false,
      }),
    ).toBe("canal-2");
    // Le retour de Google arrive par une adresse neuve.
    expect(
      boiteDuRelais({ demandee: null, brouillon: garde, pourUneAutre: false }),
    ).toBe("canal-1");
    // Une boîte de plus n'en reprend aucune.
    expect(
      boiteDuRelais({ demandee: null, brouillon: garde, pourUneAutre: true }),
    ).toBeNull();
    // Le brouillon d'une boîte neuve n'est pas celui d'un passage au relais.
    expect(
      boiteDuRelais({
        demandee: null,
        brouillon: { ...garde, relais: false },
        pourUneAutre: false,
      }),
    ).toBeNull();
    // Un brouillon d'avant, sans la marque, se relit comme celui d'une boîte neuve.
    expect(
      lireLeBrouillonDeBoite({ channelId: "c", activite: null, retour: null }),
    ).toEqual({ channelId: "c", activite: null, retour: null, relais: false });
    expect(
      lireLeBrouillonDeBoite({ channelId: "c", relais: true }).relais,
    ).toBe(true);
  });

  it("une autre adresse chez Google : « Ce n'est pas la bonne boîte », et la boîte est lue comme avant", () => {
    expect(
      echecDuRelais("autre-boite", MOTIFS_DE_RETOUR["autre-boite"], BOITE_),
    ).toEqual({
      cadre: "contact@exemple.fr n’est pas reliée avec Google",
      titre: "Ce n’est pas la bonne boîte.",
      message:
        "Chez Google, vous avez choisi une autre adresse. C’est contact@comptoir-arenes.fr qu’il faut relier.",
    });
    // Le reste se dit comme pour toute boîte, sous le même cadre.
    expect(
      echecDuRelais("perimetres", MOTIFS_DE_RETOUR.perimetres, BOITE_),
    ).toMatchObject({
      cadre: "contact@exemple.fr n’est pas reliée avec Google",
      titre: "Il manque une case.",
    });
    expect(
      echecDuRelais("refus", MOTIFS_DE_RETOUR.refus, BOITE_),
    ).toMatchObject({
      titre: "Ce n’est pas fait.",
      message: MOTIFS_DE_RETOUR.refus,
    });
    expect(MOTS.enAttendant).toBe(
      "En attendant, je continue de la lire comme avant : vous ne manquez aucun message.",
    );
    const ecran = lire("src/components/parcours/relier-a-nouveau.tsx");
    expect(ecran).toMatch(/\{MOTS\.enAttendant\}/);
    // Une boîte reliée ne montre plus d'échec.
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toMatch(
      /estUnMotifDeRetour\(erreur\) && auRelais\.etat === "a-relier"/,
    );
  });

  it("propose la boîte suivante, et dit combien il en reste", () => {
    expect(resteARelier(0)).toBeNull();
    expect(resteARelier(1)).toBe(
      "Il vous reste une boîte à relier de la même façon.",
    );
    expect(resteARelier(3)).toBe(
      "Il vous reste 3 boîtes à relier de la même façon.",
    );
    expect(adresseDuRelais("canal-2", "/activites/act-1")).toBe(
      "/parcours/boite?retour=%2Factivites%2Fact-1&relais=canal-2",
    );
    expect(adresseDuRelais("canal-2")).toBe("/parcours/boite?relais=canal-2");
  });

  it("ramène à l'activité d'où l'on est parti ; parti d'une question de Relvo, à l'accueil", () => {
    expect(sortieDuRelais("/activites/act-1")).toEqual({
      mot: "Revenir à l’activité",
      vers: "/activites/act-1",
    });
    expect(sortieDuRelais("/relvo/echanges/boite%3Acanal-1")).toEqual({
      mot: "Aller à l’accueil",
      vers: "/",
    });
    expect(sortieDuRelais("/activites")).toMatchObject({ vers: "/" });
  });
});

describe("ce qui y mène", () => {
  it("la question de Relvo ouvre le parcours — plus Google directement", () => {
    const questions = lire("src/components/relvo-chat/questions-relvo.tsx");
    expect(questions).toMatch(
      /adresseDuRelais\(\s+question\.migreBoite,\s+`\$\{window\.location\.pathname\}\$\{window\.location\.search\}`,\s+\)/,
    );
    expect(questions).not.toMatch(/migrerBoite/);
    // Elle se remet à plus tard, elle ne s'écarte pas : elle attend la boîte
    // — comme un WhatsApp à relier à nouveau (M51.15), la même règle.
    expect(questions).toMatch(
      /const aRelier = Boolean\(question\?\.migreBoite \|\| question\?\.passeWhatsApp\);/,
    );
    expect(questions).toMatch(
      /\.\.\.\(aRelier\s+\? \[\]\s+: \[\s+\{\s+key: ECARTER,/,
    );
    // WhatsApp ouvre son parcours de la même façon.
    expect(questions).toMatch(
      /adresseDuPassage\(\s+question\.passeWhatsApp,\s+`\$\{window\.location\.pathname\}\$\{window\.location\.search\}`,\s+\)/,
    );
    expect(lire("src/server/actions/relvo.ts")).not.toMatch(/migrerBoite/);
    expect(lire("src/server/actions/channels.ts")).not.toMatch(/migrerBoite/);
  });

  it("la feuille d'une boîte à relier porte le bloc violet et lance le parcours", () => {
    expect(MOTS.aRelier).toBe("À relier avec Google");
    expect(MOTS.feuille.geste).toBe("Relier avec Google");
    const feuille = lire("src/components/activites/feuille-de-boite.tsx");
    expect(feuille).toMatch(/boite\.aPasserAuRelais \? \(/);
    expect(feuille).toMatch(
      /href=\{relierAvecGoogleDepuis\(activityId, boite\.id\)\}\s+prefetch=\{false\}/,
    );
    // Une boîte à reconnecter garde son geste : ce qui presse passe devant.
    expect(feuille).toMatch(
      /etat\.aReconnecter \? \([\s\S]+?\) : boite\.aPasserAuRelais \? \(/,
    );
    // Sur la ligne, le mot est violet — une invitation, pas une alerte.
    const liste = lire("src/components/activites/messageries.tsx");
    expect(liste).toMatch(
      /d\.empeche === "bloque" \|\| d\.aReconnecter\s+\? "text-attente-texte"\s+: "text-relvo-texte"/,
    );
  });

  it("le départ chez Google n'existe que pour une boîte proposée, et le compte garde le passage avant de partir", () => {
    const relier = lire("src/server/gmail/relier.ts");
    expect(relier).toMatch(/boiteAPasserAuRelais\(db, channelId\)/);
    // Google s'ouvre sur l'adresse de la boîte, que le retour exigera.
    expect(relier).toMatch(/adresse: boite\.data\.adresse,/);
    const actions = lire("src/server/actions/parcours.ts");
    expect(actions).toMatch(
      /passerUneBoiteAuRelais\(input\.channelId, "parcours"\)/,
    );
    expect(actions).toMatch(
      /etape: rangDeLEcranDuRelais\("cases"\),\s+brouillon,/,
    );
    expect(actions).toMatch(/relais: true,/);
  });
});
