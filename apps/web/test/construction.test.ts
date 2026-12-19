import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LigneDeDossier } from "@/components/activites/arbre";
import {
  ACTIVITES,
  direDeLActivite,
  estDepliee,
  ficheDeLActivite,
  motDuPli,
  sujetsDuDossier,
} from "@/lib/construction";

// L'ESPACE DE CONSTRUCTION (M45, planches `A-*`) : ce que la page Activités
// dit et où elle mène.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

describe("l'arborescence activités › dossiers (M45.1)", () => {
  const boites = (...courtes: string[]) =>
    courtes.map((courte) => ({ courte }));

  it("la bande d'une activité dit ses messageries, puis ses dossiers", () => {
    expect(
      direDeLActivite({
        boites: boites("contact@", "compta@", "rh@", "direction@"),
        whatsapp: true,
        dossiers: 3,
      }),
    ).toBe("4 boîtes · WhatsApp · 3 dossiers");
    // Une seule boîte se nomme.
    expect(
      direDeLActivite({
        boites: boites("coach@"),
        whatsapp: true,
        dossiers: 2,
      }),
    ).toBe("coach@ · WhatsApp · 2 dossiers");
    expect(
      direDeLActivite({
        boites: boites("perso@"),
        whatsapp: false,
        dossiers: 1,
      }),
    ).toBe("perso@ · 1 dossier");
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
      /EnteteDEcran retour=\{PARAMETRES\} titre="Activités"/,
    );
    expect(page).toMatch(/arbreDesActivites\(db\)/);
    // Sans cases chiffrées : c'est l'espace de construction, pas celui de travail.
    expect(page).not.toMatch(/CasesDeSujets|cases-de-sujets/);
  });
});
