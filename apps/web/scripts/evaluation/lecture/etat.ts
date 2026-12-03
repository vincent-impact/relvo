// `@relvo/db/reprise` et non `@relvo/db` : l'index instancie le client de base
// (PITFALLS #73) ; la reprise est un module pur.
import {
  planifierReprise,
  type ConversationAReprendre,
  type MessageAReprendre,
} from "@relvo/db/reprise";
import { MESSAGERIE } from "../../../src/server/ia/config";
import type {
  GenreConversation,
  NatureLecture,
} from "../../../src/server/ia/lecture";
import type { Compte, Conv, Donnees, Msg } from "./donnees";

// L'ÉTAT DE DÉPART D'UNE PASSE (M31.1, M31.3) — ce que la lecture trouverait
// en base le jour où le compte bascule, au début de la fenêtre :
//
//   · les CONVERSATIONS E-MAIL du nouveau modèle sont celles que LA REPRISE
//     laisserait (`planifierReprise`, M30.7) : leur identité, leur état
//     (ignorée, nature), leur actualité de départ. Chaque e-mail de la fenêtre
//     est ensuite rangé par la fonction de la réception (`rangerEmail`) : le
//     banc n'a AUCUNE règle d'identité à lui — il mesure ce qui tournera ;
//   · une conversation WhatsApp en tête-à-tête ne change pas d'identité ;
//   · les sujets précédents, les sujets suivis et les tâches ouvertes se
//     lisent des messages d'avant la fenêtre ;
//   · les ÉVÉNEMENTS : un e-mail, ou une salve WhatsApp.
//
// Rien n'est lu ni écrit en base ici : le module est PUR, il part de ce que
// `./donnees` a chargé.

/** Deux messages WhatsApp séparés de plus que cela ne sont pas la même salve. */
export const ECART_DE_SALVE_MS = MESSAGERIE.attenteSalveMs;

const NATURE_DE: Record<string, NatureLecture> = {
  professional: "professionnel",
  personal: "personnel",
  advertising: "publicite",
  automatic: "automatique",
  unwanted: "indesirable",
};
export function natureDe(enBase: string | null): NatureLecture | null {
  return enBase ? (NATURE_DE[enBase] ?? null) : null;
}

export type Sujet = {
  id: string;
  compte: string;
  ref: string;
  titre: string;
  resume: string;
  etat: "open" | "validated";
  /** Né pendant la passe, par la lecture. */
  simule: boolean;
  adresses: Set<string>;
  contacts: Set<string>;
  objets: Set<string>;
  /** Les conversations (nouveau modèle) qui le portent. */
  cles: Set<string>;
  procheDe: string | null;
  critere: string | null;
  evenements: number;
  at: number;
};
export type Tache = {
  id: string;
  titre: string;
  date: string | null;
  sujet: string | null;
  /** La référence de ce sujet, posée au moment de montrer la tâche à la lecture. */
  sujetRef: string | null;
  at: number;
  /** L'actualité pendant laquelle elle est née : un sujet qui emporte cette actualité l'emporte. */
  actu: number;
  simule: boolean;
};
export type Actualite = {
  titre: string;
  resume: string;
  sujet: string | null;
  at: number;
  /** Depuis quand elle court ; à défaut, sa date. */
  depuis?: number;
  /** Écrite par la lecture, et non héritée d'un sujet au départ. */
  native?: boolean;
};
/** Une conversation du nouveau modèle. */
export type Fil = {
  cle: string;
  compte: string;
  canal: "email" | "whatsapp";
  genre: GenreConversation;
  adresses: string[];
  contacts: Set<string>;
  nom: string;
  objet: string | null;
  nature: NatureLecture | null;
  serie: number;
  ignoree: boolean;
  /** Les conversations d'aujourd'hui qu'elle regroupe. */
  convs: Set<string>;
  /**
   * Les FILS déjà vus dans cette conversation e-mail — l'identifiant de fil
   * du fournisseur, sinon l'objet normalisé : ce qui n'y est pas ouvre un
   * nouveau fil (`cleDuFilDe`).
   */
  filsVus: Set<string>;
  actualite: Actualite | null;
  actuId: number;
  /** Messages lus sans sujet depuis le début de l'actualité en cours. */
  actuMsgs: number;
  precedents: string[];
  suivis: Set<string>;
  taches: Tache[];
};
export type Evenement = {
  compte: string;
  cle: string;
  conv: string;
  at: number;
  messages: Msg[];
};

export type Etat = {
  fils: Map<string, Fil>;
  sujets: Map<string, Sujet>;
  /** Les événements de chaque compte, dans l'ordre du temps. */
  parCompte: Map<string, Evenement[]>;
  /**
   * MÊME FIL : « conversation|fil » → le dernier sujet où les messages de ce
   * fil sont allés (`cleDuFilDe`). C'est le fait que le code donne à la
   * lecture quand un e-mail répond dans un fil déjà rangé.
   */
  sujetDuFil: Map<string, string>;
  /** Messages en tête-à-tête gardés dans un fil à plusieurs. */
  aPart: Set<string>;
  /** Combien de conversations d'aujourd'hui portent un message de la fenêtre. */
  conversationsAvant: Map<string, "email" | "whatsapp">;
};

/** Les participants d'une conversation qui ne sont pas « vous » : toutes les boîtes du compte le sont. */
export function autresDe(c: Conv, vous: ReadonlySet<string>): string[] {
  return [
    ...new Set(
      c.participants
        .map((p) => p.trim().toLowerCase())
        .filter((p) => p && !vous.has(p)),
    ),
  ].sort();
}

/**
 * Le FIL d'un e-mail à l'intérieur de sa conversation : l'identifiant de fil
 * du fournisseur quand il en donne un, sinon l'objet normalisé ; null pour un
 * e-mail sans l'un ni l'autre, et hors e-mail.
 */
export function cleDuFilDe(
  m: { thread: string | null },
  objet: string | null,
): string | null {
  if (m.thread) return `fil:${m.thread}`;
  return objet ? `objet:${objet}` : null;
}

/**
 * Où vaut le fait « même fil ». Un identifiant de fil vaut dans toute la
 * boîte : l'échange commencé avec une personne et devenu un fil à plusieurs
 * garde le sien, d'une conversation à l'autre. Un objet ne vaut que dans sa
 * conversation — deux « Facture » de gens différents ne sont pas le même fil.
 */
export function porteeDuFil(
  f: Pick<Fil, "cle" | "compte">,
  m: { canal: string },
  fil: string,
): string {
  return fil.startsWith("fil:")
    ? `${f.compte}|${m.canal}|${fil}`
    : `${f.cle}|${fil}`;
}

/**
 * La conversation d'aujourd'hui, telle que la reprise la lit. `ignoree` est
 * son état AU DÉBUT de la fenêtre : la base ne garde que celui d'aujourd'hui,
 * mais une conversation dont un message de la fenêtre a été importé n'était
 * pas ignorée quand il est arrivé — ignorer, c'est ne plus importer.
 */
function aReprendre(
  c: Conv,
  vivantes: ReadonlySet<string>,
): ConversationAReprendre {
  return {
    id: c.id,
    channelId: c.canal,
    title: c.titre,
    participants: c.participants,
    interlocuteur: c.interlocuteur,
    objet: c.objet,
    thread: c.thread,
    ignoree: c.etat === "ignored" && !vivantes.has(c.id),
    nature: c.nature,
    contactId: c.contact,
    dernierAt: new Date(c.dernier),
  };
}

/**
 * Les conversations e-mail d'un compte dans le nouveau modèle : celles que la
 * reprise laisserait au début de la fenêtre (`avant`), et la clé où la
 * réception rangerait chaque e-mail, ceux de la fenêtre compris (`tout`).
 *
 * Les deux plans rangent par la même fonction, dans le même ordre : la clé
 * d'un e-mail d'avant la fenêtre est la même dans l'un et dans l'autre.
 */
export function reprendreLeCompte(c: Compte, d: Donnees) {
  const debut = d.debut.getTime();
  const convs = d.conversations.filter(
    (x) => x.compte === c.id && x.type === "email_subject",
  );
  const sujetsOuverts = d.sujets
    .filter(
      (s) =>
        s.compte === c.id &&
        s.etat === "open" &&
        new Date(s.cree).getTime() < debut,
    )
    .map((s) => ({ id: s.id, title: s.titre, summary: s.resume }));
  const avant: MessageAReprendre[] = d.emailsAvant
    .filter((m) => m.compte === c.id)
    .map((m) => ({
      id: m.id,
      conversationId: m.conv,
      channelId: m.canal,
      thread: m.thread,
      at: new Date(m.at),
      recu: m.recu,
      sujetId: m.sujet,
      taches: 0,
    }));
  const fenetre: MessageAReprendre[] = d.messages
    .filter((m) => m.compte === c.id && m.type === "email_subject")
    .map((m) => ({
      id: m.id,
      conversationId: m.conv,
      channelId: m.canal,
      thread: m.thread,
      at: new Date(m.at),
      recu: m.sens === "incoming",
      // Le sujet que la production lui a donné ne compte pas : la passe le rejoue.
      sujetId: null,
      taches: 0,
    }));
  const vivantes = new Set(d.messages.map((m) => m.conv));
  const commun = { vous: c.boites, boitesAvecFil: c.boitesAvecFil };
  return {
    avant: planifierReprise({
      ...commun,
      conversations: convs
        .filter((x) => new Date(x.cree).getTime() < debut)
        .map((x) => aReprendre(x, vivantes)),
      messages: avant,
      sujetsOuverts,
    }),
    tout: planifierReprise({
      ...commun,
      conversations: convs.map((x) => aReprendre(x, vivantes)),
      messages: [...avant, ...fenetre],
      sujetsOuverts,
    }),
  };
}

/**
 * Découpe les messages d'une conversation en événements : chaque e-mail en
 * est un ; les messages WhatsApp séparés de moins d'`ecartMs` forment une
 * salve. `messages` est trié par date.
 */
export function decouperEnEvenements(
  messages: readonly Msg[],
  canal: "email" | "whatsapp",
  ecartMs: number = ECART_DE_SALVE_MS,
): Msg[][] {
  if (canal === "email") return messages.map((m) => [m]);
  const salves: Msg[][] = [];
  let courante: Msg[] = [];
  for (const m of messages) {
    const dernier = courante.at(-1);
    if (
      dernier &&
      new Date(m.at).getTime() - new Date(dernier.at).getTime() > ecartMs
    ) {
      salves.push(courante);
      courante = [];
    }
    courante.push(m);
  }
  if (courante.length) salves.push(courante);
  return salves;
}

/** Construit l'état de départ d'une passe, et la file des événements de la fenêtre. */
export function construireEtat(d: Donnees): Etat {
  const debut = d.debut.getTime();
  const vousDe = new Map(d.comptes.map((c) => [c.id, new Set(c.boites)]));
  const vous = (compte: string) => vousDe.get(compte) ?? new Set<string>();
  const convParId = new Map(d.conversations.map((c) => [c.id, c]));
  const sujets = new Map<string, Sujet>();
  const fils = new Map<string, Fil>();
  const sujetDuFil = new Map<string, string>();
  const vivantes = new Set(d.messages.map((m) => m.conv));
  const emailsAvant = [...d.emailsAvant].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );

  // Les sujets de départ : ouverts ou validés, nés avant la fenêtre. Un sujet
  // fermé n'est jamais un candidat ; un sujet né dans la fenêtre est ce que
  // la production a fait de ces mêmes messages — la lecture repart sans lui.
  for (const s of d.sujets) {
    if (s.etat === "closed" || new Date(s.cree).getTime() >= debut) continue;
    sujets.set(s.id, {
      id: s.id,
      compte: s.compte,
      ref: s.ref,
      titre: s.titre,
      resume: s.resume,
      etat: s.etat,
      simule: false,
      adresses: new Set(),
      contacts: new Set(),
      objets: new Set(),
      cles: new Set(),
      procheDe: null,
      critere: null,
      evenements: 0,
      at: new Date(s.cree).getTime(),
    });
  }

  const nouveauFil = (
    o: Pick<Fil, "cle" | "compte" | "canal" | "genre" | "adresses"> &
      Partial<Fil>,
  ): Fil => {
    const f: Fil = {
      contacts: new Set(),
      nom: o.adresses.join(", "),
      objet: null,
      nature: null,
      serie: 0,
      ignoree: false,
      convs: new Set(),
      filsVus: new Set(),
      actualite: null,
      actuId: 0,
      actuMsgs: 0,
      precedents: [],
      suivis: new Set(),
      taches: [],
      ...o,
    };
    fils.set(f.cle, f);
    return f;
  };

  // Ce que les messages d'avant la fenêtre ont laissé dans une conversation :
  // les sujets qu'elle suit, du plus récent au plus ancien.
  const histo = new Map<string, Map<string, number>>();
  const suivre = (
    f: Fil,
    sujetId: string,
    at: number,
    objet: string | null,
  ) => {
    const s = sujets.get(sujetId);
    if (!s) return;
    f.suivis.add(s.id);
    s.cles.add(f.cle);
    for (const ad of f.adresses) s.adresses.add(ad);
    for (const k of f.contacts) s.contacts.add(k);
    if (objet) s.objets.add(objet);
    s.at = Math.max(s.at, at);
    const h = histo.get(f.cle) ?? histo.set(f.cle, new Map()).get(f.cle)!;
    h.set(s.id, Math.max(h.get(s.id) ?? 0, at));
  };
  // Les sujets précédents (C1, C2) : ceux qu'elle suivait, hors celui de l'actualité.
  const precedentsDe = (f: Fil): string[] =>
    [...(histo.get(f.cle) ?? new Map<string, number>()).entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id)
      .filter((id) => id !== f.actualite?.sujet)
      .slice(0, 4);

  // ── E-mail : les conversations que la reprise laisserait ──────────────────
  const cleDuMessage = new Map<string, string>();
  const aPart = new Set<string>();
  const tacheDuMessage = new Map<string, Donnees["taches"]>();
  for (const t of d.taches) {
    (
      tacheDuMessage.get(t.message) ??
      tacheDuMessage.set(t.message, []).get(t.message)!
    ).push(t);
  }
  for (const c of d.comptes) {
    const { avant, tout } = reprendreLeCompte(c, d);
    const cle = (key: string) => `${c.id}|${key}`;
    const creer = (r: (typeof tout.conversations)[number]): Fil =>
      nouveauFil({
        cle: cle(r.key),
        compte: c.id,
        canal: "email",
        genre: r.genre === "fil" ? "email-fil" : "email-personne",
        adresses: r.participants.length ? [...r.participants] : [r.title],
        objet: r.genre === "fil" ? r.title.slice(0, 80) : null,
      });
    for (const r of avant.conversations) {
      const f = creer(r);
      f.nature = natureDe(r.nature);
      f.ignoree = r.ignoree;
      for (const id of r.anciennes) {
        f.convs.add(id);
        const contact = convParId.get(id)?.contact;
        if (contact) f.contacts.add(contact);
      }
    }
    // Ce que chaque e-mail d'avant la fenêtre laisse : son sujet, son fil, ses tâches.
    for (const m of emailsAvant) {
      if (m.compte !== c.id) continue;
      const key = avant.parMessage.get(m.id);
      const f = key ? fils.get(cle(key)) : undefined;
      if (!f) continue;
      const objet = convParId.get(m.conv)?.objet ?? null;
      const fil = cleDuFilDe(m, objet);
      const at = new Date(m.at).getTime();
      if (fil) f.filsVus.add(fil);
      if (m.sujet && sujets.has(m.sujet)) {
        suivre(f, m.sujet, at, objet);
        if (fil) sujetDuFil.set(porteeDuFil(f, m, fil), m.sujet);
      }
      for (const t of tacheDuMessage.get(m.id) ?? []) {
        if (t.sujet && !sujets.has(t.sujet)) continue; // tâche d'un sujet fermé
        f.taches.push({
          id: t.id,
          titre: t.titre,
          date: t.date,
          sujet: t.sujet,
          sujetRef: null,
          at: new Date(t.cree).getTime(),
          actu: -1,
          simule: false,
        });
      }
    }
    // L'actualité de départ est celle de la reprise : le sujet OUVERT dont le
    // message est le plus récent, sans appel au modèle.
    for (const r of avant.conversations) {
      const f = fils.get(cle(r.key))!;
      if (r.actualite && sujets.has(r.actualite.subjectId)) {
        f.actualite = {
          titre: r.actualite.title,
          resume: r.actualite.summary,
          sujet: r.actualite.subjectId,
          at: r.actualite.at.getTime(),
        };
      }
      f.precedents = precedentsDe(f);
    }
    // Les conversations qui naissent dans la fenêtre partent de rien.
    for (const r of tout.conversations) {
      if (!fils.has(cle(r.key))) creer(r);
    }
    for (const m of d.messages) {
      if (m.compte !== c.id || m.type !== "email_subject") continue;
      const key = tout.parMessage.get(m.id);
      if (key) cleDuMessage.set(m.id, cle(key));
    }
  }

  // ── WhatsApp en tête-à-tête : la conversation ne change pas ───────────────
  const avantDe = new Map<string, Donnees["avant"]>();
  for (const a of d.avant) {
    (avantDe.get(a.conv) ?? avantDe.set(a.conv, []).get(a.conv)!).push(a);
  }
  for (const c of d.conversations) {
    if (c.type !== "whatsapp_direct") continue;
    const f = nouveauFil({
      cle: `${c.compte}|wa:${c.id}`,
      compte: c.compte,
      canal: "whatsapp",
      genre: "whatsapp",
      adresses: [c.interlocuteur ?? c.id],
    });
    f.convs.add(c.id);
    if (c.contact) f.contacts.add(c.contact);
    if (new Date(c.cree).getTime() < debut) {
      f.nature = natureDe(c.nature);
      f.ignoree = c.etat === "ignored" && !vivantes.has(c.id);
    }
    for (const a of avantDe.get(c.id) ?? []) {
      suivre(f, a.sujet, new Date(a.dernier).getTime(), null);
    }
    for (const t of d.taches) {
      if (t.conv !== c.id || (t.sujet && !sujets.has(t.sujet))) continue;
      f.taches.push({
        id: t.id,
        titre: t.titre,
        date: t.date,
        sujet: t.sujet,
        sujetRef: null,
        at: new Date(t.cree).getTime(),
        actu: -1,
        simule: false,
      });
    }
    // Son actualité de départ : le sujet OUVERT le plus récent, comme à la reprise.
    const ouvert = [...(histo.get(f.cle) ?? new Map<string, number>())]
      .sort((a, b) => b[1] - a[1])
      .find(([id]) => sujets.get(id)?.etat === "open");
    if (ouvert) {
      const s = sujets.get(ouvert[0])!;
      f.actualite = {
        titre: s.titre.slice(0, 60),
        resume: s.resume.slice(0, 200),
        sujet: s.id,
        at: ouvert[1],
      };
    }
    f.precedents = precedentsDe(f);
  }

  // ── Les événements de la fenêtre ──────────────────────────────────────────
  const parCompte = new Map<string, Evenement[]>();
  const conversationsAvant = new Map<string, "email" | "whatsapp">();
  const parFil = new Map<string, Msg[]>();
  for (const m of d.messages) {
    const c = convParId.get(m.conv);
    if (!c) continue;
    const whatsapp = c.type === "whatsapp_direct";
    const cle = whatsapp ? `${c.compte}|wa:${c.id}` : cleDuMessage.get(m.id);
    const f = cle ? fils.get(cle) : undefined;
    if (!f) continue;
    conversationsAvant.set(c.id, whatsapp ? "whatsapp" : "email");
    f.convs.add(c.id);
    if (c.contact) f.contacts.add(c.contact);
    // LE FIL DÉCIDE : un message échangé avec une seule personne, resté dans un fil.
    if (f.genre === "email-fil" && autresDe(c, vous(c.compte)).length < 2) {
      aPart.add(m.id);
    }
    (parFil.get(f.cle) ?? parFil.set(f.cle, []).get(f.cle)!).push(m);
  }
  for (const [cle, ms] of parFil) {
    const f = fils.get(cle)!;
    ms.sort((a, b) => a.at.localeCompare(b.at));
    for (const lot of decouperEnEvenements(ms, f.canal)) {
      const dernier = lot.at(-1)!;
      const e: Evenement = {
        compte: f.compte,
        cle,
        conv: dernier.conv,
        at: new Date(dernier.at).getTime(),
        messages: lot,
      };
      (
        parCompte.get(f.compte) ?? parCompte.set(f.compte, []).get(f.compte)!
      ).push(e);
    }
  }
  for (const es of parCompte.values()) es.sort((a, b) => a.at - b.at);

  return { fils, sujets, parCompte, sujetDuFil, aPart, conversationsAvant };
}
