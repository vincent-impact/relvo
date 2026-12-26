import type { IdentiteNotee } from "@relvo/db";
import {
  VIGNETTE_MAX_CARACTERES,
  familleDeMedia,
  nomDePiece,
  type FamilleDeMedia,
  type PieceDeMessagerie,
} from "@/lib/medias";
import type { Citation, MessageDeMessagerie } from "@/server/messagerie/types";
import type {
  WahaMe,
  WahaMessageBrut,
  WahaMessagePayload,
  WahaReplyTo,
} from "./types";

// Traduction PURE : ce que le serveur WhatsApp envoie → le message de la
// frontière (M51.6). Sans base ni réseau, tenue par les exemples de l'essai
// (`backlog/etudes/whatsapp-serveur-a-nous/exemples/`).
//
// Trois règles la gouvernent :
//   · une PERSONNE se nomme par son NUMÉRO, jamais par son identifiant masqué
//     — la conversation directe reste une par personne, sous la clé
//     `wa-direct:+<numéro>` que l'agrégateur écrivait déjà ;
//   · un message se nomme par son identifiant WHATSAPP (`Info.ID`) : c'est
//     celui qu'une réponse cite, et celui que l'agrégateur rend aussi ;
//   · ce qui n'est pas un message — réaction, accusé, synchronisation, version
//     haute définition d'une photo déjà reçue — est laissé.

/** Pourquoi un événement de message n'entre pas. */
export type MotifLaisse =
  /** Il n'est pas d'une conversation : statut, diffusion, chaîne. */
  | "hors-conversation"
  /** Réaction, synchronisation, clé de groupe : pas un message. */
  | "pas-un-message"
  /** La version haute définition d'une photo déjà reçue. */
  | "doublon-haute-definition"
  /** Un message modifié : son premier état est déjà entré. */
  | "modification"
  /** Il manque de quoi le ranger : son identifiant, ou son fil. */
  | "incomplet";

export type MessageTraduit =
  | MessageDeMessagerie
  | { sens: "laisse"; motif: MotifLaisse };

/** `336…@c.us`, `336…:12@s.whatsapp.net`, `1000…@lid` → les chiffres d'avant l'arobase. */
function chiffresDe(jid: string | null | undefined): string | null {
  const gauche = (jid ?? "").split("@")[0]?.split(":")[0] ?? "";
  return /^\d{5,}$/.test(gauche) ? gauche : null;
}

function serveurDe(jid: string | null | undefined): string {
  return (jid ?? "").split("@")[1]?.toLowerCase() ?? "";
}

/** Un identifiant qui EST un numéro (`@c.us`, `@s.whatsapp.net`) → `+<chiffres>`. */
export function numeroDe(jid: string | null | undefined): string | null {
  const serveur = serveurDe(jid);
  if (serveur !== "c.us" && serveur !== "s.whatsapp.net") return null;
  const chiffres = chiffresDe(jid);
  return chiffres ? `+${chiffres}` : null;
}

/** Le fil d'une personne, tel que Relvo le garde : par son numéro. */
export function filDuNumero(numero: string): string {
  return `${numero.replace(/\D/g, "")}@c.us`;
}

/** Un identifiant masqué, remis sous sa forme nue : `<chiffres>@lid`. */
function masque(jid: string | null | undefined): string | null {
  if (serveurDe(jid) !== "lid") return null;
  const chiffres = chiffresDe(jid);
  return chiffres ? `${chiffres}@lid` : null;
}

/** Le compte relié, tel que l'annuaire des identifiants le note (M29.1). */
export function identiteDuCompte(
  me: WahaMe | null | undefined,
): IdentiteNotee[] {
  const internalId = masque(me?.lid);
  if (!internalId) return [];
  return [
    {
      internalId,
      phone: numeroDe(me?.id),
      name: me?.pushName?.trim() || null,
      isSelf: true,
    },
  ];
}

const CONTENANTS = [
  "imageMessage",
  "videoMessage",
  "audioMessage",
  "documentMessage",
  "stickerMessage",
] as const;

const PAR_CONTENANT: Record<
  (typeof CONTENANTS)[number],
  { famille: FamilleDeMedia; mime: string | null }
> = {
  imageMessage: { famille: "image", mime: "image/jpeg" },
  videoMessage: { famille: "video", mime: "video/mp4" },
  audioMessage: { famille: "audio", mime: "audio/ogg" },
  documentMessage: { famille: "autre", mime: null },
  stickerMessage: { famille: "image", mime: "image/webp" },
};

/** La vignette, si c'en est une : un JPEG en base64, sous le plafond. */
function vignetteDe(brut: string | null | undefined): string | null {
  const propre = brut?.trim();
  return propre &&
    propre.startsWith("/9j/") &&
    propre.length <= VIGNETTE_MAX_CARACTERES &&
    /^[A-Za-z0-9+/]+=*$/.test(propre)
    ? propre
    : null;
}

/**
 * La pièce d'un message, DÉCRITE par le message lui-même (M51.8) — son type,
 * son poids, son nom, sa vignette, si c'est un vocal : de quoi décider sans
 * rien demander au serveur. Un message WhatsApp porte au plus une pièce ; son
 * identifiant est celui du message.
 */
export function piecesDuMessageWaha(
  idDuMessage: string,
  payload: WahaMessagePayload,
): PieceDeMessagerie[] {
  const brut: WahaMessageBrut = payload._data?.Message ?? {};
  const avecLegende = brut.documentWithCaptionMessage?.message?.documentMessage;
  const cle = avecLegende
    ? "documentMessage"
    : CONTENANTS.find((c) => brut[c] != null);
  const media = avecLegende ?? (cle ? brut[cle] : null);
  if (!cle || !media) return [];
  const type = PAR_CONTENANT[cle];
  const mime =
    media.mimetype?.trim() || payload.media?.mimetype?.trim() || type.mime;
  // Un fichier dont le type dit « vidéo » est une vidéo, quel que soit le
  // geste qui l'a envoyé.
  const famille =
    mime && familleDeMedia(mime) !== "autre"
      ? familleDeMedia(mime)
      : type.famille;
  const autocollant = cle === "stickerMessage";
  const gif = Boolean(media.gifPlayback);
  const vocal = Boolean(media.PTT);
  const poids = Number(media.fileLength);
  const visuelle = famille === "image" || famille === "video";
  return [
    {
      id: idDuMessage,
      famille,
      mime: mime ?? null,
      nom: nomDePiece({
        famille,
        autocollant,
        gif,
        vocal,
        fichier: media.fileName ?? payload.media?.filename,
      }),
      taille: Number.isFinite(poids) && poids > 0 ? poids : null,
      autocollant,
      gif,
      vocal,
      // Un document porte aussi une vignette — sa première page.
      vignette:
        (visuelle || cle === "documentMessage") && !autocollant && !gif
          ? vignetteDe(media.JPEGThumbnail)
          : null,
    },
  ];
}

function citationDe(r: WahaReplyTo | null | undefined): Citation | null {
  if (!r || (!r.id && !r.participant)) return null;
  return {
    messageExternalId: r.id ?? null,
    auteur: r.participant ?? null,
    texte: r.body ?? null,
  };
}

/**
 * L'identifiant masqué dont il faudrait le numéro pour ranger ce message, quand
 * le message ne le porte pas — l'appelant le demande au serveur, puis traduit
 * avec ce qu'il a obtenu. `null` : rien à demander.
 */
export function numeroManquant(payload: WahaMessagePayload): string | null {
  const info = payload._data?.Info ?? {};
  const fil = info.Chat ?? payload.from;
  if (serveurDe(fil) === "g.us") {
    // Dans un groupe, c'est l'auteur qu'on cherche — sauf le dirigeant.
    if (payload.fromMe) return null;
    return numeroDe(info.SenderAlt)
      ? null
      : masque(info.Sender ?? payload.participant);
  }
  if (numeroDe(fil)) return null;
  const porte = payload.fromMe ? info.RecipientAlt : info.SenderAlt;
  return numeroDe(porte) ? null : masque(fil);
}

/**
 * Un événement `message.any` → le message de la frontière. `numeros` : ce que
 * le serveur a répondu pour les identifiants masqués que le message ne
 * traduisait pas lui-même (`numeroManquant`).
 */
export function messageDepuisWaha(
  payload: WahaMessagePayload,
  canal: { channelId: string },
  numeros: ReadonlyMap<string, string> = new Map(),
): MessageTraduit {
  const info = payload._data?.Info ?? {};
  const brut: WahaMessageBrut = payload._data?.Message ?? {};
  const fil = info.Chat ?? payload.from ?? null;
  const serveur = serveurDe(fil);
  if (!["lid", "c.us", "s.whatsapp.net", "g.us"].includes(serveur)) {
    return { sens: "laisse", motif: "hors-conversation" };
  }
  if (brut.associatedChildMessage != null) {
    return { sens: "laisse", motif: "doublon-haute-definition" };
  }
  if (
    brut.reactionMessage != null ||
    brut.protocolMessage != null ||
    info.Type === "reaction"
  ) {
    return { sens: "laisse", motif: "pas-un-message" };
  }
  if (payload._data?.IsEdit) return { sens: "laisse", motif: "modification" };
  const externalId = info.ID?.trim() || payload.id?.split("_")[2]?.trim();
  if (!externalId || !fil) return { sens: "laisse", motif: "incomplet" };

  const groupe = serveur === "g.us";
  const envoye = Boolean(payload.fromMe ?? info.IsFromMe);
  const traduit = (jid: string | null | undefined) => {
    const m = masque(jid);
    return m ? (numeros.get(m) ?? null) : null;
  };

  // LE FIL. Un groupe garde son identifiant ; une personne se nomme par son
  // numéro — porté par le message, sinon demandé au serveur. En dernier
  // recours seulement, l'identifiant masqué : la conversation existe quand
  // même, et se rapprochera le jour où le numéro sera connu.
  const numeroDuFil = groupe
    ? null
    : (numeroDe(fil) ??
      numeroDe(envoye ? info.RecipientAlt : info.SenderAlt) ??
      traduit(fil));
  const externalThreadId = groupe
    ? `${chiffresDe(fil) ?? fil.split("@")[0]}@g.us`
    : numeroDuFil
      ? filDuNumero(numeroDuFil)
      : (masque(fil) ?? fil);

  const quand =
    typeof payload.timestamp === "number"
      ? new Date(payload.timestamp * 1000)
      : null;
  const content = payload.body?.trim() ? payload.body.trim() : null;
  const auteurMasque = masque(info.Sender ?? payload.participant);

  if (envoye) {
    return {
      sens: "envoye",
      externalId,
      sortant: {
        channelId: canal.channelId,
        externalId,
        externalThreadId,
        content,
        sentAt: quand,
      },
      auteur: auteurMasque
        ? [
            {
              internalId: auteurMasque,
              phone: numeroDe(info.SenderAlt),
              isSelf: true,
            },
          ]
        : [],
    };
  }

  // QUI PARLE. Dans un groupe, l'auteur ; avec une personne, l'interlocuteur.
  const numeroAuteur = groupe
    ? (numeroDe(info.SenderAlt) ?? traduit(info.Sender ?? payload.participant))
    : numeroDuFil;
  const senderName = info.PushName?.trim() || null;
  const pieces = piecesDuMessageWaha(externalId, payload);
  return {
    sens: "recu",
    externalId,
    entrant: {
      channelId: canal.channelId,
      externalId,
      externalThreadId,
      senderRaw: numeroAuteur ?? auteurMasque,
      senderName,
      isGroup: groupe,
      content,
      receivedAt: quand,
    },
    auteur: auteurMasque
      ? [{ internalId: auteurMasque, phone: numeroAuteur, name: senderName }]
      : [],
    aDesPieces: pieces.length > 0,
    // Le message décrit déjà sa pièce : rien à relire.
    pieces: async () => pieces,
    // Le message dit toujours ce qu'il cite — ou qu'il ne cite rien.
    cite: citationDe(payload.replyTo),
  };
}
