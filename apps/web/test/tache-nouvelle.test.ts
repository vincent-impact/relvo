import { describe, expect, it } from "vitest";
import { activiteDeLaNouvelleTache } from "../src/lib/tache-nouvelle";

// « NOUVELLE TÂCHE » PROPOSE L'ACTIVITÉ (M38.4) — les trois règles.

const comptoir = { id: "a1", name: "Le Comptoir", color: "teal" };
const coaching = { id: "a2", name: "VM Coaching", color: "pink" };
const personnel = { id: "a3", name: "Personnel", color: "blue" };
const trois = [comptoir, coaching, personnel];
const rien = { derniere: null, choisie: null, sujet: null };

describe("l'activité d'une nouvelle tâche", () => {
  it("la dernière utilisée est pré-choisie ; sans elle, la première du compte", () => {
    expect(
      activiteDeLaNouvelleTache({ ...rien, activites: trois, derniere: "a2" }),
    ).toEqual({ rangee: true, figee: false, activityId: "a2" });
    expect(activiteDeLaNouvelleTache({ ...rien, activites: trois })).toEqual({
      rangee: true,
      figee: false,
      activityId: "a1",
    });
    // Une activité supprimée depuis n'est plus proposée.
    expect(
      activiteDeLaNouvelleTache({
        ...rien,
        activites: trois,
        derniere: "disparue",
      }).activityId,
    ).toBe("a1");
  });

  it("celle qu'on touche dans la rangée l'emporte sur la dernière utilisée", () => {
    expect(
      activiteDeLaNouvelleTache({
        activites: trois,
        derniere: "a2",
        choisie: "a3",
        sujet: null,
      }),
    ).toEqual({ rangee: true, figee: false, activityId: "a3" });
  });

  it("avec un sujet, c'est l'activité du sujet — quoi qu'on ait touché avant — et la rangée ne se touche plus", () => {
    expect(
      activiteDeLaNouvelleTache({
        activites: trois,
        derniere: "a2",
        choisie: "a3",
        sujet: { activityId: "a1" },
      }),
    ).toEqual({ rangee: true, figee: true, activityId: "a1" });
  });

  it("le sujet retiré, on retrouve ce qu'on avait choisi", () => {
    expect(
      activiteDeLaNouvelleTache({
        activites: trois,
        derniere: "a2",
        choisie: "a3",
        sujet: null,
      }).activityId,
    ).toBe("a3");
  });

  it("avec une seule activité, la rangée est masquée et la tâche est la sienne", () => {
    expect(
      activiteDeLaNouvelleTache({ ...rien, activites: [comptoir] }),
    ).toEqual({ rangee: false, figee: false, activityId: "a1" });
  });

  it("un compte sans activité n'a ni rangée ni activité", () => {
    expect(activiteDeLaNouvelleTache({ ...rien, activites: [] })).toEqual({
      rangee: false,
      figee: false,
      activityId: null,
    });
    // Son sujet n'en a pas non plus.
    expect(
      activiteDeLaNouvelleTache({
        ...rien,
        activites: [],
        sujet: { activityId: null },
      }),
    ).toEqual({ rangee: false, figee: false, activityId: null });
  });
});
