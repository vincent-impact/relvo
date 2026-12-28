import { describe, expect, it } from "vitest";
import {
  type Passage,
  instantDebutJourParis,
  jourPlus,
  lireLesPassages,
  noterLePassage,
  poidsStockeParJour,
  premierPassageNote,
  reponsesDuServeur,
  semainierDesCrons,
} from "../src/index";

// LES PASSAGES DES CRONS (M52.9) — ce que chaque cron note à la fin de son
// passage, et ce que le backoffice en tire : un semainier, la réponse du
// serveur WhatsApp, la courbe du stockage.

const LUNDI = "2026-11-16";
const a = (jour: string, heure: number) =>
  new Date(instantDebutJourParis(jour).getTime() + heure * 3_600_000);
const passage = (
  cron: Passage["cron"],
  jour: string,
  plus: Partial<Passage> = {},
): Passage => ({
  cron,
  startedAt: a(jour, cron === "matin" ? 7 : 12),
  durationMs: 48_000,
  interrupted: [],
  storageBytes: null,
  wahaResponded: null,
  ...plus,
});

describe("le semainier des crons", () => {
  it("un jour sans ligne est manqué — sauf avant le premier passage noté, et aujourd'hui", () => {
    const passages = [
      passage("matin", jourPlus(LUNDI, -2)),
      passage("matin", jourPlus(LUNDI, -1), { interrupted: ["nettoyage"] }),
      passage("matin", LUNDI),
      passage("mi-journee", jourPlus(LUNDI, -2)),
    ];
    const [matin, midi] = semainierDesCrons(
      passages,
      LUNDI,
      5,
      a(jourPlus(LUNDI, -2), 7),
    );
    expect(matin.cron).toBe("matin");
    expect(matin.jours.map((j) => j.etat)).toEqual([
      "inconnu", // avant que le journal existe
      "inconnu",
      "passe",
      "interrompu",
      "passe",
    ]);
    expect(matin.dernier?.startedAt).toEqual(a(LUNDI, 7));
    expect(midi.jours.map((j) => j.etat)).toEqual([
      "inconnu",
      "inconnu",
      "passe",
      "manque", // hier, la mi-journée n'est pas passée
      "inconnu", // aujourd'hui : pas encore
    ]);
  });

  it("sans aucun passage noté, on ne dit rien", () => {
    const [matin] = semainierDesCrons([], LUNDI, 3, null);
    expect(matin.jours.map((j) => j.etat)).toEqual([
      "inconnu",
      "inconnu",
      "inconnu",
    ]);
    expect(matin.dernier).toBeNull();
  });

  it("un passage relancé à la main le même jour rattrape une interruption", () => {
    const [matin] = semainierDesCrons(
      [
        passage("matin", LUNDI, { interrupted: ["nettoyage"] }),
        passage("matin", LUNDI),
      ],
      LUNDI,
      1,
      a(LUNDI, 7),
    );
    expect(matin.jours[0].etat).toBe("passe");
  });
});

describe("le serveur WhatsApp et le stockage, d'après les passages", () => {
  it("a répondu, s'est tu, ou rien à en dire", () => {
    const hier = jourPlus(LUNDI, -1);
    const [matin, midi] = reponsesDuServeur(
      [
        passage("matin", hier, { wahaResponded: true }),
        passage("mi-journee", hier, { wahaResponded: false }),
        passage("matin", LUNDI), // aucun serveur réglé à ce passage
      ],
      LUNDI,
      2,
    );
    expect(matin.jours.map((j) => j.etat)).toEqual(["repond", "inconnu"]);
    expect(midi.jours.map((j) => j.etat)).toEqual(["muet", "inconnu"]);
  });

  it("le poids : la dernière mesure de chaque jour, sans point inventé", () => {
    expect(
      poidsStockeParJour([
        passage("matin", jourPlus(LUNDI, -3), { storageBytes: 100 }),
        passage("matin", jourPlus(LUNDI, -1), { storageBytes: 300 }),
        passage("mi-journee", jourPlus(LUNDI, -1), { storageBytes: 320 }),
        passage("matin", LUNDI),
      ]),
    ).toEqual([
      { jour: jourPlus(LUNDI, -3), octets: 100 },
      { jour: jourPlus(LUNDI, -1), octets: 320 },
    ]);
  });
});

describe("le journal, écrit et relu", () => {
  it("un cron note son passage, et la fenêtre le rend", async () => {
    expect(await premierPassageNote()).toBeNull();
    const now = new Date();
    await noterLePassage({
      cron: "matin",
      startedAt: new Date(now.getTime() - 60_000),
      durationMs: 48_000,
      interrupted: ["nettoyage"],
      storageBytes: 3_660_000_000,
      wahaResponded: true,
    });
    await noterLePassage({
      cron: "mi-journee",
      startedAt: new Date(now.getTime() - 40 * 86_400_000),
      durationMs: 10,
    });
    const lus = await lireLesPassages({ now, jours: 7 });
    expect(lus).toEqual([
      {
        cron: "matin",
        startedAt: new Date(now.getTime() - 60_000),
        durationMs: 48_000,
        interrupted: ["nettoyage"],
        storageBytes: 3_660_000_000,
        wahaResponded: true,
      },
    ]);
    expect(await premierPassageNote()).toEqual(
      new Date(now.getTime() - 40 * 86_400_000),
    );
  });

  it("refuse un cron qu'il ne connaît pas", async () => {
    await expect(
      noterLePassage({
        cron: "minuit" as "matin",
        startedAt: new Date(),
        durationMs: 1,
      }),
    ).rejects.toThrow();
  });
});
