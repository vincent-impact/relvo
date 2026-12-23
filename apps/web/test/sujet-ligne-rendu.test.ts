import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SubjectRowData } from "@/components/shared/subject-row";

// LA LIGNE D'UN SUJET, toutes ses formes (M39.4, planche `S-Formes`). Le
// composant est rendu hors navigateur : ce qui se teste ici est ce que la ligne
// ÉCRIT et de quelle matière — pas le geste, vérifié à l'écran.

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: Record<string, unknown>) =>
    createElement("a", { href, ...props }, children as never),
}));

const { SubjectRow } = await import("@/components/shared/subject-row");

const base: SubjectRowData = {
  id: "s1",
  reference: "SUJ-1",
  title: "Ouverture Nîmes",
  summary: "Un résumé qui ne s'écrit pas sur la ligne.",
  folderSlug: "le-comptoir",
  // La clé d'une activité, telle que le domaine la projette.
  folderColor: "activite:teal",
  folderIcon: "users",
  folderChainIds: ["d1"],
  contactName: "Atelier Lumen",
  boite: "contact@exemple.fr",
  status: "open",
  openedAt: "2020-12-02T09:00:00.000Z",
  closedAt: null,
  effaceLe: null,
  urgent: false,
  isNew: false,
  moved: false,
  taskDone: 2,
  taskTotal: 5,
  suggestionCount: 3,
  unreadCount: 7,
  waitingForReply: false,
  resolutionSuggested: false,
};

const ligne = (
  sujet: Partial<SubjectRowData> = {},
  props: { tone?: "default" | "done"; linkable?: boolean } = {},
) =>
  renderToStaticMarkup(
    createElement(SubjectRow, { data: { ...base, ...sujet }, ...props }),
  );

describe("la ligne d'un sujet", () => {
  it("est une ligne en verre, sa tranche à la couleur de l'activité et l'icône du dossier", () => {
    const html = ligne();
    expect(html).toContain("verre");
    expect(html).toContain("rounded-(--rayon-ligne)");
    expect(html).toContain("background:var(--activite-sarcelle)");
    expect(html).toContain("<svg");
  });

  it("sans dossier : la couleur de l'activité, seule", () => {
    const html = ligne({ folderChainIds: [] });
    expect(html).toContain("background:var(--activite-sarcelle)");
    expect(html).not.toContain("<svg");
  });

  it("dit le contact et la boîte, la barre des tâches et depuis quand", () => {
    const html = ligne();
    expect(html).toContain("Atelier Lumen · contact@exemple.fr");
    expect(html).toContain('aria-label="2 tâches faites sur 5"');
    expect(html).toContain("2/5");
    expect(html).toContain("width:40%");
    expect(html).toContain("depuis le 2 déc. 2020");
  });

  it("ne compte plus les messages, et n'écrit ni résumé ni suggestion", () => {
    const html = ligne();
    expect(html).not.toContain("Un résumé");
    expect(html).not.toContain(">7<");
    expect(html).not.toContain(">3<");
  });

  it("sans tâche : pas de barre, la date reste à droite", () => {
    const html = ligne({ taskDone: 0, taskTotal: 0 });
    expect(html).not.toContain('role="img"');
    expect(html).toContain("depuis le");
  });

  it("porte ses états à droite — urgent et en attente, les deux", () => {
    const html = ligne({ urgent: true, waitingForReply: true });
    expect(html).toContain("Urgent");
    expect(html).toContain("bg-urgent");
    expect(html).toContain("En attente");
    expect(html).toContain("bg-attente-fond");
    expect(html.indexOf("Urgent")).toBeLessThan(html.indexOf("En attente"));
  });

  it("nouveau : l'étiquette violette", () => {
    const html = ligne({ isNew: true });
    expect(html).toContain("Nouveau");
    expect(html).toContain("bg-relvo-pale");
  });

  it("toutes les tâches faites : la barre passe au vert, Relvo propose de terminer", () => {
    const html = ligne({
      taskDone: 3,
      taskTotal: 3,
      resolutionSuggested: true,
    });
    expect(html).toContain("À terminer ?");
    expect(html).toContain("bg-fait-fond");
    expect(html).toContain('rounded-full bg-fait"');
    expect(html).toContain("width:100%");
  });

  it("terminé : barré, tranche pâlie, « terminé le », ni barre ni état", () => {
    const html = ligne({
      status: "validated",
      closedAt: "2020-12-12T10:00:00.000Z",
      urgent: true,
    });
    expect(html).toContain("line-through");
    expect(html).toContain("opacity-45");
    expect(html).toContain("terminé le 12 déc. 2020");
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain("Urgent");
    expect(html).not.toContain("depuis");
  });

  it("à la corbeille : gris sans être barré, et ce qu'il lui reste", () => {
    const dans3Jours = new Date(Date.now() + 3 * 86_400_000 - 60_000);
    const html = ligne({
      status: "closed",
      closedAt: "2020-12-12T10:00:00.000Z",
      effaceLe: dans3Jours.toISOString(),
    });
    expect(html).not.toContain("line-through");
    expect(html).toContain("text-secondaire");
    expect(html).toContain("effacé dans 3 j");
    expect(html).not.toContain("terminé le");
  });

  it("mène à sa fiche, sauf quand la liste porte le geste", () => {
    expect(ligne()).toContain('href="/sujets/s1"');
    expect(ligne({}, { linkable: false })).not.toContain("href=");
  });
});
