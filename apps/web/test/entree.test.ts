import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  EcranDEntree,
  EcranDeNouvelle,
} from "@/components/auth/ecran-d-entree";
import { FormBanner } from "@/components/auth/form-bits";
import { LienPerime } from "@/components/auth/lien-perime";
import {
  CONNEXION,
  DEMANDE_NOTEE,
  direDeLAttente,
  direDeLEnvoi,
  INSCRIPTION,
  MOTS_D_ENTREE as MOTS,
  placeDeGoogle,
  REFUS,
  REINITIALISER,
  TEMOIN_DE_DEMANDE,
} from "@/lib/entree";
import { cleDesValeurs } from "@/lib/form";
import { MOT_DE_PASSE_OUBLIE } from "@/lib/parametres";

// Entrer dans Relvo (M48, planches `E-*`) : la première chose que l'on voit.
// Ce test tient les mots du tunnel, ce que chaque refus montre, ce qui ne se
// dit jamais (qu'une adresse a un compte, quand on a oublié son mot de passe),
// et que ses écrans restent dans `(shell)/(auth)`, au rendu de la refonte.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
}

/** Le texte d'un rendu, sans ses balises. */
const texte = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Toutes les phrases d'un jeu de mots, sans ses clés. */
function mots(jeu: unknown): string[] {
  if (typeof jeu === "string") return [jeu];
  return Object.values(jeu as Record<string, unknown>).flatMap(mots);
}

const AUTH = "src/app/(shell)/(auth)";
const ACTIONS = lire("src/server/actions/auth.ts");

describe("les mots du tunnel", () => {
  it("dit « e-mail », jamais « email »", () => {
    for (const mot of mots(MOTS)) {
      expect(mot, mot).not.toMatch(/\bemails?\b/i);
      expect(mot.replace(/e-mails?/gi, ""), mot).not.toMatch(/\bmails?\b/i);
    }
    expect(MOTS.champs.email).toBe("E-mail");
    expect(lire("src/lib/validations.ts")).not.toMatch(/Adresse email/);
  });

  it("garde les règles : huit caractères, et l'attente n'est pas une faute", () => {
    expect(MOTS.champs.aide).toBe("8 caractères au moins.");
    expect(lire("src/lib/validations.ts")).toMatch(/\.min\(8/);
    // Le refus que lève l'authentification porte la phrase de l'écran.
    expect(lire("src/lib/auth-errors.ts")).toMatch(
      /MESSAGE_ACCES_EN_ATTENTE = MOTS_D_ENTREE\.connexion\.attente/,
    );
  });

  it("fait parler Relvo à la première personne", () => {
    expect(MOTS.inscription.sous).toBe(
      "Je lis vos messages et je vous dis ce que vous avez à faire.",
    );
    expect(MOTS.oublie.sous).toMatch(/je vous envoie un lien/);
  });

  it("n'emploie que l'apostrophe typographique", () => {
    for (const mot of mots(MOTS)) expect(mot, mot).not.toContain("'");
  });
});

describe("la demande notée", () => {
  it("nomme l'adresse où l'e-mail arrivera", () => {
    const dire = direDeLAttente("vincent@comptoir-arenes.fr");
    expect(`${dire.avant}${dire.adresse}${dire.apres}`).toBe(
      "Relvo ouvre petit à petit. Vous recevrez un e-mail à vincent@comptoir-arenes.fr dès que votre accès sera prêt. D’ici là, rien à faire.",
    );
  });

  it("tient sans adresse, pour une demande venue par Google", () => {
    const dire = direDeLAttente(null);
    expect(dire.adresse).toBeNull();
    expect(`${dire.avant}${dire.apres}`).toBe(
      "Relvo ouvre petit à petit. Vous recevrez un e-mail dès que votre accès sera prêt. D’ici là, rien à faire.",
    );
  });

  it("porte l'adresse dans un témoin, jamais dans l'adresse de la page", () => {
    expect(ACTIONS).toMatch(/TEMOIN_DE_DEMANDE/);
    expect(ACTIONS).toMatch(/httpOnly: true/);
    expect(ACTIONS).toMatch(/redirect\(DEMANDE_NOTEE\)/);
    expect(ACTIONS).not.toMatch(/attente\?/);
    const page = lire(`${AUTH}/inscription/attente/page.tsx`);
    expect(page).toMatch(/TEMOIN_DE_DEMANDE/);
    expect(page).not.toMatch(/searchParams/);
    expect(TEMOIN_DE_DEMANDE).toBe("relvo-demande");
    expect(DEMANDE_NOTEE).toBe("/inscription/attente");
  });
});

describe("le mot de passe oublié", () => {
  it("dit la même phrase que l'adresse ait un compte ou non", () => {
    const dire = direDeLEnvoi("vincent@comptoir-arenes.fr");
    expect(`${dire.avant}${dire.adresse}${dire.apres}`).toBe(
      "Si un compte existe pour vincent@comptoir-arenes.fr, un lien vient de partir.",
    );
  });

  it("répond d'une seule façon, que le compte existe ou non", () => {
    const debut = ACTIONS.indexOf(
      "export async function requestPasswordResetAction",
    );
    const fin = ACTIONS.indexOf("export async function", debut + 1);
    const action = ACTIONS.slice(debut, fin);
    // Un seul succès, hors de la branche qui envoie le lien — et aucun refus
    // une fois l'adresse lue.
    expect(action.match(/status: "success"/g)).toHaveLength(1);
    expect(action.match(/status: "error"/g)).toHaveLength(1);
    expect(action.indexOf('status: "success"')).toBeGreaterThan(
      action.indexOf("sendPasswordResetEmail"),
    );
    expect(action).not.toMatch(/REFUS\./);
  });

  it("un lien qui ne vaut plus change d'écran, il ne se dit pas en bandeau", () => {
    expect(ACTIONS).toMatch(/code: REFUS\.perime/);
    expect(lire("src/components/auth/reset-password-form.tsx")).toMatch(
      /REFUS\.perime[\s\S]*LienPerime/,
    );
    expect(lire(`${AUTH}/reinitialiser-mot-de-passe/page.tsx`)).toMatch(
      /LienPerime/,
    );
  });
});

describe("la place de Google sur la connexion", () => {
  it("passe devant tant que rien n'est refusé", () => {
    expect(placeDeGoogle(undefined)).toBe("devant");
  });

  it("passe derrière quand le mot de passe est à retaper", () => {
    expect(placeDeGoogle(REFUS.identifiants)).toBe("derriere");
  });

  it("se retire quand l'accès attend : Google n'y changerait rien", () => {
    expect(placeDeGoogle(REFUS.attente)).toBe("absent");
  });
});

describe("ce qu'un formulaire refusé garde", () => {
  it("rend ce qui était écrit, jamais le mot de passe", () => {
    expect(ACTIONS).not.toMatch(/valeurs:[^}]*password/i);
    for (const fichier of [
      "login-form.tsx",
      "signup-form.tsx",
      "reset-password-form.tsx",
    ]) {
      const source = lire(`src/components/auth/${fichier}`);
      expect(source, fichier).not.toMatch(/valeurs\?\.password/);
    }
  });

  it("repart de ce que le serveur lui rend", () => {
    expect(cleDesValeurs(undefined)).toBe("");
    expect(cleDesValeurs({ email: "a@b.fr" })).not.toBe(
      cleDesValeurs({ email: "c@d.fr" }),
    );
    for (const fichier of [
      "login-form.tsx",
      "signup-form.tsx",
      "forgot-password-form.tsx",
    ]) {
      expect(lire(`src/components/auth/${fichier}`), fichier).toMatch(
        /key=\{cleDesValeurs\(state\.valeurs\)\}/,
      );
    }
  });
});

describe("le bandeau d'un formulaire", () => {
  const rendre = (props: React.ComponentProps<typeof FormBanner>) =>
    renderToStaticMarkup(createElement(FormBanner, props));

  it("ne montre rien sans phrase", () => {
    expect(rendre({ status: "error" })).toBe("");
    expect(rendre({ status: "idle", message: "x" })).toBe("");
  });

  it("dit un refus en rouge, une attente en ambre, un fait en vert", () => {
    const refus = rendre({ status: "error", message: MOTS.connexion.refus });
    const attente = rendre({
      status: "error",
      message: MOTS.connexion.attente,
      attente: true,
    });
    const fait = rendre({ status: "success", message: "Enregistré." });
    expect(refus).toContain('role="alert"');
    expect(refus).toMatch(/--urgent/);
    expect(attente).toMatch(/--attente/);
    expect(attente).not.toMatch(/--urgent/);
    expect(fait).toMatch(/--fait/);
  });
});

describe("les deux écrans du tunnel", () => {
  it("l'écran d'un formulaire : le titre, la phrase, le pied", () => {
    const html = renderToStaticMarkup(
      createElement(
        EcranDEntree,
        {
          titre: MOTS.inscription.titre,
          sous: MOTS.inscription.sous,
          pied: { ...MOTS.inscription.pied, href: CONNEXION },
        } as React.ComponentProps<typeof EcranDEntree>,
        "le formulaire",
      ),
    );
    expect(html).toMatch(/<h1[^>]*>Créer un compte<\/h1>/);
    expect(texte(html)).toContain(MOTS.inscription.sous);
    expect(texte(html)).toContain("Déjà inscrit ?");
    expect(html).toContain(`href="${CONNEXION}"`);
    // Sans ciel violet ni carte : le rendu de la refonte.
    expect(html).not.toMatch(/ciel/);
  });

  it("l'écran d'une nouvelle : une icône, un titre, une suite", () => {
    const html = renderToStaticMarkup(
      createElement(
        EcranDeNouvelle,
        {
          icone: "coche",
          titre: MOTS.verifie.titre,
          suite: { mot: MOTS.verifie.suite, href: "/" },
        } as React.ComponentProps<typeof EcranDeNouvelle>,
        MOTS.verifie.texte,
      ),
    );
    expect(html).toMatch(/<h1[^>]*>Votre e-mail est vérifié\.<\/h1>/);
    expect(html).toContain("<svg");
    expect(texte(html)).toContain("Votre adresse est confirmée.");
    expect(texte(html)).toContain("Continuer");
  });

  it("« Ce lien ne marche plus. » : on en redemande un, ou on retourne", () => {
    const motDePasse = renderToStaticMarkup(createElement(LienPerime));
    expect(texte(motDePasse)).toContain(
      "Il est incomplet ou il a expiré. Demandez-en un nouveau.",
    );
    expect(motDePasse).toContain(`href="${MOT_DE_PASSE_OUBLIE}"`);
    expect(motDePasse).toContain(`href="${CONNEXION}"`);

    // Une adresse à vérifier (M48.5) : rien à refaire d'ici.
    const adresse = renderToStaticMarkup(
      createElement(LienPerime, { refaire: false }),
    );
    expect(texte(adresse)).not.toContain("Demandez-en un nouveau.");
    expect(adresse).not.toContain(`href="${MOT_DE_PASSE_OUBLIE}"`);
    expect(adresse).toContain(`href="${CONNEXION}"`);
  });
});

describe("le bouton Google", () => {
  const bouton = lire("src/components/auth/google-button.tsx");

  it("a la forme officielle : blanc, son filet, le « G » en couleurs", () => {
    expect(bouton).toMatch(/bg-white/);
    expect(bouton).toMatch(/#747775/);
    expect(bouton).toMatch(/#1f1f1f/i);
    for (const couleur of ["#4285F4", "#34A853", "#FBBC05", "#EA4335"]) {
      expect(bouton.toUpperCase(), couleur).toContain(couleur.toUpperCase());
    }
  });

  it("dit ce qu'il fait sur chaque écran", () => {
    expect(MOTS.google.connexion).toBe("Continuer avec Google");
    expect(MOTS.google.inscription).toBe("S’inscrire avec Google");
  });
});

describe("où vit le tunnel", () => {
  it("ses pages sont dans `(shell)/(auth)`, et nulle part ailleurs", () => {
    const pages = [
      "connexion",
      "inscription",
      "inscription/attente",
      "mot-de-passe-oublie",
      "reinitialiser-mot-de-passe",
      "verifier-email",
    ];
    for (const page of pages) {
      expect(existsSync(join(ROOT, AUTH, page, "page.tsx")), page).toBe(true);
    }
    expect(CONNEXION).toBe("/connexion");
    expect(INSCRIPTION).toBe("/inscription");
    expect(REINITIALISER).toBe("/reinitialiser-mot-de-passe");
    const ailleurs = fichiers(join(ROOT, "src/app")).filter(
      (f) =>
        !f.includes("(auth)") &&
        /\/(connexion|inscription|mot-de-passe-oublie|reinitialiser-mot-de-passe|verifier-email)\/page\.tsx$/.test(
          f,
        ),
    );
    expect(ailleurs).toEqual([]);
  });

  it("n'a plus sa carte sous un ciel violet", () => {
    expect(existsSync(join(ROOT, "src/components/auth/auth-card.tsx"))).toBe(
      false,
    );
    const sources = fichiers(join(ROOT, "src")).filter((f) =>
      /\.tsx?$/.test(f),
    );
    for (const f of sources) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/auth-card|AuthCard/);
    }
    expect(lire(`${AUTH}/layout.tsx`)).not.toMatch(/<Sky|className="[^"]*ciel/);
  });

  it("« E-mail vérifié » (M48.5) : la nouvelle, puis « Continuer »", () => {
    const page = lire(`${AUTH}/verifier-email/page.tsx`);
    expect(page).toMatch(/MOTS\.verifie\.titre/);
    expect(page).toMatch(/LienPerime refaire=\{false\}/);
  });
});
