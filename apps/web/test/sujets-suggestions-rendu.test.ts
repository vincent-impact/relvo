import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SuggestionsDeRecherche } from "@/components/shared/suggestions-de-recherche";
import type { Suggestion } from "@/lib/sujets";

// CE QUE LA RECHERCHE PROPOSE (M39.5, planches `W-Recherche`,
// `W-Recherche-Dossier`) — ce que la carte écrit, et de quelle matière.

const propositions: Suggestion[] = [
  {
    genre: "dossier",
    id: "d1",
    nom: "Clients",
    icon: "users",
    activite: { id: "a1", name: "Le Comptoir", color: "teal" },
  },
  { genre: "contact", id: "c1", nom: "Claire Fabre" },
  { genre: "sujet", id: "s1", nom: "Clés du local" },
];

const carte = (liste: Suggestion[]) =>
  renderToStaticMarkup(
    createElement(SuggestionsDeRecherche, {
      suggestions: liste,
      onChoisir: () => {},
    }),
  );

describe("les propositions de la recherche", () => {
  it("rien à proposer : rien à l'écran", () => {
    expect(carte([])).toBe("");
  });

  it("une carte en verre, une ligne de 50 px par proposition", () => {
    const html = carte(propositions);
    expect(html).toContain('role="listbox"');
    expect(html).toContain("verre");
    expect(html.match(/role="option"/g)).toHaveLength(3);
    expect(html).toContain("h-[50px]");
  });

  it("un dossier vient avec son activité, à sa couleur", () => {
    const html = carte(propositions);
    expect(html).toContain("Dossier · Le Comptoir");
    expect(html).toContain("background:var(--activite-sarcelle)");
  });

  it("un contact montre ses initiales, un sujet dit ce qu'il est", () => {
    const html = carte(propositions);
    expect(html).toContain(">CF<");
    expect(html).toContain(">Contact<");
    expect(html).toContain(">Sujet<");
  });
});
