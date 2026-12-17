import { describe, expect, it } from "vitest";
import {
  ancienneteDe,
  echeanceDeLigne,
  motDuJour,
} from "../src/lib/tache-ligne";

// CE QUE LA LIGNE D'UNE TÂCHE ÉCRIT (M38.1) — l'échéance à droite de
// l'intitulé, l'ancienneté dessous. Mercredi 16 décembre 2026, 10 h à Paris.
const now = new Date("2026-12-16T09:00:00.000Z");

describe("motDuJour", () => {
  it("dit en un mot le jour proche, sinon le jour de la semaine, sinon la date", () => {
    expect(motDuJour("2026-12-15", now)).toBe("hier");
    expect(motDuJour("2026-12-16", now)).toBe("aujourd'hui");
    expect(motDuJour("2026-12-17", now)).toBe("demain");
    expect(motDuJour("2026-12-18", now)).toBe("ven. 18");
    expect(motDuJour("2026-12-22", now)).toBe("mar. 22");
    expect(motDuJour("2026-12-23", now)).toBe("23 déc.");
    expect(motDuJour("2026-12-12", now)).toBe("12 déc.");
  });
});

describe("echeanceDeLigne", () => {
  const tache = (
    startDate: string | null,
    startTime: string | null = null,
  ) => ({
    startDate,
    startTime,
  });

  it("un rendez-vous du jour : son heure ; une tâche du jour sans heure : « aujourd'hui »", () => {
    expect(echeanceDeLigne(tache("2026-12-16", "10:30"), now)).toEqual({
      texte: "10:30",
      genre: "heure",
    });
    expect(echeanceDeLigne(tache("2026-12-16"), now)).toEqual({
      texte: "aujourd'hui",
      genre: "jour",
    });
  });

  it("dans la liste de son jour, seule l'heure reste à dire", () => {
    expect(echeanceDeLigne(tache("2026-12-18", "09:00"), now, true)).toEqual({
      texte: "09:00",
      genre: "heure",
    });
    expect(echeanceDeLigne(tache("2026-12-18"), now, true)).toBeNull();
  });

  it("une tâche datée : son jour — avec l'heure quand elle en a une", () => {
    expect(echeanceDeLigne(tache("2026-12-18"), now)).toEqual({
      texte: "ven. 18",
      genre: "jour",
    });
    expect(echeanceDeLigne(tache("2026-12-15"), now)?.texte).toBe("hier");
    expect(echeanceDeLigne(tache("2026-12-18", "14:00"), now)?.texte).toBe(
      "ven. 18 · 14:00",
    );
  });

  it("une tâche sans date n'écrit rien à droite", () => {
    expect(echeanceDeLigne(tache(null), now)).toBeNull();
  });
});

describe("ancienneteDe", () => {
  it("le jour même, en minutes puis en heures", () => {
    expect(ancienneteDe("2026-12-16T08:59:40.000Z", now)).toBe("1 min");
    expect(ancienneteDe("2026-12-16T08:48:00.000Z", now)).toBe("12 min");
    expect(ancienneteDe("2026-12-16T07:00:00.000Z", now)).toBe("2 h");
  });

  it("la veille est « hier », même à quelques heures ; ensuite, en jours", () => {
    expect(ancienneteDe("2026-12-15T22:30:00.000Z", now)).toBe("hier");
    expect(ancienneteDe("2026-12-12T09:00:00.000Z", now)).toBe("4 j");
  });

  it("le jour se compte à Paris : 23 h 30 la veille à Londres, c'est déjà aujourd'hui", () => {
    expect(ancienneteDe("2026-12-15T23:30:00.000Z", now)).toBe("9 h");
  });

  it("rien pour une date illisible ou à venir", () => {
    expect(ancienneteDe("pas une date", now)).toBeNull();
    expect(ancienneteDe("2026-12-17T09:00:00.000Z", now)).toBeNull();
  });
});
