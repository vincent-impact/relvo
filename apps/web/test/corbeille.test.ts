import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CORBEILLE_EN_TOUTES_LETTRES,
  NETTOYAGE_ACTIF,
  PROMESSE_DE_LA_CORBEILLE,
  SUJET_A_LA_CORBEILLE,
} from "@/lib/nettoyage";
import { finDeFiche } from "@/lib/sujet-fiche";
import { effaceDans } from "@/lib/sujet-ligne";

// ─────────────────────────────────────────────────────────────────────────────
// LA CORBEILLE DIT CE QUE LE NETTOYAGE FAIT (M39.8).
//
// Trois endroits parlent du délai : la phrase en tête de la corbeille, le
// bandeau qui suit le geste, et chaque ligne (« effacé dans N j »). Aucun ne
// porte un chiffre à lui : tous descendent de la borne du nettoyage. Ce fichier
// tient l'accord — une borne changée sans ses phrases tombe ici.
// ─────────────────────────────────────────────────────────────────────────────

const EN_LETTRES: Record<number, string> = {
  7: "sept",
  15: "quinze",
  30: "trente",
  60: "soixante",
  90: "quatre-vingt-dix",
};

const lire = (chemin: string) =>
  readFileSync(resolve(__dirname, "..", chemin), "utf8");

// La borne se lit à sa source : le domaine ne s'importe pas ici sans base, et
// c'est bien CE chiffre-là que les phrases doivent suivre.
const borne = /export const RETENTION_SANS_SUJET_JOURS = (\d+);/.exec(
  lire("../../packages/db/src/domain/nettoyage.ts"),
);
const RETENTION_SANS_SUJET_JOURS = Number(borne?.[1]);

describe("la corbeille à trente jours", () => {
  it("le délai écrit en toutes lettres est la borne du nettoyage", () => {
    expect(borne).not.toBeNull();
    expect(CORBEILLE_EN_TOUTES_LETTRES).toBe(
      EN_LETTRES[RETENTION_SANS_SUJET_JOURS],
    );
  });

  it("l'écran ne promet un effacement que si le nettoyage passe", () => {
    if (NETTOYAGE_ACTIF) {
      expect(PROMESSE_DE_LA_CORBEILLE).toBe(
        "Un sujet reste trente jours ici, puis il est effacé.",
      );
      expect(SUJET_A_LA_CORBEILLE).toBe("À la corbeille pour trente jours");
    } else {
      expect(PROMESSE_DE_LA_CORBEILLE).toBeNull();
      expect(SUJET_A_LA_CORBEILLE).toBe("À la corbeille");
    }
  });

  it("la fiche compte les mêmes jours que la ligne", () => {
    const jete = new Date("2026-12-01T09:00:00Z");
    const effaceLe = new Date(
      jete.getTime() + RETENTION_SANS_SUJET_JOURS * 86_400_000,
    ).toISOString();
    const dixJoursPlusTard = new Date(jete.getTime() + 10 * 86_400_000);
    expect(
      finDeFiche(
        { status: "closed", closedAt: jete.toISOString(), effaceLe },
        dixJoursPlusTard,
      )?.phrase,
    ).toBe(
      `À la corbeille. Effacé dans ${RETENTION_SANS_SUJET_JOURS - 10} jours.`,
    );
    expect(effaceDans(effaceLe, dixJoursPlusTard)).toBe(
      `effacé dans ${RETENTION_SANS_SUJET_JOURS - 10} j`,
    );
  });

  it("une ligne compte les jours qui restent jusqu'à l'effacement", () => {
    const jete = new Date("2026-12-01T09:00:00Z");
    // La date que le domaine pose (`effacementDuSujet`, tenu par ses tests) :
    // le jour du geste, plus la borne.
    const effaceLe = new Date(
      jete.getTime() + RETENTION_SANS_SUJET_JOURS * 86_400_000,
    ).toISOString();
    expect(effaceDans(effaceLe, jete)).toBe(
      `effacé dans ${RETENTION_SANS_SUJET_JOURS} j`,
    );
    expect(
      effaceDans(effaceLe, new Date(jete.getTime() + 10 * 86_400_000)),
    ).toBe(`effacé dans ${RETENTION_SANS_SUJET_JOURS - 10} j`);
  });

  it("ni la page, ni le geste, ni la fiche ne recalculent le délai", () => {
    const page = lire("src/components/feed/feed-view.tsx");
    expect(page).toContain("PROMESSE_DE_LA_CORBEILLE");
    expect(page).not.toMatch(/trente jours/);
    // La fiche lit la date du domaine, et ne la promet que si le nettoyage passe.
    const fiche = lire("src/app/(shell)/(app)/sujets/[id]/page.tsx");
    expect(fiche).toContain(
      "NETTOYAGE_ACTIF ? effacementDuSujet(subject) : null",
    );
    expect(fiche).not.toContain("RETENTION_SANS_SUJET_JOURS");
    // Le bandeau du geste — celui de la liste comme celui de la fiche.
    const geste = lire("src/hooks/use-fin-de-sujet.ts");
    expect(geste).toContain("SUJET_A_LA_CORBEILLE");
    expect(geste).not.toMatch(/pour trente jours/);
  });
});
