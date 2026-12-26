import type {
  ChannelConfigStatus,
  ChannelProvider,
  IdentiteNotee,
  IngestInboundWhatsAppInput,
  IngestOutboundWhatsAppInput,
  OutboundWhatsApp,
  WhatsAppChatIdentity,
} from "@relvo/db";
import type { PieceDeMessagerie } from "@/lib/medias";
import type { RetourConnexion } from "@/server/courrier/retour";

// LA FRONTIÈRE DU FOURNISSEUR DE MESSAGERIE (M51.4).
//
// Le pendant de `server/courrier/types.ts` pour WhatsApp : un contrat, une
// implémentation par fournisseur — l'agrégateur (`server/unipile/messagerie`)
// aujourd'hui. Tout ce qui suit la réception — l'annuaire des identifiants, la
// mention, le rangement, la réponse citée, les pièces, la lecture — est le
// même code quel que soit le fournisseur (`recevoirMessagerie`) ; il ne voit
// que ces types.
//
// La forme PIVOT d'un message est celle du domaine : chaque fournisseur
// fabrique `IngestInboundWhatsAppInput` ou `IngestOutboundWhatsAppInput`
// depuis sa propre matière (un webhook, une ligne d'API), et dit à côté ce
// que le domaine ne porte pas — qui parle, quelles pièces, quel message cité.
//
// Module PUR, sans `server-only` ni valeur de `@relvo/db` : les types
// seulement, pour que les tests unitaires et les scripts l'importent.

/** Un compte de messagerie chez son fournisseur, tel que la base le garde. */
export type CompteDeMessagerie = {
  /** `ChannelConfig.provider` — brut : un `null` retombe sur l'agrégateur. */
  provider: string | null;
  /** `ChannelConfig.externalAccountId` ; `null` tant que le canal n'est pas relié. */
  externalAccountId: string | null;
};

/** Le canal qui reçoit, vu de la frontière : où ranger chez nous, où lire chez lui. */
export type CanalDeMessagerie = CompteDeMessagerie & {
  accountId: string;
  channelId: string;
};

/**
 * Le message auquel un autre répond, tel que le fournisseur le dit (M29.7) :
 * son identifiant chez lui — celui que garde `Message.externalId` —, son
 * auteur en identifiant interne, son texte.
 */
export type Citation = {
  messageExternalId: string | null;
  auteur: string | null;
  texte: string | null;
};

/** Un message qui vient d'arriver, traduit par son fournisseur. */
export type MessageDeMessagerie =
  | {
      sens: "recu";
      externalId: string;
      entrant: IngestInboundWhatsAppInput;
      /** Qui parle, pour l'annuaire des identifiants (M29.1). */
      auteur: IdentiteNotee[];
      /** Le message porte-t-il des pièces ? Faux : on ne demande rien à personne. */
      aDesPieces: boolean;
      /**
       * Ses pièces, DÉCRITES sans être lues (M25.3) — de quoi décider avant de
       * télécharger. Un fournisseur qui doit relire le message pour le savoir
       * le fait ici, et se rabat de lui-même sur ce qu'il avait.
       */
      pieces(): Promise<PieceDeMessagerie[]>;
      /**
       * Le message cité. `undefined` : le fournisseur ne le dit pas avec le
       * message, il faut le lui demander (`messageCite`) ; `null` : il ne cite
       * rien.
       */
      cite: Citation | null | undefined;
    }
  | {
      sens: "envoye";
      externalId: string;
      /** `null` quand le message ne dit pas son fil : rien à ranger. */
      sortant: IngestOutboundWhatsAppInput | null;
      /** Le dirigeant lui-même : c'est ainsi que l'annuaire apprend son identifiant. */
      auteur: IdentiteNotee[];
    };

/**
 * Un message RELU dans un fil (M25.10), traduit par son fournisseur. Le texte
 * seul revient : un message qui n'en porte pas est laissé, et compté comme
 * non retrouvé.
 */
export type MessageRelu =
  | { sens: "recu"; entrant: IngestInboundWhatsAppInput }
  | { sens: "envoye"; sortant: IngestOutboundWhatsAppInput }
  | { sens: "laisse"; motif: "evenement" | "sans-texte" | "sans-expediteur" };

/** Un fil à relire : son identifiant chez le fournisseur, et ce que la conversation en sait. */
export type FilARelire = {
  channelId: string;
  chatId: string;
  groupe: boolean;
  /** Fil direct : l'interlocuteur, tel que la conversation le porte. */
  interlocuteur: string | null;
};

/** Où retrouver un message chez le fournisseur : son identifiant, et son fil. */
export type MessageChezLeFournisseur = {
  externalMessageId: string;
  externalThreadId: string | null;
};

/**
 * Ce qu'il faut faire pour relier : partir sur la PAGE du fournisseur
 * (l'agrégateur), ou demander un CODE à saisir dans WhatsApp, pour la session
 * que le fournisseur vient de préparer (le serveur de l'organisation).
 */
/** Un identifiant du fournisseur, et celui de WhatsApp qui le remplace. */
export type Renommage = { ancien: string; neuf: string };

export type Liaison =
  | { mode: "page"; url: string }
  | { mode: "code"; session: string };

/**
 * Ce qu'un fournisseur sait faire d'une messagerie. Chaque méthode est
 * BEST-EFFORT côté réseau et dit son échec par sa valeur (`null`, `false`) ou
 * par une exception que l'appelant traite ; aucune ne touche la base.
 */
export interface FournisseurMessagerie {
  readonly nom: ChannelProvider;
  /** Relier un canal préparé ; `null` quand le fournisseur n'est pas configuré. */
  relier(args: {
    channelId: string;
    retour: RetourConnexion;
  }): Promise<Liaison | null>;
  /** Relier à nouveau le MÊME compte, sans rien supprimer. */
  reconnecter(args: {
    channelId: string;
    externalAccountId: string;
    retour: RetourConnexion;
  }): Promise<Liaison | null>;
  /**
   * RELIER PAR UN CODE (M51.11) — pour un fournisseur qui n'a pas de page à
   * lui : il rend le code à saisir dans WhatsApp pour ce numéro. Absent chez
   * un fournisseur qui relie sur sa page. Lève une `DomainError` quand il ne
   * peut pas le donner.
   */
  demanderLeCode?(args: {
    channelId: string;
    /** Le numéro, tel que la messagerie l'écrit : « +33612345678 ». */
    numero: string;
  }): Promise<{ code: string }>;
  /**
   * Où en est une liaison par code, pour l'écran qui l'attend ; `null` quand
   * rien n'est en route ou que le fournisseur ne répond pas.
   */
  etatDeLaLiaison?(
    channelId: string,
  ): Promise<"attente" | "reliee" | "cle-d-acces" | "echec" | null>;
  /**
   * Les identifiants de WHATSAPP derrière ceux que ce fournisseur donne
   * (M51.15) — pour un compte qui le QUITTE : ses groupes, et ses messages
   * depuis une date. Seul un fournisseur qui a ses propres identifiants en
   * parle. Lève s'il ne répond pas : un passage ne se fait pas sur une
   * traduction incomplète.
   */
  identifiantsDeWhatsApp?(args: {
    externalAccountId: string;
    depuis: Date;
  }): Promise<{ groupes: Renommage[]; messages: Renommage[] }>;
  /** L'état du compte chez le fournisseur ; `null` quand il ne le dit pas (#53). */
  etatDuCompte(externalAccountId: string): Promise<ChannelConfigStatus | null>;
  /**
   * Retire chez le fournisseur ce qu'il tient pour ce canal (suppression d'un
   * canal, d'un compte) — y compris ce qu'un canal préparé mais jamais relié
   * y a laissé. `true` quand il n'y reste rien.
   */
  retirer(canal: {
    channelId: string;
    externalAccountId: string | null;
  }): Promise<boolean>;
  /**
   * Le service répond-il ? Pour un serveur que l'organisation héberge, qui
   * peut se taire sans que la messagerie du dirigeant y soit pour rien
   * (M51.10) ; un fournisseur tiers répond `true`.
   */
  joignable(): Promise<boolean>;
  /** Écrit dans un fil existant — le port d'envoi du domaine, implémenté. */
  ecrire(message: OutboundWhatsApp): Promise<{ messageId: string | null }>;
  /** Le nom d'un fil et sa nature — le port d'annuaire du domaine, implémenté. */
  decrireLeFil(
    compte: CompteDeMessagerie,
    chatId: string,
  ): Promise<WhatsAppChatIdentity | null>;
  /** Les participants d'un fil, tels que l'annuaire les note. Lève si le fournisseur ne répond pas. */
  participants(
    compte: CompteDeMessagerie,
    chatId: string,
  ): Promise<IdentiteNotee[]>;
  /** Les messages d'un fil depuis une date, DU PLUS RÉCENT AU PLUS ANCIEN, page par page. */
  relireLeFil(
    compte: CompteDeMessagerie,
    fil: FilARelire,
    args: { after: Date; cursor: string | null },
  ): Promise<{ items: MessageRelu[]; cursor: string | null }>;
  /** Les octets d'une pièce, pour la ranger dans le stockage. */
  lireUnePiece(
    compte: CompteDeMessagerie,
    piece: MessageChezLeFournisseur & { pieceId: string },
  ): Promise<{ bytes: Uint8Array; contentType: string | null }>;
  /** Cette erreur de `lireUnePiece` dit-elle que le fournisseur n'a pas, ou plus, la pièce ? */
  estIntrouvable(error: unknown): boolean;
  /** Le message que celui-ci cite ; `null` s'il n'en cite aucun, ou s'il est inconnu. */
  messageCite(
    compte: CompteDeMessagerie,
    message: MessageChezLeFournisseur,
  ): Promise<Citation | null>;
}
