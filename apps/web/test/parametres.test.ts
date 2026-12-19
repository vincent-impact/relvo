import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DOCK_DROITE } from "@/lib/dock";
import {
  ENTREE_BACKOFFICE,
  ENTREES_PARAMETRES,
  entreesParametres,
  initiales,
  PROFIL,
} from "@/lib/parametres";

// Paramètres (M35.5, invariant n° 40) : la page du dock qui remplace le menu
// latéral. Ce test tient ce qu'elle ouvre, que rien de ce que portait le menu
// n'est devenu inatteignable, et que le menu et son burger ne reviennent pas.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

describe("Paramètres — ce que la page ouvre", () => {
  it("porte tout ce que portait le menu, une ligne par page", () => {
    expect(ENTREES_PARAMETRES.map((e) => [e.label, e.href])).toEqual([
      ["Messageries", "/canaux"],
      ["Contacts", "/contacts"],
      ["Assistant", "/assistant"],
    ]);
    expect(PROFIL).toBe("/profil");
  });

  it("ne porte plus Rechercher : chaque page a sa recherche, et l'adresse mène à celle des sujets (M44.9)", () => {
    expect(ENTREES_PARAMETRES.map((e) => e.href)).not.toContain("/recherche");
    expect(existsSync(join(ROOT, "src/app/(shell)/(app)/recherche"))).toBe(
      false,
    );
    expect(lire("next.config.ts")).toMatch(
      /source: "\/recherche", destination: "\/fil", permanent: true/,
    );
  });

  it("pose le Backoffice en dernier, pour les seuls administrateurs", () => {
    expect(entreesParametres(false)).toEqual(ENTREES_PARAMETRES);
    expect(entreesParametres(false)).not.toContain(ENTREE_BACKOFFICE);
    const admin = entreesParametres(true);
    expect(admin.at(-1)).toBe(ENTREE_BACKOFFICE);
    expect(admin.slice(0, -1)).toEqual(ENTREES_PARAMETRES);
    expect(ENTREE_BACKOFFICE.href).toBe("/admin");
  });

  it("ne montre le Backoffice que si le toucher marchera : rôle en base et dans le jeton", () => {
    const page = lire("src/app/(shell)/(app)/parametres/page.tsx");
    expect(page).toMatch(
      /account\.role === "admin" && session\?\.user\?\.role === "admin"/,
    );
    expect(page).toContain("entreesParametres(admin)");
  });

  it("dit ce que chaque page tient, sans chiffre", () => {
    for (const e of [...ENTREES_PARAMETRES, ENTREE_BACKOFFICE]) {
      expect(e.dire.length, e.label).toBeGreaterThan(8);
      expect(e.dire, e.label).not.toMatch(/\d/);
    }
  });

  it("écrit les initiales du compte", () => {
    expect(initiales("Vincent", "Morin")).toBe("VM");
    expect(initiales(" léa", "fontaine")).toBe("LF");
    expect(initiales("Karim", "")).toBe("K");
  });

  it("garde l'onglet Paramètres allumé sur chaque page qu'elle ouvre", () => {
    const parametres = DOCK_DROITE.find((p) => p.href === "/parametres");
    expect(parametres).toBeDefined();
    for (const chemin of [
      "/parametres",
      PROFIL,
      ...ENTREES_PARAMETRES.map((e) => e.href),
      "/contacts/abc",
    ]) {
      expect(parametres!.ouvre(chemin), chemin).toBe(true);
    }
  });
});

describe("Paramètres — la page", () => {
  const page = lire("src/app/(shell)/(app)/parametres/page.tsx");

  it("ouvre le Profil par le compte, et se déconnecte en pied", () => {
    expect(page).toMatch(/href=\{PROFIL\}[\s\S]*aria-label=\{`Votre profil : /);
    expect(page).toContain("<form action={logoutAction}");
    expect(page).toContain("Se déconnecter");
  });

  it("pose ses lignes en verre, à 44 px de toucher au moins", () => {
    expect(page).toMatch(/const LIGNE =\s*"verre /);
    expect(page).toContain("min-h-16");
    expect(page).toContain("min-h-[76px]");
    expect(page).toMatch(/type="submit"[\s\S]*?h-11/);
  });

  it("pousse chaque page, dont la flèche ramène à Paramètres", () => {
    expect(page.match(/transitionTypes=\{\[ECRAN_POUSSE\]\}/g)).toHaveLength(2);
    // La page pas encore reconstruite garde son ciel : les messageries
    // passent dans chaque activité avec M45.
    for (const fichier of ["canaux"]) {
      expect(
        lire(`src/app/(shell)/(app)/${fichier}/page.tsx`),
        fichier,
      ).toMatch(/<RelvoHeader\s+back="\/parametres"/);
    }
    // Les pages reconstruites : l'en-tête d'un écran poussé, sans ciel.
    for (const fichier of ["assistant", "profil", "contacts"]) {
      expect(
        lire(`src/app/(shell)/(app)/${fichier}/page.tsx`),
        fichier,
      ).toContain("<EnteteDEcran retour={PARAMETRES}");
    }
  });

  it("est une page : /parametres n'est plus redirigée, ses anciens liens profonds si", () => {
    const config = lire("next.config.ts");
    expect(config).not.toMatch(
      /source: "\/parametres", destination: "\/profil"/,
    );
    expect(config).toMatch(/source: "\/parametres",\s+has: \[/);
  });
});

describe("Paramètres — le menu latéral ne revient pas", () => {
  it("n'a plus ni feuille de menu, ni burger, ni fournisseur", () => {
    expect(existsSync(join(ROOT, "src/components/layout/side-menu.tsx"))).toBe(
      false,
    );
    const restes = fichiers(join(ROOT, "src"))
      .filter((f) =>
        /SideMenu|MenuButton|side-menu|aria-label="Menu"/.test(
          readFileSync(f, "utf8"),
        ),
      )
      .map((f) => f.slice(ROOT.length + 1));
    expect(restes).toEqual([]);
  });

  it("le calendrier n'a plus de page : il vit sur l'accueil, et son ancienne adresse y ramène", () => {
    expect(existsSync(join(ROOT, "src/app/(shell)/(app)/calendrier"))).toBe(
      false,
    );
    const config = lire("next.config.ts");
    expect(config).toContain(
      '{ source: "/calendrier", destination: "/", permanent: true }',
    );
    expect(config).toContain(
      '{ source: "/planning", destination: "/", permanent: true }',
    );
    expect(lire("src/components/home/accueil-taches.tsx")).toContain(
      "<CalendrierDuJour",
    );
  });
});
