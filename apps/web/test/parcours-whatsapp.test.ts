import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { dejaFaitsDuCompte } from "@/lib/parcours-liste";
import { CarteDEchec } from "@/components/parcours/boite-ecrans";
import { ParcoursSuivant } from "@/components/parcours/ecran";
import {
  AvantDeRelier,
  CeQueRelvoFaitDeWhatsApp,
  GestesDansWhatsApp,
} from "@/components/parcours/whatsapp-ecrans";
import { BOITE, PARCOURS, parcoursSuivant, WHATSAPP } from "@/lib/parcours";
import {
  BROUILLON_DE_WHATSAPP_VIDE,
  ECRANS_DE_WHATSAPP,
  lireLeBrouillonDeWhatsApp,
  MOTS_DE_WHATSAPP as MOTS,
  rangDeLEcranWhatsApp,
  repriseDeWhatsApp,
} from "@/lib/parcours-whatsapp";
import { estUnRetour, pageDeRetour } from "@/server/courrier/retour";

// « RELIER WHATSAPP » (M46.7, planches `B-WhatsApp-*`) : par un code à saisir,
// sur la page de l'agrégateur réglée sur le code seul. Ce que le parcours
// décide sans écran, ce que ses écrans disent, puis ce qui le branche.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const CODE = rangDeLEcranWhatsApp("code");
const RELIE = rangDeLEcranWhatsApp("relie");

describe("le parcours et sa place", () => {
  it("trois écrans, deux étapes ; il suit « Relier une boîte e-mail », et sort de la chaîne une fois WhatsApp relié", () => {
    expect(ECRANS_DE_WHATSAPP).toEqual(["presentation", "code", "relie"]);
    expect(WHATSAPP).toMatchObject({
      cle: "whatsapp",
      nom: "Relier WhatsApp",
      ecrans: ECRANS_DE_WHATSAPP.length,
      taille: "2 étapes",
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
    // « Pendant que je lis : Relier WhatsApp · 2 étapes » (planche `B-Email-7`).
    const html = renderToStaticMarkup(
      createElement(ParcoursSuivant, {
        parcours: WHATSAPP,
        annonce: "Pendant que je lis",
      }),
    );
    expect(html).toContain("Pendant que je lis");
    expect(html).toContain("Relier WhatsApp");
    expect(html).toContain("2 étapes");
  });
});

describe("ce que ses écrans disent", () => {
  it("d'abord ce qui va se passer, et le risque — dit avant de relier", () => {
    expect(MOTS.presentation.titre).toBe("Relions WhatsApp.");
    expect(MOTS.presentation.texte).toContain("un code à saisir dans WhatsApp");
    const html = renderToStaticMarkup(createElement(AvantDeRelier));
    expect(html).toContain("comme WhatsApp Web, par les appareils connectés");
    expect(html).toContain("bloquer un numéro");
  });

  it("puis où le code se saisit : trois gestes dans WhatsApp, numérotés — sans capture", () => {
    const html = renderToStaticMarkup(createElement(GestesDansWhatsApp));
    expect(html.split("<li")).toHaveLength(4);
    for (const mot of [
      "Appareils connectés",
      "Connecter un appareil",
      "Par numéro, puis le code",
    ]) {
      expect(html, mot).toContain(mot);
    }
    expect(html).not.toMatch(/<img|Capture à venir/);
    expect(MOTS.code.partir).toBe("Recevoir mon code");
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
    expect(action).toMatch(/etape: rangDeLEcranWhatsApp\("code"\)/);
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
    const relier = lire("src/server/unipile/relier.ts");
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
    expect(r({ etape: CODE })).toBe(CODE);
    // Parti sans finir, ou revenu en échec : pas plus loin que le départ.
    expect(r({ etape: RELIE })).toBe(CODE);
    expect(r({ etape: 99 })).toBe(CODE);
    expect(r({ etape: -2 })).toBe(0);
    expect(r({ etape: 1.5 })).toBe(0);
    // L'agrégateur ne ramène connecté qu'après un code accepté.
    expect(r({ etape: CODE, connecte: true })).toBe(RELIE);
    // Relié, et arrêté sur l'écran d'où l'on part : c'est fait, même si la
    // page de l'agrégateur n'a ramené nulle part ; relié avant, il se relit.
    expect(r({ etape: RELIE, relie: true })).toBe(RELIE);
    expect(r({ etape: CODE, relie: true })).toBe(RELIE);
    expect(r({ etape: 0, relie: true })).toBe(0);
    const parcours = lire("src/components/parcours/relier-whatsapp.tsx");
    // Déjà relié, le second écran ne repart pas chez l'agrégateur.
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
    expect(MOTS.code.retour).toMatch(
      /revenez ici, même si elle affiche une erreur/,
    );
    expect(lire("src/components/parcours/whatsapp-ecrans.tsx")).toMatch(
      /\{MOTS\.code\.retour\}/,
    );
  });
});
