import { describe, expect, it } from "vitest";
import { LECTURE_GROUPES } from "@/server/ia/config";
import { passeSuivante } from "@/server/ia/pipeline/messagerie-regles";
import { estHistorique } from "@/server/ia/pipeline/rattrapage-regles";

// LES RÈGLES PURES DE LA MESSAGERIE qui ne vivent pas avec la lecture :
// l'historique par la date de connexion du canal, et les passes de la lecture
// des groupes au matin et à la mi-journée. Le moment où un groupe se lit et sa
// série d'avis sont tenus par `banc-groupes.test.ts` et `ia-lecture.test.ts`.

const T = (iso: string) => new Date(iso);

describe("messagerie — l'historique par la date de connexion du canal", () => {
  it("un message daté d'avant la connexion du numéro est de l'historique rejoué ; daté d'après, c'est du courrier vivant", () => {
    const connecteLe = T("2026-10-20T10:00:00Z");
    expect(estHistorique("2026-10-19T18:00:00Z", connecteLe)).toBe(true);
    expect(estHistorique("2026-10-20T10:00:00Z", connecteLe)).toBe(false);
    expect(estHistorique("2026-10-20T10:00:30Z", connecteLe)).toBe(false);
  });
});

describe("groupes — les passes de la lecture du jour (M29.5)", () => {
  it("une passe coupée par son budget en relance une autre, tant qu'elle a lu quelque chose", () => {
    expect(passeSuivante({ restants: 12, lus: 30 }, 1)).toBe(2);
    // Tout est lu : rien à relancer.
    expect(passeSuivante({ restants: 0, lus: 30 }, 1)).toBeNull();
    // Rien n'a pu être lu : le fournisseur est en panne, on ne boucle pas.
    expect(passeSuivante({ restants: 12, lus: 0 }, 1)).toBeNull();
  });

  it("jamais au-delà du nombre de passes permis, et la marge laisse finir la dernière lecture", () => {
    expect(
      passeSuivante({ restants: 5, lus: 5 }, LECTURE_GROUPES.passesMax),
    ).toBeNull();
    expect(
      passeSuivante({ restants: 5, lus: 5 }, LECTURE_GROUPES.passesMax - 1),
    ).toBe(LECTURE_GROUPES.passesMax);
    expect(LECTURE_GROUPES.margeMs).toBeGreaterThan(LECTURE_GROUPES.appelMaxMs);
  });
});
