import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CarteEspace } from "@/components/parametres/carte-espace";
import {
  ASSISTANT,
  carteDeLEspace,
  carteDesNotifications,
  motDeLAssistant,
} from "@/lib/assistant";

// La page Assistant (M44.3, planches `M-Assistant`, `M-Assistant-Limites`) :
// trois cartes, un réglage chacune. Ce test tient ce que chacune dit dans
// chaque état — dont les trois cas limites —, que l'espace ne se montre qu'en
// pourcentage (invariant n° 38), et que Préférences et Usage ne sont plus des
// pages.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

describe("Assistant — l'assistant", () => {
  it("dit ce qu'il fait, et ce qui continue quand on le coupe", () => {
    expect(motDeLAssistant(true)).toBe(
      "Je lis vos messages, j’ouvre les sujets et je relève vos tâches. Coupé, les messages arrivent quand même et vous triez à la main.",
    );
    expect(motDeLAssistant(false)).toBe(
      "Je ne touche plus à vos messages. Ils arrivent quand même et vous triez à la main.",
    );
  });
});

describe("Assistant — les notifications de ce téléphone", () => {
  it("se règlent quand le téléphone peut s'abonner", () => {
    expect(carteDesNotifications({ kind: "pret", actif: true })).toEqual({
      reglable: true,
      actif: true,
      mot: "Le brief du matin et mes questions. Pas d’alerte à chaque message.",
      aInstaller: false,
    });
    expect(carteDesNotifications({ kind: "pret", actif: false })).toMatchObject(
      { reglable: true, actif: false },
    );
  });

  it("ne se touchent pas avant de savoir où en est l'appareil", () => {
    expect(carteDesNotifications({ kind: "chargement" })).toMatchObject({
      reglable: false,
      actif: false,
    });
  });

  it("sur iPhone sans l'application, disent d'installer Relvo et mènent au parcours", () => {
    const carte = carteDesNotifications({
      kind: "impossible",
      raison: "ios-non-installe",
    });
    expect(carte.reglable).toBe(false);
    expect(carte.actif).toBe(false);
    expect(carte.mot).toMatch(
      /^Sur iPhone, les notifications demandent que Relvo soit installé sur l’écran d’accueil/,
    );
    // Les gestes, c'est le parcours qui les montre (M46.8).
    expect(carte.mot).not.toContain("Partager");
    expect(carte.aInstaller).toBe(true);
    expect(carteDesNotifications({ kind: "refuse" }).aInstaller).toBe(false);
    expect(
      carteDesNotifications({ kind: "pret", actif: false }).aInstaller,
    ).toBe(false);
  });

  it("bloquées, envoient aux réglages du téléphone ; ailleurs, disent pourquoi", () => {
    expect(carteDesNotifications({ kind: "refuse" }).mot).toMatch(
      /bloquées pour Relvo dans les réglages du téléphone/,
    );
    for (const raison of ["indisponible", "sans-cle"] as const) {
      const carte = carteDesNotifications({ kind: "impossible", raison });
      expect(carte.reglable, raison).toBe(false);
      expect(carte.mot.length, raison).toBeGreaterThan(20);
    }
  });
});

describe("Assistant — l'espace", () => {
  it("se dit en pourcentage, jamais en octets ni en euros", () => {
    const carte = carteDeLEspace({ pourcent: 38, plein: false });
    expect(carte.chiffre).toBe("38 %");
    expect(carte.dire).toBe("38 % de l’espace est utilisé");
    expect(carte.mot).toBe(
      "Je garde les pièces de vos sujets. Les autres restent dans vos messageries et se chargent quand vous les ouvrez.",
    );
    for (const texte of [carte.chiffre, carte.dire, carte.mot]) {
      expect(texte).not.toMatch(/€|euro|octet|\bGo\b|\bMo\b/i);
    }
  });

  it("plein, dit que tout arrive encore et que rien de nouveau n'est gardé", () => {
    const carte = carteDeLEspace({ pourcent: 99, plein: true });
    expect(carte.chiffre).toBe("100 %");
    expect(carte.plein).toBe(true);
    expect(carte.mot).toBe(
      "L’espace est plein. Je reçois toujours tout, mais je ne garde plus les nouvelles pièces. Chacune se charge encore quand vous l’ouvrez.",
    );
  });

  it("rend une jauge qu'un lecteur d'écran lit, rouge quand l'espace est plein", () => {
    const html = renderToStaticMarkup(
      createElement(CarteEspace, { espace: { pourcent: 38, plein: false } }),
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="38 % de l’espace est utilisé"');
    expect(html).toContain("width:38%");
    expect(html).toContain("text-relvo-texte");
    expect(html).not.toContain("urgent");

    const plein = renderToStaticMarkup(
      createElement(CarteEspace, { espace: { pourcent: 100, plein: true } }),
    );
    expect(plein).toContain("text-urgent");
    expect(plein).toContain("bg-urgent");
    expect(plein).toContain("width:100%");
  });
});

describe("Assistant — la page", () => {
  const page = lire("src/app/(shell)/(app)/assistant/page.tsx");

  it("est un écran poussé depuis Paramètres, trois cartes dans l'ordre", () => {
    expect(ASSISTANT).toBe("/assistant");
    expect(page).toContain(
      '<EnteteDEcran retour={PARAMETRES} titre="Assistant"',
    );
    const ordre = [
      "<CarteAssistant",
      "<CarteNotifications",
      "<CarteEspace",
    ].map((c) => page.indexOf(c));
    expect(ordre.every((i) => i > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
  });

  it("lit l'espace de la mesure de la garde, pas d'un compteur à elle", () => {
    expect(page).toContain("espaceDuCompte(account.id)");
    expect(page).toContain("pourcentDuQuota(espace.part)");
  });

  it("remplace Préférences et Usage, dont les adresses y mènent", () => {
    for (const ancienne of ["preferences", "usage"]) {
      expect(
        existsSync(join(ROOT, `src/app/(shell)/(app)/${ancienne}`)),
        ancienne,
      ).toBe(false);
    }
    const config = lire("next.config.ts");
    expect(config).toMatch(
      /source: "\/:page\(preferences\|usage\)",\s+destination: "\/assistant",/,
    );
    expect(lire("src/server/push/regles.ts")).toContain('url: "/assistant"');
  });

  it("les cartes sont en verre, un interrupteur chacune pour ce qui se règle", () => {
    expect(lire("src/components/parametres/carte.tsx")).toContain(
      '"verre rounded-(--rayon-ligne)',
    );
    for (const carte of ["carte-assistant", "carte-notifications"]) {
      const source = lire(`src/components/parametres/${carte}.tsx`);
      expect(source, carte).toContain("<CarteDeReglage");
      expect(source.match(/<Switch/g), carte).toHaveLength(1);
    }
  });
});
