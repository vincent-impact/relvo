// LA REPRISE DE L'EXISTANT (M30.7) — ce que deviennent les conversations e-mail
// d'un compte le jour où il bascule dans le modèle « une conversation par
// personne ». Module PUR : il CALCULE le plan, il n'écrit rien.
//
// Le passé n'est pas relu : aucun appel au modèle, les sujets restent tels
// quels, chaque message garde le sien. Seule l'identité des conversations
// change. Chaque e-mail est rangé, du plus ancien au plus récent, par la
// fonction qui rangera les suivants à la réception (`rangerEmail`) : ce que la
// reprise regroupe est exactement ce que la réception aurait regroupé.
//
//   · Les conversations d'une même adresse se regroupent, comme celles d'un
//     même fil à plusieurs.
//   · La conversation regroupée n'est IGNORÉE que si toutes l'étaient, et
//     prend la NATURE de la plus récente.
//   · Si un sujet ouvert porte de ses messages, elle reçoit pour ACTUALITÉ le
//     titre et le résumé de ce sujet — le plus récent s'il y en a plusieurs.
//   · Les tâches suivent leur message.
//
// Les conversations WhatsApp ne sont pas concernées.
//
// Le plan sait partir d'un compte DÉJÀ en partie repris (`dejaLa`) : un
// passage interrompu se reprend, et le courrier arrivé pendant qu'il passait
// se range dans les conversations qui existent déjà. Le passage réel, qui
// écrit ce plan, vit dans `./reprise-passage`.

import {
  ACTUALITE_SUMMARY_MAX,
  ACTUALITE_TITLE_MAX,
  bornerTexte,
} from "./fiche-conversation";
import {
  type FilConnu,
  ADRESSE_SOI,
  type GenreEmail,
  genreDeLaCle,
  rangerEmail,
} from "./identite-email";

/** Une conversation e-mail d'avant la bascule. */
export type ConversationAReprendre = {
  id: string;
  channelId: string;
  title: string;
  /** Les destinataires qui ont fait sa clé (`participantsRaw`). */
  participants: readonly string[];
  interlocuteur: string | null;
  /** Son objet normalisé. */
  objet: string | null;
  /** L'identifiant de fil qu'elle a retenu, s'il y en a un. */
  thread: string | null;
  ignoree: boolean;
  nature: string | null;
  contactId: string | null;
  /** Sa dernière activité connue : dernier message, sinon dernier écarté,
   *  sinon sa création. */
  dernierAt: Date;
};

/** Un e-mail déjà en base. */
export type MessageAReprendre = {
  id: string;
  conversationId: string;
  channelId: string;
  thread: string | null;
  at: Date;
  recu: boolean;
  sujetId: string | null;
  /** Le nombre de tâches nées de ce message. */
  taches: number;
};

/** Une conversation DÉJÀ dans le modèle « une conversation par personne ». */
export type ConversationDejaLa = {
  key: string;
  channelId: string;
  thread: string | null;
  objet: string | null;
  participants: readonly string[];
  dernierAt: Date;
};

export type DonneesReprise = {
  /** « VOUS » : toutes les boîtes e-mail du compte, et son e-mail de connexion. */
  vous: readonly string[];
  /** Les boîtes dont le fournisseur donne un identifiant de fil
   *  (`fournisseurDonneLeFil`). Ailleurs, l'objet en tient lieu. */
  boitesAvecFil: readonly string[];
  conversations: readonly ConversationAReprendre[];
  messages: readonly MessageAReprendre[];
  /** Les sujets OUVERTS du compte. */
  sujetsOuverts: readonly {
    id: string;
    title: string;
    summary: string | null;
  }[];
  /** Ce que le compte a déjà dans le nouveau modèle : un passage interrompu,
   *  ou du courrier arrivé depuis sa bascule. Ce qui reste à reprendre s'y
   *  range au lieu de le doubler. */
  dejaLa?: readonly ConversationDejaLa[];
};

/** Une conversation telle que la reprise la laisserait. */
export type ConversationReprise = {
  key: string;
  genre: GenreEmail;
  /** La boîte de son dernier message reçu ; à défaut, de son dernier message. */
  channelId: string;
  title: string;
  participants: string[];
  thread: string | null;
  objet: string | null;
  contactId: string | null;
  /** Ses messages, du plus ancien au plus récent. */
  messages: string[];
  /** Les conversations d'avant qu'elle regroupe, en tout ou en partie. */
  anciennes: string[];
  ignoree: boolean;
  nature: string | null;
  actualite: {
    title: string;
    summary: string;
    subjectId: string;
    at: Date;
  } | null;
  /** Les boîtes par lesquelles ses messages sont passés. */
  boites: string[];
  taches: number;
};

export type AgregatsReprise = {
  /** Conversations e-mail avant et après. */
  avant: number;
  apres: number;
  avecUnePersonne: number;
  fils: number;
  messages: number;
  /** Conversations d'après qui en regroupent plusieurs d'avant, et la plus grosse. */
  regroupees: number;
  plusGrosRegroupement: number;
  /** Conversations d'avant dont les messages se répartissent sur plusieurs d'après. */
  eclatees: number;
  /** E-mails à plusieurs, et parmi eux ceux qui n'ont pas d'identifiant de fil. */
  messagesAPlusieurs: number;
  messagesAPlusieursSansFil: number;
  /** Fils tenus par leur objet, faute d'identifiant. */
  filsParObjet: number;
  /** Messages échangés avec une seule personne et restés dans un fil. */
  reponsesResteesDansLeFil: number;
  /** Conversations avec une personne dont les messages passent par plusieurs boîtes. */
  traversentLesBoites: number;
  /** Conversations ignorées avant ; ignorées après ; et celles d'avant qui
   *  redeviennent actives parce qu'une autre de la même personne ne l'était pas. */
  ignoreesAvant: number;
  ignoreesApres: number;
  ignoreesRedevenuesActives: number;
  /** Conversations qui reçoivent une actualité de départ. */
  actualites: number;
  /** Tâches qui suivent leur message. */
  taches: number;
};

export type PlanReprise = {
  conversations: ConversationReprise[];
  /** La clé de la conversation où va chaque message. */
  parMessage: Map<string, string>;
  /** La clé où va chaque conversation d'avant restée SANS message (une
   *  conversation ignorée, le plus souvent). */
  parConversationVide: Map<string, string>;
  /** La clé de la destination PRINCIPALE de chaque conversation d'avant : là
   *  où va son message le plus récent — ou elle-même, si elle n'en a aucun. Ce
   *  qui tenait à la conversation sans tenir à un message la suit. */
  principale: Map<string, string>;
  agregats: AgregatsReprise;
};

type EnCours = ConversationReprise & {
  dernierAt: Date;
  dernierRecu: { at: Date; channelId: string } | null;
  /** Nature et date de la plus récente des conversations d'avant qui en a une. */
  natureAt: Date | null;
  ignorees: Set<string>;
  parSujet: Map<string, Date>;
};

const bas = (a: string) => a.trim().toLowerCase();

/** Calcule la reprise d'un compte. Ne lit ni n'écrit rien. */
export function planifierReprise(d: DonneesReprise): PlanReprise {
  const vous = new Set(d.vous.map(bas));
  const avecFil = new Set(d.boitesAvecFil);
  const anciennes = new Map(d.conversations.map((c) => [c.id, c]));
  const sujets = new Map(d.sujetsOuverts.map((s) => [s.id, s]));

  // Ce qu'il y a à ranger : chaque message, et chaque conversation restée sans
  // message — elle porte un état (ignorée) qu'il ne faut pas perdre.
  const avecMessages = new Set(d.messages.map((m) => m.conversationId));
  type Aranger = {
    at: Date;
    ancienne: ConversationAReprendre;
    message: MessageAReprendre | null;
  };
  const aRanger: Aranger[] = [];
  for (const m of d.messages) {
    const ancienne = anciennes.get(m.conversationId);
    if (ancienne) aRanger.push({ at: m.at, ancienne, message: m });
  }
  for (const c of d.conversations) {
    if (!avecMessages.has(c.id)) {
      aRanger.push({ at: c.dernierAt, ancienne: c, message: null });
    }
  }
  aRanger.sort(
    (a, b) =>
      a.at.getTime() - b.at.getTime() ||
      (a.message?.id ?? a.ancienne.id).localeCompare(
        b.message?.id ?? b.ancienne.id,
      ),
  );

  const parCle = new Map<string, EnCours>();
  const filsParThread = new Map<string, EnCours>();
  const filsParObjet = new Map<string, EnCours[]>();
  const parMessage = new Map<string, string>();
  const parConversationVide = new Map<string, string>();
  const principale = new Map<string, string>();
  const destinations = new Map<string, Set<string>>();

  // Ce que le compte a déjà dans le nouveau modèle : on s'y range.
  for (const s of d.dejaLa ?? []) {
    const genre = genreDeLaCle(s.key);
    if ((genre !== "personne" && genre !== "fil") || parCle.has(s.key)) {
      continue;
    }
    const thread = s.thread?.trim() || null;
    const dejaLa: EnCours = {
      key: s.key,
      genre,
      channelId: s.channelId,
      title: "",
      participants: [...s.participants],
      thread,
      objet: s.objet,
      contactId: null,
      messages: [],
      anciennes: [],
      ignoree: false,
      nature: null,
      actualite: null,
      boites: [],
      taches: 0,
      dernierAt: s.dernierAt,
      dernierRecu: null,
      natureAt: null,
      ignorees: new Set(),
      parSujet: new Map(),
    };
    parCle.set(s.key, dejaLa);
    if (genre === "fil") {
      if (thread) filsParThread.set(`${s.channelId}|${thread}`, dejaLa);
      if (s.objet) {
        const liste = filsParObjet.get(`${s.channelId}|${s.objet}`) ?? [];
        liste.push(dejaLa);
        filsParObjet.set(`${s.channelId}|${s.objet}`, liste);
      }
    }
  }

  let messagesAPlusieurs = 0;
  let messagesAPlusieursSansFil = 0;
  let reponsesResteesDansLeFil = 0;

  const connu = (c: EnCours): FilConnu<EnCours> => ({
    ref: c,
    thread: c.thread,
    participants: c.participants,
  });

  for (const { at, ancienne, message } of aRanger) {
    const autres = Array.from(
      new Set(ancienne.participants.map(bas).filter((p) => p && !vous.has(p))),
    ).sort();
    const channelId = message?.channelId ?? ancienne.channelId;
    const thread = avecFil.has(channelId)
      ? (message ? message.thread : ancienne.thread)?.trim() || null
      : null;
    const objet = ancienne.objet ?? "";
    const interlocuteur = ancienne.interlocuteur
      ? bas(ancienne.interlocuteur)
      : null;

    const rangement = rangerEmail<EnCours>(
      { channelId, autres, interlocuteur, thread, objet },
      {
        filDuThread: thread
          ? (() => {
              const f = filsParThread.get(`${channelId}|${thread}`);
              return f ? connu(f) : null;
            })()
          : null,
        filsDeLObjet: objet
          ? [...(filsParObjet.get(`${channelId}|${objet}`) ?? [])]
              .sort((a, b) => b.dernierAt.getTime() - a.dernierAt.getTime())
              .map(connu)
          : [],
      },
    );

    let cible: EnCours;
    if (rangement.genre === "fil" && rangement.rejoint) {
      cible = rangement.rejoint.ref;
    } else {
      const key = rangement.key;
      const existante = parCle.get(key);
      if (existante) {
        cible = existante;
      } else {
        const personne = rangement.genre === "personne";
        cible = {
          key,
          genre: rangement.genre,
          channelId,
          ...(rangement.genre === "personne"
            ? {
                title: rangement.adresse,
                participants:
                  rangement.adresse === ADRESSE_SOI ? [] : [rangement.adresse],
                thread: null,
                objet: null,
              }
            : {
                title: ancienne.title || "(sans objet)",
                participants: rangement.participants,
                thread: rangement.thread,
                objet,
              }),
          contactId: null,
          messages: [],
          anciennes: [],
          ignoree: false,
          nature: null,
          actualite: null,
          boites: [],
          taches: 0,
          dernierAt: at,
          dernierRecu: null,
          natureAt: null,
          ignorees: new Set(),
          parSujet: new Map(),
        };
        parCle.set(key, cible);
        if (!personne) {
          if (cible.thread) {
            filsParThread.set(`${channelId}|${cible.thread}`, cible);
          }
          if (objet) {
            const liste = filsParObjet.get(`${channelId}|${objet}`) ?? [];
            liste.push(cible);
            filsParObjet.set(`${channelId}|${objet}`, liste);
          }
        }
      }
    }

    // Ce que la conversation d'après retient de celle d'avant.
    if (!cible.anciennes.includes(ancienne.id)) {
      cible.anciennes.push(ancienne.id);
    }
    if (ancienne.ignoree) cible.ignorees.add(ancienne.id);
    if (
      ancienne.nature &&
      (!cible.natureAt || ancienne.dernierAt >= cible.natureAt)
    ) {
      cible.nature = ancienne.nature;
      cible.natureAt = ancienne.dernierAt;
    }
    if (!cible.contactId && ancienne.contactId && cible.genre === "personne") {
      cible.contactId = ancienne.contactId;
    }
    if (cible.genre === "fil") {
      for (const p of autres) {
        if (!cible.participants.includes(p)) cible.participants.push(p);
      }
    }
    if (at > cible.dernierAt) cible.dernierAt = at;
    if (!cible.boites.includes(channelId)) cible.boites.push(channelId);

    // Les messages passent du plus ancien au plus récent : la dernière clé
    // posée est celle du message le plus récent.
    principale.set(ancienne.id, cible.key);
    if (!message) {
      parConversationVide.set(ancienne.id, cible.key);
      continue;
    }
    cible.messages.push(message.id);
    cible.taches += message.taches;
    parMessage.set(message.id, cible.key);
    const vers = destinations.get(ancienne.id) ?? new Set<string>();
    vers.add(cible.key);
    destinations.set(ancienne.id, vers);
    if (message.recu && (!cible.dernierRecu || at >= cible.dernierRecu.at)) {
      cible.dernierRecu = { at, channelId };
    }
    if (message.sujetId && sujets.has(message.sujetId)) {
      const vu = cible.parSujet.get(message.sujetId);
      if (!vu || at > vu) cible.parSujet.set(message.sujetId, at);
    }
    if (autres.length >= 2) {
      messagesAPlusieurs += 1;
      if (!thread) messagesAPlusieursSansFil += 1;
    } else if (cible.genre === "fil") {
      reponsesResteesDansLeFil += 1;
    }
  }

  const conversations: ConversationReprise[] = [];
  let ignoreesRedevenuesActives = 0;
  for (const c of parCle.values()) {
    // Une conversation déjà là que rien ne rejoint n'est pas du plan.
    if (c.anciennes.length === 0) continue;
    const ignoree = c.ignorees.size === c.anciennes.length;
    if (!ignoree) ignoreesRedevenuesActives += c.ignorees.size;
    // L'actualité de départ : le sujet ouvert dont le message est le plus récent.
    let actualite: ConversationReprise["actualite"] = null;
    for (const [sujetId, vu] of c.parSujet) {
      if (actualite && vu <= actualite.at) continue;
      const sujet = sujets.get(sujetId)!;
      actualite = {
        title: bornerTexte(sujet.title, ACTUALITE_TITLE_MAX),
        summary: bornerTexte(sujet.summary ?? "", ACTUALITE_SUMMARY_MAX),
        subjectId: sujetId,
        at: vu,
      };
    }
    conversations.push({
      key: c.key,
      genre: c.genre,
      channelId: c.dernierRecu?.channelId ?? c.channelId,
      title: c.title,
      participants: [...c.participants].sort(),
      thread: c.thread,
      objet: c.objet,
      contactId: c.contactId,
      messages: c.messages,
      anciennes: c.anciennes,
      ignoree,
      nature: c.nature,
      actualite,
      boites: c.boites,
      taches: c.taches,
    });
  }

  const fils = conversations.filter((c) => c.genre === "fil");
  return {
    conversations,
    parMessage,
    parConversationVide,
    principale,
    agregats: {
      avant: d.conversations.length,
      apres: conversations.length,
      avecUnePersonne: conversations.length - fils.length,
      fils: fils.length,
      messages: parMessage.size,
      regroupees: conversations.filter((c) => c.anciennes.length > 1).length,
      plusGrosRegroupement: conversations.reduce(
        (n, c) => Math.max(n, c.anciennes.length),
        0,
      ),
      eclatees: [...destinations.values()].filter((v) => v.size > 1).length,
      messagesAPlusieurs,
      messagesAPlusieursSansFil,
      filsParObjet: fils.filter((c) => !c.thread).length,
      reponsesResteesDansLeFil,
      traversentLesBoites: conversations.filter(
        (c) => c.genre === "personne" && c.boites.length > 1,
      ).length,
      ignoreesAvant: d.conversations.filter((c) => c.ignoree).length,
      ignoreesApres: conversations.filter((c) => c.ignoree).length,
      ignoreesRedevenuesActives,
      actualites: conversations.filter((c) => c.actualite).length,
      taches: conversations.reduce((n, c) => n + c.taches, 0),
    },
  };
}
