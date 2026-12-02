import { MESSAGERIE } from "../../../src/server/ia/config";
import type {
  GenreConversation,
  NatureLecture,
} from "../../../src/server/ia/lecture";
import { NATURES_DE_BRUIT } from "../../../src/server/ia/lecture";
import type { Conv, Donnees, Msg } from "./donnees";

// L'ÉTAT QUE LE BANC SIMULE (M31.1) — ce que la lecture a besoin de trouver et
// que la base ne porte pas encore :
//
//   · l'IDENTITÉ des conversations du nouveau modèle (M30.1, M30.2) : une
//     personne sur un canal, ou le fil d'e-mails à plusieurs — et le fil
//     décide. Calculée ici, en mémoire, depuis les conversations d'aujourd'hui ;
//   · leur ACTUALITÉ de départ, leurs sujets précédents, leurs tâches ouvertes
//     (la reprise de M30.7, sans appel au modèle) ;
//   · les ÉVÉNEMENTS : un e-mail, ou une salve WhatsApp.
//
// Rien n'est lu ni écrit en base ici : le module est PUR, il part de ce que
// `./donnees` a chargé. Quand M30.1 sera livrée, l'identité se lira en base et
// la première moitié de ce fichier disparaîtra.

/** Combien de « rien à faire » de bruit avant d'ignorer, par canal. */
export const SERIE_EMAIL = 2;
export const SERIE_WHATSAPP = MESSAGERIE.verdictsAvantIgnorance;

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
  /** Ancienne conversation e-mail → le dernier sujet où ses messages sont allés. */
  sujetDuFilEmail: Map<string, string>;
  /** « compte|fil » → le dernier sujet où ses messages sont allés. */
  sujetDuThread: Map<string, string>;
  /** Messages en tête-à-tête gardés dans un fil à plusieurs. */
  aPart: Set<string>;
  /** Combien de conversations d'aujourd'hui portent un message de la fenêtre. */
  conversationsAvant: Map<string, "email" | "whatsapp">;
};

/** « compte|fil » d'un message, ou null hors e-mail. */
export function threadDe(m: Msg): string | null {
  return m.thread ? `${m.compte}|${m.thread}` : null;
}

/** Les participants d'une conversation qui ne sont pas « vous » : toutes les boîtes du compte le sont. */
export function autresDe(c: Conv, boites: ReadonlySet<string>): string[] {
  return [
    ...new Set(
      c.participants.map((p) => p.toLowerCase()).filter((p) => !boites.has(p)),
    ),
  ].sort();
}

/**
 * L'IDENTITÉ d'une conversation dans le nouveau modèle : le numéro (WhatsApp),
 * l'adresse de la personne (e-mail avec une personne, tous objets confondus),
 * ou le fil du fournisseur (e-mail à plusieurs, quels que soient ses
 * destinataires) — et, sans identifiant de fil, l'objet normalisé.
 *
 * LE FIL DÉCIDE : dès qu'un fil a compté plusieurs participants (`multi`), une
 * réponse à une seule personne y reste.
 */
export function cleDe(
  c: Conv,
  boites: ReadonlySet<string>,
  thread: string | null,
  multi: boolean,
): { cle: string; adresses: string[]; genre: GenreConversation } {
  if (c.type === "whatsapp_direct") {
    return {
      cle: `${c.compte}|wa:${c.id}`,
      adresses: [c.interlocuteur ?? c.id],
      genre: "whatsapp",
    };
  }
  const autres = autresDe(c, boites);
  if (autres.length <= 1 && !(multi && thread)) {
    const a = autres[0] ?? c.interlocuteur ?? "soi";
    return {
      cle: `${c.compte}|email:${a}`,
      adresses: [a],
      genre: "email-personne",
    };
  }
  const cle = thread
    ? `${c.compte}|fil:${thread}`
    : c.objet
      ? `${c.compte}|fil:objet:${c.objet}`
      : `${c.compte}|fil:conv:${c.id}`;
  return { cle, adresses: autres, genre: "email-fil" };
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
  const boitesDe = new Map(d.comptes.map((c) => [c.id, new Set(c.boites)]));
  const boites = (compte: string) => boitesDe.get(compte) ?? new Set<string>();
  const convParId = new Map(d.conversations.map((c) => [c.id, c]));
  const sujets = new Map<string, Sujet>();
  const fils = new Map<string, Fil>();
  const sujetDuFilEmail = new Map<string, string>();
  const sujetDuThread = new Map(Object.entries(d.sujetDuFilAvant));
  const histo = new Map<string, { sujet: string; at: number }[]>();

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
  const avantDe = new Map<string, Donnees["avant"]>();
  for (const a of d.avant) {
    (avantDe.get(a.conv) ?? avantDe.set(a.conv, []).get(a.conv)!).push(a);
  }
  const tachesDe = new Map<string, Donnees["taches"]>();
  for (const t of d.taches) {
    (tachesDe.get(t.conv) ?? tachesDe.set(t.conv, []).get(t.conv)!).push(t);
  }

  const filDe = (c: Conv, thread: string | null, multi = false): Fil => {
    const k = cleDe(c, boites(c.compte), thread, multi);
    let f = fils.get(k.cle);
    if (!f) {
      f = {
        cle: k.cle,
        compte: c.compte,
        canal: c.type === "whatsapp_direct" ? "whatsapp" : "email",
        genre: k.genre,
        adresses: [...k.adresses],
        contacts: new Set(),
        nom: k.adresses.join(", "),
        objet: null,
        nature: null,
        serie: 0,
        ignoree: false,
        convs: new Set(),
        actualite: null,
        actuId: 0,
        actuMsgs: 0,
        precedents: [],
        suivis: new Set(),
        taches: [],
      };
      fils.set(k.cle, f);
    }
    return f;
  };

  // Ce qu'une conversation d'aujourd'hui apporte à celle du nouveau modèle :
  // les sujets qu'elle portait, ses tâches ouvertes.
  const verser = (f: Fil, c: Conv) => {
    if (f.convs.has(c.id)) return;
    f.convs.add(c.id);
    if (c.contact) f.contacts.add(c.contact);
    if (f.genre === "email-fil") {
      for (const ad of autresDe(c, boites(c.compte))) {
        if (!f.adresses.includes(ad)) f.adresses.push(ad);
      }
    }
    for (const a of avantDe.get(c.id) ?? []) {
      const s = sujets.get(a.sujet);
      if (!s) continue;
      f.suivis.add(s.id);
      s.cles.add(f.cle);
      for (const ad of f.adresses) s.adresses.add(ad);
      for (const k of f.contacts) s.contacts.add(k);
      if (c.type === "email_subject" && c.objet) s.objets.add(c.objet);
      const t = new Date(a.dernier).getTime();
      s.at = Math.max(s.at, t);
      if (c.type === "email_subject") sujetDuFilEmail.set(c.id, s.id);
      (histo.get(f.cle) ?? histo.set(f.cle, []).get(f.cle)!).push({
        sujet: s.id,
        at: t,
      });
    }
    for (const t of tachesDe.get(c.id) ?? []) {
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
  };

  // L'actualité de départ : le sujet le plus récent de la conversation, sans
  // appel au modèle ; les suivants sont ses sujets précédents.
  const depart = (f: Fil) => {
    const h = (histo.get(f.cle) ?? []).sort((a, b) => b.at - a.at);
    const ordre = [...new Set(h.map((x) => x.sujet))];
    const premier = ordre[0] ? sujets.get(ordre[0])! : null;
    if (premier && !f.actualite) {
      f.actualite = {
        titre: premier.titre.slice(0, 60),
        resume: premier.resume.slice(0, 200),
        sujet: premier.id,
        at: h[0]!.at,
      };
    }
    f.precedents = ordre.slice(1, 5);
  };

  // Avant la fenêtre : les conversations avec une personne se construisent
  // depuis toutes leurs anciennes conversations. Les fils à plusieurs se
  // construisent à leur premier message de la fenêtre.
  const histoireAvant = new Map<
    string,
    { ignorees: number; vivantes: number; natures: NatureLecture[] }
  >();
  for (const c of d.conversations) {
    if (
      c.type !== "whatsapp_direct" &&
      autresDe(c, boites(c.compte)).length > 1
    )
      continue;
    const f = filDe(c, null);
    verser(f, c);
    if (new Date(c.cree).getTime() >= debut) continue;
    const h = histoireAvant.get(f.cle) ?? {
      ignorees: 0,
      vivantes: 0,
      natures: [],
    };
    const n = natureDe(c.nature);
    if (n) h.natures.push(n);
    if (
      c.etat === "ignored" &&
      c.ignorePar === "ai" &&
      n &&
      NATURES_DE_BRUIT.includes(n)
    )
      h.ignorees++;
    else if (c.etat === "active" && c.verdict === "matter") h.vivantes++;
    histoireAvant.set(f.cle, h);
  }
  for (const f of fils.values()) {
    depart(f);
    const h = histoireAvant.get(f.cle);
    if (!h) continue;
    if (h.natures.length) {
      const compte = new Map<NatureLecture, number>();
      for (const n of h.natures) compte.set(n, (compte.get(n) ?? 0) + 1);
      f.nature = [...compte.entries()].sort((a, b) => b[1] - a[1])[0]![0];
    }
    // Un expéditeur déjà jugé : plusieurs fois écarté, jamais suivi.
    if (
      f.genre === "email-personne" &&
      h.ignorees >= SERIE_EMAIL &&
      h.vivantes === 0 &&
      f.suivis.size === 0
    ) {
      f.ignoree = true;
      f.serie = h.ignorees;
    }
  }

  // Les événements de la fenêtre.
  const aPart = new Set<string>();
  const parCompte = new Map<string, Evenement[]>();
  const conversationsAvant = new Map<string, "email" | "whatsapp">();
  const parFil = new Map<string, Msg[]>();
  const devenuMulti = new Set(d.filsAPlusieurs);
  const prets = new Set<string>();
  for (const m of d.messages) {
    const c = convParId.get(m.conv);
    if (!c) continue;
    conversationsAvant.set(
      c.id,
      c.type === "whatsapp_direct" ? "whatsapp" : "email",
    );
    const t = threadDe(m);
    const plusieurs =
      c.type !== "whatsapp_direct" && autresDe(c, boites(c.compte)).length > 1;
    if (plusieurs && t) devenuMulti.add(t);
    const f = filDe(c, m.thread, !!t && devenuMulti.has(t));
    if (f.genre === "email-fil") {
      if (!plusieurs) {
        f.convs.add(c.id);
        aPart.add(m.id);
        if (c.contact) f.contacts.add(c.contact);
      } else verser(f, c);
      if (!prets.has(f.cle)) {
        prets.add(f.cle);
        // Un fil déjà rangé avant la fenêtre : son sujet fait son actualité de départ.
        const sId = (t && sujetDuThread.get(t)) || null;
        if (sId && sujets.has(sId)) {
          (histo.get(f.cle) ?? histo.set(f.cle, []).get(f.cle)!).push({
            sujet: sId,
            at: debut,
          });
          f.suivis.add(sId);
        }
        depart(f);
        if (plusieurs && new Date(c.cree).getTime() < debut) {
          f.nature = natureDe(c.nature) ?? f.nature;
        }
      }
      if (!f.objet && m.objet) {
        f.objet = m.objet
          .replace(/^((re|tr|fwd?|fw)\s*:\s*)+/i, "")
          .slice(0, 80);
      }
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

  return {
    fils,
    sujets,
    parCompte,
    sujetDuFilEmail,
    sujetDuThread,
    aPart,
    conversationsAvant,
  };
}
