import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TaskItemData } from "@/lib/task-item-data";

// L'ACCUEIL EN TROIS CASES, ce qu'il écrit (M38.5, planches `V-Jour`,
// `V-Jour-Vide`). Rendu hors navigateur : les trois cases, leurs chiffres, la
// liste du jour et sa première ligne. Les gestes se vérifient à l'écran.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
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
}) {
  return renderToStaticMarkup(
    createElement(AccueilTaches, {
      tasksByDay: { [JOUR]: listes.duJour ?? [] },
      rangeStartKey: "2031-03-10",
      rangeDays: 7,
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
});
