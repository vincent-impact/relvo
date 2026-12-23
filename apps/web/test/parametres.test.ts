import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LigneDeReglages } from "@/components/parametres/ligne";
import { DOCK_DROITE } from "@/lib/dock";
import {
  alerteDesMessageries,
  type ChiffresDeParametres,
  direDesActivites,
  direDesContacts,
  ENTREE_BACKOFFICE,
  ENTREES_PARAMETRES,
  entreesParametres,
  initiales,
  lignesDeParametres,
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
      ["Activités", "/activites"],
      ["Contacts", "/contacts"],
      ["Bilan", "/bilan"],
      ["Parcours", "/parcours"],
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
    expect(page).toContain("lignesDeParametres(");
    expect(page).toMatch(/lignesDeParametres\(\s*admin,\s*chiffres,/);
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
    // La ligne de réglages est une pièce : la page ne la redessine pas.
    const ligne = lire("src/components/parametres/ligne.tsx");
    expect(ligne).toMatch(/LIGNE_DE_REGLAGES =\s*"verre /);
    expect(ligne).toContain("min-h-16");
    expect(page).toContain("<LigneDeReglages");
    expect(page).not.toMatch(/const LIGNE\b/);
    expect(page).toContain("min-h-[76px]");
    expect(page).toMatch(/type="submit"[\s\S]*?h-11/);
  });

  it("pousse chaque page, dont la flèche ramène à Paramètres", () => {
    // Le compte pousse le Profil ; chaque ligne pousse sa page.
    expect(page.match(/transitionTypes=\{\[ECRAN_POUSSE\]\}/g)).toHaveLength(1);
    expect(lire("src/components/parametres/ligne.tsx")).toContain(
      "transitionTypes={[ECRAN_POUSSE]}",
    );
    // Les pages reconstruites : l'en-tête d'un écran poussé, sans ciel.
    for (const fichier of ["assistant", "profil", "contacts"]) {
      expect(
        lire(`src/app/(shell)/(app)/${fichier}/page.tsx`),
        fichier,
      ).toMatch(/<EnteteDEcran\s+retour=\{PARAMETRES\}/);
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

// Ce que la page COMPTE (M44.1, planches `M-Menu`, `M-Menu-Alerte`) : sous le
// nom d'une page, ce qu'elle tient ; et une entrée dit quand elle demande
// l'attention. Aucun chiffre ne s'affiche qui ne sorte du domaine
// (`chiffresDeParametres`, tenu par son test d'intégration).
describe("Paramètres — ce que la page compte", () => {
  const chiffres = (c: Partial<ChiffresDeParametres> = {}) => ({
    activites: 3,
    boitesEmail: 6,
    whatsapp: true,
    boitesAReconnecter: 0,
    contacts: 128,
    groupes: 6,
    ...c,
  });
  const dire = (c: ChiffresDeParametres, href: string) =>
    lignesDeParametres(false, c).find((l) => l.href === href)!;

  it("dit les activités et leurs messageries, le mot accordé (planche `M-Menu`)", () => {
    expect(direDesActivites(chiffres())).toBe(
      "3 activités · 6 boîtes e-mail · WhatsApp",
    );
    expect(
      direDesActivites(
        chiffres({ activites: 1, boitesEmail: 1, whatsapp: false }),
      ),
    ).toBe("1 activité · 1 boîte e-mail");
    expect(direDesActivites(chiffres({ boitesEmail: 0 }))).toBe(
      "3 activités · WhatsApp",
    );
    expect(
      direDesActivites(chiffres({ boitesEmail: 0, whatsapp: false })),
    ).toBe("3 activités");
    const neuf = chiffres({ activites: 0, boitesEmail: 0, whatsapp: false });
    expect(direDesActivites(neuf)).toBeNull();
    expect(dire(chiffres(), "/activites").dire).toBe(
      "3 activités · 6 boîtes e-mail · WhatsApp",
    );
    expect(dire(neuf, "/activites").dire).toBe(
      "Vos activités, leurs dossiers, leurs messageries",
    );
  });

  it("n'a plus de ligne Messageries : elles vivent dans chaque activité, et l'adresse y mène (M44.9, M45)", () => {
    expect(ENTREES_PARAMETRES.map((e) => e.label)).not.toContain("Messageries");
    expect(existsSync(join(ROOT, "src/app/(shell)/(app)/canaux"))).toBe(false);
    expect(existsSync(join(ROOT, "src/components/settings"))).toBe(false);
    const config = lire("next.config.ts");
    expect(config).toMatch(
      /source: "\/canaux", destination: "\/activites", permanent: true/,
    );
    expect(config).toContain('["canaux", "/activites"]');
    // Plus rien dans l'application ne mène à l'ancienne adresse.
    for (const fichier of fichiers(join(ROOT, "src"))) {
      expect(readFileSync(fichier, "utf8"), fichier).not.toMatch(
        /["`]\/canaux/,
      );
    }
  });

  it("dit l'annuaire, le mot accordé", () => {
    expect(direDesContacts(chiffres())).toBe("128 contacts · 6 groupes");
    expect(direDesContacts(chiffres({ contacts: 1, groupes: 1 }))).toBe(
      "1 contact · 1 groupe",
    );
    expect(direDesContacts(chiffres({ groupes: 0 }))).toBe("128 contacts");
    expect(direDesContacts(chiffres({ contacts: 0, groupes: 0 }))).toBeNull();
  });

  it("pose les comptes sous leur ligne, et laisse sa phrase à qui n'a rien à compter", () => {
    const c = chiffres();
    expect(dire(c, "/activites")).toMatchObject({
      dire: "3 activités · 6 boîtes e-mail · WhatsApp",
      alerte: false,
    });
    expect(dire(c, "/contacts")).toMatchObject({
      dire: "128 contacts · 6 groupes",
      alerte: false,
    });
    expect(dire(c, "/assistant").dire).toBe(
      "Sa lecture, les notifications, l’espace",
    );
    const neuf = chiffres({
      boitesEmail: 0,
      whatsapp: false,
      contacts: 0,
      groupes: 0,
    });
    expect(dire(neuf, "/contacts").dire).toBe("Votre annuaire et vos groupes");
  });

  it("une boîte à reconnecter passe devant : la ligne des activités le dit, elle seule (planche `M-Menu-Alerte`)", () => {
    expect(alerteDesMessageries(0)).toBeNull();
    expect(alerteDesMessageries(1)).toBe("1 boîte à reconnecter");
    expect(alerteDesMessageries(2)).toBe("2 boîtes à reconnecter");
    const lignes = lignesDeParametres(
      true,
      chiffres({ boitesAReconnecter: 1 }),
    );
    expect(lignes.filter((l) => l.alerte).map((l) => [l.href, l.dire])).toEqual(
      [["/activites", "1 boîte à reconnecter"]],
    );
    // Le Backoffice reste en dernier, et ne compte rien.
    expect(lignes.at(-1)).toMatchObject({ href: "/admin", alerte: false });
  });

  it("rend la ligne qui alerte : sa phrase en ambre, son pictogramme, et le lien vers sa page", () => {
    const rendre = (alerte: boolean) =>
      renderToStaticMarkup(
        createElement(LigneDeReglages, {
          href: "/activites",
          icone: null,
          label: "Activités",
          dire: "1 boîte à reconnecter",
          alerte,
        }),
      );
    const html = rendre(true);
    expect(html).toContain('href="/activites"');
    expect(html).toContain("1 boîte à reconnecter");
    expect(html).toContain("text-attente-texte");
    expect(html.match(/<svg/g)).toHaveLength(2); // l'alerte, puis le chevron
    const calme = rendre(false);
    expect(calme).not.toContain("text-attente-texte");
    expect(calme.match(/<svg/g)).toHaveLength(1);
  });

  it("l'alerte est la phrase, en ambre et en gras, derrière son pictogramme — jamais la couleur seule", () => {
    const ligne = lire("src/components/parametres/ligne.tsx");
    expect(ligne).toContain("font-extrabold text-attente-texte");
    expect(ligne).toContain("<WarningCircleTrait");
    const page = lire("src/app/(shell)/(app)/parametres/page.tsx");
    expect(page).toContain("alerte={ligne.alerte}");
    expect(page).toContain("chiffresDeParametres(db),");
  });
});
