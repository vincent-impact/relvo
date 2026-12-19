import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Champ } from "@/components/shared/champ";
import { LigneDeReglages } from "@/components/parametres/ligne";
import {
  ligneDuMotDePasse,
  MOT_DE_PASSE,
  MOT_DE_PASSE_OUBLIE,
  PROFIL,
} from "@/lib/parametres";
import { changePasswordSchema } from "@/lib/validations";

// Le Profil (M44.4, planches `M-Profil`, `E-Changer`) : prénom, nom, e-mail,
// puis une ligne qui pousse l'écran du mot de passe. Ce test tient le champ
// nommé — la pièce commune des formulaires —, ce que dit la ligne, et que
// l'aide du mot de passe dit la règle que le serveur applique.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

describe("le champ nommé", () => {
  it("relie son nom à son champ, blanc, 52 px, écrit à 16 px", () => {
    const html = renderToStaticMarkup(
      createElement(Champ, { label: "Prénom", name: "firstName", id: "p" }),
    );
    expect(html).toContain('<label for="p">Prénom</label>');
    expect(html).toMatch(/<input[^>]*id="p"/);
    for (const classe of [
      "h-13",
      "bg-white",
      "border-2",
      "border-filet-plein",
      "text-[16px]",
      "focus-visible:border-relvo",
    ]) {
      expect(html, classe).toContain(classe);
    }
    // jamais plus petit sur grand écran : Safari zoome sous 16 px
    expect(html).not.toContain("md:text-sm");
    expect(html).not.toContain('aria-invalid="');
  });

  it("dit sous le champ ce qu'il attend, ou pourquoi il est refusé", () => {
    const aide = renderToStaticMarkup(
      createElement(Champ, {
        label: "Nouveau mot de passe",
        id: "n",
        aide: "8 caractères au moins.",
      }),
    );
    expect(aide).toContain('aria-describedby="n-dessous"');
    expect(aide).toContain('<p id="n-dessous"');
    expect(aide).not.toContain('role="alert"');

    const refus = renderToStaticMarkup(
      createElement(Champ, {
        label: "Nouveau mot de passe",
        id: "n",
        aide: "8 caractères au moins.",
        erreur: "Le mot de passe doit faire au moins 8 caractères",
      }),
    );
    expect(refus).toContain('aria-invalid="true"');
    expect(refus).toContain('role="alert"');
    expect(refus).toContain("au moins 8 caractères");
    expect(refus).not.toContain("8 caractères au moins.");
  });

  it("porte un lien à droite de son nom", () => {
    const html = renderToStaticMarkup(
      createElement(Champ, {
        label: "Mot de passe actuel",
        id: "a",
        lien: createElement("a", { href: "/x" }, "Oublié ?"),
      }),
    );
    expect(html).toMatch(/Mot de passe actuel<\/label><a href="\/x">Oublié \?/);
  });
});

describe("Profil — la page", () => {
  const page = lire("src/app/(shell)/(app)/profil/page.tsx");

  it("est un écran poussé depuis Paramètres : le formulaire, puis la ligne du mot de passe", () => {
    expect(page).toContain('<EnteteDEcran retour={PARAMETRES} titre="Profil"');
    expect(page.indexOf("<ProfilForm")).toBeGreaterThan(0);
    expect(page.indexOf("<LigneDeReglages")).toBeGreaterThan(
      page.indexOf("<ProfilForm"),
    );
    expect(page).toContain("href={MOT_DE_PASSE}");
    expect(page).not.toContain("logoutAction");
  });

  it("pose prénom et nom côte à côte, puis l'e-mail et « Enregistrer »", () => {
    const form = lire("src/components/parametres/profil-form.tsx");
    const ordre = ['label="Prénom"', 'label="Nom"', 'label="E-mail"'].map((l) =>
      form.indexOf(l),
    );
    expect(ordre.every((i) => i > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
    expect(form).toMatch(/Enregistrer\s*<\/SubmitButton>/);
  });

  it("la ligne dit ce qu'on y fait, et mène à l'écran du mot de passe", () => {
    expect(ligneDuMotDePasse(true)).toBe("Le changer");
    expect(ligneDuMotDePasse(false)).toBe("En définir un");
    expect(MOT_DE_PASSE).toBe(`${PROFIL}/mot-de-passe`);
    const html = renderToStaticMarkup(
      createElement(LigneDeReglages, {
        href: MOT_DE_PASSE,
        icone: null,
        label: "Mot de passe",
        dire: ligneDuMotDePasse(true),
      }),
    );
    expect(html).toContain('href="/profil/mot-de-passe"');
    expect(html).toContain("verre");
    expect(html).toContain("min-h-16");
    expect(html).toContain("Le changer");
  });
});

describe("Profil — changer son mot de passe", () => {
  const page = lire("src/app/(shell)/(app)/profil/mot-de-passe/page.tsx");
  const form = lire("src/components/parametres/mot-de-passe-form.tsx");

  it("est un écran poussé depuis le Profil, qui y ramène une fois enregistré", () => {
    expect(page).toContain(
      '<EnteteDEcran retour={PROFIL} titre="Mot de passe"',
    );
    expect(form).toContain("router.push(PROFIL");
  });

  it("demande l'actuel, avec « Oublié ? », seulement à qui en a un", () => {
    expect(form).toMatch(
      /\{hasPassword \? \(\s*<Champ\s+label="Mot de passe actuel"/,
    );
    expect(form).toContain("href={MOT_DE_PASSE_OUBLIE}");
    expect(form).toContain("Oublié ?");
    expect(MOT_DE_PASSE_OUBLIE).toBe("/mot-de-passe-oublie");
  });

  it("l'aide dit la règle que le serveur applique", () => {
    expect(form).toContain('aide="8 caractères au moins."');
    const juste = { currentPassword: "x", newPassword: "12345678" };
    expect(changePasswordSchema.safeParse(juste).success).toBe(true);
    expect(
      changePasswordSchema.safeParse({ ...juste, newPassword: "1234567" })
        .success,
    ).toBe(false);
  });
});
