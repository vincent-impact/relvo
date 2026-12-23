import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TaskItemData } from "@/lib/task-item-data";

// LA LIGNE D'UNE TÂCHE, toutes ses formes (M38.1, planche `V-Tache-Formes`).
// Le composant est rendu hors navigateur : ce qui se teste ici est ce que la
// ligne ÉCRIT et de quelle matière — pas le geste, vérifié à l'écran.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/server/actions/tasks", () => ({
  completeTaskAction: async () => ({ ok: true }),
  reopenTaskAction: async () => ({ ok: true }),
  deleteTaskAction: async () => ({ ok: true }),
  restoreTaskAction: async () => ({ ok: true }),
}));

// La feuille s'ouvre par son hôte, dans la coquille : ici, il n'y en a pas.
vi.mock("@/components/subject/feuille-de-tache", () => ({
  useFeuilleDeTache: () => () => {},
}));

const { TaskItem } = await import("@/components/subject/task-item");

const base: TaskItemData = {
  id: "t1",
  title: "Envoyer le devis traiteur",
  startDate: null,
  startTime: null,
  status: "open",
  sourceActor: "ai",
  overdue: false,
  subjectId: "s1",
  subjectTitle: "Mariage Lefèvre",
  contactName: "Chloé Lefèvre",
  folderSlug: "le-comptoir",
  // La clé d'une activité, telle que le domaine la projette.
  folderColor: "activite:teal",
  folderIcon: "users",
  inFolder: true,
  action: null,
};

const ligne = (
  tache: Partial<TaskItemData>,
  props: {
    flat?: boolean;
    dansSonJour?: boolean;
    dansSaConversation?: boolean;
  } = {
    flat: true,
  },
) =>
  renderToStaticMarkup(
    createElement(TaskItem, { task: { ...base, ...tache }, ...props }),
  );

describe("la ligne d'une tâche", () => {
  it("est une ligne en verre, avec un liseré à la couleur de son activité et une case de 44 px", () => {
    const html = ligne({});
    expect(html).toContain("verre");
    expect(html).toContain("rounded-(--rayon-ligne)");
    expect(html).toContain("background:var(--activite-sarcelle)");
    expect(html).toContain("size-11");
  });

  it("sa case est un témoin, sans geste à elle : elle se coche dans la feuille", () => {
    const html = ligne({});
    expect(html).toContain('data-slot="case-temoin"');
    expect(html).not.toContain('data-slot="checkbox"');
    expect(html).not.toContain('role="checkbox"');
    expect(html).not.toContain("Marquer comme faite");
    // Toucher la ligne ouvre sa feuille, au clavier aussi.
    expect(html).toContain('role="button"');
    expect(html).toContain('tabindex="0"');
    const source = readFileSync(
      join(__dirname, "..", "src/components/subject/task-item.tsx"),
      "utf8",
    );
    expect(source).not.toContain("<Checkbox");
    expect(source).toContain("<CaseTemoin coche={done} />");
  });

  it("se balaie, comme un sujet : à droite elle se termine ou se remet à faire, à gauche elle se supprime, et le bandeau annule", () => {
    const source = readFileSync(
      join(__dirname, "..", "src/components/subject/task-item.tsx"),
      "utf8",
    );
    expect(source).toContain("<SwipeRow");
    expect(source).toContain("verre");
    expect(source).toContain('label: done ? "À faire" : "Terminer"');
    expect(source).toContain('label: "Supprimer"');
    expect(source).toContain('tone: "danger"');
    // Le geste se défait par le bandeau : rouvrir, ou rendre la tâche supprimée.
    expect(source.match(/label: "Annuler"/g)).toHaveLength(2);
    expect(source).toContain("restoreTaskAction(task.id)");
    // Tenue pour être glissée sur un jour, elle ne se balaie pas.
    expect(source).toContain("gele={gele}");
    expect(
      readFileSync(
        join(__dirname, "..", "src/components/home/glisser.tsx"),
        "utf8",
      ),
    ).toContain("gele={gele}");
  });

  it("la ligne balayable lui laisse ses clics : le doigt n'est retenu qu'une fois le glissé parti, et glisser n'ouvre rien", () => {
    const balayage = readFileSync(
      join(__dirname, "..", "src/components/shared/swipe-row.tsx"),
      "utf8",
    );
    // Jamais de capture à l'appui : un toucher franc arrive à ce qu'il touche.
    const appui = balayage.slice(
      balayage.indexOf("function onPointerDown"),
      balayage.indexOf("function onPointerMove"),
    );
    expect(appui).not.toContain("setPointerCapture");
    expect(balayage.match(/setPointerCapture/g)).toHaveLength(1);
    expect(balayage).toContain("onClickCapture");
  });

  it("dit son sujet dans un badge teinté à la couleur de l'activité, avec l'icône du dossier où il est rangé", () => {
    const html = ligne({});
    expect(html).toContain('href="/sujets/s1?from=%2F"');
    expect(html).toContain("Mariage Lefèvre");
    expect(html).toContain(
      "color-mix(in srgb, var(--activite-sarcelle) 14%, transparent)",
    );
    expect(html).toContain("<svg");
    // Le contact ne se répète pas à côté du sujet.
    expect(html).not.toContain("Chloé Lefèvre");
  });

  it("un sujet sans dossier : le badge, sans icône", () => {
    const html = ligne({ inFolder: false, folderIcon: null });
    expect(html).toContain("Mariage Lefèvre");
    // Il ne reste que la coche du témoin de la case.
    expect(html.match(/<svg/g)).toHaveLength(1);
  });

  it("sans sujet : le contact, en texte simple — sauf dans sa conversation", () => {
    const sansSujet = {
      subjectId: null,
      subjectTitle: "",
      contactName: "Karim Benali",
    };
    const html = ligne(sansSujet);
    expect(html).toContain("Karim Benali");
    expect(html).not.toContain("/sujets/");
    expect(
      ligne(sansSujet, { flat: true, dansSaConversation: true }),
    ).not.toContain("Karim Benali");
  });

  it("dans la liste d'un sujet, ne redit pas le sujet", () => {
    expect(ligne({}, { flat: false })).not.toContain("Mariage Lefèvre");
  });

  it("un rendez-vous : l'heure à droite de l'intitulé ; une tâche datée : son jour", () => {
    const rdv = ligne(
      { startDate: "2030-01-18", startTime: "10:30" },
      { flat: true, dansSonJour: true },
    );
    expect(rdv).toContain("10:30");
    expect(rdv).toContain("font-extrabold");
    expect(ligne({ startDate: "2030-01-18" })).toContain("18 janv.");
  });

  it("en retard : un point rouge devant l'intitulé, la date en rouge, et le mot pour qui ne voit pas la couleur", () => {
    const html = ligne({ startDate: "2020-12-12", overdue: true });
    expect(html).toContain("bg-urgent");
    expect(html).toContain("text-urgent");
    expect(html).toContain("En retard : ");
    expect(html).toContain("12 déc.");
  });

  it("une tâche sans date dit depuis quand elle attend ; une tâche datée, non", () => {
    const creee = new Date(Date.now() - 4 * 86_400_000).toISOString();
    expect(ligne({ createdAt: creee })).toContain("4 j");
    expect(ligne({ createdAt: creee, startDate: "2030-01-18" })).not.toContain(
      "4 j",
    );
  });

  it("« Répondre › » et « Décider › » mènent à la conversation, sur une zone de toucher de 44 px", () => {
    const repondre = ligne({ action: "repondre", replyConversationId: "c1" });
    expect(repondre).toContain(
      'href="/conversations/c1?repondre=t1&amp;from=%2F"',
    );
    expect(repondre).toContain("Répondre");
    // 18 px de texte, 13 px de chaque côté : 44.
    expect(repondre).toContain("after:-inset-y-[13px]");
    const decider = ligne({ action: "decider", replyConversationId: "c1" });
    expect(decider).toContain("Décider");
    expect(decider).not.toContain("Répondre");
  });

  it("« Ouvrir le message » n'est que dans la feuille ; une tâche à la main n'a aucun lien", () => {
    for (const action of ["ouvrir-le-message", null] as const) {
      const html = ligne({ action, sourceConversationId: "c1" });
      expect(html).not.toContain("/conversations/");
    }
  });

  it("faite : barrée, le liseré estompé, plus d'action ni d'ancienneté", () => {
    const html = ligne({
      status: "done",
      action: "repondre",
      replyConversationId: "c1",
      createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    });
    expect(html).toContain("line-through");
    expect(html).toContain("opacity-45");
    // Le témoin est plein, et le mot le dit à qui ne voit pas la case.
    expect(html).toContain("border-relvo bg-relvo");
    expect(html).toContain('<span class="sr-only">Faite : </span>');
    expect(html).not.toContain("/conversations/");
    expect(html).not.toContain("4 j");
  });
});
