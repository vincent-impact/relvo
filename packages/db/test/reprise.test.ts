import { describe, expect, it } from "vitest";
import {
  type ConversationAReprendre,
  type MessageAReprendre,
  cleDePersonne,
  cleDuFil,
  planifierReprise,
} from "../src/index";

// M30.7 — LA REPRISE DE L'EXISTANT, calculée sans rien écrire. Ce que ce
// fichier tient : les conversations d'une même adresse se regroupent, celles
// d'un même fil aussi ; la conversation regroupée n'est ignorée que si toutes
// l'étaient et prend la nature de la plus récente ; elle reçoit pour actualité
// le sujet ouvert le plus récent ; les tâches suivent leur message ; rien
// n'est perdu.

const MOI = "vincent@mams.fr";
const MAGASIN = "narbonne@mams.fr";
const KARIM = "karim@sogood.fr";
const LEA = "lea@transports-dumas.fr";
const BOITE = "boite-1";
const BOITE_2 = "boite-2";

const jour = (j: number, h = 9) => new Date(Date.UTC(2026, 10, j, h));

function conv(
  id: string,
  c: Partial<ConversationAReprendre> & { participants: string[] },
): ConversationAReprendre {
  return {
    id,
    channelId: BOITE,
    title: c.objet ?? "(sans objet)",
    interlocuteur: c.participants[0] ?? null,
    objet: null,
    thread: null,
    ignoree: false,
    nature: null,
    contactId: null,
    dernierAt: jour(1),
    ...c,
  };
}

function msg(
  id: string,
  conversationId: string,
  m: Partial<MessageAReprendre> & { at: Date },
): MessageAReprendre {
  return {
    id,
    conversationId,
    channelId: BOITE,
    thread: null,
    recu: true,
    sujetId: null,
    taches: 0,
    ...m,
  };
}

describe("la reprise de l'existant", () => {
  it("regroupe les conversations d'une même adresse, tous objets confondus", () => {
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        conv("c1", { participants: [KARIM], objet: "rib à jour" }),
        conv("c2", { participants: [KARIM], objet: "palette bloquée" }),
        conv("c3", { participants: [LEA], objet: "facture" }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2), taches: 1 }),
        msg("m2", "c2", { at: jour(3) }),
        msg("m3", "c2", { at: jour(4), recu: false }),
        msg("m4", "c3", { at: jour(5) }),
      ],
      sujetsOuverts: [],
    });
    expect(plan.agregats).toMatchObject({
      avant: 3,
      apres: 2,
      avecUnePersonne: 2,
      fils: 0,
      messages: 4,
      regroupees: 1,
      plusGrosRegroupement: 2,
      eclatees: 0,
      taches: 1,
    });
    const karim = plan.conversations.find(
      (c) => c.key === cleDePersonne(KARIM),
    )!;
    expect(karim).toMatchObject({
      genre: "personne",
      messages: ["m1", "m2", "m3"],
      anciennes: ["c1", "c2"],
      participants: [KARIM],
      taches: 1,
    });
    expect(plan.parMessage.get("m4")).toBe(cleDePersonne(LEA));
  });

  it("toutes les boîtes sont « vous » : l'autre boîte n'est pas un tiers, et la conversation porte la boîte du dernier reçu", () => {
    const plan = planifierReprise({
      vous: [MOI, MAGASIN],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        // Vue de la première boîte, l'autre boîte figurait parmi les destinataires.
        conv("c1", { participants: [KARIM, MAGASIN], objet: "livraison" }),
        conv("c2", {
          participants: [KARIM],
          objet: "autre chose",
          channelId: BOITE_2,
        }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2) }),
        msg("m2", "c2", { at: jour(3), channelId: BOITE_2 }),
        msg("m3", "c1", { at: jour(4), recu: false }),
      ],
      sujetsOuverts: [],
    });
    expect(plan.conversations).toHaveLength(1);
    expect(plan.conversations[0]).toMatchObject({
      key: cleDePersonne(KARIM),
      channelId: BOITE_2,
      boites: [BOITE, BOITE_2],
    });
    expect(plan.agregats.traversentLesBoites).toBe(1);
  });

  it("un fil étalé sur plusieurs conversations se retrouve, et la réponse à un seul y reste", () => {
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        conv("c1", { participants: [KARIM, LEA], objet: "devis cuisine" }),
        // Le même fil, quand un destinataire s'est ajouté…
        conv("c2", {
          participants: [KARIM, LEA, "compta@sogood.fr"],
          objet: "devis cuisine",
        }),
        // … et quand Léa n'a répondu qu'au dirigeant.
        conv("c3", { participants: [LEA], objet: "devis cuisine" }),
        // Léa, sur autre chose.
        conv("c4", { participants: [LEA], objet: "facture" }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2), thread: "t-devis" }),
        msg("m2", "c2", { at: jour(3), thread: "t-devis" }),
        msg("m3", "c3", { at: jour(4), thread: "t-devis" }),
        msg("m4", "c4", { at: jour(5), thread: "t-facture" }),
      ],
      sujetsOuverts: [],
    });
    const fil = plan.conversations.find(
      (c) => c.key === cleDuFil(BOITE, "t-devis"),
    )!;
    expect(fil).toMatchObject({
      genre: "fil",
      title: "devis cuisine",
      messages: ["m1", "m2", "m3"],
      anciennes: ["c1", "c2", "c3"],
      participants: ["compta@sogood.fr", KARIM, LEA].sort(),
    });
    expect(plan.parMessage.get("m4")).toBe(cleDePersonne(LEA));
    expect(plan.agregats).toMatchObject({
      avant: 4,
      apres: 2,
      fils: 1,
      messagesAPlusieurs: 2,
      messagesAPlusieursSansFil: 0,
      reponsesResteesDansLeFil: 1,
    });
  });

  it("un échange à deux qui devient un fil : la conversation d'avant éclate, les premiers messages restent chez la personne", () => {
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        conv("c1", { participants: [KARIM], objet: "travaux" }),
        conv("c2", { participants: [KARIM, LEA], objet: "travaux" }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2), thread: "t-travaux" }),
        msg("m2", "c2", { at: jour(3), thread: "t-travaux" }),
        msg("m3", "c1", { at: jour(4), thread: "t-travaux" }),
      ],
      sujetsOuverts: [],
    });
    expect(plan.parMessage.get("m1")).toBe(cleDePersonne(KARIM));
    expect(plan.parMessage.get("m2")).toBe(cleDuFil(BOITE, "t-travaux"));
    expect(plan.parMessage.get("m3")).toBe(cleDuFil(BOITE, "t-travaux"));
    expect(plan.agregats.eclatees).toBe(1);
  });

  it("sans identifiant de fil, l'objet en tient lieu, et se compte", () => {
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        conv("c1", { participants: [KARIM, LEA], objet: "inventaire" }),
        conv("c2", { participants: [LEA], objet: "inventaire" }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2) }),
        msg("m2", "c2", { at: jour(3) }),
      ],
      sujetsOuverts: [],
    });
    expect(plan.conversations).toHaveLength(1);
    expect(plan.agregats).toMatchObject({
      fils: 1,
      filsParObjet: 1,
      messagesAPlusieurs: 1,
      messagesAPlusieursSansFil: 1,
      reponsesResteesDansLeFil: 1,
    });
  });

  it("sur une boîte dont le fournisseur ne donne pas de fil, ce qu'il envoie ne range pas", () => {
    const donnees = {
      vous: [MOI],
      conversations: [
        conv("c1", { participants: [KARIM, LEA], objet: "planning" }),
        conv("c2", { participants: [KARIM], objet: "planning" }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2), thread: "parent-0" }),
        msg("m2", "c1", { at: jour(3), thread: "parent-1" }),
        msg("m3", "c2", { at: jour(4), thread: "parent-2" }),
      ],
      sujetsOuverts: [],
    };
    // L'agrégateur : chaque réponse porte l'identifiant de son parent.
    const sans = planifierReprise({ ...donnees, boitesAvecFil: [] });
    expect(sans.conversations).toHaveLength(1);
    expect(sans.agregats).toMatchObject({
      fils: 1,
      filsParObjet: 1,
      messagesAPlusieursSansFil: 2,
      reponsesResteesDansLeFil: 1,
    });
    // S'y fier éclaterait le fil : c'est ce que la règle évite.
    const avec = planifierReprise({ ...donnees, boitesAvecFil: [BOITE] });
    expect(avec.conversations.length).toBeGreaterThan(1);
  });

  it("n'est ignorée que si toutes l'étaient — une conversation ignorée sans message compte aussi", () => {
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        // Karim : une publicité ignorée (plus aucun message), un vrai échange.
        conv("c1", {
          participants: [KARIM],
          objet: "promotions",
          ignoree: true,
          dernierAt: jour(2),
        }),
        conv("c2", { participants: [KARIM], objet: "commande" }),
        // Une lettre d'information : tout y est ignoré.
        conv("c3", {
          participants: ["news@enseigne.fr"],
          objet: "lettre de mars",
          ignoree: true,
          dernierAt: jour(3),
        }),
        conv("c4", {
          participants: ["news@enseigne.fr"],
          objet: "lettre d'avril",
          ignoree: true,
          dernierAt: jour(4),
        }),
      ],
      messages: [msg("m1", "c2", { at: jour(5) })],
      sujetsOuverts: [],
    });
    const karim = plan.conversations.find(
      (c) => c.key === cleDePersonne(KARIM),
    )!;
    const lettre = plan.conversations.find(
      (c) => c.key === cleDePersonne("news@enseigne.fr"),
    )!;
    expect(karim.ignoree).toBe(false);
    expect(lettre).toMatchObject({ ignoree: true, anciennes: ["c3", "c4"] });
    expect(plan.parConversationVide.get("c1")).toBe(cleDePersonne(KARIM));
    expect(plan.agregats).toMatchObject({
      ignoreesAvant: 3,
      ignoreesApres: 1,
      ignoreesRedevenuesActives: 1,
    });
  });

  it("prend la nature de la plus récente, et pour actualité le sujet ouvert le plus récent", () => {
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations: [
        conv("c1", {
          participants: [KARIM],
          objet: "anniversaire",
          nature: "personal",
          dernierAt: jour(2),
        }),
        conv("c2", {
          participants: [KARIM],
          objet: "retard de livraison",
          nature: "professional",
          dernierAt: jour(6),
        }),
        conv("c3", {
          participants: [KARIM],
          objet: "merci",
          dernierAt: jour(7),
        }),
      ],
      messages: [
        msg("m1", "c1", { at: jour(2) }),
        msg("m2", "c2", { at: jour(5), sujetId: "s-ferme" }),
        msg("m3", "c2", { at: jour(6), sujetId: "s-retard" }),
        msg("m4", "c2", { at: jour(4), sujetId: "s-palette" }),
        msg("m5", "c3", { at: jour(7) }),
      ],
      sujetsOuverts: [
        {
          id: "s-retard",
          title: "Retard de livraison de la sauce blanche",
          summary: "Sauces du Sud livre avec une semaine de retard.",
        },
        { id: "s-palette", title: "Palette bloquée à Narbonne", summary: null },
      ],
    });
    expect(plan.conversations).toHaveLength(1);
    expect(plan.conversations[0]).toMatchObject({
      nature: "professional",
      actualite: {
        title: "Retard de livraison de la sauce blanche",
        summary: "Sauces du Sud livre avec une semaine de retard.",
        subjectId: "s-retard",
        at: jour(6),
      },
    });
    expect(plan.agregats.actualites).toBe(1);
  });

  it("ne perd rien : chaque message et chaque conversation d'avant a sa place", () => {
    const conversations = [
      conv("c1", { participants: [KARIM], objet: "a" }),
      conv("c2", { participants: [KARIM, LEA], objet: "b" }),
      conv("c3", {
        participants: [],
        objet: "note à moi-même",
        interlocuteur: MOI,
      }),
      conv("c4", { participants: [LEA], objet: "vide", ignoree: true }),
    ];
    const messages = [
      msg("m1", "c1", { at: jour(2) }),
      msg("m2", "c2", { at: jour(3) }),
      msg("m3", "c3", { at: jour(4) }),
    ];
    const plan = planifierReprise({
      vous: [MOI],
      boitesAvecFil: [BOITE, BOITE_2],
      conversations,
      messages,
      sujetsOuverts: [],
    });
    expect([...plan.parMessage.keys()].sort()).toEqual(["m1", "m2", "m3"]);
    const reprises = new Set(plan.conversations.flatMap((c) => c.anciennes));
    expect([...reprises].sort()).toEqual(["c1", "c2", "c3", "c4"]);
    expect(plan.conversations.reduce((n, c) => n + c.messages.length, 0)).toBe(
      3,
    );
  });
});
