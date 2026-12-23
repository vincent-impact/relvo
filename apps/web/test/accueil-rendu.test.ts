import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TaskItemData } from "@/lib/task-item-data";

const lire = (chemin: string) =>
  readFileSync(join(__dirname, "..", chemin), "utf8");

// L'ACCUEIL EN TROIS CASES, ce qu'il écrit (M38.5, M38.6 ; planches `V-Jour`,
// `V-Jour-Vide`). Rendu hors navigateur : les trois cases, leurs chiffres, la
// semaine du jour, la liste du jour. Les gestes — la
// semaine qui glisse, le mois, le repli au défilement — se vérifient à l'écran.

// Le vibreur parle au téléphone : ici, il n'y en a pas.
vi.mock("@/lib/haptique", () => ({ vibrer: () => null }));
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
const { PastillesDeTaches } = await import("@/components/home/cases-de-taches");
const { Consigne, Miniature } = await import("@/components/home/glisser");
const { ListeAFaire, ListeEnRetard } =
  await import("@/components/home/listes-de-taches");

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

  it("s'ouvre sur « Aujourd'hui » : ses tâches, sans ligne d'ajout — on ajoute par le « + » de l'en-tête", () => {
    const html = rendre({ duJour: [tache("a"), tache("b")] });
    expect(html).toContain("2 restantes");
    expect(html).toContain("Tâche a");
    expect(html).not.toContain("Ajouter une tâche");
    expect(html).not.toContain("ligne-ajouter");
    // Le « + » est dans l'en-tête de la page, et chaque liste y répond.
    const page = lire("src/app/(shell)/(app)/page.tsx");
    expect(page).toContain('<BoutonAjouter libelle="Ajouter une tâche" />');
    for (const liste of [
      "src/components/home/calendrier-du-jour.tsx",
      "src/components/home/listes-de-taches.tsx",
      "src/components/home/accueil-taches.tsx",
    ]) {
      expect(lire(liste), liste).toContain("useAjout(");
    }
    // Une seule liste à la fois : celle des retards n'est pas rendue.
    expect(html).not.toContain("Aucune tâche en retard.");
  });

  it("une journée vide se voit d'un grand pictogramme, et renvoie à ce qui attend sans date", () => {
    const html = rendre({
      aFaire: [
        tache("d", { startDate: null }),
        tache("e", { startDate: null }),
      ],
    });
    // Le calendrier de la case tient la place de la liste ; la phrase qui
    // constatait le vide ne se lit plus qu'au lecteur d'écran.
    expect(html).toContain('data-slot="liste-vide-ample"');
    expect(html).toMatch(
      /<p class="sr-only">Rien de prévu aujourd&#x27;hui\.<\/p>/,
    );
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

// « À FAIRE » ET « EN RETARD » (M38.7 ; planches `V-AFaire*`, `V-Retard*`).

describe("les listes « À faire » et « En retard »", () => {
  const sansDate = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      tache(`s${i + 1}`, { startDate: null }),
    );

  it("« À faire » dit ce qu'elle montre, puis les tâches — sans ligne d'ajout", () => {
    const html = renderToStaticMarkup(
      createElement(ListeAFaire, { taches: sansDate(3), todayKey: JOUR }),
    );
    const titre = html.indexOf("Sans date, les plus récentes d’abord");
    const premiere = html.indexOf("Tâche s1");
    expect(titre).toBeGreaterThan(-1);
    expect(premiere).toBeGreaterThan(titre);
    expect(html).not.toContain("Ajouter une tâche");
    expect(html).not.toContain("autres tâches");
  });

  it("une longue liste montre trente tâches, puis « 17 autres tâches… »", () => {
    const html = renderToStaticMarkup(
      createElement(ListeAFaire, { taches: sansDate(47), todayKey: JOUR }),
    );
    expect(html).toContain("Tâche s30<");
    expect(html).not.toContain("Tâche s31<");
    expect(html).toContain("17 autres tâches…");
  });

  it("vide, « À faire » le dit, et rien d'autre", () => {
    const html = renderToStaticMarkup(
      createElement(ListeAFaire, { taches: [], todayKey: JOUR }),
    );
    expect(html).toContain("Rien à faire sans date.");
    expect(html).toContain(
      "Les tâches que Relvo relève dans vos messages arrivent ici.",
    );
    expect(html).not.toContain("Ajouter une tâche");
  });

  it("« En retard » dit son ordre, sans ligne d'ajout", () => {
    const html = renderToStaticMarkup(
      createElement(ListeEnRetard, {
        taches: [tache("r1", { startDate: "2031-03-12", overdue: true })],
      }),
    );
    expect(html).toContain("De la plus récente à la plus ancienne");
    expect(html).toContain("Tâche r1");
    expect(html).not.toContain("Ajouter une tâche");
  });

  it("sans retard, une seule ligne le dit", () => {
    const html = renderToStaticMarkup(
      createElement(ListeEnRetard, { taches: [] }),
    );
    expect(html).toContain("Aucune tâche en retard.");
    expect(html).not.toContain("De la plus récente");
  });
});

// LE DÉFILEMENT (M38.8 ; planches `V-Jour-Charge-Defile`, `V-AFaire-Beaucoup`) :
// les trois cases réduites en pastilles. Qu'elles se collent se vérifie à l'écran.

describe("les trois cases, réduites en pastilles", () => {
  it("gardent le chiffre, le mot et la case ouverte, sur une ligne", () => {
    const html = renderToStaticMarkup(
      createElement(PastillesDeTaches, {
        ouverte: "afaire",
        onOuvrir: () => {},
        compteurs: { aujourdhui: 8, afaire: 47, retard: 1 },
      }),
    );
    const pastilles = [
      ...html.matchAll(
        /<button[^>]*aria-pressed="(true|false)"[\s\S]*?<\/button>/g,
      ),
    ].map(
      (m) =>
        `${m[0]
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()}${m[1] === "true" ? " *" : ""}`,
    );
    expect(pastilles).toEqual([
      "8 Aujourd&#x27;hui",
      "47 À faire *",
      "1 En retard",
    ]);
    // Elles prennent le nom du groupe : les cases, sorties de l'écran, se taisent.
    expect(html).toContain('aria-label="Vos tâches"');
  });
});

// GLISSER UNE TÂCHE SUR UN JOUR (M38.9 ; planches `V-Glisser*`). Le geste se
// joue à l'écran ; ici, ce qui se prend et ce que le geste écrit.

describe("glisser une tâche sur un jour", () => {
  const prenables = (html: string) =>
    (html.match(/aria-roledescription="draggable"/g) ?? []).length;

  it("les tâches du jour et celles de « À faire » se prennent ; celles en retard, non", () => {
    expect(prenables(rendre({ duJour: [tache("a"), tache("b")] }))).toBe(2);
    expect(
      prenables(
        renderToStaticMarkup(
          createElement(ListeAFaire, {
            taches: [tache("s1", { startDate: null })],
            todayKey: JOUR,
          }),
        ),
      ),
    ).toBe(1);
    expect(
      prenables(
        renderToStaticMarkup(
          createElement(ListeEnRetard, {
            taches: [tache("r1", { startDate: "2031-03-12", overdue: true })],
          }),
        ),
      ),
    ).toBe(0);
  });

  it("au repos, ni consigne ni semaine dans « À faire » : elles n'apparaissent que le temps du geste", () => {
    const html = renderToStaticMarkup(
      createElement(ListeAFaire, {
        taches: [tache("s1", { startDate: null })],
        todayKey: JOUR,
      }),
    );
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain("Glissez sur un jour");
  });

  it("la consigne s'annonce, et la miniature porte l'intitulé", () => {
    const consigne = renderToStaticMarkup(
      createElement(Consigne, { geste: "dater", vers: "2031-03-12" }),
    );
    expect(consigne).toContain('role="status"');
    expect(consigne).toContain("Relâchez pour dater au mercredi 12");
    expect(
      renderToStaticMarkup(
        createElement(Miniature, { titre: "Envoyer le devis traiteur" }),
      ),
    ).toContain("Envoyer le devis traiteur");
  });
});
