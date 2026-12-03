import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type {
  Conv,
  Donnees,
  EmailAvant,
  Msg,
} from "../scripts/evaluation/lecture/donnees";
import {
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

// LE BANC D'ESSAI DE LA LECTURE (M31.1, M31.3, M31.5), sans base ni modèle : ce
// qu'il refuse (plus de sept jours, le détail hors de son propre compte, toute
// écriture), l'état de départ qu'il tient de la reprise et de la règle de la
// réception, le découpage en salves, ce qui ne coûte aucun appel, et une passe
// entière jouée avec un faux modèle — dont le rapport ne porte que des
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
/** Deux boîtes : le relais Gmail donne un identifiant de fil, l'agrégateur non. */
const GMAIL = "b-gmail";
const AGREGATEUR = "b-agregateur";
const KARIM = "karim@sauces.exemple.fr";
const QUAI = "quai@transports.exemple.fr";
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
    objetNorme: null,
    sujetProd: null,
    pieces: 0,
    piecesNoms: [],
    thread: null,
    canal: "wa",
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
    canal: "wa",
    titre: "",
    thread: null,
    dernier: "2026-11-24T10:00:00.000Z",
    ...o,
  };
}

/** Une conversation e-mail d'aujourd'hui : un objet, un ensemble de destinataires. */
function mail(
  id: string,
  participants: string[],
  objet: string,
  o: Partial<Conv> = {},
): Conv {
  return conv({
    id,
    type: "email_subject",
    participants,
    interlocuteur: participants[0] ?? null,
    contact: null,
    objet,
    titre: objet,
    canal: GMAIL,
    ...o,
  });
}
/** Un e-mail de la fenêtre, dans une de ces conversations. */
function courriel(c: Conv, at: string, texte: string, o: Partial<Msg> = {}) {
  return msg({
    conv: c.id,
    type: "email_subject",
    at,
    exp: c.interlocuteur,
    nom: null,
    objet: c.titre,
    objetNorme: c.objet,
    canal: c.canal,
    texte,
    ...o,
  });
}
/** Un e-mail d'avant la fenêtre : ce que la reprise range. */
function avantFenetre(
  c: Conv,
  id: string,
  o: Partial<EmailAvant> = {},
): EmailAvant {
  return {
    id,
    compte: COMPTE,
    conv: c.id,
    canal: c.canal,
    thread: null,
    at: "2026-11-20T09:00:00.000Z",
    recu: true,
    sujet: null,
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
        boites: ["moi@relvo.test", "magasin@relvo.test"],
        boitesAvecFil: [GMAIL],
        dirigeant: "Mam's Diallo",
        messageries: ["moi@relvo.test", "+33600000000"],
        instructions: [],
        instructionsDossiers: [],
        etiquettes: [],
      },
    ],
    conversations: [
      conv({ id: "wa-karim" }),
      mail(
        "mail-lettre",
        ["lettre@promo.exemple.fr"],
        "nos offres de décembre",
        { nature: null, verdict: null },
      ),
    ],
    emailsAvant: [],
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
        objetNorme: "nos offres de décembre",
        canal: GMAIL,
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
        message: "m-avant",
        titre: "Confirmer la quantité de sauce",
        date: null,
        cree: "2026-11-24T10:05:00.000Z",
      },
    ],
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
  etat_sujet: "en_cours",
  attente: null,
  dossier_propose: null,
  etiquettes: [],
  question: null,
  urgent: false,
  contact: null,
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
    } else if (nouveaux.includes("Merci")) {
      sortie = { ...NEUTRE, creux: true, action: "a_considerer" };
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

/** Un monde sans WhatsApp : seulement les conversations e-mail données. */
function mondeEmail(o: {
  conversations: Conv[];
  emailsAvant?: EmailAvant[];
  messages?: Msg[];
  taches?: Donnees["taches"];
  sujets?: Donnees["sujets"];
}): Donnees {
  const d = monde();
  return {
    ...d,
    sujets: o.sujets ?? d.sujets,
    conversations: o.conversations,
    emailsAvant: o.emailsAvant ?? [],
    messages: o.messages ?? [],
    avant: [],
    taches: o.taches ?? [],
  };
}

describe("l'état de départ : la reprise, puis la règle de la réception", () => {
  it("avec une personne : une seule conversation, tous objets et toutes boîtes confondus", () => {
    const devis = mail("c-devis", [KARIM], "devis");
    const facture = mail(
      "c-facture",
      [KARIM, "magasin@relvo.test"],
      "facture",
      {
        canal: AGREGATEUR,
      },
    );
    const neuf = mail("c-neuf", [KARIM], "livraison de jeudi", {
      cree: "2026-11-30T08:00:00.000Z",
    });
    const etat = construireEtat(
      mondeEmail({
        conversations: [devis, facture, neuf],
        emailsAvant: [
          avantFenetre(devis, "a1", { sujet: "s-sauce" }),
          avantFenetre(facture, "a2", { at: "2026-11-21T09:00:00.000Z" }),
        ],
        messages: [courriel(neuf, jour("08:00"), "La livraison est décalée.")],
      }),
    );
    expect([...etat.fils.keys()]).toEqual([`c1|email-personne:${KARIM}`]);
    const karim = etat.fils.get(`c1|email-personne:${KARIM}`)!;
    expect(karim.genre).toBe("email-personne");
    expect([...karim.convs].sort()).toEqual(["c-devis", "c-facture", "c-neuf"]);
    // L'actualité de départ est celle de la reprise : le sujet ouvert qu'elle porte.
    expect(karim.actualite).toMatchObject({
      titre: "Retard livraison sauce blanche",
      sujet: "s-sauce",
    });
    expect([...karim.suivis]).toEqual(["s-sauce"]);
    // Les fils déjà vus : l'e-mail de la fenêtre en ouvre un nouveau.
    expect([...karim.filsVus].sort()).toEqual(["objet:devis", "objet:facture"]);
    expect(etat.parCompte.get(COMPTE)!.map((e) => e.cle)).toEqual([karim.cle]);
  });

  it("à plusieurs : le fil du fournisseur quand il en donne un, sinon l'objet — et le fil décide", () => {
    const aDeux = mail("c-deux", [KARIM, QUAI], "palette narbonne", {
      thread: "fil-9",
    });
    // La réponse à Karim seul, dans le même fil : elle y reste.
    const aUn = mail("c-un", [KARIM], "palette narbonne", {
      cree: "2026-11-30T08:00:00.000Z",
    });
    // La boîte de l'agrégateur ne donne pas de fil : l'objet en tient lieu.
    const parObjet = mail("c-objet", [KARIM, QUAI], "bl manquant", {
      canal: AGREGATEUR,
      cree: "2026-11-30T08:00:00.000Z",
    });
    const etat = construireEtat(
      mondeEmail({
        conversations: [aDeux, aUn, parObjet],
        emailsAvant: [avantFenetre(aDeux, "a1", { thread: "fil-9" })],
        messages: [
          courriel(aUn, jour("08:00"), "Je vous réponds à part.", {
            thread: "fil-9",
          }),
          courriel(parObjet, jour("09:00"), "Il manque le BL."),
          courriel(parObjet, jour("10:00"), "Je vous le renvoie."),
        ],
      }),
    );
    const fil = etat.fils.get(`c1|email-fil:${GMAIL}:fil:fil-9`)!;
    expect(fil.genre).toBe("email-fil");
    expect(fil.adresses).toEqual([KARIM, QUAI]);
    const objet = [...etat.fils.values()].find((f) =>
      f.cle.includes(`${AGREGATEUR}:objet:bl manquant`),
    )!;
    expect(objet.genre).toBe("email-fil");
    // Aucune conversation « avec Karim » ne naît de la réponse à un seul.
    expect(etat.fils.size).toBe(2);
    const evenements = etat.parCompte.get(COMPTE)!;
    expect(evenements.map((e) => e.cle)).toEqual([
      fil.cle,
      objet.cle,
      objet.cle,
    ]);
    expect(etat.aPart.size).toBe(1);
  });

  it("une conversation regroupée n'est ignorée que si toutes l'étaient — et une conversation qui a importé un message de la fenêtre ne l'était pas", () => {
    const promo = "lettre@promo.exemple.fr";
    const ignoree = (id: string, objet: string, o: Partial<Conv> = {}) =>
      mail(id, [promo], objet, {
        etat: "ignored",
        ignorePar: "ai",
        nature: "advertising",
        ...o,
      });
    const toutes = construireEtat(
      mondeEmail({
        conversations: [ignoree("p1", "offres de novembre")],
      }),
    );
    expect(toutes.fils.get(`c1|email-personne:${promo}`)!.ignoree).toBe(true);
    expect(toutes.fils.get(`c1|email-personne:${promo}`)!.nature).toBe(
      "publicite",
    );

    const uneActive = construireEtat(
      mondeEmail({
        conversations: [
          ignoree("p1", "offres de novembre"),
          mail("p2", [promo], "votre facture"),
        ],
      }),
    );
    expect(uneActive.fils.get(`c1|email-personne:${promo}`)!.ignoree).toBe(
      false,
    );

    // Ignorée aujourd'hui, mais un de ses messages de la fenêtre a été importé :
    // au début de la fenêtre, elle ne l'était pas.
    const p3 = ignoree("p3", "offres de décembre");
    const depuis = construireEtat(
      mondeEmail({
        conversations: [p3],
        messages: [courriel(p3, jour("07:00"), "Découvrez nos offres.")],
      }),
    );
    expect(depuis.fils.get(`c1|email-personne:${promo}`)!.ignoree).toBe(false);
  });

  it("les tâches suivent leur message dans la conversation où la reprise le range", () => {
    const devis = mail("c-devis", [KARIM], "devis");
    const etat = construireEtat(
      mondeEmail({
        conversations: [devis],
        emailsAvant: [avantFenetre(devis, "a1")],
        taches: [
          {
            id: "t1",
            compte: COMPTE,
            sujet: null,
            conv: "c-devis",
            message: "a1",
            titre: "Répondre au devis",
            date: null,
            cree: "2026-11-20T09:05:00.000Z",
          },
        ],
      }),
    );
    expect(
      etat.fils
        .get(`c1|email-personne:${KARIM}`)!
        .taches.map((t) => [t.titre, t.sujet]),
    ).toEqual([["Répondre au devis", null]]);
  });

  it("WhatsApp ne change pas : la conversation d'aujourd'hui", () => {
    const etat = construireEtat(monde());
    expect(etat.fils.get("c1|wa:wa-karim")).toMatchObject({
      genre: "whatsapp",
      canal: "whatsapp",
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

  it("range message par message, tient l'actualité et les tâches, et n'appelle pas pour le bruit", async () => {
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
    // Le « Merci ! » est LU : la conversation porte des tâches ouvertes, et un
    // mot peut en régler une.
    expect(parOrdre.map((l) => l.issue)).toEqual([
      "filtre",
      "appel",
      "appel",
      "appel",
      "appel",
    ]);
    expect(r.appels).toBe(4);
    expect(prompts).toHaveLength(4);
    const decisions = parOrdre.flatMap((l) =>
      l.issue === "appel" ? [l.decision] : [],
    );
    expect(decisions).toEqual([
      "nouveau",
      "entre-precedent",
      "sans-sujet",
      "sans-sujet",
    ]);

    // La palette ouvre un sujet ; le dépannage retourne dans le sujet de la sauce.
    expect(r.sujetsSimules).toHaveLength(1);
    const palette = [...etat.sujets.values()].find((s) => s.simule)!;
    expect(palette.titre).toBe("Palette de frites bloquée à Narbonne");
    expect(parOrdre[2]).toMatchObject({ sujet: "s-sauce", simule: false });
    // Le « Merci ! », lu et dit creux par le modèle, ne crée rien.
    expect(parOrdre[3]).toMatchObject({ creuxModele: true, taches: 0 });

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
    expect(details).toHaveLength(4);
    expect(details[0]!.messages[0]!.texte).toContain("palette de frites");
  });

  it("le rapport ne porte que des agrégats : aucun nom, aucun titre, aucun texte de message", async () => {
    const d = monde();
    const etat = construireEtat(d);
    const r = await jouerPasse(d, etat, { lire: fauxModele([]), parallele: 1 });
    const rapport = rapportDeLaPasse(d, etat, r).join("\n");

    expect(rapport).toContain("== VOLUME ==");
    expect(rapport).toContain("appels : 4");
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
    expect(r.lignes.filter((l) => l.issue === "echec")).toHaveLength(4);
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
    ).toHaveLength(3);
  });
});

describe("ce qui ne coûte aucun appel, dans une passe", () => {
  const jamais: Lire = async () => {
    throw new Error("aucun appel n'était attendu");
  };

  it("un message creux suit le sujet de l'actualité — e-mail compris, une fois nettoyé de ce qu'il cite", async () => {
    const devis = mail("c-devis", [KARIM], "devis");
    const d = mondeEmail({
      conversations: [devis],
      emailsAvant: [avantFenetre(devis, "a1", { sujet: "s-sauce" })],
      messages: [
        courriel(
          devis,
          jour("08:00"),
          [
            "Merci beaucoup",
            "",
            "Cordialement,",
            "Karim Benali",
            "",
            "Le 30 nov. 2026 à 17:02, Mam's Diallo a écrit :",
            "> Voici le devis signé, pouvez-vous confirmer la date de livraison ?",
          ].join("\n"),
        ),
      ],
    });
    const r = await jouerPasse(d, construireEtat(d), {
      lire: jamais,
      parallele: 1,
    });
    expect(r.appels).toBe(0);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatchObject({ issue: "creux", sujet: "s-sauce" });
  });

  it("un expéditeur déjà jugé n'est plus relu : sa conversation est ignorée, quel que soit le nouvel objet", async () => {
    const promo = "lettre@promo.exemple.fr";
    const ancienne = mail("p1", [promo], "offres de novembre", {
      etat: "ignored",
      ignorePar: "ai",
      nature: "advertising",
    });
    // Un nouvel objet du même expéditeur : une conversation de plus, aujourd'hui.
    const nouvelle = mail("p2", [promo], "offres de décembre", {
      cree: "2026-12-01T06:59:00.000Z",
    });
    const d = mondeEmail({
      conversations: [ancienne, nouvelle],
      messages: [courriel(nouvelle, jour("07:00"), "Découvrez nos offres.")],
    });
    const r = await jouerPasse(d, construireEtat(d), {
      lire: jamais,
      parallele: 1,
    });
    expect(r.lignes.map((l) => l.issue)).toEqual(["non-importe"]);
  });

  it("deux « rien à faire » sans modèle font taire un expéditeur : le troisième message n'est plus importé", async () => {
    const promo = "lettre@promo.exemple.fr";
    const lettre = mail("p1", [promo], "nos offres", {
      nature: null,
      verdict: null,
      cree: "2026-12-01T06:00:00.000Z",
    });
    const bruit = { regle: "lien-desabonnement", nature: "advertising" };
    const d = mondeEmail({
      conversations: [lettre],
      messages: [
        courriel(lettre, jour("07:00"), "Offre 1.", { bruit }),
        courriel(lettre, jour("08:00"), "Offre 2.", { bruit }),
        courriel(lettre, jour("09:00"), "Offre 3.", { bruit }),
      ],
    });
    const etat = construireEtat(d);
    const r = await jouerPasse(d, etat, { lire: jamais, parallele: 1 });
    expect(
      [...r.lignes].sort((a, b) => a.at - b.at).map((l) => l.issue),
    ).toEqual(["filtre", "filtre", "non-importe"]);
    expect(etat.fils.get(`c1|email-personne:${promo}`)).toMatchObject({
      ignoree: true,
      nature: "publicite",
    });
  });
});

describe("le fait « même fil », donné à la lecture", () => {
  it("un e-mail qui répond dans un fil déjà rangé le sait ; un nouvel objet ouvre un nouveau fil", async () => {
    const devis = mail("c-devis", [KARIM], "devis");
    const autre = mail("c-autre", [KARIM], "inventaire de fin d'année", {
      cree: "2026-11-30T08:00:00.000Z",
    });
    const d = mondeEmail({
      conversations: [devis, autre],
      emailsAvant: [avantFenetre(devis, "a1", { sujet: "s-sauce" })],
      messages: [
        courriel(devis, jour("08:00"), "Pouvez-vous valider le devis joint ?"),
        courriel(autre, jour("09:00"), "Quand faites-vous l'inventaire ?"),
      ],
    });
    const prompts: string[] = [];
    const etat = construireEtat(d);
    await jouerPasse(d, etat, { lire: fauxModele(prompts), parallele: 1 });
    expect(prompts).toHaveLength(2);
    const fait =
      "Cet e-mail répond dans un fil dont les messages précédents sont dans le sujet SUB-0101.";
    expect(prompts[0]).toContain(fait);
    expect(prompts[1]).not.toContain(fait);
    // Les deux fils sont désormais connus de la conversation.
    expect(
      [...etat.fils.get(`c1|email-personne:${KARIM}`)!.filsVus].sort(),
    ).toEqual(["objet:devis", "objet:inventaire de fin d'année"]);
  });
});

describe("la liaison, dans une passe", () => {
  it("les candidats larges repartent tant que l'actualité n'a pas de sujet, et le rapport dit le rappel contre la production", async () => {
    // Avant la fenêtre : Karim, par e-mail, dans le sujet du retard de sauce.
    const sauce = mail("c-sauce", [KARIM], "retard livraison sauce blanche");
    // Dans la fenêtre : un fil à plusieurs, ouvert par le quai, Karim en copie.
    const fil = mail(
      "c-fil",
      [QUAI, KARIM],
      "sauce blanche : nouvelle date de livraison",
      { cree: jour("07:55"), canal: AGREGATEUR },
    );
    const d = mondeEmail({
      conversations: [sauce, fil],
      emailsAvant: [avantFenetre(sauce, "a1", { sujet: "s-sauce" })],
      messages: [
        courriel(fil, jour("08:00"), "La tournée est décalée.", {
          sujetProd: "s-sauce",
        }),
        courriel(
          fil,
          jour("09:00"),
          "La sauce blanche en retard arrive jeudi.",
          { sujetProd: "s-sauce" },
        ),
      ],
    });
    const prompts: string[] = [];
    const reponses: Partial<SortieLecture>[] = [
      // Le premier e-mail : rien de commun à nommer, le lien est faible.
      {
        liaison_sujet: "SUB-0101",
        liaison_force: "faible",
        actualite: { titre: "Tournée décalée", resume: "Le quai décale." },
      },
      // Le second prolonge l'actualité sans sujet, et nomme la chose commune.
      {
        continuite: "forte",
        lien: "La même tournée.",
        liaison_sujet: "SUB-0101",
        liaison_force: "fort",
        liaison_commun: "La livraison en retard de la sauce blanche.",
      },
    ];
    const lire: Lire = async ({ contexte }) => {
      prompts.push(contexte.prompt);
      return {
        sortie: { ...NEUTRE, ...reponses[prompts.length - 1] },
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
    const etat = construireEtat(d);
    const r = await jouerPasse(d, etat, { lire, parallele: 1 });

    // Le candidat arrive avec l'objet de ses e-mails et ses indices : Karim
    // n'écrit pas, il est en copie — « mêmes participants », pas « même contact ».
    const candidat =
      "[objets de ses e-mails : « retard livraison sauce blanche »] [indices : mêmes participants, objet proche, actif il y a 11 jours]";
    expect(prompts[0]).toContain(candidat);
    // Le MÊME fil, une heure après : son actualité n'a pas de sujet, les
    // candidats larges repartent — la liaison n'a pas qu'une chance.
    expect(prompts[1]).toContain("# Son actualité (au");
    expect(prompts[1]).toContain("Sujet de l'actualité : aucun");
    expect(prompts[1]).toContain(candidat);

    const [premier, second] = r.lignes;
    if (premier?.issue !== "appel" || second?.issue !== "appel")
      throw new Error("deux appels attendus");
    expect(premier.decision).toBe("sans-sujet");
    expect(premier.prod).toEqual({
      montre: "candidat",
      rang: 1,
      indices: ["mêmes participants", "objet proche", "actif il y a 11 jours"],
      dit: "lien faible",
      rejoint: false,
    });
    // Le lien fort rattache, et le sujet emporte le message resté sans sujet.
    expect(second.decision).toBe("entre-liaison");
    expect(second.emportes).toBe(1);
    expect(second.prod).toMatchObject({ dit: "lien fort", rejoint: true });
    expect(second.lienEcarte).toBeNull();

    const rapport = rapportDeLaPasse(d, etat, r).join("\n");
    expect(rapport).toContain(
      "== LIAISON · LE RAPPEL, contre la production ==",
    );
    expect(rapport).toContain("ce sujet était montré par : candidat 2");
    expect(rapport).toContain("… et rejoint : candidat 1 / 2");
    expect(rapport).toContain(
      "… ce que le modèle en a dit : lien faible 1 · lien fort 1",
    );
    // Toujours des agrégats : ni titre, ni adresse.
    expect(rapport).not.toContain("sauce");
    expect(rapport).not.toContain(KARIM);
  });

  it("dès que l'actualité a un sujet, seuls les sujets du même contact sont proposés", async () => {
    const sauce = mail("c-sauce", [KARIM], "retard livraison sauce blanche");
    const d = mondeEmail({
      conversations: [sauce],
      emailsAvant: [avantFenetre(sauce, "a1", { sujet: "s-sauce" })],
      messages: [courriel(sauce, jour("08:00"), "Vous livrez quand ?")],
      sujets: [
        ...monde().sujets,
        {
          id: "s-ailleurs",
          compte: COMPTE,
          ref: "SUB-0200",
          titre: "Livraison sauce blanche du grossiste",
          resume: "Un autre fournisseur.",
          etat: "open",
          cree: "2026-11-22T08:00:00.000Z",
        },
      ],
    });
    const prompts: string[] = [];
    await jouerPasse(d, construireEtat(d), {
      lire: fauxModele(prompts),
      parallele: 1,
    });
    // L'objet est proche du titre de SUB-0200, mais ce n'est pas le même
    // contact et l'actualité de la conversation a déjà un sujet.
    expect(prompts[0]).toContain("Sujet de l'actualité : SUB-0101");
    expect(prompts[0]).not.toContain("SUB-0200");
  });
});

describe("la continuité, dans une passe", () => {
  it("un sujet précédent se reprend depuis une actualité sans sujet, et emporte ses messages", async () => {
    const d: Donnees = {
      ...monde(),
      taches: [],
      messages: [
        msg({
          conv: "wa-karim",
          at: jour("09:00"),
          texte: "Je peux passer jeudi matin, ça vous va ?",
          sujetProd: "s-sauce",
        }),
        msg({
          conv: "wa-karim",
          at: jour("11:00"),
          texte: "Jeudi 8 h alors, avec la sauce blanche en retard.",
          sujetProd: "s-sauce",
        }),
      ],
    };
    const reponses: Partial<SortieLecture>[] = [
      // Un créneau, sans lien cité avec le retard : une autre actualité commence, sans sujet.
      {
        continuite: "faible",
        actualite: { titre: "Créneau jeudi", resume: "Karim propose jeudi." },
      },
      // Il prolonge ce créneau ET reprend le sujet du retard, preuve citée.
      {
        continuite: "forte",
        lien: "Le créneau de jeudi.",
        precedent: "SUB-0101",
        preuve_precedent: "La sauce blanche en retard.",
      },
    ];
    const prompts: string[] = [];
    const lire: Lire = async ({ contexte }) => {
      prompts.push(contexte.prompt);
      return {
        sortie: { ...NEUTRE, ...reponses[prompts.length - 1] },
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
    const etat = construireEtat(d);
    const r = await jouerPasse(d, etat, { lire, parallele: 1 });
    const [premier, second] = r.lignes;
    if (premier?.issue !== "appel" || second?.issue !== "appel")
      throw new Error("deux appels attendus");

    // Au départ, le sujet du retard est l'actualité ; la première salve ne la continue pas.
    expect(prompts[0]).toContain("Sujet de l'actualité : SUB-0101");
    expect(premier.decision).toBe("sans-sujet");
    expect(premier.prod).toMatchObject({
      montre: "actualité",
      dit: "continuité faible",
      rejoint: false,
    });
    // À la seconde, l'actualité n'a pas de sujet, et le retard est un sujet
    // précédent — montré avec son résumé et la date où il a bougé.
    expect(prompts[1]).toContain("Sujet de l'actualité : aucun");
    expect(prompts[1]).toMatch(
      /- SUB-0101 · Retard livraison sauce blanche \(ouvert\) — .+ \[actif il y a \d+ jours\]/,
    );
    expect(second.decision).toBe("entre-precedent");
    expect(second.emportes).toBe(1);
    expect(second.prod).toMatchObject({
      montre: "sujet précédent",
      dit: "repris",
      rejoint: true,
    });
    // L'actualité de la conversation est de nouveau celle du sujet.
    expect(etat.fils.get("c1|wa:wa-karim")!.actualite?.sujet).toBe("s-sauce");
    expect(rapportDeLaPasse(d, etat, r).join("\n")).toContain(
      "montré comme sujet précédent ou fil déjà rangé — ce que le modèle en a dit : repris 1",
    );
  });
});
