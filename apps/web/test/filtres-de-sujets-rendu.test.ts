import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AUCUN_FILTRE, type FiltresDeSujets } from "@/lib/sujets";

// LA FEUILLE « FILTRER » DE LA PAGE SUJETS — ce qu'elle MONTRE, et surtout ce
// qu'elle ne montre pas : aucun contact proposé d'avance, pas de dossier hors
// d'une activité, et une icône sur chaque dossier. Rendue hors navigateur ;
// la recherche d'un contact, qui se tape, est vérifiée à l'écran.

// La feuille du bas s'ouvre dans un portail, qui n'existe pas hors
// navigateur : ici elle rend son contenu à plat.
vi.mock("@/components/ui/sheet", () => {
  type Props = { children?: ReactNode; className?: string };
  const plat = (balise: string) => {
    const Plat = ({ children, className }: Props) =>
      createElement(balise, { className }, children);
    Plat.displayName = `Plat(${balise})`;
    return Plat;
  };
  return {
    Sheet: ({ children }: Props) => children,
    SheetContent: plat("section"),
    SheetDescription: plat("p"),
    SheetTitle: plat("h2"),
  };
});

const { FiltresDeSujetsSheet } =
  await import("@/components/feed/filtres-de-sujets");

const CONTACTS = [
  { id: "c1", name: "Karim Benali", sujets: 4 },
  { id: "c2", name: "Chloé Lefèvre", sujets: 2 },
];
const COMPTOIR = {
  id: "a1",
  name: "Le Comptoir",
  color: "activite:teal",
  dossiers: [
    { id: "d1", name: "Fournisseurs", icon: "boxes" },
    { id: "d2", name: "Divers", icon: null },
  ],
};

const feuille = (
  props: {
    filtres?: Partial<FiltresDeSujets>;
    hote?: typeof COMPTOIR | null;
  } = {},
) =>
  renderToStaticMarkup(
    createElement(FiltresDeSujetsSheet, {
      open: true,
      onOpenChange: () => {},
      filtres: { ...AUCUN_FILTRE, ...props.filtres },
      onFiltrer: () => {},
      contacts: CONTACTS,
      hote: props.hote ?? null,
      restants: 36,
    }),
  );

/** Les puces d'un groupe de choix, telles qu'elles s'écrivent. */
const puces = (html: string, groupe: string) =>
  [
    ...(html
      .split(`aria-label="${groupe}"`)[1]
      ?.split("</div>")[0]
      ?.matchAll(/<button[^>]*>(.*?)<\/button>/g) ?? []),
  ].map((m) => m[1]!);

describe("la feuille « Filtrer » des sujets", () => {
  it("ne propose aucun contact d'avance : il se cherche", () => {
    const html = feuille();
    expect(html).toContain('placeholder="Chercher un contact"');
    expect(html).not.toContain("Karim Benali");
    expect(html).not.toContain("Chloé Lefèvre");
    expect(html).not.toContain("aria-pressed");
  });

  it("le contact posé se montre, seul, pour se retirer", () => {
    const html = feuille({ filtres: { contact: "c2" } });
    expect(html).toContain("Chloé Lefèvre");
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain("Karim Benali");
  });

  it("hors d'une activité, ne parle pas de dossier", () => {
    const html = feuille();
    expect(html).not.toContain("Dossier");
    expect(html).not.toContain("propres à chaque activité");
    // Le contact et l'état restent.
    expect(html).toContain(">Contact<");
    expect(html).toContain(">État<");
    expect(html).toContain("Afficher 36 sujets");
  });

  it("dans une activité, chaque dossier porte son icône à la couleur de l'activité ; « Tous » et « Sans dossier » n'en ont pas", () => {
    const html = feuille({ hote: COMPTOIR });
    expect(html).toContain("Dossier · Le Comptoir");
    const [tous, fournisseurs, divers, sans] = puces(
      html,
      "Dossier · Le Comptoir",
    );
    expect(tous).toBe("Tous");
    expect(sans).toBe("Sans dossier");
    for (const dossier of [fournisseurs!, divers!]) {
      expect(dossier).toContain("<svg");
      expect(dossier).toContain("color:var(--activite-sarcelle)");
      expect(dossier).toContain('aria-hidden="true"');
    }
    expect(fournisseurs).toContain("Fournisseurs");
    // Un dossier sans icône choisie garde le dossier nu : jamais une puce sans icône.
    expect(divers).toContain("Divers");
  });
});
