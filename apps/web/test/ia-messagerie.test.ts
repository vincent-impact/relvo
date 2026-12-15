import { describe, expect, it } from "vitest";
import { LECTURE_GROUPES, MESSAGERIE } from "@/server/ia/config";
import {
  ancreDeLaSalve,
  assezDAvisPourIgnorer,
  autourDeLaMention,
  passeSuivante,
} from "@/server/ia/pipeline/messagerie-regles";
import { estHistorique } from "@/server/ia/pipeline/rattrapage-regles";

// LE TRI DE LA MESSAGERIE DIRECTE EST TENU PAR UN TEST SUR SES RÈGLES PURES
// (M7 tranche 11, A8) : la salve (le tri ne se joue que sur le dernier
// entrant), l'ancre (le plus ancien orphelin dans la fenêtre, jamais au-delà),
// ce qui fait taire par canal, l'historique par la date de connexion du canal
// — et la décision du tri, inchangée sur l'e-mail.

const T = (iso: string) => new Date(iso);

describe("messagerie — l'ancre de l'écoute", () => {
  const fenetre = 2 * 60 * 60 * 1000;
  const declencheur = { id: "m3", recuLe: "2026-10-20T14:03:10Z" };

  it("est le plus ancien message orphelin de la salve, dans la fenêtre", () => {
    const messages = [
      { id: "m1", recuLe: "2026-10-20T14:02:00Z", orphelin: true },
      { id: "m2", recuLe: "2026-10-20T14:02:40Z", orphelin: true },
      { id: "m3", recuLe: "2026-10-20T14:03:10Z", orphelin: true },
    ];
    expect(ancreDeLaSalve(messages, declencheur, fenetre)).toBe("m1");
    expect(MESSAGERIE.fenetreSalveMs).toBe(fenetre);
  });

  it("n'emporte jamais un bavardage plus vieux que la fenêtre, ni un message déjà dans un sujet", () => {
    const messages = [
      // Il y a dix jours : le tri l'avait laissé sans sujet, il y reste.
      { id: "m0", recuLe: "2026-10-10T09:00:00Z", orphelin: true },
      // Juste à la limite de la fenêtre : exclu (strictement plus de deux heures).
      { id: "m0b", recuLe: "2026-10-20T12:03:10Z", orphelin: true },
      // Dans la fenêtre, mais déjà emporté par un sujet validé depuis.
      { id: "m1", recuLe: "2026-10-20T13:00:00Z", orphelin: false },
      { id: "m2", recuLe: "2026-10-20T14:02:40Z", orphelin: true },
      { id: "m3", recuLe: "2026-10-20T14:03:10Z", orphelin: true },
    ];
    expect(ancreDeLaSalve(messages, declencheur, fenetre)).toBe("m2");
  });

  it("retombe sur le déclencheur quand rien d'autre n'est dans la fenêtre, ou que les dates sont illisibles", () => {
    expect(
      ancreDeLaSalve(
        [{ id: "m0", recuLe: "2026-10-01T09:00:00Z", orphelin: true }],
        declencheur,
        fenetre,
      ),
    ).toBe("m3");
    expect(ancreDeLaSalve([], declencheur, fenetre)).toBe("m3");
    expect(
      ancreDeLaSalve(
        [{ id: "m1", recuLe: "2026-10-20T14:02:00Z", orphelin: true }],
        { id: "m3", recuLe: "pas une date" },
        fenetre,
      ),
    ).toBe("m3");
    // Un message daté APRÈS le déclencheur (horloge du fournisseur) n'est pas l'ancre.
    expect(
      ancreDeLaSalve(
        [{ id: "m4", recuLe: "2026-10-20T14:05:00Z", orphelin: true }],
        declencheur,
        fenetre,
      ),
    ).toBe("m3");
  });
});

describe("messagerie — l'historique par la date de connexion du canal", () => {
  it("un message daté d'avant la connexion du numéro est de l'historique rejoué ; daté d'après, c'est du courrier vivant", () => {
    const connecteLe = T("2026-10-20T10:00:00Z");
    expect(estHistorique("2026-10-19T18:00:00Z", connecteLe)).toBe(true);
    expect(estHistorique("2026-10-20T10:00:00Z", connecteLe)).toBe(false);
    expect(estHistorique("2026-10-20T10:00:30Z", connecteLe)).toBe(false);
  });
});

describe("messagerie — il faut une série d'avis pour ignorer un groupe (M25.11)", () => {
  it("le seuil est de trois « rien à faire » sûrs d'affilée", () => {
    expect(MESSAGERIE.verdictsAvantIgnorance).toBe(3);
  });

  it("ni la première ni la deuxième lecture n'ignorent ; la troisième, oui", () => {
    expect(assezDAvisPourIgnorer({ serie: 1 })).toBe(false);
    expect(assezDAvisPourIgnorer({ serie: 2 })).toBe(false);
    expect(assezDAvisPourIgnorer({ serie: 3 })).toBe(true);
    expect(assezDAvisPourIgnorer({ serie: 7 })).toBe(true);
  });
});

describe("un groupe lu sur une mention (M29.4)", () => {
  const fil = Array.from({ length: 12 }, (_, i) => ({
    id: `g${String(i).padStart(2, "0")}`,
    recuLe: new Date(Date.UTC(2026, 10, 24, 9, i)).toISOString(),
    orphelin: true,
  }));

  it("la fenêtre : ce qui précède la mention, la mention, et ce que son auteur ajoute", () => {
    const fenetre = autourDeLaMention([...fil].reverse(), "g08");
    expect(fenetre.map((m) => m.id)).toEqual([
      "g02",
      "g03",
      "g04",
      "g05",
      "g06",
      "g07",
      "g08",
      "g09",
      "g10",
    ]);
    // En début de fil, on prend ce qu'il y a ; une mention introuvable rend tout.
    expect(autourDeLaMention(fil, "g01").map((m) => m.id)).toEqual([
      "g00",
      "g01",
      "g02",
      "g03",
    ]);
    expect(autourDeLaMention(fil, "absent")).toHaveLength(12);
  });

  it("l'écoute s'ancre sur cette fenêtre, pas sur deux heures de conversation", () => {
    const mention = fil[8]!;
    expect(ancreDeLaSalve(fil, mention)).toBe("g00");
    expect(ancreDeLaSalve(autourDeLaMention(fil, mention.id), mention)).toBe(
      "g02",
    );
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
