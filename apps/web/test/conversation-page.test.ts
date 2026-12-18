import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  type QuiDeLaPage,
  MOT_DU_GESTE,
  compteDesTaches,
  disqueDeLaPage,
  gestesDuMenu,
  ligneReduite,
  motDeRelvo,
  ongletsDeConversation,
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

  it("la boîte : « Reçu sur contact@ » ; la messagerie se nomme seule", () => {
    expect(provenanceDeLaPage("contact@", "email")).toBe("Reçu sur contact@");
    expect(provenanceDeLaPage("WhatsApp", "whatsapp")).toBe("WhatsApp");
  });

  it("défilée, la page garde la boîte et la nature sur une ligne", () => {
    expect(ligneReduite("contact@", "email", "professional")).toBe(
      "Reçu sur contact@ · Professionnel",
    );
    expect(ligneReduite("WhatsApp", "whatsapp", "automatic")).toBe(
      "WhatsApp · Message automatique",
    );
    expect(ligneReduite("contact@", "email", null)).toBe("Reçu sur contact@");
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
