import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CarteIgnoree } from "@/components/conversations/carte-ignoree";
import {
  LigneDeA,
  SegmentDeDestinataires,
} from "@/components/conversations/de-a";
import { ZoneDeReponse } from "@/components/conversations/zone-de-reponse";
import { avecDestinataires } from "@/lib/conversation-row";
import {
  type QuiDeLaPage,
  MOT_DU_GESTE,
  boitesQuiEcrivent,
  choixDeDestinataires,
  compteDesTaches,
  decisionsAPrendre,
  destinatairesDeLaReponse,
  disqueDeLaPage,
  gestesDuMenu,
  ligneReduite,
  ligneDeReponse,
  messagesCoches,
  messagesDansLeSujet,
  motDeLIgnoree,
  motDeLaTache,
  motDeRelvo,
  noteDesSujets,
  ongletsDeConversation,
  piedDeLaTache,
  provenanceDeLaPage,
  sousTitreDeLaPage,
} from "@/lib/conversation-page";

// LA PAGE D'UNE CONVERSATION (M42) — ses règles pures, et ce que ses
// composants tiennent, lu dans leur source.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const PERSONNE: QuiDeLaPage = {
  genre: "personne",
  titre: "Atelier Lumen",
  contact: { name: "Hugo Baron", company: "Atelier Lumen" },
  identifiant: "contact@atelier-lumen.fr",
  participants: 1,
};

describe("l'en-tête : à qui l'on parle (M42.1)", () => {
  it("avec une personne : l'autre nom de sa fiche, puis son adresse", () => {
    // la conversation est au nom de l'entreprise : on dit la personne
    expect(sousTitreDeLaPage(PERSONNE)).toBe(
      "Hugo Baron · contact@atelier-lumen.fr",
    );
    // au nom de la personne : on dit son entreprise
    expect(sousTitreDeLaPage({ ...PERSONNE, titre: "Hugo Baron" })).toBe(
      "Atelier Lumen · contact@atelier-lumen.fr",
    );
    // sans entreprise ni autre nom : l'adresse seule
    expect(
      sousTitreDeLaPage({
        ...PERSONNE,
        titre: "Hugo Baron",
        contact: { name: "Hugo Baron", company: null },
      }),
    ).toBe("contact@atelier-lumen.fr");
  });

  it("sans fiche, une adresse ne se répète pas sous elle-même", () => {
    expect(
      sousTitreDeLaPage({
        ...PERSONNE,
        titre: "newsletter@metro.fr",
        contact: null,
        identifiant: "newsletter@metro.fr",
      }),
    ).toBe("");
  });

  it("à plusieurs : ce que c'est, et combien y parlent", () => {
    expect(
      sousTitreDeLaPage({ ...PERSONNE, genre: "groupe", participants: 5 }),
    ).toBe("Groupe · 5 participants");
    expect(
      sousTitreDeLaPage({ ...PERSONNE, genre: "fil", participants: 2 }),
    ).toBe("Fil à plusieurs · 2 participants");
    expect(
      sousTitreDeLaPage({ ...PERSONNE, genre: "groupe", participants: 1 }),
    ).toBe("Groupe · 1 participant");
  });

  it("le disque : des initiales, sinon le pictogramme du genre", () => {
    expect(disqueDeLaPage(PERSONNE)).toEqual({ initiales: "AL" });
    // un numéro n'a pas d'initiales : celles de la fiche, sinon la personne
    expect(disqueDeLaPage({ ...PERSONNE, titre: "+33 6 12 34 56 78" })).toEqual(
      { initiales: "HB" },
    );
    expect(
      disqueDeLaPage({ ...PERSONNE, titre: "a@b.fr", contact: null }),
    ).toEqual({ picto: "personne" });
    expect(disqueDeLaPage({ ...PERSONNE, genre: "groupe" })).toEqual({
      picto: "groupe",
    });
    expect(disqueDeLaPage({ ...PERSONNE, genre: "fil" })).toEqual({
      picto: "fil",
    });
  });

  it("la boîte : « Reçu sur contact@exemple.fr » ; la messagerie se nomme seule", () => {
    expect(provenanceDeLaPage("contact@exemple.fr", "email")).toBe(
      "Reçu sur contact@exemple.fr",
    );
    expect(provenanceDeLaPage("WhatsApp", "whatsapp")).toBe("WhatsApp");
  });

  it("défilée, la page garde la boîte et la nature sur une ligne", () => {
    expect(ligneReduite("contact@exemple.fr", "email", "professional")).toBe(
      "Reçu sur contact@exemple.fr · Professionnel",
    );
    expect(ligneReduite("WhatsApp", "whatsapp", "automatic")).toBe(
      "WhatsApp · Message automatique",
    );
    expect(ligneReduite("contact@exemple.fr", "email", null)).toBe(
      "Reçu sur contact@exemple.fr",
    );
  });

  it("un mot de Relvo : sa phrase, à défaut son intitulé — rien tant qu'il n'a rien lu", () => {
    expect(
      motDeRelvo({ title: "Devis de l'enseigne", summary: "Il attend." }),
    ).toBe("Il attend.");
    expect(motDeRelvo({ title: "Devis de l'enseigne", summary: " " })).toBe(
      "Devis de l'enseigne",
    );
    expect(motDeRelvo(null)).toBeNull();
  });

  it("l'en-tête n'a ni ciel ni rang, et la page défilée en garde une bande", () => {
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page).not.toContain("RelvoHeader");
    expect(page).not.toMatch(/À classer|À traiter|fiche\.rang/);
    expect(page).toContain("<EnteteDeConversation");
    expect(page).toContain("<EnteteReduit");
    // le même écran que la fiche d'un sujet
    expect(page).toContain("<FicheDefilante");

    const entete = lire("src/components/conversations/page-entete.tsx");
    // les règles viennent du module pur
    expect(entete).toContain("sousTitreDeLaPage(qui)");
    expect(entete).toContain("provenanceDeLaPage(boite, canal)");
    expect(entete).toContain("ligneReduite(boite, canal, nature)");
    // le mot de Relvo, signé
    expect(entete).toMatch(/>\s*Relvo\s*<\/p>/);
  });

  it("dans le fil, un e-mail est une carte en verre qui dit son objet, et se replie en une ligne", () => {
    const email = lire("src/components/conversations/email-message.tsx");
    expect(email).toMatch(/<article className="verre /);
    expect(email).toContain("{data.objet}");
    expect(email).toContain("{data.aQui}");
    const fil = lire("src/components/conversations/conversation-thread.tsx");
    // l'objet ne se dit qu'avec une personne : un fil à plusieurs n'en a qu'un
    expect(fil).toContain('objet: genre === "personne" ? m.objet : null');
    // l'étiquette du sujet porte sa couleur, et le trait la suit
    expect(fil).toContain("borderLeftColor: couleurDuSujet(sujet)");
    expect(fil).toContain("borderLeftColor: couleurDuSujet(suite.sujet)");
  });
});

describe("les trois onglets (M42.2)", () => {
  it("Fil · Tâches · Sujets : les mots s'accordent, le fil ne se compte pas", () => {
    expect(ongletsDeConversation({ taches: 2, sujets: 1 })).toEqual([
      { cle: "fil", mot: "Fil" },
      { cle: "taches", mot: "Tâches", compte: 2 },
      { cle: "sujets", mot: "Sujet", compte: 1 },
    ]);
    // zéro se dit, au singulier
    expect(
      ongletsDeConversation({ taches: 0, sujets: 0 }).map((o) =>
        `${o.mot} ${o.compte ?? ""}`.trim(),
      ),
    ).toEqual(["Fil", "Tâche 0", "Sujet 0"]);
  });

  it("l'onglet Tâches dit combien, dont combien de faites", () => {
    expect(compteDesTaches(2, 1)).toBe("2 tâches, dont 1 faite");
    expect(compteDesTaches(7, 5)).toBe("7 tâches, dont 5 faites");
    expect(compteDesTaches(3, 0)).toBe("3 tâches");
    expect(compteDesTaches(1, 0)).toBe("1 tâche");
    expect(compteDesTaches(1, 1)).toBe("1 tâche, faite");
    expect(compteDesTaches(2, 2)).toBe("2 tâches, toutes faites");
  });

  it("ses tâches sont la ligne de toutes les pages, sous leur compte et l'interrupteur", () => {
    const onglets = lire(
      "src/components/conversations/onglets-conversation.tsx",
    );
    expect(onglets).toContain("compteDesTaches(taches.length, faites)");
    expect(onglets).toContain("Masquer les faites");
    expect(onglets).toContain(
      "<TaskItem key={t.id} task={t} flat dansSaConversation />",
    );
    // vide, elle le dit dans la carte commune
    expect(onglets).toContain('titre="Aucune tâche."');
    expect(onglets).toContain('titre="Tout est fait."');
  });
});

describe("la tâche dans le fil (M42.3)", () => {
  const decision = (reponse: string | null, id = "d1") => ({
    id,
    question: "Quelle finition ?",
    precision: null,
    options: ["Mate", "Brillante"],
    reponse,
  });
  const midi = new Date("2026-12-18T11:00:00.000Z");

  it("dit sa date en un mot", () => {
    expect(motDeLaTache({ startDate: null }, false, midi)).toBe("à faire");
    expect(motDeLaTache({ startDate: "2026-12-18" }, false, midi)).toBe(
      "aujourd'hui",
    );
    expect(motDeLaTache({ startDate: "2026-12-19" }, false, midi)).toBe(
      "demain",
    );
    expect(motDeLaTache({ startDate: "2026-12-24" }, false, midi)).toBe(
      "24 déc.",
    );
    expect(
      motDeLaTache({ startDate: "2026-12-10", overdue: true }, false, midi),
    ).toBe("en retard");
    // faite, elle ne dit plus que cela
    expect(
      motDeLaTache({ startDate: "2026-12-10", overdue: true }, true, midi),
    ).toBe("faite");
  });

  it("compte les décisions qu'il reste à prendre", () => {
    expect(decisionsAPrendre([decision(null)])).toBe("1 décision à prendre");
    expect(decisionsAPrendre([decision(null), decision(null, "d2")])).toBe(
      "2 décisions à prendre",
    );
    expect(decisionsAPrendre([decision("Mate"), decision(null, "d2")])).toBe(
      "1 décision à prendre",
    );
    expect(decisionsAPrendre([decision("Mate")])).toBeNull();
    expect(decisionsAPrendre([])).toBeNull();
  });

  it("« Rédiger la réponse » reste éteint tant qu'une décision manque", () => {
    const pied = (
      reponse: Parameters<typeof piedDeLaTache>[0]["reponse"],
      decisions = [decision("Mate")],
      plus: { faite?: boolean; changee?: boolean } = {},
    ) =>
      piedDeLaTache({
        faite: false,
        changee: false,
        reponse,
        decisions,
        ...plus,
      });
    // elle ne se répond pas ici, ou elle est faite : pas de bouton
    expect(pied("aucune")).toBe("rien");
    expect(pied("a-rediger", [], { faite: true })).toBe("rien");
    // une question ouverte : Relvo ne rédige pas
    expect(pied("a-rediger", [decision(null)])).toBe("attend");
    expect(pied("a-rediger", [decision("Mate"), decision(null, "d2")])).toBe(
      "attend",
    );
    // tout est décidé, ou rien n'était à décider
    expect(pied("a-rediger")).toBe("rediger");
    expect(pied("a-rediger", [])).toBe("rediger");
    expect(pied("en-redaction")).toBe("redige");
    // la réponse préparée attend dans la zone de réponse…
    expect(pied("preparee")).toBe("preparee");
    // …sauf si une décision a changé depuis : elle se refait
    expect(pied("preparee", [decision("Brillante")], { changee: true })).toBe(
      "rediger",
    );
  });

  it("est un seul composant, toujours violet, qui ne porte jamais la réponse", () => {
    const tache = lire("src/components/conversations/tache-du-fil.tsx");
    expect(tache).toContain("border-relvo-filet bg-relvo-voile");
    expect(tache).toContain("Rédiger la réponse");
    expect(tache).toContain("La réponse préparée est dans la zone de réponse.");
    expect(tache).toContain("Décision prise");
    expect(tache).toContain("Changer");
    expect(tache).toContain("Autre…");
    // on dit « réponse préparée », jamais « brouillon »
    expect(tache.replaceAll("P-Brouillon", "")).not.toMatch(/brouillon/i);
    // le fil ne pose rien d'autre sous une tâche
    const fil = lire("src/components/conversations/conversation-thread.tsx");
    expect(fil.match(/<TacheDuFil/g)).toHaveLength(1);
    expect(fil).not.toMatch(/\bsous\b=|trailing/);
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page).not.toMatch(/DecisionSheet|DecisionRecord/);
  });
});

describe("la zone de réponse (M42.4)", () => {
  const rien = () => {};
  const zone = (preparee: Parameters<typeof ZoneDeReponse>[0]["preparee"]) =>
    renderToStaticMarkup(
      createElement(ZoneDeReponse, {
        placeholder: "Votre réponse",
        onSend: rien,
        preparee,
      }),
    );

  it("vide, le bouton d'envoi est gris : il dit qu'il n'y a rien à envoyer", () => {
    const html = zone(null);
    expect(html).toContain('placeholder="Votre réponse"');
    expect(html).toMatch(/aria-label="Envoyer"[^>]*bg-encre\/12/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Envoyer"/);
    expect(html).not.toContain("Réponse préparée");
  });

  it("la réponse préparée se pose dans le champ, cerné de violet, et se dit", () => {
    const html = zone({
      loading: false,
      text: "Bonjour Hugo, je retiens la finition mate.",
      sources: ["Instructions du dossier Enseigne"],
      onRegenerate: rien,
      onClear: rien,
    });
    expect(html).toContain("Réponse préparée");
    expect(html).toContain("Bonjour Hugo, je retiens la finition mate.");
    expect(html).toContain("shadow-[inset_0_0_0_2px_var(--relvo)]");
    expect(html).toContain("Basé sur : Instructions du dossier Enseigne");
    // on peut en demander une autre, ou l'effacer
    expect(html).toContain('aria-label="Préparer une autre réponse"');
    expect(html).toContain('aria-label="Effacer la réponse préparée"');
    // elle ne part jamais seule : le bouton s'allume, il n'envoie rien de lui-même
    expect(html).toMatch(/aria-label="Envoyer"[^>]*bg-relvo\b/);
  });

  it("pendant que Relvo rédige, le champ attend et rien ne s'envoie", () => {
    const html = zone({ loading: true, text: null });
    expect(html).toContain("Relvo rédige votre réponse…");
    expect(html).not.toContain("<textarea");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Envoyer"/);
  });

  it("on dit « réponse préparée », jamais « brouillon », et jamais dans le fil", () => {
    const source = lire("src/components/conversations/zone-de-reponse.tsx");
    expect(source.replaceAll("P-Brouillon", "")).not.toMatch(/brouillon/i);
    // pas de bouton sans effet : le trombone revient avec l'envoi de pièces
    expect(source).not.toContain("<Paperclip");
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page.match(/<ZoneDeReponse/g)).toHaveLength(1);
    expect(page).not.toContain("RecipientComposer");
    expect(page).toContain('isEmail ? "Votre réponse" : "Message"');
    const fil = lire("src/components/conversations/conversation-thread.tsx");
    expect(fil).not.toMatch(/preparee|ReponsePreparee|ZoneDeReponse/);
  });
});

describe("la zone de réponse d'un e-mail (M42.5)", () => {
  const julie = { nom: "Julie Lefèvre", adresse: "julie@lefevre.fr" };
  const paul = { nom: "Paul Lefèvre", adresse: "paul@lefevre.fr" };
  const dernier = { adresse: "paul@lefevre.fr", nom: "Paul Lefèvre" };

  it("les boîtes qui écrivent : les boîtes e-mail reliées, celle de la conversation en tête", () => {
    const canal = (id: string, plus: object = {}) => ({
      id,
      email: true,
      reliee: true,
      nom: `${id}@tasty.fr`,
      adresse: `${id}@tasty.fr`,
      ...plus,
    });
    expect(
      boitesQuiEcrivent(
        [
          canal("rh"),
          canal("whatsapp", { email: false }),
          canal("contact"),
          canal("ancienne", { reliee: false }),
        ],
        "contact",
      ),
    ).toEqual([
      { id: "contact", nom: "contact@tasty.fr", adresse: "contact@tasty.fr" },
      { id: "rh", nom: "rh@tasty.fr", adresse: "rh@tasty.fr" },
    ]);
    // celle de la conversation reste proposée, même si elle n'est plus reliée
    expect(
      boitesQuiEcrivent([canal("ancienne", { reliee: false })], "ancienne"),
    ).toHaveLength(1);
  });

  it("dans un fil à plusieurs, on répond à tous ou à celui qui vient d'écrire", () => {
    expect(choixDeDestinataires("fil", dernier)).toEqual([
      { cle: "tous", mot: "Répondre à tous" },
      { cle: "expediteur", mot: "À Paul seulement" },
    ]);
    // pas de choix avec une personne, ni tant que personne d'autre n'a écrit
    expect(choixDeDestinataires("personne", dernier)).toEqual([]);
    expect(choixDeDestinataires("fil", null)).toEqual([]);

    const tous = [julie, paul];
    expect(destinatairesDeLaReponse({ tous, dernier, aQui: "tous" })).toEqual(
      tous,
    );
    expect(
      destinatairesDeLaReponse({ tous, dernier, aQui: "expediteur" }),
    ).toEqual([paul]);
    // sans dernier expéditeur, « un seul » ne désigne personne : à tous
    expect(
      destinatairesDeLaReponse({ tous, dernier: null, aQui: "expediteur" }),
    ).toEqual(tous);
  });

  it("la ligne dit « De … · À … », et l'objet seulement s'il n'est pas celui qu'on attend", () => {
    const devis = { cle: "devis d'enseigne", libelle: "Devis d'enseigne" };
    const facture = { cle: "facture", libelle: "Facture de novembre" };
    const de = "contact@exemple.fr";
    expect(
      ligneDeReponse({
        de,
        a: [julie, paul],
        objet: null,
        objetAttendu: null,
      }),
    ).toEqual({
      de: "contact@exemple.fr",
      a: "Julie Lefèvre, Paul Lefèvre",
      objet: null,
      aLire: "De contact@exemple.fr, à Julie Lefèvre, Paul Lefèvre. Changer",
    });
    // l'objet attendu ne se dit pas
    expect(
      ligneDeReponse({ de, a: [julie], objet: devis, objetAttendu: devis.cle })
        .objet,
    ).toBeNull();
    // un autre objet, ou un nouveau, se dit
    const autre = ligneDeReponse({
      de,
      a: [julie],
      objet: facture,
      objetAttendu: devis.cle,
    });
    expect(autre.objet).toBe("Re: Facture de novembre");
    expect(autre.aLire).toBe(
      "De contact@exemple.fr, à Julie Lefèvre, Re: Facture de novembre. Changer",
    );
    expect(
      ligneDeReponse({
        de,
        a: [julie],
        objet: "nouveau",
        objetAttendu: devis.cle,
      }).objet,
    ).toBe("Nouvel objet");
  });

  it("la ligne se touche, et le segment est un choix entre deux", () => {
    const rien = () => {};
    const ligne = renderToStaticMarkup(
      createElement(LigneDeA, {
        ligne: ligneDeReponse({
          de: "contact@exemple.fr",
          a: [julie],
          objet: null,
          objetAttendu: null,
        }),
        onChanger: rien,
      }),
    );
    expect(ligne).toMatch(
      /<button[^>]*aria-label="De contact@exemple.fr, à Julie Lefèvre. Changer"/,
    );
    expect(ligne).toContain("contact@exemple.fr");
    const segment = renderToStaticMarkup(
      createElement(SegmentDeDestinataires, {
        choix: choixDeDestinataires("fil", dernier),
        valeur: "tous",
        onChange: rien,
      }),
    );
    expect(segment).toContain('role="radiogroup"');
    expect(segment.match(/role="radio"/g)).toHaveLength(2);
    expect(segment).toMatch(/aria-checked="true"[^>]*>Répondre à tous</);
    expect(segment).toMatch(/aria-checked="false"[^>]*>À Paul seulement</);
  });

  it("dans un fil à plusieurs, chaque e-mail dit à qui il est parti", () => {
    const message = (id: string) =>
      ({ id, aQui: null }) as unknown as Parameters<
        typeof avecDestinataires
      >[0][number];
    const participants = ["julie@lefevre.fr", "paul@lefevre.fr"];
    const nomDe = (a: string) =>
      a === "julie@lefevre.fr" ? "Julie Lefèvre" : "Paul Lefèvre";
    const moi = "contact@tasty.fr";
    const dit = avecDestinataires(
      ["a", "b", "c", "d", "e"].map(message),
      [
        // Julie écrit à moi et à Paul
        {
          direction: "incoming",
          senderRaw: "julie@lefevre.fr",
          recipients: [moi, "paul@lefevre.fr"],
        },
        // Paul n'écrit qu'à moi
        {
          direction: "incoming",
          senderRaw: "paul@lefevre.fr",
          recipients: [moi],
        },
        // je réponds à tous, puis à Paul seul
        { direction: "outgoing", senderRaw: moi, recipients: participants },
        {
          direction: "outgoing",
          senderRaw: moi,
          recipients: ["Paul@Lefevre.fr"],
        },
        // destinataires non gardés : on ne devine pas
        {
          direction: "incoming",
          senderRaw: "julie@lefevre.fr",
          recipients: [],
        },
      ],
      participants,
      nomDe,
    ).map((m) => m.aQui);
    expect(dit).toEqual([
      "à vous et à Paul Lefèvre",
      "à vous seulement",
      "à tous",
      "à Paul Lefèvre seulement",
      null,
    ]);
    // avec une seule personne, rien à dire
    expect(
      avecDestinataires(
        [message("a")],
        [
          {
            direction: "incoming",
            senderRaw: "julie@lefevre.fr",
            recipients: [moi],
          },
        ],
        ["julie@lefevre.fr"],
        nomDe,
      )[0]!.aQui,
    ).toBeNull();
  });

  it("la page ne demande plus de dire qu'on répond : la zone est là, la feuille porte les choix", () => {
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page).toContain("<LigneDeA");
    expect(page).toContain("<SegmentDeDestinataires");
    expect(page).toContain("<FeuilleDeReponse");
    expect(page).not.toContain("Dans quel objet ?");
    expect(page).not.toMatch(/setRepondre|OBJETS_VISIBLES/);
    // la boîte choisie est celle qui envoie
    expect(page).toContain("channelId: boite,");
    const feuille = lire("src/components/conversations/de-a.tsx");
    expect(feuille).toContain("Nouvel objet");
    expect(feuille).toContain("La boîte qui écrit");
    // pas de mise au point d'office dans une feuille du bas
    expect(feuille).not.toMatch(/autoFocus/);
  });
});

describe("un groupe de messagerie (M42.6)", () => {
  const fil = lire("src/components/conversations/conversation-thread.tsx");

  it("ce qu'on reçoit est en verre, ce qu'on écrit en violet plein", () => {
    expect(fil).toContain('"verre rounded-[18px_18px_18px_4px] text-encre"');
    expect(fil).toContain("rounded-[18px_18px_4px_18px] bg-relvo text-white");
    // plus la bulle partagée de l'ancien rendu, ni ses couleurs d'acteur
    expect(fil).not.toMatch(/MessageBubble|bg-actor-/);
  });

  it("dans un groupe la bulle nomme qui parle, une fois par suite ; à deux, jamais", () => {
    expect(fil).toContain('nomme={genre === "groupe" && !suit}');
  });

  it("le fil a la même mise en page pour un e-mail et pour une messagerie", () => {
    expect(fil).toContain('<div className="flex flex-col px-4 pt-2.5 pb-3">');
    expect(fil).not.toMatch(/px-\[18px\]|ml-\[18px\]/);
  });

  it("il n'a pas de ligne « De … · À … », et son champ dit « Message »", () => {
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page).toMatch(/\{isEmail \? \(\s*<>\s*<LigneDeA/);
    expect(page).toContain('isEmail ? "Votre réponse" : "Message"');
  });
});

describe("l'onglet Sujets (M42.7)", () => {
  it("un sujet dit combien de messages de la conversation il tient", () => {
    expect(messagesDansLeSujet(2)).toBe("2 messages de cette conversation");
    expect(messagesDansLeSujet(1)).toBe("1 message de cette conversation");
    expect(messagesDansLeSujet(0)).toBe("Aucun message de cette conversation");
  });

  it("sous la liste, une phrase dit ce qu'il reste à ranger", () => {
    expect(noteDesSujets({ sujets: 1, sansSujet: 0 })).toBe(
      "Tous les messages de cette conversation sont rangés dans un sujet.",
    );
    expect(noteDesSujets({ sujets: 1, sansSujet: 3 })).toBe(
      "3 messages de cette conversation ne sont dans aucun sujet.",
    );
    expect(noteDesSujets({ sujets: 0, sansSujet: 1 })).toBe(
      "1 message de cette conversation n'est dans aucun sujet.",
    );
    // ni sujet ni message : rien à dire
    expect(noteDesSujets({ sujets: 0, sansSujet: 0 })).toBeNull();
  });

  it("la barre du choix compte les messages cochés", () => {
    expect(messagesCoches(0)).toBe("Aucun message coché");
    expect(messagesCoches(1)).toBe("1 message coché");
    expect(messagesCoches(2)).toBe("2 messages cochés");
  });

  it("l'ajout est en première ligne, un sujet est la ligne de toutes les pages, un balayage délie", () => {
    const onglets = lire(
      "src/components/conversations/onglets-conversation.tsx",
    );
    expect(onglets).toContain("<LigneAjouter");
    expect(onglets).toContain("Ajouter à un sujet");
    expect(onglets.match(/<SubjectRow/g)).toHaveLength(2);
    expect(onglets).toContain("precision={precision}");
    // un seul sens, sur un ton neutre : délier n'efface rien
    expect(onglets).toContain('label: "Délier"');
    expect(onglets).toContain('tone: "neutre"');
    expect(onglets).not.toMatch(/<SwipeRow[^>]*\bright=/);
    // rien à délier d'un sujet qui ne tient aucun message d'ici
    expect(onglets).toContain("if (s.messages === 0) {");
    // une conversation ignorée ne range rien
    expect(onglets).toMatch(/\{ignoree \? null : \(\s*<LigneAjouter/);
  });

  it("« Ajouter à un sujet » fait cocher les messages, dans le fil", () => {
    const fil = lire("src/components/conversations/conversation-thread.tsx");
    expect(fil).toContain("Cochez les messages à ranger dans un sujet.");
    expect(fil).toContain('role="checkbox"');
    // rien ne s'ouvre ni ne se suit pendant qu'on coche
    expect(fil).toContain(
      '<div className="pointer-events-none flex flex-col">',
    );
    // un message déjà rangé dit où : le cocher l'en sortirait
    expect(fil).toContain("Dans « {m.subject.title} »");
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page).toContain("messagesCoches(selection.size)");
    expect(page).toContain("Choisir le sujet");
    expect(page).toContain("Annuler");
    // la zone de réponse s'efface pendant qu'on coche
    expect(page).toContain(
      'const composerLa = !ignoree && selection === null && onglet === "fil";',
    );
  });
});

describe("la conversation ignorée (M42.8)", () => {
  const carte = (
    ignore: Parameters<typeof CarteIgnoree>[0]["ignore"],
    canal = "email",
  ) =>
    renderToStaticMarkup(
      createElement(CarteIgnoree, { ignore, canal, onReactiver: () => {} }),
    );

  it("elle dit qui l'a ignorée", () => {
    expect(motDeLIgnoree(true)).toBe("Ignorée par Relvo");
    expect(motDeLIgnoree(false)).toBe("Ignorée par vous");
  });

  it("sa carte dit par qui, ce que cela veut dire, sa nature, et permet de la réactiver", () => {
    const html = carte({
      byRelvo: true,
      nature: "advertising",
      note: null,
      unimported: null,
    });
    expect(html).toContain("Ignorée par Relvo");
    expect(html).toContain("Elle ne reçoit plus rien, et on n’y répond pas.");
    expect(html).toContain("Publicité");
    expect(html).toMatch(/<button[^>]*>Réactiver<\/button>/);
  });

  it("elle dit pourquoi quand Relvo l'a dit, et ce qu'elle n'importe plus", () => {
    const html = carte({
      byRelvo: true,
      nature: "automatic",
      note: "Des relevés envoyés par une machine.",
      unimported: { count: 3, since: "3 nov." },
    });
    expect(html).toContain("Des relevés envoyés par une machine.");
    expect(html).toContain(
      "3 messages n&#x27;ont pas été importés depuis le 3 nov.",
    );
    // ignorée d'un geste, sans avis de Relvo : pas de puce
    const sans = carte(
      { byRelvo: false, nature: null, note: null, unimported: null },
      "whatsapp",
    );
    expect(sans).toContain("Ignorée par vous");
    expect(sans).not.toContain("rounded-full bg-relvo-pale");
  });

  it("elle est en tête du fil, sans zone de réponse, et l'en-tête ne redit rien", () => {
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page).toMatch(
      /\{ignoree \? \(\s*<div className="px-4 pt-3\.5">\s*<CarteIgnoree/,
    );
    // réactiver est le geste de la liste et du menu, écrit une fois
    expect(page).toContain("onReactiver={sourdine.reactiver}");
    expect(page).toContain(
      'const composerLa = !ignoree && selection === null && onglet === "fil";',
    );
    // ni nature ni mot de Relvo dans l'en-tête : la carte les porte
    expect(page).toContain("const nature = ignoree ? null : fiche.nature;");
    expect(page).toContain(
      "mot={ignoree ? null : motDeRelvo(fiche.actualite)}",
    );
    expect(page).not.toContain("AvisBadges");
  });
});

describe("le menu de la page (M42.9)", () => {
  it("avec une personne : sa fiche, ranger, faire taire", () => {
    const gestes = gestesDuMenu({
      genre: "personne",
      connu: true,
      ignoree: false,
    });
    expect(gestes).toEqual(["contact", "ajouter", "ignorer"]);
    expect(gestes.map((g) => MOT_DU_GESTE[g])).toEqual([
      "Voir la fiche du contact",
      "Ajouter à un sujet",
      "Ignorer la conversation",
    ]);
  });

  it("sans fiche, le menu propose de l'enregistrer", () => {
    expect(
      gestesDuMenu({ genre: "personne", connu: false, ignoree: false })[0],
    ).toBe("enregistrer");
  });

  it("un groupe montre ses participants ; un fil d'e-mails les nomme déjà dans son en-tête", () => {
    expect(
      gestesDuMenu({ genre: "groupe", connu: false, ignoree: false }),
    ).toEqual(["participants", "ajouter", "ignorer"]);
    expect(
      gestesDuMenu({ genre: "fil", connu: false, ignoree: false }),
    ).toEqual(["ajouter", "ignorer"]);
  });

  it("ignorée, elle ne se range pas : elle se réactive", () => {
    expect(
      gestesDuMenu({ genre: "personne", connu: true, ignoree: true }),
    ).toEqual(["contact", "reactiver"]);
  });

  it("la feuille est celle de la fiche d'un sujet, et ignorer est le geste de la liste", () => {
    const menu = lire("src/components/conversations/page-menu.tsx");
    expect(menu).toContain('aria-label="Autres actions"');
    expect(menu).toContain("<FeuilleDeMenu");
    expect(menu).toContain("mot: MOT_DU_GESTE[geste]");

    const page = lire("src/components/conversations/conversation-detail.tsx");
    // le même bandeau, le même « Annuler » : rien n'est récrit ici
    expect(page).toContain("useSourdine(conversationId, title, {");
    expect(page).not.toContain("ignoreConversationAction");
    expect(page).not.toContain("reactivateConversationAction");
    // la confirmation nomme les sujets en cours qui s'en nourrissent
    expect(page).toContain(
      'coutDIgnorer(fiche.sujets.filter((s) => s.status === "open"))',
    );
    expect(page).toContain('question="Ignorer cette conversation ?"');
    // l'en-tête et sa réduction portent chacun le menu
    expect(page.match(/action=\{menu\(\)\}/g)).toHaveLength(2);
  });
});
