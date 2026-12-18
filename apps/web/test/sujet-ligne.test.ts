import { describe, expect, it } from "vitest";
import {
  ETATS_VISIBLES,
  effaceDans,
  etatsDeLigne,
  ouvertDepuis,
  partFaite,
  periodeDuSujet,
  termineLe,
} from "@/lib/sujet-ligne";

// LA LIGNE D'UN SUJET, ses règles (M39.4, planche `S-Formes`) : les états
// qu'elle montre, et ce qu'elle dit de ses dates.

const rien = {
  urgent: false,
  isNew: false,
  waitingForReply: false,
  resolutionSuggested: false,
};

describe("les états d'un sujet en cours", () => {
  it("n'en montre aucun quand rien ne presse", () => {
    expect(etatsDeLigne(rien)).toEqual([]);
  });

  it("un seul état, tel quel", () => {
    expect(etatsDeLigne({ ...rien, urgent: true })).toEqual(["urgent"]);
    expect(etatsDeLigne({ ...rien, isNew: true })).toEqual(["nouveau"]);
    expect(etatsDeLigne({ ...rien, waitingForReply: true })).toEqual([
      "attente",
    ]);
    expect(etatsDeLigne({ ...rien, resolutionSuggested: true })).toEqual([
      "a-terminer",
    ]);
  });

  it("urgent et en attente : les deux, l'urgence d'abord", () => {
    expect(
      etatsDeLigne({ ...rien, urgent: true, waitingForReply: true }),
    ).toEqual(["urgent", "attente"]);
  });

  it("jamais plus de deux : ce qui pèse le plus reste", () => {
    const tout = etatsDeLigne({
      urgent: true,
      isNew: true,
      waitingForReply: true,
      resolutionSuggested: true,
    });
    expect(tout).toHaveLength(ETATS_VISIBLES);
    expect(tout).toEqual(["urgent", "a-terminer"]);
  });
});

describe("depuis quand il est ouvert", () => {
  // Un vendredi, à 15 h à Paris.
  const now = new Date("2026-12-18T14:00:00Z");

  it("le jour même : « ce matin » avant midi, « aujourd'hui » après", () => {
    expect(ouvertDepuis("2026-12-18T08:30:00Z", now)).toBe("depuis ce matin");
    expect(ouvertDepuis("2026-12-18T12:30:00Z", now)).toBe(
      "depuis aujourd'hui",
    );
  });

  it("la veille : « hier », même à minuit moins une à Paris", () => {
    expect(ouvertDepuis("2026-12-17T22:59:00Z", now)).toBe("depuis hier");
  });

  it("plus loin : le jour et le mois ; l'année quand ce n'est plus la même", () => {
    expect(ouvertDepuis("2026-12-02T09:00:00Z", now)).toBe("depuis le 2 déc.");
    expect(ouvertDepuis("2025-11-20T09:00:00Z", now)).toBe(
      "depuis le 20 nov. 2025",
    );
  });

  it("rien pour une date illisible", () => {
    expect(ouvertDepuis("", now)).toBeNull();
  });
});

describe("ce qu'un sujet rangé dit de sa date", () => {
  const now = new Date("2026-12-18T14:00:00Z");

  it("terminé : le jour où il l'a été", () => {
    expect(termineLe("2026-12-12T10:00:00Z", now)).toBe("terminé le 12 déc.");
    expect(termineLe(null, now)).toBeNull();
  });

  it("à la corbeille : les jours qu'il lui reste", () => {
    expect(effaceDans("2026-12-21T09:00:00Z", now)).toBe("effacé dans 3 j");
    expect(effaceDans("2027-01-17T14:00:00Z", now)).toBe("effacé dans 30 j");
  });

  it("le dernier jour, et l'heure passée : le prochain passage l'emporte", () => {
    expect(effaceDans("2026-12-19T09:00:00Z", now)).toBe("effacé demain");
    expect(effaceDans("2026-12-18T09:00:00Z", now)).toBe("effacé demain");
    expect(effaceDans(null, now)).toBeNull();
  });
});

describe("la barre des tâches", () => {
  it("dit la part faite, bornée", () => {
    expect(partFaite(0, 4)).toBe(0);
    expect(partFaite(2, 4)).toBe(50);
    expect(partFaite(3, 3)).toBe(100);
    expect(partFaite(5, 3)).toBe(100);
    expect(partFaite(0, 0)).toBe(0);
  });
});

describe("la période d'un sujet, sur sa fiche", () => {
  const now = new Date("2026-12-18T15:00:00Z");

  it("en cours : depuis quand il est ouvert, comme sur sa ligne", () => {
    expect(
      periodeDuSujet(
        { status: "open", openedAt: "2026-12-02T09:00:00Z", closedAt: null },
        now,
      ),
    ).toBe("depuis le 2 déc.");
  });

  it("terminé : sa durée", () => {
    expect(
      periodeDuSujet(
        {
          status: "validated",
          openedAt: "2026-11-24T09:00:00Z",
          closedAt: "2026-12-12T17:00:00Z",
        },
        now,
      ),
    ).toBe("du 24 nov. au 12 déc.");
  });

  it("ouvert et terminé le même jour : ce jour seul", () => {
    expect(
      periodeDuSujet(
        {
          status: "validated",
          openedAt: "2026-12-12T08:00:00Z",
          closedAt: "2026-12-12T17:00:00Z",
        },
        now,
      ),
    ).toBe("le 12 déc.");
  });

  it("à la corbeille : depuis quand il est ouvert — sa fin se dit ailleurs", () => {
    expect(
      periodeDuSujet(
        {
          status: "closed",
          openedAt: "2026-12-13T09:00:00Z",
          closedAt: "2026-12-16T09:00:00Z",
        },
        now,
      ),
    ).toBe("depuis le 13 déc.");
  });

  it("rien pour une date illisible", () => {
    expect(
      periodeDuSujet({ status: "open", openedAt: "?", closedAt: null }, now),
    ).toBeNull();
  });
});
