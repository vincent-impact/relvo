import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TaskItemData } from "@/lib/task-item-data";

// LA FEUILLE D'UNE TÂCHE (M38.3, planches `V-Tache-Feuille*`). Rendue hors
// navigateur : ce qui se teste ici est ce que la feuille ÉCRIT — où la tâche
// se range, sa date et son heure, ce que Relvo en dit, son bouton, LE SEUL.
// Les gestes (le calendrier qui se déplie, les molettes qui défilent, le
// bandeau qui annule) sont vérifiés à l'écran.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/server/actions/tasks", () => ({
  updateTaskAction: async () => ({ ok: true }),
  deleteTaskAction: async () => ({ ok: true }),
  joursDeTachesAction: async () => ({ ok: true, data: {} }),
  createTaskAction: async () => ({ ok: true }),
  preparerNouvelleTacheAction: async () => ({
    ok: true,
    data: { activites: [], derniere: null, sujet: null },
  }),
}));
vi.mock("@/server/actions/subjects", () => ({
  listSubjectOptionsAction: async () => ({ ok: true, data: [] }),
}));
// La feuille du bas s'ouvre dans un portail, qui n'existe pas hors
// navigateur : ici elle rend son contenu à plat.
vi.mock("@/components/ui/sheet", () => {
  type Props = {
    children?: ReactNode;
    className?: string;
    "aria-label"?: string;
  };
  const plat = (balise: string) => {
    const Plat = ({ children, className, ...p }: Props) =>
      createElement(
        balise,
        { className, "aria-label": p["aria-label"] },
        children,
      );
    Plat.displayName = `Plat(${balise})`;
    return Plat;
  };
  return {
    Sheet: ({ children }: Props) => children,
    SheetContent: plat("section"),
    SheetClose: plat("button"),
    SheetDescription: plat("p"),
    SheetTitle: plat("h2"),
  };
});

const { TaskSheet } = await import("@/components/subject/task-sheet");
const { NouvelleTache } = await import("@/components/subject/nouvelle-tache");
const { Calendrier, Molettes } =
  await import("@/components/subject/tache-date-heure");

const base: TaskItemData = {
  id: "t1",
  title: "Rendez-vous fournisseur",
  startDate: "2026-12-18",
  startTime: "10:30",
  status: "open",
  sourceActor: "ai",
  subjectId: "s1",
  subjectTitle: "Fournisseur de pain",
  folderSlug: "le-comptoir",
  folderColor: "activite:teal",
  folderIcon: null,
  inFolder: false,
  rangement: "Le Comptoir",
  expediteur: "Karim Benali",
  boite: "WhatsApp",
  relvo: {
    raison: "Le fournisseur propose une dégustation.",
    provenance: null,
  },
  sourceConversationId: "c1",
  sourceMessageId: "m1",
  manuelle: false,
  action: "ouvrir-le-message",
};

const feuille = (tache: Partial<TaskItemData> = {}, done = false) =>
  renderToStaticMarkup(
    createElement(TaskSheet, {
      open: true,
      onOpenChange: () => {},
      task: { ...base, ...tache },
      done,
      onToggle: () => {},
    }),
  );

/** Les boutons principaux de la feuille : pleins, violets. */
const principaux = (html: string) =>
  [
    ...html.matchAll(/<a [^>]*class="[^"]*bg-relvo [^"]*"[^>]*>(.*?)<\/a>/g),
  ].map((m) => m[1]!.replace(/<svg.*?<\/svg>/, ""));

describe("l'hôte de la feuille", () => {
  it("vit dans la coquille, au-dessus des listes : une ligne ne porte pas sa feuille", () => {
    const lire = (chemin: string) =>
      readFileSync(join(__dirname, "..", "src", chemin), "utf8");
    expect(lire("app/(shell)/layout.tsx")).toContain("<FeuilleDeTacheHote>");
    expect(lire("components/subject/task-item.tsx")).not.toContain(
      "<TaskSheet",
    );
  });
});

describe("la tête de la feuille", () => {
  it("dit où la tâche se range — l'activité, le sujet dessous — sur un disque à la couleur de l'activité, et mène au sujet", () => {
    const html = feuille();
    expect(html).toContain('href="/sujets/s1?from=%2F"');
    expect(html).toContain('aria-label="Le Comptoir : Fournisseur de pain"');
    expect(html).toContain("background:var(--activite-sarcelle)");
    expect(html).toContain('aria-label="Modifier l&#x27;intitulé"');
    expect(html).toContain('aria-label="Fermer"');
  });

  it("le disque porte l'icône du dossier quand le sujet en a un, et le chemin le dit", () => {
    const sans = feuille();
    const avec = feuille({
      inFolder: true,
      folderIcon: "users",
      rangement: "Le Comptoir › Clients",
    });
    const disque = (html: string) =>
      html.match(
        /<span aria-hidden="true" class="grid size-8[^>]*>(.*?)<\/span>/,
      )![1];
    expect(disque(sans)).toBe("");
    expect(disque(avec)).toContain("<svg");
    expect(avec).toContain("Le Comptoir › Clients");
  });

  it("une tâche posée à la main choisit son sujet : sa pastille l'ouvre — en pointillé tant qu'elle n'en a pas", () => {
    const html = feuille({
      manuelle: true,
      sourceActor: "user",
      subjectId: null,
      subjectTitle: null,
      relvo: null,
      expediteur: null,
      boite: null,
      action: null,
    });
    expect(html).toContain("Ajouter à un sujet");
    expect(html).toContain("border-dashed");
    expect(html).not.toContain('href="/sujets/');
  });
});

describe("la date et l'heure", () => {
  it("tiennent sur deux lignes, chacune avec sa corbeille", () => {
    // Un jour lointain : ni « Demain » ni « Hier », quel que soit le jour du test.
    const html = feuille({ startDate: "2031-03-14" });
    expect(html).toContain('aria-label="Changer la date"');
    expect(html).toContain("Vendredi");
    expect(html).toContain("14 mars 2031");
    expect(html).toContain('aria-label="Supprimer la date"');
    expect(html).toContain('aria-label="Changer l&#x27;heure"');
    expect(html).toContain("10:30");
    expect(html).toContain('aria-label="Supprimer l&#x27;heure"');
  });

  it("vides, elles s'ajoutent — et n'ont pas de corbeille", () => {
    const html = feuille({ startDate: null, startTime: null });
    expect(html).toContain("Ajouter une date");
    expect(html).toContain("Ajouter une heure");
    expect(html).not.toContain("Supprimer la date");
    expect(html).not.toContain("Supprimer l&#x27;heure");
  });

  it("une date passée se lit en rouge tant que la tâche n'est pas faite", () => {
    const passee = { startDate: "2020-01-06", startTime: null };
    expect(feuille(passee)).toContain("font-extrabold text-urgent");
    expect(feuille(passee, true)).not.toContain("font-extrabold text-urgent");
  });

  it("le calendrier montre le mois du jour choisi, du lundi au dimanche, le jour choisi marqué", () => {
    const html = renderToStaticMarkup(
      createElement(Calendrier, {
        choisi: "2026-12-15",
        aujourdhui: "2026-12-15",
        onChoisir: () => {},
      }),
    );
    expect(html).toContain("Décembre 2026");
    expect(html).toContain('aria-label="Mois précédent"');
    expect(html).toContain('aria-label="Mois suivant"');
    expect(html.match(/aria-pressed="/g)).toHaveLength(35);
    expect(html).toMatch(
      /aria-label="15 décembre" aria-pressed="true"[^>]*><span class="[^"]*bg-relvo /,
    );
    // Un jour hors du mois est grisé.
    expect(html).toMatch(
      /aria-label="30 novembre"[^>]*><span class="[^"]*text-contour-doux/,
    );
  });

  it("les molettes disent l'heure et les minutes, de cinq en cinq", () => {
    const html = renderToStaticMarkup(
      createElement(Molettes, { heure: "10:30", onChange: () => {} }),
    );
    expect(html).toContain('aria-label="Heures" aria-valuenow="10"');
    expect(html).toContain('aria-label="Minutes" aria-valuenow="30"');
    const minutes = html.slice(html.indexOf('aria-label="Minutes"'));
    expect(minutes.match(/<button/g)).toHaveLength(12);
    expect(minutes).not.toContain(">32<");
  });
});

describe("ce que Relvo en dit", () => {
  it("sa phrase, puis par qui et par où la tâche est arrivée", () => {
    const html = feuille();
    expect(html).toContain('aria-label="Relvo"');
    expect(html).toContain("Le fournisseur propose une dégustation.");
    expect(html).toContain("Karim Benali · WhatsApp");
  });

  it("une tâche posée à la main n'a ni bloc de Relvo ni provenance", () => {
    const html = feuille({
      manuelle: true,
      sourceActor: "user",
      relvo: null,
      expediteur: null,
      boite: null,
      action: null,
    });
    expect(html).not.toContain('aria-label="Relvo"');
    expect(html).not.toContain("WhatsApp");
  });
});

describe("le bouton de la feuille", () => {
  it("il n'y en a qu'un, celui de son action : ouvrir le message, décider, répondre", () => {
    expect(principaux(feuille())).toEqual(["Ouvrir le message"]);
    expect(feuille()).toContain(
      'href="/conversations/c1?message=m1&amp;from=%2F"',
    );

    const aDecider = feuille({ action: "decider", replyConversationId: "c2" });
    expect(principaux(aDecider)).toEqual(["Décider"]);
    expect(aDecider).toContain(
      'href="/conversations/c2?repondre=t1&amp;from=%2F"',
    );

    expect(
      principaux(feuille({ action: "repondre", replyConversationId: "c2" })),
    ).toEqual(["Répondre"]);
  });

  it("une tâche posée à la main n'en a pas, faite non plus ; « Supprimer la tâche » reste", () => {
    const aLaMain = feuille({
      manuelle: true,
      sourceActor: "user",
      action: null,
    });
    expect(principaux(aLaMain)).toEqual([]);
    expect(aLaMain).toContain("Supprimer la tâche");
    expect(
      principaux(
        feuille({ manuelle: true, sourceActor: "user", action: null }, true),
      ),
    ).toEqual([]);
  });

  it("faite, son message se relit encore : « Ouvrir le message » reste, et remplace « Répondre » et « Décider »", () => {
    // Cochée dans la feuille : l'action de la tâche est encore celle d'avant.
    const cochee = feuille({}, true);
    expect(principaux(cochee)).toEqual(["Ouvrir le message"]);
    expect(cochee).toContain(
      'href="/conversations/c1?message=m1&amp;from=%2F"',
    );
    // Déjà faite à l'ouverture : le domaine ne lui donne plus d'action.
    expect(principaux(feuille({ status: "done", action: null }, true))).toEqual(
      ["Ouvrir le message"],
    );
    for (const action of ["repondre", "decider"] as const) {
      const html = feuille({ action, replyConversationId: "c2" }, true);
      expect(principaux(html)).toEqual(["Ouvrir le message"]);
      expect(html).not.toContain("repondre=t1");
    }
    // Son message ne se lit plus : rien à ouvrir.
    expect(
      principaux(
        feuille({ sourceConversationId: null, sourceMessageId: null }, true),
      ),
    ).toEqual([]);
  });
});

describe("« Nouvelle tâche »", () => {
  const nouvelle = (initial: { date?: string | null } = {}) =>
    renderToStaticMarkup(
      createElement(NouvelleTache, {
        open: true,
        onOpenChange: () => {},
        initial,
      }),
    );

  it("demande un intitulé, propose un sujet, et n'ajoute rien tant que l'intitulé est vide", () => {
    const html = nouvelle();
    expect(html).toContain("Ajouter à un sujet");
    expect(html).toContain('placeholder="Intitulé de la tâche"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
    expect(html).toContain("Ajouter la tâche");
    // Pas de mise au point d'office dans une feuille du bas.
    expect(html).not.toContain("autofocus");
  });

  it("porte le jour de la liste d'où l'on ajoute ; sans lui, la tâche est à faire", () => {
    expect(nouvelle({ date: "2031-03-14" })).toContain("14 mars 2031");
    expect(nouvelle()).toContain("Ajouter une date");
  });

  it("ne montre pas la rangée « Activité » tant qu'il n'y a pas de quoi choisir", () => {
    expect(nouvelle()).not.toContain('role="radiogroup"');
  });
});
