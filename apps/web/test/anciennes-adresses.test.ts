import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
// La lecture des motifs est celle de Next lui-même ; elle n'a pas de types.
// @ts-expect-error — module compilé de Next, sans déclaration
import { pathToRegexp as lireLeMotif } from "next/dist/compiled/path-to-regexp";
import { describe, expect, it } from "vitest";
import config from "../next.config";

// Aucune ancienne adresse ne mène à une page vide (M35.5). Une page retirée
// laisse derrière elle des liens — un favori, une notification, un e-mail :
// chacun retombe sur la page qui la remplace. Ce test suit les redirections
// de `next.config.ts` comme le fait le serveur, et vérifie que l'arrivée est
// une page qui existe.

const pathToRegexp = lireLeMotif as (motif: string) => RegExp;
const APP = resolve(import.meta.dirname, "../src/app");

/** Les adresses que l'application sert : `/sujets/[id]`, sans ses groupes. */
function* pages(dir: string, chemin: string[] = []): Generator<string[]> {
  for (const nom of readdirSync(dir)) {
    const p = join(dir, nom);
    if (statSync(p).isDirectory()) {
      yield* pages(p, /^\(.+\)$/.test(nom) ? chemin : [...chemin, nom]);
    } else if (nom === "page.tsx") yield chemin;
  }
}
const PAGES = [...pages(APP)];

/**
 * Une page sert-elle cette adresse ? Un segment `[x]` prend n'importe quoi —
 * sauf `enPropre`, qui demande une page écrite pour cette adresse-là.
 */
function servie(adresse: string, enPropre = false): boolean {
  const segments = adresse.split("/").filter(Boolean);
  return PAGES.some(
    (page) =>
      page.length === segments.length &&
      page.every(
        (s, i) => (!enPropre && /^\[.+\]$/.test(s)) || s === segments[i],
      ),
  );
}

type Regle = {
  source: string;
  destination: string;
  has?: { type: string; key?: string; value?: string }[];
};

/** Où mène une adresse, d'après les redirections — `null` si aucune ne la prend. */
async function suivre(adresse: string): Promise<string | null> {
  const url = new URL(adresse, "http://app");
  const regles = (await config.redirects!()) as Regle[];
  for (const regle of regles) {
    const conditions = regle.has ?? [];
    // les règles d'hôte séparent le site de l'application : hors sujet ici
    if (conditions.some((c) => c.type === "host")) continue;
    if (
      !conditions.every(
        (c) => c.type === "query" && url.searchParams.get(c.key!) === c.value,
      )
    ) {
      continue;
    }
    if (pathToRegexp(regle.source).test(url.pathname)) return regle.destination;
  }
  return null;
}

// Ce que la refonte a retiré, et où l'on arrive désormais.
const ANCIENNES: [adresse: string, arrivee: string][] = [
  ["/calendrier", "/"],
  ["/planning", "/"],
  ["/messages", "/conversations"],
  ["/messages/abc", "/conversations"],
  ["/memoire", "/fil"],
  ["/dossiers", "/fil"],
  ["/memoire/abc", "/activites"],
  ["/memoire/nouveau", "/activites"],
  ["/dossiers/abc", "/activites"],
  ["/sujets/nouveau", "/fil"],
  ["/preferences", "/assistant"],
  ["/usage", "/assistant"],
  ["/recherche", "/fil"],
  ["/contacts/nouveau", "/contacts"],
  ["/canaux", "/activites"],
  ["/bienvenue", "/parcours/decouvrir"],
  ["/parametres?tab=canaux", "/activites"],
  ["/parametres?tab=preferences", "/assistant"],
  ["/parametres?tab=usage", "/assistant"],
];

describe("les anciennes adresses (M35.5)", () => {
  it("le relevé des pages lit bien l'application", () => {
    expect(servie("/")).toBe(true);
    expect(servie("/sujets/abc")).toBe(true);
    expect(servie("/parcours/decouvrir")).toBe(true);
    expect(servie("/calendrier")).toBe(false);
  });

  it.each(ANCIENNES)("%s mène à %s, qui existe", async (adresse, arrivee) => {
    expect(await suivre(adresse)).toBe(arrivee);
    expect(servie(arrivee), arrivee).toBe(true);
    // la page d'avant n'est plus là : une page sous une redirection est morte
    // (`/parametres` reste une page : seuls ses anciens onglets sont redirigés)
    expect(servie(new URL(adresse, "http://app").pathname, true)).toBe(
      adresse.startsWith("/parametres"),
    );
  });

  it("aucune redirection de l'application ne mène à une page qui n'existe pas", async () => {
    const regles = (await config.redirects!()) as Regle[];
    const internes = regles.filter(
      (r) => !(r.has ?? []).some((c) => c.type === "host"),
    );
    expect(internes.length).toBeGreaterThan(10);
    for (const r of internes) {
      expect(servie(r.destination), `${r.source} → ${r.destination}`).toBe(
        true,
      );
    }
  });

  it("une adresse d'aujourd'hui n'est prise par aucune redirection", async () => {
    for (const adresse of [
      "/",
      "/fil",
      "/sujets/abc",
      "/conversations",
      "/conversations/abc",
      "/parametres",
      "/activites",
      "/activites/abc",
      "/contacts",
      "/contacts/abc",
      "/contacts/abc/modifier",
      "/relvo",
      "/parcours",
      "/bilan",
    ]) {
      expect(await suivre(adresse), adresse).toBeNull();
      expect(servie(adresse), adresse).toBe(true);
    }
  });
});
