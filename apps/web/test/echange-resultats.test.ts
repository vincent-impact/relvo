import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  epurerLaSortie,
  epurerLesMessages,
  motDeLEfface,
  referencesDeLEchange,
  type Vivants,
} from "@/lib/echange-epuration";
import {
  gesteDeLaSortie,
  gestesDeLEchange,
  intituleDeLEchange,
  resultatsDeLEchange,
} from "@/lib/echange-resultats";
import type { RelvoUIMessage, SortieOutil } from "@/server/ia/echange/outils";

// CE QUI SORT D'UN ÉCHANGE, ET CE QU'IL N'EN RESTE PLUS (M43.3) — les règles
// pures de l'historique : la phrase d'un geste, les résultats d'un échange et
// leur résumé, l'épuration de ce que le nettoyage a effacé depuis.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const A = "2026-12-18T09:00:00.000Z";
const sujet = (id: string, title: string) =>
  ({ id, title }) as Extract<SortieOutil, { type: "affaire-creee" }>["sujet"];
const tache = (id: string, title: string, subjectId: string | null = null) =>
  ({
    id,
    title,
    subjectId,
    subjectTitle: subjectId ? "Ouverture Nîmes" : null,
  }) as Extract<SortieOutil, { type: "tache-creee" }>["tache"];
const message = (id: string) =>
  ({
    id,
    conversationId: "c1",
    extrait: "Bonjour, voici le devis.",
  }) as Extract<SortieOutil, { type: "messages-montres" }>["messages"][number];

const urgent: SortieOutil = {
  type: "affaire-modifiee",
  sujet: sujet("s1", "Ouverture Nîmes"),
  geste: "est maintenant urgent",
  annulation: { type: "priorite", id: "s1", precedent: "normal", a: A },
};
const range: SortieOutil = {
  type: "affaire-modifiee",
  sujet: sujet("s2", "Réassort de janvier"),
  geste: "est rangé dans Fournisseurs",
  annulation: { type: "affaire-rangee", id: "s2", precedent: null, a: A },
};
const creee: SortieOutil = {
  type: "tache-creee",
  tache: tache("t1", "Rappeler le plombier", "s1"),
  annulation: { type: "tache", id: "t1", a: A },
};

let n = 0;
const dit = (texte: string): RelvoUIMessage =>
  ({
    id: `u${++n}`,
    role: "user",
    parts: [{ type: "text", text: texte }],
  }) as RelvoUIMessage;
const relvo = (
  texte: string | null,
  ...sorties: [string, SortieOutil][]
): RelvoUIMessage =>
  ({
    id: `a${++n}`,
    role: "assistant",
    parts: [
      ...sorties.map(([appel, output]) => ({
        type: "tool-update_subject_priority",
        toolCallId: appel,
        state: "output-available",
        input: {},
        output,
      })),
      ...(texte ? [{ type: "text", text: texte }] : []),
    ],
  }) as unknown as RelvoUIMessage;

describe("un geste de Relvo se dit d'une phrase", () => {
  it("un sujet modifié : son intitulé, puis ce qui lui est arrivé", () => {
    expect(gesteDeLaSortie(urgent)).toMatchObject({
      phrase: "Ouverture Nîmes est maintenant urgent.",
      voir: "/sujets/s1",
      compte: "sujet-modifie",
      objet: "s1",
    });
    expect(gesteDeLaSortie(range)?.phrase).toBe(
      "Réassort de janvier est rangé dans Fournisseurs.",
    );
  });

  it("une tâche créée dit dans quel sujet, et mène à lui — ou à l'accueil", () => {
    expect(gesteDeLaSortie(creee)).toMatchObject({
      phrase:
        "J’ai créé la tâche « Rappeler le plombier » dans Ouverture Nîmes.",
      voir: "/sujets/s1",
    });
    expect(
      gesteDeLaSortie({
        type: "tache-cochee",
        tache: tache("t2", "Payer l'URSSAF"),
        annulation: { type: "tache-cochee", id: "t2", a: A },
      }),
    ).toMatchObject({
      phrase: "J’ai coché la tâche « Payer l'URSSAF ».",
      voir: "/",
    });
  });

  it("une instruction dit où elle vaut : son activité, ou partout — et se voit là où elle vit (M43.7, M45.3)", () => {
    const annulation = {
      type: "note" as const,
      id: "5f0c1a52-6a56-4c57-9d1b-0d5e6a3f9a11",
      a: "2026-12-18T09:00:00.000Z",
    };
    expect(
      gesteDeLaSortie({
        type: "note",
        geste: "créée",
        titre: "Pas de rendez-vous le dimanche",
        domaine: "Partout",
        folderId: null,
        partout: true,
        annulation,
      }),
    ).toMatchObject({
      phrase:
        "J’ai ajouté l’instruction « Pas de rendez-vous le dimanche », qui vaut partout.",
      voir: "/relvo/instructions",
      compte: "instruction-ajoutee",
    });
    expect(
      gesteDeLaSortie({
        type: "note",
        geste: "créée",
        titre: "Marée",
        domaine: "Le Comptoir des Arènes",
        folderId: null,
        activityId: "9b2f7c1e-3a44-4d0e-8b1f-7c5d2e9a6f10",
        annulation,
      }),
    ).toMatchObject({
      phrase:
        "J’ai ajouté l’instruction « Marée » dans Le Comptoir des Arènes.",
      // Elle se voit dans la fiche de son activité, à l'onglet Instructions.
      voir: "/activites/9b2f7c1e-3a44-4d0e-8b1f-7c5d2e9a6f10?onglet=instructions",
    });
    // Un échange d'avant, qui ne dit pas l'activité : rien à ouvrir.
    expect(
      gesteDeLaSortie({
        type: "note",
        geste: "créée",
        titre: "Marée",
        domaine: "Le Comptoir des Arènes",
        folderId: null,
        annulation,
      }),
    ).toMatchObject({ voir: null });
  });

  it("un message parti ne se défait pas ; une lecture n'est pas un geste", () => {
    const parti = gesteDeLaSortie({
      type: "message-envoye",
      destinataire: "Karim",
      canal: "whatsapp",
      conversationId: "c1",
      messageId: "m1",
      texte: "Jeudi me convient.",
    });
    expect(parti?.annulation).toBeNull();
    expect(parti?.phrase).toBe("J’ai envoyé ce message à Karim, par WhatsApp.");
    expect(parti?.compte).toBe("reponse-envoyee");
    expect(
      gesteDeLaSortie({ type: "taches", titre: "Tâches", taches: [] }),
    ).toBeNull();
    expect(
      gesteDeLaSortie({ type: "introuvable", message: "Rien." }),
    ).toBeNull();
  });
});

describe("ce qui est sorti d'un échange", () => {
  it("une ligne par geste, sans point, et leur compte en une ligne", () => {
    const e = [
      dit("Passe Ouverture Nîmes en urgent, et range Réassort de janvier."),
      relvo(null, ["a1", urgent], ["a2", range]),
    ];
    expect(resultatsDeLEchange(e)).toEqual({
      resultats: [
        { texte: "Ouverture Nîmes est maintenant urgent", href: "/sujets/s1" },
        {
          texte: "Réassort de janvier est rangé dans Fournisseurs",
          href: "/sujets/s2",
        },
      ],
      resume: "2 sujets modifiés",
    });
  });

  it("deux gestes sur le même sujet n'en modifient qu'un ; les comptes se suivent", () => {
    const deux = { ...range, sujet: sujet("s1", "Ouverture Nîmes") };
    const e = [
      dit("Fais tout ça"),
      relvo("C'est fait.", ["a1", urgent], ["a2", deux], ["a3", creee]),
    ];
    const r = resultatsDeLEchange(e);
    expect(r.resultats).toHaveLength(3);
    expect(r.resume).toBe("1 sujet modifié, 1 tâche créée");
  });

  it("un geste annulé n'est plus un résultat", () => {
    const e = [dit("Fais tout ça"), relvo(null, ["a1", urgent], ["a2", creee])];
    expect(gestesDeLEchange(e).map((g) => g.appel)).toEqual(["a1", "a2"]);
    expect(resultatsDeLEchange(e, ["a1"])).toEqual({
      resultats: [
        {
          texte:
            "J’ai créé la tâche « Rappeler le plombier » dans Ouverture Nîmes",
          href: "/sujets/s1",
        },
      ],
      resume: "1 tâche créée",
    });
    // Tout annulé : l'échange n'a plus rien modifié.
    expect(resultatsDeLEchange(e, ["a1", "a2"]).resume).toBe("Rien de modifié");
  });

  it("sans geste, il dit combien de réponses", () => {
    const q = dit("Qu'est-ce que j'ai à faire aujourd'hui ?");
    expect(resultatsDeLEchange([q, relvo("Deux choses.")]).resume).toBe(
      "Une réponse, rien de modifié",
    );
    expect(
      resultatsDeLEchange([
        q,
        relvo("Deux choses."),
        dit("Et demain ?"),
        relvo("Rien."),
      ]).resume,
    ).toBe("2 réponses, rien de modifié");
    expect(resultatsDeLEchange([q]).resume).toBe("Rien de modifié");
  });

  it("son intitulé : les premiers mots du dirigeant", () => {
    expect(
      intituleDeLEchange([dit("  Où en est le bail ? "), relvo("Signé.")]),
    ).toBe("Où en est le bail ?");
    expect(intituleDeLEchange([relvo("Bonjour.")])).toBe("Échange");
  });
});

describe("un échange relu ne garde pas ce que le nettoyage a effacé", () => {
  const vivants = (v: Partial<Record<keyof Vivants, string[]>>): Vivants => ({
    messages: new Set(v.messages ?? []),
    sujets: new Set(v.sujets ?? []),
    taches: new Set(v.taches ?? []),
    conversations: new Set(v.conversations ?? []),
  });
  const montres: SortieOutil = {
    type: "messages-montres",
    messages: [message("m1"), message("m2")],
  };

  it("relève tout ce qu'un échange cite", () => {
    const e = [
      dit("Montre-moi"),
      relvo(null, ["a1", montres], ["a2", urgent], ["a3", creee]),
    ];
    expect(referencesDeLEchange(e)).toEqual({
      messages: ["m1", "m2"],
      sujets: ["s1"],
      taches: ["t1"],
      conversations: [],
    });
  });

  it("un message effacé quitte la liste, qui dit combien sont partis ; tous partis, il n'en reste que la mention", () => {
    expect(epurerLaSortie(montres, vivants({ messages: ["m1"] }))).toEqual({
      type: "messages-montres",
      messages: [message("m1")],
      effaces: 1,
    });
    expect(epurerLaSortie(montres, vivants({}))).toEqual({
      type: "efface",
      quoi: "message",
      nombre: 2,
    });
    expect(motDeLEfface("message", 2)).toBe(
      "Ces 2 messages ont été effacés depuis.",
    );
    expect(motDeLEfface("sujet", 1)).toBe("Ce sujet a été effacé depuis.");
  });

  it("la fiche d'un sujet effacé ne se relit pas", () => {
    const fiche: SortieOutil = {
      type: "affaire",
      sujet: sujet("s1", "Ouverture Nîmes"),
      fiche: "Le bail est signé, le devis de l'enseigne attend.",
      taches: [],
    };
    const epuree = epurerLaSortie(fiche, vivants({}));
    expect(epuree).toEqual({ type: "efface", quoi: "sujet", nombre: 1 });
    expect(JSON.stringify(epuree)).not.toContain("bail");
  });

  it("un geste sur ce qui n'existe plus garde sa phrase, perd sa carte et sa porte", () => {
    const epure = epurerLaSortie(urgent, vivants({}));
    expect(epure).toMatchObject({ type: "affaire-modifiee", efface: true });
    expect(gesteDeLaSortie(epure)).toMatchObject({
      phrase: "Ouverture Nîmes est maintenant urgent.",
      voir: null,
      compte: "sujet-modifie",
    });
    // Un message parti puis expiré : la phrase reste, plus son texte.
    const parti = epurerLaSortie(
      {
        type: "message-envoye",
        destinataire: "Karim",
        canal: "whatsapp",
        conversationId: "c1",
        messageId: "m9",
        texte: "Jeudi me convient.",
      },
      vivants({}),
    );
    expect(parti).toMatchObject({ texte: "", efface: true });
  });

  it("ce qui vit n'est pas touché : rien à récrire", () => {
    const e = [
      dit("Montre-moi"),
      relvo("Voilà.", ["a1", montres], ["a2", urgent]),
    ];
    const tout = vivants({ messages: ["m1", "m2"], sujets: ["s1"] });
    const r = epurerLesMessages(e, tout);
    expect(r.change).toBe(false);
    expect(r.messages[1]).toBe(e[1]);
    // Un message de moins : l'échange est à récrire, le texte de Relvo reste.
    const moins = epurerLesMessages(
      e,
      vivants({ messages: ["m1"], sujets: ["s1"] }),
    );
    expect(moins.change).toBe(true);
    expect(moins.messages[0]).toBe(e[0]);
    expect(JSON.stringify(moins.messages)).toContain("Voilà.");
    expect(referencesDeLEchange(moins.messages).messages).toEqual(["m1"]);
    // Épuré une fois, il ne l'est plus.
    expect(
      epurerLesMessages(
        moins.messages,
        vivants({ messages: ["m1"], sujets: ["s1"] }),
      ).change,
    ).toBe(false);
  });
});

describe("l'historique est tenu côté serveur (M43.3)", () => {
  it("un tour fini s'enregistre, sous le nom que l'appareil a donné à l'échange", () => {
    const route = lire("src/app/api/relvo/route.ts");
    expect(route).toContain("id: z.uuid(),");
    expect(route).toContain("echangeId: corps.data.id,");
    const tour = lire("src/server/ia/echange/tour.ts");
    expect(tour).toContain("onEnd: async ({ messages: tous }) => {");
    expect(tour).toContain("await enregistrerLeTour(db, {");
  });

  it("plus rien ne garde un échange sur l'appareil, et son intitulé n'est plus demandé au modèle", () => {
    const ecran = lire("src/components/relvo-chat/relvo-chat-shell.tsx");
    expect(ecran).not.toMatch(
      /sauverEchange|echanges-store|\/api\/relvo\/titre/,
    );
    // ce qu'un appareil gardait encore est effacé
    expect(ecran).toContain('indexedDB.deleteDatabase("relvo-echanges")');
    expect(lire("package.json")).not.toContain('"idb"');
  });

  it("le serveur dit quel échange ouvrir, et l'épure avant de le rendre", () => {
    const serveur = lire("src/server/echanges.ts");
    expect(serveur).toContain("doitReprendre(");
    expect(serveur).toContain("if (epure.change) await epurerEchange(");
    const page = lire("src/app/(shell)/relvo/page.tsx");
    expect(page).toContain(
      "await echangeAOuvrir(db, { reprendre: reprise, neuf })",
    );
  });

  it("un geste annulé se retient dans l'échange", () => {
    const action = lire("src/server/actions/relvo.ts");
    expect(action).toContain("await noterAnnulation(");
    const fil = lire("src/components/relvo-chat/relvo-fil.tsx");
    expect(fil).toContain(".filter((id) => echange.annules.has(id))");
    expect(fil).toContain("{ echangeId: echange.id, appel: appel.toolCallId }");
  });
});
