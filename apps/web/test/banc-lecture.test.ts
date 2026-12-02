import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Conv, Donnees, Msg } from "../scripts/evaluation/lecture/donnees";
import {
  cleDe,
  construireEtat,
  decouperEnEvenements,
} from "../scripts/evaluation/lecture/etat";
import {
  JOURS_MAX,
  RefusDuBanc,
  exigerDetailAutorise,
  joursDeLaPasse,
} from "../scripts/evaluation/lecture/gardes";
import {
  jouerPasse,
  type Detail,
  type Lire,
} from "../scripts/evaluation/lecture/passe";
import { rapportDeLaPasse } from "../scripts/evaluation/lecture/rapport";
import type { SortieLecture } from "../src/server/ia/lecture";

// LE BANC D'ESSAI DE LA LECTURE (M31.1), sans base ni modèle : ce qu'il refuse
// (plus de sept jours, le détail hors de son propre compte, toute écriture),
// l'identité des conversations qu'il simule, le découpage en salves, et une
// passe entière jouée avec un faux modèle — dont le rapport ne porte que des
// agrégats.

const BANC = resolve(import.meta.dirname, "../scripts/evaluation");

describe("ce que le banc refuse", () => {
  it("sept jours par défaut, sept jours au plus", () => {
    expect(JOURS_MAX).toBe(7);
    expect(joursDeLaPasse(null)).toBe(7);
    expect(joursDeLaPasse("3")).toBe(3);
    expect(joursDeLaPasse("7")).toBe(7);
    expect(() => joursDeLaPasse("8")).toThrow(RefusDuBanc);
    expect(() => joursDeLaPasse("30")).toThrow(/7 jours au plus/);
    for (const faux of ["0", "-1", "2.5", "sept", ""]) {
      expect(() => joursDeLaPasse(faux), faux).toThrow(RefusDuBanc);
    }
  });

  it("le détail exige un compte nommé, et que ce compte soit celui d'un administrateur", () => {
    const admin = { email: "moi@relvo.test", role: "admin" };
    const testeur = { email: "testeur@relvo.test", role: "ceo" };
    expect(() =>
      exigerDetailAutorise({ demande: admin.email, comptes: [admin] }),
    ).not.toThrow();
    // Sans compte nommé : tous les comptes seraient détaillés.
    expect(() =>
      exigerDetailAutorise({ demande: null, comptes: [admin, testeur] }),
    ).toThrow(/exige --compte/);
    // Le compte d'un testeur ne rend que des agrégats.
    expect(() =>
      exigerDetailAutorise({ demande: testeur.email, comptes: [testeur] }),
    ).toThrow(/administrateur/);
    expect(() =>
      exigerDetailAutorise({ demande: admin.email, comptes: [] }),
    ).toThrow(RefusDuBanc);
  });

  it("aucun fichier du banc n'écrit en base", () => {
    // Le banc lit le vrai courrier des comptes : il ne doit RIEN pouvoir
    // écrire. Aucune écriture du client de base, aucune fonction du domaine
    // qui écrit, aucun SQL brut.
    const ECRITURES =
      /\b(db|prisma|tx)\s*\.\s*\w+\s*\.\s*(create|createMany|createManyAndReturn|update|updateMany|upsert|delete|deleteMany)\s*\(|\$executeRaw|\$queryRaw|\$transaction/;
    // La règle sait reconnaître une écriture — sinon elle ne garderait rien.
    expect(ECRITURES.test("await db.task.updateMany({ where })")).toBe(true);
    expect(ECRITURES.test("await prisma.message.findMany({ where })")).toBe(
      false,
    );
    const fichiers = [
      join(BANC, "lire.ts"),
      ...readdirSync(join(BANC, "lecture")).map((f) =>
        join(BANC, "lecture", f),
      ),
    ];
    expect(fichiers.length).toBeGreaterThan(5);
    // La simulation de la reprise (M30.7) lit la production par le même
    // accès : même garde.
    const reprise = join(BANC, "../reprise/simuler.ts");
    const fautifs = [...fichiers, reprise].filter((f) =>
      ECRITURES.test(readFileSync(f, "utf8")),
    );
    expect(fautifs).toEqual([]);
    // Du domaine, le banc ne prend que le client : aucune de ses fonctions.
    const imports = fichiers.flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/import\(?[^;]*"@relvo\/db"/g)].map(
        (m) => m[0].replace(/\s+/g, " "),
      ),
    );
    expect(imports.sort()).toEqual([
      'import type { PrismaClient } from "@relvo/db"',
      'import("@relvo/db"',
    ]);
  });
});

// ── Un petit monde : un compte, Karim sur WhatsApp, un grossiste par e-mail ──

const COMPTE = "c1";
const jour = (h: string) => `2026-12-01T${h}:00.000Z`;
let n = 0;
function msg(
  o: Partial<Msg> & { conv: string; texte: string; at: string },
): Msg {
  n++;
  return {
    id: `m${n}`,
    compte: COMPTE,
    type: "whatsapp_direct",
    sens: "incoming",
    exp: "33600000001@s.whatsapp.net",
    nom: "Karim Benali",
    objet: null,
    sujetProd: null,
    pieces: 0,
    piecesNoms: [],
    thread: null,
    bruit: null,
    ...o,
  };
}
function conv(o: Partial<Conv> & { id: string }): Conv {
  return {
    compte: COMPTE,
    type: "whatsapp_direct",
    participants: [],
    interlocuteur: "33600000001@s.whatsapp.net",
    contact: "k1",
    etat: "active",
    ignorePar: null,
    nature: "professional",
    verdict: "matter",
    cree: "2026-10-01T00:00:00.000Z",
    objet: null,
    ...o,
  };
}

function monde(): Donnees {
  n = 0;
  return {
    debut: new Date("2026-11-25T00:00:00.000Z"),
    fin: new Date("2026-12-02T00:00:00.000Z"),
    comptes: [
      {
        id: COMPTE,
        email: "moi@relvo.test",
        role: "admin",
        secteurs: ["food"],
        boites: ["moi@relvo.test"],
        dirigeant: "Mam's Diallo",
        messageries: ["moi@relvo.test", "+33600000000"],
      },
    ],
    conversations: [
      conv({ id: "wa-karim" }),
      conv({
        id: "mail-lettre",
        type: "email_subject",
        participants: ["lettre@promo.exemple.fr"],
        interlocuteur: "lettre@promo.exemple.fr",
        contact: null,
        nature: null,
        verdict: null,
        objet: "nos offres de décembre",
      }),
    ],
    messages: [
      msg({
        conv: "wa-karim",
        at: jour("09:40"),
        texte:
          "Autre chose : une palette de frites est bloquée à Narbonne. Vous pouvez m'envoyer le BL signé ?",
      }),
      // Trente secondes après : la même salve.
      msg({
        conv: "wa-karim",
        at: "2026-12-01T09:40:30.000Z",
        texte: "C'est urgent.",
      }),
      msg({
        conv: "wa-karim",
        at: jour("11:30"),
        texte:
          "Pour la sauce, je peux vous dépanner de 20 seaux dès demain si besoin.",
      }),
      msg({ conv: "wa-karim", at: jour("12:00"), texte: "Merci !" }),
      msg({
        conv: "wa-karim",
        at: jour("14:05"),
        texte: "Au fait, il me faudrait votre RIB à jour.",
      }),
      msg({
        conv: "mail-lettre",
        type: "email_subject",
        at: jour("07:00"),
        exp: "lettre@promo.exemple.fr",
        nom: "Promo",
        objet: "Nos offres de décembre",
        texte: "Découvrez nos offres.",
        bruit: { regle: "lien-desabonnement", nature: "advertising" },
      }),
    ],
    avant: [
      {
        conv: "wa-karim",
        sujet: "s-sauce",
        dernier: "2026-11-24T10:00:00.000Z",
        n: 4,
      },
    ],
    sujets: [
      {
        id: "s-sauce",
        compte: COMPTE,
        ref: "SUB-0101",
        titre: "Retard livraison sauce blanche",
        resume:
          "Sauces du Sud livre la sauce blanche avec une semaine de retard.",
        etat: "open",
        cree: "2026-11-20T08:00:00.000Z",
      },
    ],
    dossiers: [
      {
        id: "d1",
        compte: COMPTE,
        nom: "Fournisseurs",
        pere: null,
        description: "Achats et livraisons",
        defaut: false,
      },
    ],
    taches: [
      {
        id: "t-sauce",
        compte: COMPTE,
        sujet: "s-sauce",
        conv: "wa-karim",
        titre: "Confirmer la quantité de sauce",
        date: null,
        cree: "2026-11-24T10:05:00.000Z",
      },
    ],
    sujetDuFilAvant: {},
    filsAPlusieurs: [],
    production: {
      appels: 5,
      eur: 0.004,
      tachesCreees: 2,
      tachesAvecSujet: 2,
      tachesTerminees: 0,
      tachesTermineesParRelvo: 0,
    },
  };
}

const NEUTRE: SortieLecture = {
  creux: false,
  continuite: "nulle",
  lien: null,
  precedent: null,
  preuve_precedent: null,
  liaison_sujet: null,
  liaison_force: "nul",
  liaison_commun: null,
  merite_sujet: false,
  critere: null,
  titre_sujet: null,
  dossier: null,
  taches: [],
  action: "a_traiter",
  taches_reglees: [],
  taches_sans_objet: [],
  sujet_regle: false,
  nature: "professionnel",
  actualite: null,
  resume_sujet: null,
};

/** Une tâche telle que la lecture la rend : sans date, sans décision. */
function tache(titre: string): SortieLecture["taches"][number] {
  return {
    titre,
    type: "reply",
    date: null,
    heure: null,
    date_fin: null,
    heure_fin: null,
    raison: "Demandé dans le message.",
    decisions: [],
  };
}

/** Un faux modèle : il répond comme le ferait une bonne lecture des trois messages de Karim. */
function fauxModele(prompts: string[]): Lire {
  return async ({ contexte }) => {
    const { prompt } = contexte;
    prompts.push(prompt);
    const nouveaux = prompt.slice(prompt.indexOf("# Nouveaux messages"));
    let sortie: SortieLecture = NEUTRE;
    if (nouveaux.includes("palette")) {
      sortie = {
        ...NEUTRE,
        merite_sujet: true,
        critere: "suivi",
        titre_sujet: "Palette de frites bloquée à Narbonne",
        dossier: "Fournisseurs",
        taches: [tache("Envoyer le BL signé à Karim")],
        actualite: {
          titre: "Palette de frites bloquée à Narbonne",
          resume: "Une palette est bloquée, Karim demande le BL signé.",
        },
      };
    } else if (nouveaux.includes("dépanner")) {
      sortie = {
        ...NEUTRE,
        precedent: "SUB-0101",
        preuve_precedent: "La sauce dont la livraison est en retard.",
        taches: [tache("Répondre à la proposition de dépannage")],
        taches_reglees: prompt.includes("Confirmer la quantité de sauce")
          ? ["T2"]
          : [],
        actualite: {
          titre: "Dépannage de 20 seaux",
          resume: "Karim propose 20 seaux dès demain.",
        },
      };
    } else if (nouveaux.includes("RIB")) {
      sortie = {
        ...NEUTRE,
        taches: [tache("Renvoyer le RIB à Karim")],
        actualite: { titre: "RIB à jour", resume: "Karim demande le RIB." },
      };
    }
    return {
      sortie,
      eur: 0.0005,
      jetons: {
        entree: 600,
        cacheLecture: 2000,
        cacheEcriture: 0,
        sortie: 300,
        raisonnement: 100,
      },
      ms: 1200,
    };
  };
}

describe("l'identité des conversations que le banc simule", () => {
  const boites = new Set(["moi@relvo.test"]);
  const mail = (participants: string[], objet = "devis montréal") =>
    conv({
      id: "x",
      type: "email_subject",
      participants,
      interlocuteur: participants[0] ?? null,
      objet,
    });

  it("avec une personne : son adresse, tous objets confondus — et toutes les boîtes du compte sont « vous »", () => {
    const a = cleDe(
      mail(["karim@sauces.exemple.fr"], "devis"),
      boites,
      "fil-1",
      false,
    );
    const b = cleDe(
      mail(["karim@sauces.exemple.fr", "moi@relvo.test"], "facture"),
      boites,
      "fil-2",
      false,
    );
    expect(a.genre).toBe("email-personne");
    expect(a.cle).toBe(b.cle);
  });

  it("à plusieurs : le fil du fournisseur ; sans identifiant de fil, l'objet", () => {
    const deux = ["karim@sauces.exemple.fr", "quai@transports.exemple.fr"];
    const fil = cleDe(mail(deux), boites, "fil-9", false);
    expect(fil.genre).toBe("email-fil");
    expect(fil.cle).toBe("c1|fil:fil-9");
    // Les participants changent, le fil reste.
    expect(
      cleDe(mail([...deux, "autre@x.fr"]), boites, "fil-9", false).cle,
    ).toBe(fil.cle);
    expect(cleDe(mail(deux), boites, null, false).cle).toBe(
      "c1|fil:objet:devis montréal",
    );
  });

  it("le fil décide : dans un fil devenu à plusieurs, une réponse à une seule personne y reste", () => {
    const seul = mail(["karim@sauces.exemple.fr"]);
    expect(cleDe(seul, boites, "fil-9", false).genre).toBe("email-personne");
    expect(cleDe(seul, boites, "fil-9", true).cle).toBe("c1|fil:fil-9");
  });

  it("WhatsApp ne change pas : la conversation d'aujourd'hui", () => {
    expect(cleDe(conv({ id: "wa-karim" }), boites, null, false)).toMatchObject({
      cle: "c1|wa:wa-karim",
      genre: "whatsapp",
    });
  });
});

describe("le découpage en événements", () => {
  const m = (at: string) => msg({ conv: "wa-karim", at, texte: "…" });

  it("chaque e-mail est un événement ; les messages WhatsApp rapprochés font une salve", () => {
    const messages = [
      m("2026-12-01T09:00:00.000Z"),
      m("2026-12-01T09:00:40.000Z"),
      m("2026-12-01T09:01:30.000Z"),
      m("2026-12-01T09:05:00.000Z"),
    ];
    expect(
      decouperEnEvenements(messages, "email").map((s) => s.length),
    ).toEqual([1, 1, 1, 1]);
    // Moins d'une minute entre deux messages : la salve continue.
    expect(
      decouperEnEvenements(messages, "whatsapp").map((s) => s.length),
    ).toEqual([3, 1]);
    expect(decouperEnEvenements([], "whatsapp")).toEqual([]);
  });
});

describe("une passe, jouée avec un faux modèle", () => {
  it("l'état de départ : l'actualité vient du sujet que la conversation portait, sans appel", () => {
    const etat = construireEtat(monde());
    const karim = etat.fils.get("c1|wa:wa-karim")!;
    expect(karim.actualite).toMatchObject({
      titre: "Retard livraison sauce blanche",
      sujet: "s-sauce",
    });
    expect(karim.nature).toBe("professionnel");
    expect(karim.taches.map((t) => t.titre)).toEqual([
      "Confirmer la quantité de sauce",
    ]);
    // Quatre salves de Karim (deux messages dans la première), une lettre.
    expect(etat.parCompte.get(COMPTE)!.map((e) => e.messages.length)).toEqual([
      1, 2, 1, 1, 1,
    ]);
  });

  it("range message par message, tient l'actualité et les tâches, et n'appelle pas pour le bruit ni le creux", async () => {
    const d = monde();
    const etat = construireEtat(d);
    const prompts: string[] = [];
    const details: Detail[] = [];
    const r = await jouerPasse(d, etat, {
      lire: fauxModele(prompts),
      parallele: 1,
      detail: (x) => details.push(x),
    });

    const parOrdre = [...r.lignes].sort((a, b) => a.at - b.at);
    expect(parOrdre.map((l) => l.issue)).toEqual([
      "filtre",
      "appel",
      "appel",
      "creux",
      "appel",
    ]);
    expect(r.appels).toBe(3);
    expect(prompts).toHaveLength(3);
    const decisions = parOrdre.flatMap((l) =>
      l.issue === "appel" ? [l.decision] : [],
    );
    expect(decisions).toEqual(["nouveau", "entre-precedent", "sans-sujet"]);

    // La palette ouvre un sujet ; le dépannage retourne dans le sujet de la sauce.
    expect(r.sujetsSimules).toHaveLength(1);
    const palette = [...etat.sujets.values()].find((s) => s.simule)!;
    expect(palette.titre).toBe("Palette de frites bloquée à Narbonne");
    expect(parOrdre[2]).toMatchObject({ sujet: "s-sauce", simule: false });
    // Le « Merci ! » suit le sujet de l'actualité du moment, sans appel.
    expect(parOrdre[3]).toMatchObject({ issue: "creux", sujet: "s-sauce" });

    // Au deuxième appel, la lecture voit l'actualité écrite par le premier,
    // et le sujet de la sauce devenu « précédent ».
    expect(prompts[1]).toContain(
      "Titre : Palette de frites bloquée à Narbonne",
    );
    expect(prompts[1]).toContain("# Sujets précédents de la conversation");
    expect(prompts[1]).toContain("SUB-0101 · Retard livraison sauce blanche");
    // Les tâches ouvertes lui sont données, la plus récente d'abord.
    expect(prompts[1]).toContain("- T1 · Envoyer le BL signé à Karim");
    expect(prompts[1]).toContain("- T2 · Confirmer la quantité de sauce");

    // Les tâches : celle du RIB vit sans sujet, celle de la sauce a été réglée.
    const karim = etat.fils.get("c1|wa:wa-karim")!;
    expect(karim.taches.map((t) => [t.titre, t.sujet]).sort()).toEqual(
      [
        ["Envoyer le BL signé à Karim", palette.id],
        ["Renvoyer le RIB à Karim", null],
        ["Répondre à la proposition de dépannage", "s-sauce"],
      ].sort(),
    );
    expect(karim.actualite).toMatchObject({ titre: "RIB à jour", sujet: null });
    expect(karim.precedents).toEqual(["s-sauce", palette.id]);

    // Le détail existe pour qui l'a demandé ; il porte ce que le rapport tait.
    expect(details).toHaveLength(3);
    expect(details[0]!.messages[0]!.texte).toContain("palette de frites");
  });

  it("le rapport ne porte que des agrégats : aucun nom, aucun titre, aucun texte de message", async () => {
    const d = monde();
    const etat = construireEtat(d);
    const r = await jouerPasse(d, etat, { lire: fauxModele([]), parallele: 1 });
    const rapport = rapportDeLaPasse(d, etat, r).join("\n");

    expect(rapport).toContain("== VOLUME ==");
    expect(rapport).toContain("appels : 3");
    expect(rapport).toContain("nouveaux sujets : 1");
    expect(rapport).toContain("tâches créées : 3");
    expect(rapport).toContain("sans sujet à la création : 1");
    expect(rapport).toContain("PRODUCTION, même fenêtre");

    const interdits = [
      "Karim",
      "Benali",
      "palette",
      "Narbonne",
      "RIB",
      "sauce",
      "SUB-0101",
      "moi@relvo.test",
      "promo.exemple.fr",
      "33600000001",
      COMPTE,
    ];
    for (const mot of interdits) {
      expect(rapport.includes(mot), `le rapport contient « ${mot} »`).toBe(
        false,
      );
    }
  });

  it("un modèle en panne laisse l'événement en échec, sans rien inventer ; le plafond arrête les appels", async () => {
    const d = monde();
    const etat = construireEtat(d);
    const r = await jouerPasse(d, etat, {
      lire: async () => {
        throw new Error("fournisseur indisponible");
      },
      parallele: 1,
      essais: 2,
      attenteMs: 0,
    });
    expect(r.appels).toBe(0);
    expect(r.lignes.filter((l) => l.issue === "echec")).toHaveLength(3);
    expect(r.sujetsSimules).toEqual([]);

    const d2 = monde();
    const etat2 = construireEtat(d2);
    const r2 = await jouerPasse(d2, etat2, {
      lire: fauxModele([]),
      parallele: 1,
      plafondEur: 0.0001,
    });
    // Le premier appel passe le plafond ; les suivants ne partent pas.
    expect(r2.appels).toBe(1);
    expect(
      r2.lignes.filter((l) => l.issue === "echec" && l.motif === "plafond"),
    ).toHaveLength(2);
  });
});
