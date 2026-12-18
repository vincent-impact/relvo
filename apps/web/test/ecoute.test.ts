import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EcranDEcoute } from "@/components/shared/voile-ecoute";
import {
  DICTEE_DECOMPTE_S,
  motsDeLEcoute,
  PHRASES_DICTEE,
} from "@/lib/dictee-regles";

// LA DICTÉE, TOUTE LA PAGE ÉCOUTE (M43.8, planche `R-Ecoute`) — on maintient
// un micro, celui de la saisie ou le disque du dock : un violet profond
// recouvre la page, le micro au milieu dans un disque blanc, « Je vous
// écoute », et le geste qui reste.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

describe("ce que l'écran d'écoute dit", () => {
  it("tant qu'on maintient : « Je vous écoute », et le geste qui reste", () => {
    expect(motsDeLEcoute("enregistre", 3, 60)).toEqual({
      titre: "Je vous écoute",
      dessous: "Relâchez pour envoyer",
    });
  });

  it("la durée ne se montre que près du bout", () => {
    expect(motsDeLEcoute("enregistre", 49.9, 60).dessous).toBe(
      "Relâchez pour envoyer",
    );
    expect(
      motsDeLEcoute("enregistre", 60 - DICTEE_DECOMPTE_S, 60).dessous,
    ).toBe("Relâchez pour envoyer · encore 10 s");
    expect(motsDeLEcoute("enregistre", 57.2, 60).dessous).toBe(
      "Relâchez pour envoyer · encore 3 s",
    );
    expect(motsDeLEcoute("enregistre", 61, 60).dessous).toBe(
      "Relâchez pour envoyer · encore 0 s",
    );
  });

  it("relâché, Relvo écrit ce qu'il a entendu", () => {
    expect(motsDeLEcoute("transcrit", 12, 60)).toEqual({
      titre: PHRASES_DICTEE.transcrit,
      dessous: "J’écris ce que vous avez dit",
    });
  });
});

describe("l'écran d'écoute", () => {
  const rendre = (etat: "enregistre" | "transcrit") =>
    renderToStaticMarkup(
      createElement(EcranDEcoute, { etat, dureeS: 4, dureeMaxS: 60 }),
    );

  it("recouvre toute la page, sans jamais prendre le relâcher", () => {
    const html = rendre("enregistre");
    expect(html).toContain('role="status"');
    expect(html).toContain("fixed inset-0");
    expect(html).toContain("pointer-events-none");
    expect(html).toContain("voile-ecoute");
  });

  it("le micro dans un disque blanc, deux anneaux autour, et les mots dessous", () => {
    const html = rendre("enregistre");
    expect(html).toContain("bg-white text-relvo");
    expect(html).toContain("bg-white/10");
    expect(html).toContain("bg-white/16");
    expect(html).toContain("Je vous écoute");
    expect(html).toContain("Relâchez pour envoyer");
    expect(html.indexOf("bg-white text-relvo")).toBeLessThan(
      html.indexOf("Je vous écoute"),
    );
    // ni pilule noire, ni compteur : l'ancien voile
    expect(html).not.toContain("bg-noir");
    expect(html).not.toContain("0:04");
  });

  it("relâché, les anneaux se posent", () => {
    expect(rendre("enregistre")).not.toContain("voile-ecoute-repos");
    const html = rendre("transcrit");
    expect(html).toContain("voile-ecoute-repos");
    expect(html).toContain("Un instant…");
  });

  it("c'est le même écran depuis la saisie et depuis le disque du dock", () => {
    const saisie = lire("src/components/relvo-chat/saisie-relvo.tsx");
    const dock = lire("src/components/layout/relvo-dock-button.tsx");
    for (const source of [saisie, dock]) {
      expect(source).toContain("<VoileEcoute");
      expect(source).not.toContain("pointDeChute");
    }
    // la saisie ne redit pas ce que la page entière dit déjà
    expect(saisie).not.toContain("Enregistrement en cours");
    expect(saisie).toContain("!ecoute && d.phrase");
  });

  it("le violet profond vient des tokens, et le mouvement réduit pose les anneaux", () => {
    const css = lire("src/app/globals.css");
    const voile = css.slice(css.indexOf(".voile-ecoute {"));
    expect(voile.slice(0, 260)).toContain("var(--relvo) 88%");
    expect(voile.slice(0, 260)).toContain("var(--nuit) 94%");
    const reduit = css.slice(css.indexOf("prefers-reduced-motion: reduce"));
    expect(reduit).toContain(".voile-ecoute-anneaux > :nth-child(n)");
    // plus d'ondes ni d'impact : l'ancien voile est parti
    expect(css).not.toContain("voile-ecoute-onde");
    expect(css).not.toContain("voile-ecoute-impact");
    expect(css).not.toContain("--chute-x");
  });
});
