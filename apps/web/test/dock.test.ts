import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  DOCK_COLONNES,
  DOCK_DROITE,
  DOCK_GAUCHE,
  libelleAffiche,
} from "@/lib/dock";

// Le dock à cinq places (M35.4) : ce qu'il porte, dans quel ordre, quel onglet
// une adresse ouvre, et ce que devient un libellé qui ne tient plus.

let chemin = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => chemin,
  useRouter: () => ({ push: () => {} }),
}));

async function rendre(
  ici: string,
  props: { pendingQuestions?: number; reading?: boolean } = {},
) {
  chemin = ici;
  const { BottomTabBar } = await import("@/components/layout/bottom-tab-bar");
  return renderToStaticMarkup(createElement(BottomTabBar, props));
}

const places = [...DOCK_GAUCHE, ...DOCK_DROITE];
const ouvert = (c: string) =>
  places.filter((p) => p.ouvre(c)).map((p) => p.label);

describe("le dock — ses cinq places", () => {
  it("porte Accueil · Sujets · Relvo · Conversations · Paramètres, dans cet ordre", () => {
    expect(DOCK_GAUCHE.map((p) => p.label)).toEqual(["Accueil", "Sujets"]);
    expect(DOCK_DROITE.map((p) => p.label)).toEqual([
      "Conversations",
      "Paramètres",
    ]);
    expect(places.map((p) => p.href)).toEqual([
      "/",
      "/fil",
      "/conversations",
      "/parametres",
    ]);
  });

  it("pose ses colonnes en miroir autour du bouton central", () => {
    expect(DOCK_COLONNES).toEqual([63, 78, 64, 78, 63]);
    expect([...DOCK_COLONNES].reverse()).toEqual([...DOCK_COLONNES]);
    expect(DOCK_COLONNES).toHaveLength(places.length + 1);
  });

  it("ouvre un seul onglet par adresse, sous-pages comprises", () => {
    expect(ouvert("/")).toEqual(["Accueil"]);
    expect(ouvert("/fil")).toEqual(["Sujets"]);
    expect(ouvert("/sujets/abc")).toEqual(["Sujets"]);
    expect(ouvert("/conversations/abc")).toEqual(["Conversations"]);
    for (const c of [
      "/parametres",
      "/profil",
      "/canaux",
      "/activites",
      "/activites/abc",
      "/contacts/abc",
    ]) {
      expect(ouvert(c), c).toEqual(["Paramètres"]);
    }
    // un préfixe n'est pas une sous-page ; une page hors du dock n'ouvre rien
    expect(ouvert("/filature")).toEqual([]);
    expect(ouvert("/memoire/abc")).toEqual([]);
  });

  it("replie les deux mots longs ensemble, et eux seuls", () => {
    expect(places.map((p) => libelleAffiche(p, false))).toEqual([
      "Accueil",
      "Sujets",
      "Conversations",
      "Paramètres",
    ]);
    expect(places.map((p) => libelleAffiche(p, true))).toEqual([
      "Accueil",
      "Sujets",
      "Conv.",
      "Params.",
    ]);
  });
});

describe("le dock — ce qu'il rend", () => {
  it("est une barre en verre : quatre onglets nommés en entier, le disque au centre", async () => {
    const html = await rendre("/fil");
    expect(html).toMatch(/<nav[^>]*aria-label="Navigation principale"/);
    expect(html).toMatch(/<nav[^>]*class="verre /);
    expect(html).toContain("grid-template-columns:63fr 78fr 64fr 78fr 63fr");
    for (const p of places) {
      expect(html, p.label).toContain(`aria-label="${p.label}"`);
    }
    expect(html).not.toContain("Calendrier");
    // l'ordre : deux onglets, le disque, deux onglets
    const ordre = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(ordre.map((l) => l!.split(" — ")[0])).toEqual([
      "Navigation principale",
      "Accueil",
      "Sujets",
      "Parler à Relvo",
      "Conversations",
      "Paramètres",
    ]);
  });

  it("désigne l'onglet ouvert par le violet, la graisse et le trait", async () => {
    const html = await rendre("/sujets/abc");
    const onglets = [
      ...html.matchAll(/<a [^>]*data-onglet[^>]*>.*?<\/a>/g),
    ].map((m) => m[0]);
    expect(onglets).toHaveLength(4);
    const actifs = onglets.filter((o) => o.includes('aria-current="page"'));
    expect(actifs).toHaveLength(1);
    expect(actifs[0]).toContain('aria-label="Sujets"');
    expect(actifs[0]).toContain("text-relvo-texte");
    expect(actifs[0]).toContain("font-bold");
    expect(actifs[0]).toContain('stroke-width="2.2"');
    for (const o of onglets.filter((o) => !actifs.includes(o))) {
      expect(o).toContain("text-secondaire");
      expect(o).toContain('stroke-width="1.8"');
    }
    // des icônes au trait, jamais pleines
    expect(html).not.toMatch(/<svg[^>]*width="24"[^>]*fill="currentColor"/);
  });

  it("au repos, le bouton central ne porte ni pastille ni ondes", async () => {
    const html = await rendre("/");
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain("ondes-dock");
  });

  it("compte les échanges qui attendent, sur une pastille rouge", async () => {
    const html = await rendre("/", { pendingQuestions: 2 });
    expect(html).toMatch(
      /role="img" aria-label="2 échanges attendent votre réponse"[^>]*bg-urgent[^>]*>2</,
    );
    expect(html).toContain(
      'aria-label="Parler à Relvo, 2 échanges attendent votre réponse',
    );
    expect(await rendre("/", { pendingQuestions: 1 })).toContain(
      'aria-label="1 échange attend votre réponse"',
    );
  });

  it("fait partir des ondes tant que Relvo lit, et cumule avec la pastille", async () => {
    const lit = await rendre("/", { reading: true });
    expect(lit).toContain("ondes-dock");
    expect(lit).toContain("Relvo lit votre courrier");
    expect(lit).not.toContain('role="img"');
    const lesDeux = await rendre("/", { reading: true, pendingQuestions: 2 });
    expect(lesDeux).toContain("ondes-dock");
    expect(lesDeux).toContain('role="img"');
  });
});
