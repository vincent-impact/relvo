import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TaskItemData } from "@/lib/task-item-data";

// L'ACCUEIL EN TROIS CASES, ce qu'il écrit (M38.5, M38.6 ; planches `V-Jour`,
// `V-Jour-Vide`). Rendu hors navigateur : les trois cases, leurs chiffres, la
// semaine du jour, la liste du jour et sa première ligne. Les gestes — la
// semaine qui glisse, le mois, le repli au défilement — se vérifient à l'écran.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, replace: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/server/actions/tasks", () => ({
  completeTaskAction: async () => ({ ok: true }),
  reopenTaskAction: async () => ({ ok: true }),
  updateTaskAction: async () => ({ ok: true }),
}));
vi.mock("@/components/subject/feuille-de-tache", () => ({
  useFeuilleDeTache: () => () => {},
}));
// La feuille d'ajout vit dans un portail et lit le serveur : hors de ce test.
vi.mock("@/components/subject/nouvelle-tache", () => ({
  NouvelleTache: () => null,
}));

const { AccueilTaches } = await import("@/components/home/accueil-taches");

const JOUR = "2031-03-14";

const tache = (id: string, plus: Partial<TaskItemData> = {}): TaskItemData =>
  ({
    id,
    title: `Tâche ${id}`,
    startDate: JOUR,
    startTime: null,
    status: "open",
    sourceActor: "user",
    overdue: false,
    subjectId: null,
    subjectTitle: null,
    contactName: null,
    folderSlug: null,
    folderColor: null,
    folderIcon: null,
    ...plus,
  }) as TaskItemData;

function rendre(listes: {
  duJour?: TaskItemData[];
  aFaire?: TaskItemData[];
  enRetard?: TaskItemData[];
  parJour?: Record<string, TaskItemData[]>;
}) {
  return renderToStaticMarkup(
    createElement(AccueilTaches, {
      tasksByDay: { [JOUR]: listes.duJour ?? [], ...listes.parJour },
      duJour: listes.duJour ?? [],
      mois: "2031-03",
      du: "2031-02-17",
      au: "2031-04-13",
      todayKey: JOUR,
      overdue: listes.enRetard ?? [],
      aFaire: listes.aFaire ?? [],
    }),
  );
}

/** Le chiffre qu'une case écrit au-dessus de son mot. */
function chiffreDe(html: string, mot: string): string | undefined {
  const boutons = html.match(/<button[^>]*aria-pressed[\s\S]*?<\/button>/g);
  const bouton = boutons?.find((b) => b.includes(`>${mot}<`));
  return bouton?.match(/chiffre[^>]*>(\d+)</)?.[1];
}

describe("l'accueil en trois cases", () => {
  it("chaque case écrit le compte de sa liste", () => {
    const html = rendre({
      duJour: [tache("a"), tache("b"), tache("c", { status: "done" })],
      aFaire: [tache("d", { startDate: null })],
      enRetard: [tache("e", { overdue: true }), tache("f", { overdue: true })],
    });
    // Une tâche cochée reste dans la liste du jour, mais ne se compte plus.
    expect(chiffreDe(html, "Aujourd&#x27;hui")).toBe("2");
    expect(chiffreDe(html, "À faire")).toBe("1");
    expect(chiffreDe(html, "En retard")).toBe("2");
  });

  it("s'ouvre sur « Aujourd'hui », « Ajouter une tâche » en première ligne", () => {
    const html = rendre({ duJour: [tache("a"), tache("b")] });
    expect(html).toContain("2 restantes");
    const ajouter = html.indexOf("Ajouter une tâche");
    expect(ajouter).toBeGreaterThan(-1);
    expect(ajouter).toBeLessThan(html.indexOf("Tâche a"));
    // Une seule liste à la fois : celle des retards n'est pas rendue.
    expect(html).not.toContain("Aucune tâche en retard.");
  });

  it("une journée vide le dit, et renvoie à ce qui attend sans date", () => {
    const html = rendre({
      aFaire: [
        tache("d", { startDate: null }),
        tache("e", { startDate: null }),
      ],
    });
    expect(html).toContain("Rien de prévu aujourd&#x27;hui.");
    expect(html).toContain("2 tâches vous attendent dans « À faire ».");
    expect(rendre({})).not.toContain("vous attend");
  });

  it("sous « Aujourd'hui », la semaine du jour : sept jours, aujourd'hui dit et marqué", () => {
    const html = rendre({
      duJour: [tache("a"), tache("b")],
      parJour: {
        "2031-03-11": [tache("c", { startDate: "2031-03-11" })],
        "2031-03-15": [tache("d", { startDate: "2031-03-15" })],
      },
    });
    expect(html).toContain("Mars 2031");
    // Le 14 mars 2031 est un vendredi : la semaine va du lundi 10 au dimanche 16.
    const jours = [...html.matchAll(/aria-label="([^"]+)"[^>]*aria-pressed/g)]
      .map((m) => m[1]!)
      .filter((l) => /^(Lun|Mar|Mer|Jeu|Ven|Sam|Dim)/.test(l));
    expect(jours).toEqual([
      "Lundi 10, aucune tâche",
      "Mardi 11, 1 tâche en retard",
      "Mercredi 12, aucune tâche",
      "Jeudi 13, aucune tâche",
      "Vendredi 14, aujourd&#x27;hui, 2 tâches",
      "Samedi 15, 1 tâche",
      "Dimanche 16, aucune tâche",
    ]);
    expect(html).toMatch(/aria-label="Vendredi 14[^"]*" aria-current="date"/);
    // Les deux vues se choisissent ; le mois n'est pas ouvert d'office.
    expect(html).toContain("Semaine");
    expect(html).toContain("Mois");
    expect(html).not.toContain("Mois précédent");
  });
});
