import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { dejaFaitsDuCompte } from "@/lib/parcours-liste";
import { CarteDEchec } from "@/components/parcours/boite-ecrans";
import { ParcoursSuivant } from "@/components/parcours/ecran";
import { BOITE_TUTORIEL } from "@/components/parcours/dessins/boite";
import { DessinALaMain } from "@/components/parcours/dessins/dessin";
import {
  WHATSAPP_CONNECTER,
  WHATSAPP_RANGER,
  WHATSAPP_RELIE,
  WHATSAPP_SAISIR,
} from "@/components/parcours/dessins/whatsapp";
import {
  CeQueRelvoFaitDeWhatsApp,
  LesEtapesDeWhatsApp,
} from "@/components/parcours/whatsapp-ecrans";
import { BOITE, PARCOURS, parcoursSuivant, WHATSAPP } from "@/lib/parcours";
import {
  BROUILLON_DE_WHATSAPP_VIDE,
  CAPTURES_DE_WHATSAPP,
  DEPART_DE_WHATSAPP,
  ECRANS_DE_WHATSAPP,
  lireLeBrouillonDeWhatsApp,
  MOTS_DE_WHATSAPP as MOTS,
  rangDeLEcranWhatsApp,
  repriseDeWhatsApp,
  ATTENTE_APRES_DEUX_CODES_MS,
  CAPTURE_DU_CODE,
  ECRANS_PAR_CODE,
  MOTS_PAR_CODE,
  PAR_CODE,
  VIE_D_UN_CODE_MS,
  codesApres,
  codesPermis,
  rangParCode,
  repriseParCode,
  adresseDuPassage,
  numeroLisible,
} from "@/lib/parcours-whatsapp";
import { estUnRetour, pageDeRetour } from "@/server/courrier/retour";

// « RELIER WHATSAPP » (M46.7) : par un code à saisir, sur la page de
// l'agrégateur réglée sur le code seul — et copié sur « Relier une boîte
// e-mail » : trois étapes dessinées, l'annonce, quatre captures. Ce que le
// parcours décide sans écran, ce que ses écrans disent, puis ce qui le branche.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const DEPART = rangDeLEcranWhatsApp(DEPART_DE_WHATSAPP);
const RELIE = rangDeLEcranWhatsApp("relie");

describe("le parcours et sa place", () => {
  it("sept écrans, six étapes ; il suit « Relier une boîte e-mail », et sort de la chaîne une fois WhatsApp relié", () => {
    expect(ECRANS_DE_WHATSAPP).toEqual([
      "presentation",
      "tutoriel",
      "numero",
      "appareils",
      "code",
      "revenir",
      "relie",
    ]);
    // On part chez l'agrégateur de la dernière capture.
    expect(DEPART).toBe(RELIE - 1);
    expect(WHATSAPP).toMatchObject({
      cle: "whatsapp",
      nom: "Relier WhatsApp",
      ecrans: ECRANS_DE_WHATSAPP.length,
      taille: "6 étapes",
    });
    expect(PARCOURS.map((p) => p.cle).slice(0, 4)).toEqual([
      "decouvrir",
      "activite",
      "boite",
      "whatsapp",
    ]);
    expect(parcoursSuivant(BOITE.cle, [])?.cle).toBe("whatsapp");
    expect(
      parcoursSuivant(BOITE.cle, [], PARCOURS, [WHATSAPP.cle])?.cle,
    ).not.toBe("whatsapp");
    const ecrans = lire("src/app/(shell)/parcours/[cle]/ecrans.tsx");
    expect(ecrans).toMatch(/^\s+whatsapp,$/m);
    // Déjà relié, il ne se propose ni après la découverte, ni après une
    // activité, ni pendant la lecture d'une boîte.
    expect(
      ecrans.split("aNePasProposer(faitsDe(activites, relie, attend, etats))"),
    ).toHaveLength(5);
    expect(
      dejaFaitsDuCompte({ activites: 0, boites: [], whatsapp: true }),
    ).toEqual([WHATSAPP.cle]);
    // « Pendant que je lis : Relier WhatsApp · 6 étapes » (planche `B-Email-7`).
    const html = renderToStaticMarkup(
      createElement(ParcoursSuivant, {
        parcours: WHATSAPP,
        annonce: "Pendant que je lis",
      }),
    );
    expect(html).toContain("Pendant que je lis");
    expect(html).toContain("Relier WhatsApp");
    expect(html).toContain("6 étapes");
  });
});

describe("ce que ses écrans disent", () => {
  it("d'abord ses trois étapes, dessinées, et le risque — dit avant de relier", () => {
    expect(MOTS.presentation.titre).toBe("Relions WhatsApp.");
    expect(MOTS.presentation.texte).toBe("Il n’y a que trois étapes.");
    const vignettes = [WHATSAPP_CONNECTER, WHATSAPP_SAISIR, WHATSAPP_RANGER];
    const html = renderToStaticMarkup(
      createElement(LesEtapesDeWhatsApp, {
        vignettes: vignettes.map((dessin) =>
          createElement(DessinALaMain, { dessin, key: dessin.dire }),
        ),
      }),
    );
    expect(html.split("<li")).toHaveLength(4);
    expect(html.split('role="img"')).toHaveLength(4);
    for (const phrase of MOTS.presentation.etapes) {
      expect(html, phrase).toContain(phrase);
    }
    expect(MOTS.presentation.etapes[1]).toContain("un code, à saisir");
    expect(html).toContain("comme WhatsApp Web, par les appareils connectés");
    expect(html).toContain("bloquer un numéro");
    // À la manière des planches : le trait d'encre, l'aplat décalé, des tokens.
    for (const d of vignettes) {
      expect(d.trace, d.dire).toContain("stroke:var(--encre)");
      expect(d.trace, d.dire).toMatch(/transform="translate\(/);
      expect(d.trace, d.dire).not.toMatch(/#[0-9a-f]{3,6}/i);
    }
    // Ils sortent de l'outil, d'une graine fixe : on ne les retouche pas à la main.
    expect(lire("src/components/parcours/dessins/whatsapp.ts")).toContain(
      "scripts/dessins/whatsapp.mjs",
    );
    expect(existsSync(join(ROOT, "scripts/dessins/whatsapp.mjs"))).toBe(true);
  });

  it("avant les captures, il dit qu'il va les montrer — le dessin de la boîte, quatre étapes là aussi", () => {
    expect(rangDeLEcranWhatsApp("tutoriel")).toBe(
      rangDeLEcranWhatsApp("numero") - 1,
    );
    expect(MOTS.tutoriel.titre).toBe("Avant de nous lancer dans la connexion.");
    expect(MOTS.tutoriel.texte).toContain("la page du code, puis WhatsApp");
    expect(BOITE_TUTORIEL.dire).toContain("quatre étapes");
    expect(Object.keys(CAPTURES_DE_WHATSAPP)).toHaveLength(4);
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toMatch(
      /WHATSAPP_CONNECTER, WHATSAPP_SAISIR, WHATSAPP_RANGER[\s\S]*?tutoriel: <DessinALaMain dessin=\{BOITE_TUTORIEL\} \/>/,
    );
    expect(lire("src/components/parcours/relier-whatsapp.tsx")).toMatch(
      /case "tutoriel":[\s\S]*?dessin=\{dessins\.tutoriel\}/,
    );
  });

  it("puis quatre captures, le geste désigné sur chacune : la page du code, WhatsApp, la saisie, le retour", () => {
    expect(Object.keys(CAPTURES_DE_WHATSAPP)).toEqual(
      ECRANS_DE_WHATSAPP.slice(
        rangDeLEcranWhatsApp("numero"),
        rangDeLEcranWhatsApp("relie"),
      ),
    );
    for (const [ecran, c] of Object.entries(CAPTURES_DE_WHATSAPP)) {
      expect(existsSync(join(ROOT, "public", c.image)), ecran).toBe(true);
      expect(c.dit, ecran).toMatch(/^Capture de /);
      expect(c.dit, ecran).toContain("désigné");
      expect(c.titre.length, ecran).toBeLessThanOrEqual(46);
    }
    const { numero, appareils, code, revenir } = CAPTURES_DE_WHATSAPP;
    // Ce qui ne se devine pas : l'indicatif, le lien sous le QR code, le retour.
    expect(numero.texte).toContain("+33, sans le premier 0");
    expect(appareils.texte).toContain("« Connecter un appareil »");
    expect(code.titre).toBe("Pas le QR code : le lien du bas.");
    expect(code.texte).toContain(
      "« Connecter plutôt avec un numéro de téléphone »",
    );
    // La page du code peut dire « échec » alors que c'est fait : on revient.
    expect(revenir.titre).toBe("Puis revenez ici.");
    expect(revenir.texte).toMatch(
      /peut afficher une erreur alors que tout s’est bien passé/,
    );
    // Une capture s'affiche d'une seule façon, celle des pages de Google.
    const ecrans = lire("src/components/parcours/whatsapp-ecrans.tsx");
    expect(ecrans).toMatch(/dessin=\{<Capture capture=\{capture\}/);
    expect(lire("src/components/parcours/boite-ecrans.tsx")).toMatch(
      /<Capture\s+capture=\{CAPTURES_DE_GOOGLE\[ecran\]\}/,
    );
    expect(ecrans).not.toMatch(/next\/image/);
    // La dernière part chercher le code : le seul bouton des captures.
    const parcours = lire("src/components/parcours/relier-whatsapp.tsx");
    expect(parcours).toMatch(
      /case "numero":\s+case "appareils":\s+case "code":\s+return \(\s+<EcranDeCaptureWhatsApp/,
    );
    expect(parcours).toMatch(
      /ecran="revenir"[\s\S]*?mot: MOTS\.partir,\s+enCours: enRoute,\s+onClick: recevoirLeCode,/,
    );
    expect(MOTS.partir).toBe("Recevoir mon code");
  });

  it("relié : ce que Relvo en fait, en trois phrases", () => {
    const html = renderToStaticMarkup(createElement(CeQueRelvoFaitDeWhatsApp));
    expect(html.split("<li")).toHaveLength(4);
    expect(html).toContain("Je lis vos conversations et vos groupes.");
    expect(html).toContain("après votre accord");
    expect(MOTS.relie.titre).toBe("WhatsApp est relié.");
  });

  it("un retour sans que ce soit fait le dit, et redonne un code", () => {
    const html = renderToStaticMarkup(
      createElement(CarteDEchec, {
        cadre: MOTS.echec.cadre,
        echec: { message: MOTS.echec.message },
      }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("WhatsApp n’est pas relié");
    expect(html).not.toContain("La boîte n’est pas reliée");
    expect(MOTS.echec.reessayer).toBe("Recevoir un autre code");
    expect(MOTS.echec.revoir).toBe("Revoir les captures");
    const parcours = lire("src/components/parcours/relier-whatsapp.tsx");
    expect(parcours).toMatch(/mot: MOTS\.echec\.reessayer/);
    // WhatsApp relié entre-temps, ou revenu connecté : plus d'échec à dire.
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toMatch(
      /echec=\{dit\(query\.erreur\) != null && !connecte && !estRelie\}/,
    );
  });
});

describe("le détour par l'agrégateur", () => {
  it("la page de l'agrégateur ne propose que le code — jamais le QR code", () => {
    const client = lire("src/server/unipile/client.ts");
    expect(client).toMatch(
      /METHODES_WHATSAPP_RETIREES = \["qrcode_auth"\] as const/,
    );
    expect(client).toMatch(
      /providers: \["WHATSAPP"\],\s+extra: \{ disabled_options: \[\.\.\.METHODES_WHATSAPP_RETIREES\] \},/,
    );
    // Le code doit rester offert : on ne retire pas les deux.
    expect(client).not.toMatch(/"pairing_code_auth"\]/);
  });

  it("avant de partir, le compte garde l'activité et la page de retour ; l'agrégateur ramène au parcours", () => {
    expect(lireLeBrouillonDeWhatsApp(null)).toEqual(BROUILLON_DE_WHATSAPP_VIDE);
    expect(lireLeBrouillonDeWhatsApp({ activite: 3, retour: "" })).toEqual(
      BROUILLON_DE_WHATSAPP_VIDE,
    );
    expect(
      lireLeBrouillonDeWhatsApp({
        activite: "a1",
        retour: "/activites/a1",
        x: 1,
      }),
    ).toEqual({ activite: "a1", retour: "/activites/a1" });
    const action = lire("src/server/actions/parcours.ts");
    expect(action).toMatch(
      /relierWhatsApp\("parcours-whatsapp", input\.activite\)/,
    );
    expect(action).toMatch(/etape: rangDeLEcranWhatsApp\(DEPART_DE_WHATSAPP\)/);
    expect(estUnRetour("parcours-whatsapp")).toBe(true);
    expect(estUnRetour("ailleurs")).toBe(false);
    expect(estUnRetour("toString")).toBe(false);
    expect(pageDeRetour("parcours-whatsapp", { connected: true })).toBe(
      "/parcours/whatsapp?connected=1",
    );
    expect(pageDeRetour("parcours-whatsapp", { erreur: "fournisseur" })).toBe(
      "/parcours/whatsapp?erreur=fournisseur",
    );
  });

  it("WhatsApp sert l'activité d'où on le relie ; lancé seul, toutes celles du compte", () => {
    // La liaison passe par la frontière de la messagerie (M51.4).
    const relier = lire("src/server/messagerie/relier.ts");
    expect(relier).toMatch(
      /const activites = activite\s+\? \[activite\]\s+: \(await listActivities\(db\)\)\.map\(\(a\) => a\.id\);/,
    );
    expect(relier).toMatch(
      /setChannelActivities\(db, \{\s+channelId: prepare\.channel\.id,\s+activityIds: activites,/,
    );
    // Une seule façon de relier WhatsApp : le parcours.
    expect(lire("src/server/actions/whatsapp.ts")).not.toMatch(
      /createWhatsAppHostedAuthLink|prepareChannelConnection/,
    );
  });

  it("on reprend sur l'écran d'où l'on part ; revenu connecté, sur « WhatsApp est relié »", () => {
    const r = (e: Partial<Parameters<typeof repriseDeWhatsApp>[0]>) =>
      repriseDeWhatsApp({ etape: 0, relie: false, connecte: false, ...e });
    expect(r({})).toBe(0);
    expect(r({ etape: DEPART })).toBe(DEPART);
    // Parti sans finir, ou revenu en échec : pas plus loin que le départ.
    expect(r({ etape: RELIE })).toBe(DEPART);
    expect(r({ etape: 99 })).toBe(DEPART);
    expect(r({ etape: -2 })).toBe(0);
    expect(r({ etape: 1.5 })).toBe(0);
    // L'agrégateur ne ramène connecté qu'après un code accepté.
    expect(r({ etape: DEPART, connecte: true })).toBe(RELIE);
    // Relié, et arrêté sur l'écran d'où l'on part : c'est fait, même si la
    // page de l'agrégateur n'a ramené nulle part ; relié avant, il se relit.
    expect(r({ etape: RELIE, relie: true })).toBe(RELIE);
    expect(r({ etape: DEPART, relie: true })).toBe(RELIE);
    expect(r({ etape: 0, relie: true })).toBe(0);
    expect(r({ etape: DEPART - 1, relie: true })).toBe(DEPART - 1);
    const parcours = lire("src/components/parcours/relier-whatsapp.tsx");
    // Déjà relié, la dernière capture ne repart pas chez l'agrégateur.
    expect(parcours).toMatch(
      /onSuivant=\{relie \? \(\) => p\.suivant\(\) : undefined\}/,
    );
    // Partir ne s'impose pas : sans croix, le départ se remet à plus tard.
    expect(parcours).toMatch(
      /relie \|\| p\.croix\s+\? undefined\s+: \{ mot: MOTS_DU_PARCOURS\.plusTard, onClick: p\.quitter \}/,
    );
    // La confirmation de l'agrégateur arrive après la page : l'écran l'attend.
    expect(parcours).toMatch(
      /\{relie \? null : <PollRefresh intervalMs=\{5_000\} \/>\}/,
    );
    expect(parcours).toMatch(/onQuitter=\{p\.croixQuiTermine\}/);
  });

  it("le compte fait foi, pas la page de l'agrégateur : parti ou revenu en échec, l'écran se relit et passe à « WhatsApp est relié »", () => {
    const parcours = lire("src/components/parcours/relier-whatsapp.tsx");
    // Partir se retient : c'est ce qui met l'écran en veille.
    expect(parcours).toMatch(
      /setParti\(true\);\s+window\.location\.assign\(r\.data\.url\);/,
    );
    expect(parcours).toMatch(/const attendu = parti \|\| echec;/);
    // Relié pendant qu'on attend : le dernier écran, sans retour d'en face.
    expect(parcours).toMatch(/attendu && relie\s+\? "relie"/);
    expect(parcours).toMatch(
      /attendu && !relie \? <PollRefresh intervalMs=\{3_000\} \/> : null/,
    );
    // L'écran d'échec ne tient pas devant un compte relié.
    expect(parcours).toMatch(/if \(echec && !relie\) \{/);
    expect(parcours.match(/\{veille\}/g)).toHaveLength(2);
    // Et l'écran du départ dit de revenir, quoi que dise la page du code.
    expect(DEPART_DE_WHATSAPP).toBe("revenir");
    expect(CAPTURES_DE_WHATSAPP.revenir.texte).toContain(
      "c’est moi qui vous dis quand c’est relié",
    );
  });
});

// PAR UN CODE, DANS RELVO (M51.11) — quand WhatsApp est servi par le serveur
// de l'organisation : le numéro se saisit ici, le code s'affiche ici, et
// l'écran passe de lui-même à « WhatsApp est relié ».
describe("par un code, dans Relvo (M51.11)", () => {
  const now = new Date("2026-12-26T12:50:00Z");
  const ilYA = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it("trois écrans, au plus court : demander le code, le saisir, la fête", () => {
    expect(ECRANS_PAR_CODE).toEqual(["numero", "saisie", "relie"]);
    // Le parcours est à sa taille : la barre compte trois écrans, pas sept.
    expect(PAR_CODE).toMatchObject({
      cle: WHATSAPP.cle,
      nom: WHATSAPP.nom,
      ecrans: 3,
    });
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).not.toMatch(
      /<RelierWhatsAppParCode[\s\S]{0,80}parcours=\{parcours\}/,
    );
    // Le premier écran demande le code — rien ne l'annonce avant.
    const ecran = lire("src/components/parcours/relier-whatsapp-par-code.tsx");
    expect(ecran).not.toMatch(/case "(presentation|tutoriel|appareils|code)"/);
    expect(ecran).toMatch(/ECRANS_PAR_CODE\[p\.ecran\] \?\? "numero"/);
    // Ce qu'il faut savoir du risque se dit toujours avant de relier.
    expect(MOTS_PAR_CODE.numero.avertissement).toMatch(/bloquer un numéro/);
    expect(ecran).toMatch(/CODE\.numero\.avertissement/);
  });

  it("où saisir le code se dit SOUS le code, en trois gestes, à côté d'une petite capture de WhatsApp", () => {
    expect(MOTS_PAR_CODE.saisie.ou.gestes).toHaveLength(3);
    expect(MOTS_PAR_CODE.saisie.ou.gestes.join(" ")).toMatch(
      /Appareils connectés[\s\S]+pas le QR code[\s\S]+Collez le code/,
    );
    // Une vraie capture de WhatsApp — plus aucune page d'en face.
    expect(CAPTURE_DU_CODE.image).toBe("/parcours/whatsapp-3.png");
    expect(existsSync(join(ROOT, "public", CAPTURE_DU_CODE.image))).toBe(true);
    expect(CAPTURE_DU_CODE.dit).not.toMatch(/page du code|anglais/i);
    const ecran = lire("src/components/parcours/relier-whatsapp-par-code.tsx");
    // Dessous, et seulement tant que le code vaut.
    expect(ecran).toMatch(
      /<LeCodeASaisir[\s\S]+?<\/LeCodeASaisir>[\s\S]+?<OuSaisirLeCode \/>/,
    );
    const blocs = lire("src/components/parcours/whatsapp-ecrans.tsx");
    expect(blocs).toMatch(/export function OuSaisirLeCode/);
    // Par le seul composant qui affiche une capture, en petit.
    expect(blocs).toMatch(/<Capture capture=\{CAPTURE_DU_CODE\} petite \/>/);
  });

  it("le dernier écran fête : un dessin à main levée, et des cotillons qui ne se jouent pas pour qui a demandé moins de mouvement", () => {
    const ecran = lire("src/components/parcours/relier-whatsapp-par-code.tsx");
    // Les deux fins — un WhatsApp neuf, un WhatsApp relié à nouveau.
    expect(ecran.match(/dessin=\{<WhatsAppEstRelie \/>\}/g)).toHaveLength(2);
    const blocs = lire("src/components/parcours/whatsapp-ecrans.tsx");
    expect(blocs).toMatch(
      /<DessinALaMain dessin=\{WHATSAPP_RELIE\} \/>\s+<Cotillons \/>/,
    );
    expect(WHATSAPP_RELIE.dire).toMatch(/relié/);
    // Décoratifs : rien à lire, rien à toucher, et aucun hasard au rendu.
    const cotillons = lire("src/components/shared/cotillons.tsx");
    expect(cotillons).toMatch(/aria-hidden/);
    expect(cotillons).toMatch(/pointer-events-none/);
    expect(cotillons).not.toMatch(/Math\.random/);
    const css = lire("src/app/globals.css");
    expect(css).toMatch(/@keyframes cotillon \{/);
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]+?\.cotillons > :nth-child\(n\) \{\s+animation: none;\s+opacity: 0;/,
    );
  });

  it("deux codes de suite, pas un troisième : après, on attend — et on sait jusqu'à quand", () => {
    expect(codesPermis(undefined, now)).toEqual({
      permis: true,
      reste: 2,
      reprise: null,
    });
    const un = codesApres(undefined, now);
    expect(un).toEqual([now.toISOString()]);
    expect(codesPermis(un, now)).toMatchObject({ permis: true, reste: 1 });
    const deux = [ilYA(40 * 60_000), ilYA(5 * 60_000)];
    expect(codesPermis(deux, now)).toEqual({
      permis: false,
      reste: 0,
      reprise: new Date(
        now.getTime() - 40 * 60_000 + ATTENTE_APRES_DEUX_CODES_MS,
      ),
    });
    // Les essais anciens ne comptent plus, et ne se gardent plus.
    const vieux = [ilYA(ATTENTE_APRES_DEUX_CODES_MS + 1000), ilYA(60_000)];
    expect(codesPermis(vieux, now)).toMatchObject({ permis: true, reste: 1 });
    expect(codesApres(vieux, now)).toHaveLength(2);
  });

  it("le compte garde QUAND un code a été demandé, jamais le code", () => {
    const garde = lireLeBrouillonDeWhatsApp({
      activite: "a",
      retour: "/",
      codes: [now.toISOString(), 12, null],
      code: "ABCD-EFGH",
    });
    expect(garde).toEqual({
      activite: "a",
      retour: "/",
      codes: [now.toISOString()],
    });
    const action = lire("src/server/actions/parcours.ts");
    // La demande se compte avant de partir ; le brouillon ne reçoit pas le code.
    expect(action).toMatch(
      /const codes = codesApres\(avant\.data\.codes, maintenant\);[\s\S]+?avancerLeParcours\([\s\S]+?demanderLeCodeWhatsApp\(/,
    );
    expect(action).not.toMatch(/brouillon[^;]*code:/);
    expect(action).toMatch(
      /codesPermis\(avant\.data\.codes, maintenant\)\.permis/,
    );
    // Le numéro s'écrit comme la messagerie l'écrit, ou il est refusé.
    expect(action).toMatch(/numeroCanonique\(input\.numero\)/);
  });

  it("on reprend au plus à l'écran du numéro : celui du code ne se reprend pas", () => {
    expect(repriseParCode({ etape: 0, relie: false })).toBe(0);
    expect(repriseParCode({ etape: rangParCode("saisie"), relie: false })).toBe(
      rangParCode("numero"),
    );
    expect(repriseParCode({ etape: 2, relie: true })).toBe(
      rangParCode("relie"),
    );
  });

  it("ce que l'écran dit : la promesse sur le numéro et le code, le nom de l'appareil, et quand il faut attendre", () => {
    expect(MOTS_PAR_CODE.numero.promesse).toMatch(/je ne le garde pas/);
    expect(MOTS_PAR_CODE.saisie.appareil).toMatch(/Firefox \(Ubuntu\)/);
    expect(MOTS_PAR_CODE.attendre.message).toMatch(/pas un troisième/);
    expect(MOTS_PAR_CODE.cle.message).toMatch(/ordinateur/);
    expect(VIE_D_UN_CODE_MS).toBeLessThan(160_000);
  });

  it("l'écran : le code vit dans l'onglet, le compte fait foi, et rien ne propose un troisième code", () => {
    const ecran = lire("src/components/parcours/relier-whatsapp-par-code.tsx");
    // Jamais ailleurs que dans la mémoire de l'onglet.
    expect(ecran).toMatch(/window\.sessionStorage/);
    expect(ecran).not.toMatch(/localStorage|document\.cookie/);
    // Tant qu'un code attend, l'écran se relit, et relié c'est fait.
    expect(ecran).toMatch(/<PollRefresh intervalMs=\{3_000\} \/>/);
    expect(ecran).toMatch(/const ecran = relie\s+\? "relie"/);
    // Un autre code seulement si celui-ci n'était pas le dernier.
    expect(ecran).toMatch(/expire && !code\.dernier/);
    // Bloqué par WhatsApp, ou clé d'accès : aucun bouton ne demande de code.
    expect(ecran).toMatch(/if \(bloque && !relie\)/);
    expect(ecran).toMatch(/liaison === "cle-d-acces" && !relie/);
  });

  it("la page choisit ce parcours quand le fournisseur relie par un code — et un WhatsApp à reconnecter le rejoue", () => {
    const page = lire("src/app/(shell)/parcours/[cle]/ecrans.tsx");
    expect(page).toMatch(/if \(fournisseur\.demanderLeCode\) \{/);
    expect(page).toMatch(
      /existant\?\.relie && existant\.status === "connected"/,
    );
    const reconnexion = lire("src/server/actions/channels.ts");
    expect(reconnexion).toMatch(
      /liaison\.mode !== "page"\) \{\s+return ok\(\{ url: parcoursDeReconnexion\(retour\) \}\);/,
    );
  });
});

describe("le passage au serveur de l'organisation (M51.15)", () => {
  it("l'adresse du parcours désigne le WhatsApp à relier à nouveau, et garde où revenir", () => {
    expect(adresseDuPassage("canal-1")).toBe(
      "/parcours/whatsapp?passage=canal-1",
    );
    const avecRetour = adresseDuPassage("canal-1", "/activites/a1");
    expect(avecRetour).toContain("retour=");
    expect(avecRetour.endsWith("&passage=canal-1")).toBe(true);
  });

  it("un numéro se lit comme on le dit, sans se couper en fin de ligne", () => {
    expect(numeroLisible("33600000001")).toBe(
      "+33\u00a06\u00a000\u00a000\u00a000\u00a001",
    );
    // Un numéro d'ailleurs : tel quel.
    expect(numeroLisible("447700900123")).toBe("+447700900123");
  });

  it("le compte retient qu'un passage est en route, avec ses codes", () => {
    expect(
      lireLeBrouillonDeWhatsApp({
        activite: null,
        retour: "/relvo",
        codes: ["2026-12-26T10:00:00.000Z"],
        passage: "canal-1",
      }),
    ).toEqual({
      activite: null,
      retour: "/relvo",
      codes: ["2026-12-26T10:00:00.000Z"],
      passage: "canal-1",
    });
    expect(lireLeBrouillonDeWhatsApp({ passage: 12 })).toEqual({
      activite: null,
      retour: null,
    });
  });
});
