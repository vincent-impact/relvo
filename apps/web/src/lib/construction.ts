import { ACTIVITES } from "@/lib/activites";
import { jourDeParis, PARIS, quandLeDernierMessage } from "@/lib/contacts";
import { ACTIVITE, BOITE, WHATSAPP, adresseDuParcours } from "@/lib/parcours";
import {
  type ChoixDuMetier,
  type MetierPropose,
  metierEnClair,
  metierRelu,
  NOM_D_ACTIVITE_MAX,
  nomPris,
} from "@/lib/parcours-activite";
import { adresseDUneAutreBoite } from "@/lib/parcours-boite";
import { adresseDuRelais } from "@/lib/parcours-relais";
import { adresseDuPassage } from "@/lib/parcours-whatsapp";
import { AUCUN_FILTRE, adresseDesSujets } from "@/lib/sujets";

// L'ESPACE DE CONSTRUCTION (M45, planches `A-*`) — ses règles, pures : où
// vivent ses écrans, ce que la bande d'une activité dit d'elle, ce qui est
// déplié. Sujets est l'espace de travail ; ici on construit et on relie —
// activités, dossiers, messageries, instructions. Les composants
// (`components/activites/`) ne font que rendre.

/** L'arborescence : une page ouverte depuis Paramètres. */
export { ACTIVITES };

/** Les trois onglets de la fiche d'une activité, dans l'ordre. */
export const ONGLETS_D_ACTIVITE = [
  { cle: "messageries", mot: "Messageries" },
  { cle: "dossiers", mot: "Dossiers" },
  { cle: "instructions", mot: "Instructions" },
] as const;

export type OngletDActivite = (typeof ONGLETS_D_ACTIVITE)[number]["cle"];

/** L'onglet qu'une adresse demande (`?onglet=`) ; sans demande, ses messageries. */
export function ongletDemande(demande: string | null | undefined) {
  return (
    ONGLETS_D_ACTIVITE.find((o) => o.cle === demande)?.cle ?? "messageries"
  );
}

/** La fiche d'une activité — sur ses messageries, ou sur l'onglet nommé. */
export function ficheDeLActivite(id: string, onglet?: OngletDActivite): string {
  const page = `${ACTIVITES}/${id}`;
  return onglet && onglet !== "messageries" ? `${page}?onglet=${onglet}` : page;
}

const compte = (n: number, un: string, plusieurs: string) =>
  `${n} ${n > 1 ? plusieurs : un}`;

/** Ce qui relie une activité : ses boîtes e-mail, par leur adresse, et WhatsApp. */
export type MessageriesDActivite = {
  boites: readonly { nom: string }[];
  whatsapp: boolean;
};

/**
 * Ce que la bande d'une activité dit d'elle (planche `A-Arbre`) : ses
 * messageries, puis ses dossiers — « 4 boîtes · WhatsApp · 3 dossiers ». Une
 * seule boîte se nomme (« coach@exemple.fr ») ; sans boîte ni WhatsApp, elle le dit.
 */
export function direDeLActivite(
  a: MessageriesDActivite & { dossiers: number },
): string {
  const messageries = [
    a.boites.length === 1
      ? a.boites[0]!.nom
      : a.boites.length > 1
        ? compte(a.boites.length, "boîte", "boîtes")
        : null,
    a.whatsapp ? "WhatsApp" : null,
  ].filter(Boolean);
  return [
    ...(messageries.length > 0 ? messageries : ["Aucune messagerie"]),
    a.dossiers > 0
      ? compte(a.dossiers, "dossier", "dossiers")
      : "Aucun dossier",
  ].join(" · ");
}

/**
 * Une activité SANS MESSAGERIE (M45.2) : ni boîte ni WhatsApp ne la sert. Elle
 * n'est pas bloquée — on y range à la main, Relvo y range ce qu'on lui dit —,
 * mais rien n'y arrive seul : elle porte « À relier ».
 */
export function sansMessagerie(a: MessageriesDActivite): boolean {
  return a.boites.length === 0 && !a.whatsapp;
}

/** L'étiquette de la bande, dans l'arborescence. */
export const MOT_A_RELIER = "À relier";

/**
 * L'étiquette ambre de la bande d'une activité, ou rien : une messagerie à
 * reconnecter passe devant — c'est elle que la page Paramètres annonce, et
 * la bande mène à la fiche où elle se reconnecte.
 */
export function etiquetteDeLActivite(
  a: MessageriesDActivite & { aReconnecter: boolean },
): string | null {
  if (a.aReconnecter) return MOT_A_RECONNECTER;
  return sansMessagerie(a) ? MOT_A_RELIER : null;
}

/** Ce que sa fiche en dit, à la place de la phrase de l'onglet. */
export const SANS_MESSAGERIE = {
  titre: "Aucune messagerie",
  phrase: "Sans boîte ni WhatsApp, je ne peux rien ranger dans cette activité.",
} as const;

/** Toucher un dossier ouvre la page Sujets, filtrée sur lui. */
export function sujetsDuDossier(activityId: string, dossierId: string): string {
  return adresseDesSujets({
    ouverte: "encours",
    activite: activityId,
    filtres: { ...AUCUN_FILTRE, dossier: dossierId },
  });
}

/** Où l'appareil retient ce qu'on a replié ou déplié — un confort, pas une donnée. */
export const CLE_DES_PLIS = "relvo.activites.plis";

/**
 * Une activité est-elle dépliée ? La première l'est, les autres non — c'est
 * l'arbre tel qu'il s'ouvre —, et `basculees` retient celles qu'on a touchées
 * depuis. Tout peut se replier.
 */
export function estDepliee(
  id: string,
  premiere: string | null,
  basculees: ReadonlySet<string>,
): boolean {
  return (id === premiere) !== basculees.has(id);
}

/** Ce que fait le chevron d'une bande, dit à un lecteur d'écran. */
export function motDuPli(nom: string, depliee: boolean): string {
  return `${depliee ? "Replier" : "Déplier"} ${nom}`;
}

/**
 * « Ajouter une activité » (M45.9) : il n'y a pas de feuille pour cela — la
 * ligne lance le parcours « Créer une activité », qui ramène ici.
 */
export const AJOUTER_UNE_ACTIVITE = {
  mot: "Ajouter une activité",
  href: adresseDuParcours(ACTIVITE.cle, ACTIVITES),
} as const;

/** Un compte sans activité : la page le dit, et dit comment en avoir une. */
export const AUCUNE_ACTIVITE = {
  titre: "Aucune activité",
  detail:
    "Une activité, c’est une entreprise, une association, ou « Personnel » : elle range vos sujets et porte ses messageries.",
  lien: { href: AJOUTER_UNE_ACTIVITE.href, mot: "Créer ma première activité" },
} as const;

/**
 * Un compte qui ATTEND SON PASSAGE aux activités (M37, `passageAttendu`) : il
 * n'en a pas encore, et n'en crée pas — elles arrivent avec ses sujets rangés.
 * La page le dit, sans geste.
 */
export const ACTIVITES_EN_CHEMIN = {
  titre: "Vos activités arrivent",
  detail:
    "Relvo range vos sujets dans vos activités : elles arrivent ici. D’ici là, rien ne change — vos sujets, vos tâches et vos messages sont à leur place.",
} as const;

// ── La fiche d'une activité (M45.3, planches `A-Fiche-*`) ────────────────────

/** Ce que chaque onglet dit de lui, sous la rangée. */
export const MOT_DES_MESSAGERIES =
  "Ce qui arrive ici est rangé dans cette activité.";
export const MOT_DES_DOSSIERS =
  "Des dossiers pour ranger les sujets de cette activité.";
/** Un dossier maintenu ouvre son menu : le modifier, le déplacer, le supprimer. */
export const MOT_DU_MAINTIEN = "Maintenez un dossier pour le modifier.";
export const MOT_DES_INSTRUCTIONS =
  "Ce que Relvo doit savoir ou faire pour cette activité. Les instructions qui valent partout sont chez Relvo.";

type Nommee = { id: string; name: string };

/** Une boîte, pour ce que la fiche en dit. */
export type BoiteDeFiche = {
  nom: string;
  /** Toutes les activités qu'elle sert. */
  activites: readonly Nommee[];
  dernierMessage: Date | string | null;
  enLecture: boolean;
  /**
   * Ce que son fournisseur dit de son accès ; rien pour une boîte sans
   * configuration, qui n'a personne à qui le demander.
   */
  statut: string | null;
  /** Le fournisseur qui la lit. */
  provider: string | null;
  /**
   * Relvo a proposé de la relier à nouveau avec Google, et elle passe encore
   * par un intermédiaire (M45.10).
   */
  aPasserAuRelais?: boolean;
  /** Ce qui l'empêche de lire sans qu'elle soit à reconnecter (M51.10). */
  empechement?: Empechement | null;
};

/**
 * Ce qui empêche une messagerie de lire SANS que le dirigeant ait à la
 * reconnecter (M51.10) : WhatsApp a bloqué son numéro pour un temps — il faut
 * attendre, la relier à nouveau n'y change rien — ; ou le serveur de Relvo ne
 * répond plus — ce n'est pas de son fait.
 */
export type Empechement =
  | { nature: "bloque"; jusqua: Date | string | null }
  | { nature: "interrompu" };

/** Les mots de ces deux états, sur la ligne et en tête de la feuille. */
export const MOT_BLOQUE = "Bloqué par WhatsApp";
export const MOT_INTERROMPU = "Service interrompu";
/** L'échéance, quand WhatsApp l'a dite, prend la place de « pour un temps ». */
const phraseDuBlocage = (quand: string | null) =>
  `WhatsApp a bloqué ce numéro ${quand ?? "pour un temps"}. Il n’y a rien à faire qu’attendre : le relier à nouveau ne lève pas le blocage.`;
const PHRASE_DE_L_INTERRUPTION =
  "Relvo ne joint plus son serveur WhatsApp. Ce n’est pas de votre fait : vos messages reviendront dès qu’il répond.";

/**
 * Jusqu'à quand, à l'échelle où cela se lit : « jusqu’à 18 h 30 » aujourd'hui,
 * « jusqu’à demain 14 h », « jusqu’à lundi » dans la semaine, puis « jusqu’au
 * 28 déc. ». Rien quand WhatsApp ne l'a pas dit, ou que c'est passé.
 */
export function jusquA(
  date: Date | string | null | undefined,
  now: Date,
): string | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime()) || d <= now) return null;
  const jours = Math.round(
    (Date.parse(jourDeParis(d)) - Date.parse(jourDeParis(now))) / 86_400_000,
  );
  const [h, m] = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(d)
    .split(":");
  // Insécable : « 14 h » ne se coupe pas en fin de ligne.
  const heure =
    m === "00" ? `${Number(h)}\u00a0h` : `${Number(h)}\u00a0h\u00a0${m}`;
  if (jours <= 0) return `jusqu’à ${heure}`;
  if (jours === 1) return `jusqu’à demain ${heure}`;
  if (jours < 7) {
    return `jusqu’à ${new Intl.DateTimeFormat("fr-FR", {
      timeZone: PARIS,
      weekday: "long",
    }).format(d)}`;
  }
  return `jusqu’au ${new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    day: "numeric",
    month: "short",
  }).format(d)}`;
}

/**
 * Une boîte que Relvo ne peut plus lire (M45.5) : son fournisseur dit autre
 * chose que « connectée ». Une boîte sans configuration n'a rien à reconnecter.
 */
export const aReconnecter = (boite: { statut: string | null }) =>
  boite.statut !== null && boite.statut !== "connected";

/** Le mot qui alerte, dans la liste et en tête de la feuille. */
export const MOT_A_RECONNECTER = "À reconnecter";

/**
 * Depuis quand une boîte se tait : « hier », « lundi », « le 9 déc. », « 9 h 12 »
 * — la date de son dernier message, à dire derrière « depuis ».
 */
export function depuisLeDernierMessage(
  date: Date | string | null,
  now: Date,
): string | null {
  return quandLeDernierMessage(date, now)?.replace(/^à /, "") ?? null;
}

/**
 * Le nom d'une activité derrière « à » : « à VM Coaching », « au Comptoir des
 * Arènes », « aux Halles ». L'article du nom se fond, comme on le dit.
 */
export function aLActivite(nom: string): string {
  const article = /^(le|les)\s+(.+)$/i.exec(nom.trim());
  if (!article) return `à ${nom.trim()}`;
  return `${article[1]!.toLowerCase() === "le" ? "au" : "aux"} ${article[2]}`;
}

/** « au Comptoir des Arènes et à VM Coaching ». */
export function auxActivites(activites: readonly Nommee[]): string {
  const mots = activites.map((a) => aLActivite(a.name));
  return mots.length <= 1
    ? (mots[0] ?? "")
    : `${mots.slice(0, -1).join(", ")} et ${mots.at(-1)}`;
}

/** Les AUTRES activités qu'une boîte sert, vue d'une fiche. */
const lesAutres = (boite: BoiteDeFiche, activityId: string) =>
  boite.activites.filter((a) => a.id !== activityId);

/** Les onglets, avec leur compte : les messageries qui servent l'activité, ses dossiers, ses instructions. */
export function ongletsDeLActivite(
  fiche: {
    boites: readonly BoiteDeFiche[];
    whatsapp: BoiteDeFiche | null;
    dossiers: readonly unknown[];
    instructions: readonly unknown[];
  },
  activityId: string,
) {
  const sert = (b: BoiteDeFiche) =>
    b.activites.some((a) => a.id === activityId);
  const comptes: Record<OngletDActivite, number> = {
    messageries:
      fiche.boites.filter(sert).length +
      (fiche.whatsapp && sert(fiche.whatsapp) ? 1 : 0),
    dossiers: fiche.dossiers.length,
    instructions: fiche.instructions.length,
  };
  return ONGLETS_D_ACTIVITE.map((o) => ({ ...o, compte: comptes[o.cle] }));
}

/**
 * Ce qu'une ligne dit sous son nom : une phrase, et si elle demande
 * l'attention. `aReconnecter` : la phrase suit le mot « À reconnecter », seul
 * en ambre — `dire` peut alors être vide. `avecGoogle` : elle suit « À relier
 * avec Google », en violet — une invitation, pas une alerte.
 */
export type DireDUneBoite = {
  dire: string;
  alerte: boolean;
  aReconnecter: boolean;
  avecGoogle: boolean;
  /**
   * WhatsApp à relier à nouveau (M51.15) : la phrase suit « À relier à
   * nouveau », en violet — une invitation, comme pour une boîte.
   */
  aNouveau?: true;
  /**
   * La phrase suit « Bloqué par WhatsApp », en ambre, ou « Service
   * interrompu », en gris (M51.10) — ni l'un ni l'autre n'appelle un geste.
   */
  empeche: Empechement["nature"] | null;
};

const ordinaire = (dire: string): DireDUneBoite => ({
  dire,
  alerte: false,
  aReconnecter: false,
  avecGoogle: false,
  empeche: null,
});

/** Une messagerie empêchée : « Bloqué par WhatsApp · jusqu’à demain 14 h », « Service interrompu ». */
function direDeLEmpechement(e: Empechement, now: Date): DireDUneBoite {
  return {
    ...ordinaire(e.nature === "bloque" ? (jusquA(e.jusqua, now) ?? "") : ""),
    empeche: e.nature,
  };
}
const enAlerte = (dire: string): DireDUneBoite => ({
  ...ordinaire(dire),
  alerte: true,
});

/** Une boîte à reconnecter : « À reconnecter · plus rien depuis hier ». */
function direDeLaPanne(boite: BoiteDeFiche, now: Date): DireDUneBoite {
  const depuis = depuisLeDernierMessage(boite.dernierMessage, now);
  return {
    ...ordinaire(depuis ? `plus rien depuis ${depuis}` : ""),
    aReconnecter: true,
  };
}

/**
 * La ligne d'une boîte e-mail (planches `A-Fiche-Messageries`, `A-Boite-Alerte`) :
 * ce qui compte le plus, d'abord — Relvo ne peut plus la lire ; elle ne sert
 * aucune activité (rien ne dit où ranger ce qu'elle reçoit) ; puis « E-mail »
 * et : elle sert aussi une autre activité ; Relvo la lit encore ; sinon, quand
 * elle a reçu son dernier message. Une boîte À RELIER AVEC GOOGLE (M45.10,
 * planche `A-Boite-Google-Liste`) le dit à la place d'« E-mail ».
 */
export function direDeLaBoite(
  boite: BoiteDeFiche,
  activityId: string,
  now: Date,
): DireDUneBoite {
  if (aReconnecter(boite)) return direDeLaPanne(boite, now);
  if (boite.activites.length === 0) return enAlerte("Ne sert aucune activité");
  const autres = lesAutres(boite, activityId);
  const quand = quandLeDernierMessage(boite.dernierMessage, now);
  const suite =
    autres.length > 0
      ? `sert aussi ${auxActivites(autres)}`
      : boite.enLecture
        ? "lecture en cours"
        : quand
          ? `dernier message ${quand}`
          : null;
  if (boite.aPasserAuRelais) {
    return { ...ordinaire(suite ?? ""), avecGoogle: true };
  }
  return ordinaire(suite ? `E-mail · ${suite}` : "E-mail");
}

/**
 * La ligne de WhatsApp (planches `A-Fiche-Messageries`, `A-Fiche-Relier`). Il
 * est unique : chaque fiche le montre, qu'il la serve ou non, et dit qui
 * d'autre il sert.
 */
export function direDeWhatsApp(
  boite: BoiteDeFiche,
  activityId: string,
  now: Date,
): DireDUneBoite & { sert: boolean } {
  const sert = boite.activites.some((a) => a.id === activityId);
  // Ce qui ne dépend pas du dirigeant se dit d'abord, et à la place de « À
  // reconnecter » : il n'a rien à reconnecter.
  if (boite.empechement) {
    return { sert, ...direDeLEmpechement(boite.empechement, now) };
  }
  if (aReconnecter(boite)) return { sert, ...direDeLaPanne(boite, now) };
  // Relvo a proposé de le relier à nouveau : la ligne le dit, en violet, à la
  // place de ce qu'il sert — c'est ce qu'il y a à faire.
  if (boite.aPasserAuRelais) {
    const quand = quandLeDernierMessage(boite.dernierMessage, now);
    return {
      sert,
      ...ordinaire(quand ? `dernier message ${quand}` : ""),
      aNouveau: true,
    };
  }
  const autres = lesAutres(boite, activityId);
  if (!sert) {
    return autres.length > 0
      ? { sert, ...ordinaire(`Sert ${auxActivites(autres)}`) }
      : { sert, ...enAlerte("Ne sert aucune activité") };
  }
  if (autres.length > 0) {
    return { sert, ...ordinaire(`Sert aussi ${auxActivites(autres)}`) };
  }
  const quand = quandLeDernierMessage(boite.dernierMessage, now);
  return {
    sert,
    ...ordinaire(
      quand ? `Dernier message ${quand}` : "Ne sert que cette activité",
    ),
  };
}

/**
 * LES MESSAGERIES D'UN COMPTE QUI ATTEND SES ACTIVITÉS (M37) : la page
 * Activités les lui montre, faute de fiche où les trouver — pour qu'il voie que
 * Relvo les lit, et qu'il reconnecte celle qui se tait.
 */
export const MESSAGERIES_EN_ATTENTE = { titre: "Vos messageries" } as const;

/**
 * La ligne d'une messagerie HORS D'UNE FICHE : à reconnecter, sinon ce qu'on
 * sait d'elle de plus récent. Rien n'y dit ce qu'elle sert — le compte n'a pas
 * encore d'activité à lui faire servir.
 */
export function direDeLaMessagerie(
  boite: BoiteDeFiche,
  now: Date,
): DireDUneBoite {
  if (boite.empechement) return direDeLEmpechement(boite.empechement, now);
  if (aReconnecter(boite)) return direDeLaPanne(boite, now);
  const quand = quandLeDernierMessage(boite.dernierMessage, now);
  return ordinaire(
    boite.enLecture
      ? "Lecture en cours"
      : quand
        ? `Dernier message ${quand}`
        : "Aucun message reçu",
  );
}

/**
 * « Relier une boîte e-mail », depuis la fiche d'une activité : le geste lance
 * le parcours (M46.5), qui dit ce que Google demandera avant d'y partir, puis
 * ramène à la fiche. La boîte reliée de là sert cette activité.
 */
export const RELIER_UNE_BOITE = { geste: "Relier une boîte e-mail" } as const;

export function relierUneBoiteDepuis(activityId: string): string {
  return adresseDUneAutreBoite(
    adresseDuParcours(BOITE.cle, ficheDeLActivite(activityId)),
    { activite: activityId },
  );
}

/**
 * « Relier avec Google », dans la feuille d'une boîte à relier à nouveau
 * (M45.10) : le même parcours, pour CETTE boîte — il ramène à la fiche.
 */
export function relierAvecGoogleDepuis(
  activityId: string,
  channelId: string,
): string {
  return adresseDuRelais(channelId, ficheDeLActivite(activityId));
}

/**
 * « Relier à nouveau », dans la feuille de WhatsApp (M51.15) : le parcours du
 * passage, pour CE WhatsApp — il ramène à la fiche.
 */
export function relierWhatsAppANouveauDepuis(
  activityId: string,
  channelId: string,
): string {
  return adresseDuPassage(channelId, ficheDeLActivite(activityId));
}

/** « Relier WhatsApp », sur la fiche d'une activité : son parcours (M46.7), qui y ramène. */
export function relierWhatsAppDepuis(activityId: string): string {
  return `${adresseDuParcours(WHATSAPP.cle, ficheDeLActivite(activityId))}&activite=${encodeURIComponent(activityId)}`;
}

/** Dix boîtes sont reliées : il n'y a plus de place. */
export const PLUS_DE_PLACE =
  "Dix boîtes e-mail sont reliées à ce compte : retirez-en une pour en relier une autre.";

// ── Une boîte, sa feuille (M45.4, planches `A-Boite`, `A-Boite-Changer`, `A-Boite-Retirer`) ──

/** Ce que la feuille dit de l'accès à une boîte : un point, un mot, une phrase. */
export type EtatDeBoite = {
  /** `neutre` : rien ne se lit, et le dirigeant n'y peut rien (M51.10). */
  ton: "ok" | "alerte" | "neutre";
  titre: string;
  phrase: string | null;
  /** Faux : aucun geste ne la rétablit — ni « Reconnecter », ni rien. */
  aReconnecter: boolean;
};

/** Le relais Google lit cette boîte : c'est chez lui qu'on la reconnecte. */
const parGoogle = (boite: { provider: string | null }) =>
  boite.provider === "gmail";

/**
 * L'état d'une boîte, en tête de sa feuille. Reliée, elle dit ce qu'on sait
 * d'elle de plus récent : Relvo la lit encore, ou quand elle a reçu son dernier
 * message — jamais une date de lecture qu'on n'a pas. À RECONNECTER (M45.5,
 * planche `A-Boite-Reconnecter`), Relvo dit qui ne le laisse plus lire, et
 * depuis quand il n'a rien reçu.
 */
export function etatDeLaBoite(
  boite: Pick<
    BoiteDeFiche,
    "dernierMessage" | "enLecture" | "statut" | "provider"
  >,
  now: Date,
): EtatDeBoite {
  if (aReconnecter(boite)) {
    const depuis = depuisLeDernierMessage(boite.dernierMessage, now);
    const cause = parGoogle(boite)
      ? "Google ne me laisse plus lire cette boîte."
      : "Je ne peux plus lire cette boîte.";
    return {
      ton: "alerte",
      titre: MOT_A_RECONNECTER,
      phrase: depuis
        ? `${cause} Je n’ai rien reçu d’elle depuis ${depuis}.`
        : cause,
      aReconnecter: true,
    };
  }
  const quand = quandLeDernierMessage(boite.dernierMessage, now);
  return {
    ton: "ok",
    titre: "Connectée",
    phrase: boite.enLecture
      ? "Je lis son courrier récent."
      : quand
        ? `Dernier message ${quand}`
        : "Aucun message reçu pour l’instant.",
    aReconnecter: false,
  };
}

/**
 * Le bouton qui reconnecte : chez Google pour une boîte du relais ; une boîte
 * que l'agrégateur lit encore se reconnecte chez lui, sans nommer Google.
 */
export const motDeLaReconnexion = (boite: { provider: string | null }) =>
  parGoogle(boite) ? "Reconnecter avec Google" : "Reconnecter";

/** « Le Comptoir des Arènes et VM Coaching » — les activités qu'une boîte sert, nommées. */
export function nomsDesActivites(activites: readonly Nommee[]): string {
  const noms = activites.map((a) => a.name);
  return noms.length <= 1
    ? (noms[0] ?? "Aucune activité")
    : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
}

/** Les mots de la feuille d'une boîte. */
export const FEUILLE_DE_BOITE = {
  sertA: "Elle sert à",
  modifier: "Modifier",
  retirer: "Retirer cette boîte",
  /** La règle de rangement, dite par Relvo sous les interrupteurs. */
  regle:
    "Avec une seule activité, tout ce qui arrive s’y range. Avec plusieurs, je range chaque message d’après ce qu’il concerne. Ce qui est déjà rangé ne bouge pas.",
  enregistrer: "Enregistrer",
} as const;

/** Le titre de la feuille où l'on change ce qu'une boîte sert : « contact@exemple.fr sert à ». */
export const titreDuSertA = (nom: string) => `${nom} sert à`;

/** Le jeu d'activités a-t-il changé ? L'ordre ne compte pas. */
export function aChangeDActivites(
  avant: readonly string[],
  apres: ReadonlySet<string>,
): boolean {
  return avant.length !== apres.size || avant.some((id) => !apres.has(id));
}

/**
 * Retirer une boîte (planche `A-Boite-Retirer`) : le seul geste de la page qui
 * efface. La feuille dit ce qu'il emporte, et qu'il ne se défait pas.
 */
/**
 * UN GESTE QUI EFFACE BEAUCOUP PREND DU TEMPS, ET LE DIT : son bouton tourne
 * et nomme ce qu'il fait, une phrase dit d'attendre. Jamais un écran figé.
 */
export const ATTENTE_D_UN_RETRAIT = {
  enCours: "Retrait en cours…",
  attente:
    "J’efface ses messages : cela peut prendre une minute. Gardez Relvo ouvert.",
} as const;

/** Un retrait qui n'aboutit pas n'a rien effacé : il se dit, et se réessaie. */
export const ECHEC_DU_RETRAIT =
  "Le retrait n’a pas abouti : rien n’a été effacé. Réessayez dans un instant.";

/** Une suppression d'activité qui n'aboutit pas : on ne promet pas que rien n'a bougé. */
export const ECHEC_DE_LA_SUPPRESSION =
  "La suppression n’a pas abouti. Réessayez dans un instant.";

export function retraitDeLaBoite(nom: string) {
  return {
    question: `Retirer ${nom} ?`,
    phrase:
      "Les messages et les pièces reçus par cette boîte seront effacés de Relvo, et la boîte sera déconnectée. Cela ne se défait pas.",
    confirmer: "Retirer la boîte",
    garder: "Annuler",
    fait: `${nom} est retirée.`,
    ...ATTENTE_D_UN_RETRAIT,
  } as const;
}

// ── WhatsApp, sa feuille (M45.6, planche `A-WhatsApp`) ───────────────────────

/** Les mots de la feuille de WhatsApp. */
export const FEUILLE_DE_WHATSAPP = {
  titre: "WhatsApp",
  sertA: "Il sert à",
  /** Ce qu'un interrupteur fait, dit par Relvo sous la liste. */
  regle:
    "Un seul WhatsApp par compte. Débranché d’une activité, il n’y range plus rien.",
  retirer: "Retirer WhatsApp",
  reconnecter: "Reconnecter WhatsApp",
  /** Sans WhatsApp relié : la ligne qui le relie, depuis la fiche d'une activité. */
  relier: "Relier WhatsApp",
} as const;

/** Ce que fait l'interrupteur de la ligne, dit à un lecteur d'écran. */
export const motDeLInterrupteur = (activite: string) =>
  `WhatsApp sert ${aLActivite(activite)}`;

/**
 * L'état de WhatsApp, en tête de sa feuille : « Connecté », son numéro et
 * quand il a reçu son dernier message ; à reconnecter, depuis quand il se tait.
 */
export function etatDeWhatsApp(
  boite: Pick<BoiteDeFiche, "dernierMessage" | "statut" | "empechement"> & {
    numero: string | null;
  },
  now: Date,
): EtatDeBoite {
  // Le serveur de Relvo ne répond plus : en gris, ce n'est pas une alerte.
  if (boite.empechement?.nature === "interrompu") {
    return {
      ton: "neutre",
      titre: MOT_INTERROMPU,
      phrase: PHRASE_DE_L_INTERRUPTION,
      aReconnecter: false,
    };
  }
  // WhatsApp a bloqué le numéro : on dit d'attendre, on ne relie pas à nouveau.
  if (boite.empechement?.nature === "bloque") {
    return {
      ton: "alerte",
      titre: MOT_BLOQUE,
      phrase: phraseDuBlocage(jusquA(boite.empechement.jusqua, now)),
      aReconnecter: false,
    };
  }
  if (aReconnecter(boite)) {
    const depuis = depuisLeDernierMessage(boite.dernierMessage, now);
    const cause = "Je ne peux plus lire vos messages WhatsApp.";
    return {
      ton: "alerte",
      titre: MOT_A_RECONNECTER,
      phrase: depuis ? `${cause} Je n’ai rien reçu depuis ${depuis}.` : cause,
      aReconnecter: true,
    };
  }
  const quand = quandLeDernierMessage(boite.dernierMessage, now);
  const morceaux = [boite.numero, quand ? `dernier message ${quand}` : null]
    .filter(Boolean)
    .join(" · ");
  return {
    ton: "ok",
    titre: "Connecté",
    phrase: morceaux
      ? morceaux.charAt(0).toUpperCase() + morceaux.slice(1)
      : null,
    aReconnecter: false,
  };
}

/** Retirer WhatsApp : ce que la confirmation dit. */
export const RETRAIT_DE_WHATSAPP = {
  question: "Retirer WhatsApp ?",
  phrase:
    "Les messages et les pièces reçus par WhatsApp seront effacés de Relvo, et il sera déconnecté. Cela ne se défait pas.",
  confirmer: "Retirer WhatsApp",
  garder: "Annuler",
  fait: "WhatsApp est retiré.",
  ...ATTENTE_D_UN_RETRAIT,
} as const;

// ── Les dossiers : en créer, les changer d'activité (M45.7, planches `A-Creer-Dossier`, `A-Deplacer`, `A-Glisser`) ──

/** Les mots de la feuille « Nouveau dossier ». */
export const NOUVEAU_DOSSIER = {
  geste: "Ajouter un dossier",
  titre: "Nouveau dossier",
  nom: "Nom du dossier",
  activite: "Activité",
  icone: "Icône",
  bouton: "Créer le dossier",
  fait: "Dossier créé",
} as const;

/** Un nom de dossier tient en une ligne. */
export const NOM_DE_DOSSIER_MAX = 80;

/**
 * Ce qui part à la création, ou rien tant qu'il manque un nom ou une
 * activité. La couleur n'est pas un choix : c'est celle de l'activité.
 */
export function nouveauDossier(saisie: {
  nom: string;
  activityId: string | null;
  icone: string | null;
}): { activityId: string; name: string; icon: string | null } | null {
  const name = saisie.nom.trim();
  if (!name || name.length > NOM_DE_DOSSIER_MAX || !saisie.activityId) {
    return null;
  }
  return { activityId: saisie.activityId, name, icon: saisie.icone };
}

/** Les mots de la feuille « Changer d'activité ». */
export const CHANGER_D_ACTIVITE = {
  titre: "Changer d’activité",
  bouton: "Déplacer le dossier",
} as const;

/**
 * Ce que le déplacement emporte, dit après le nom du dossier : « prend la
 * couleur de sa nouvelle activité. Ses 3 sujets le suivent. »
 */
export function suiteDuDeplacement(sujets: number): string {
  const couleur = "prend la couleur de sa nouvelle activité.";
  if (sujets <= 0) return couleur;
  return sujets === 1
    ? `${couleur} Son sujet le suit.`
    : `${couleur} Ses ${sujets} sujets le suivent.`;
}

/** La poignée d'un dossier, dite à un lecteur d'écran. */
export const motDeLaPoignee = (nom: string) => `Changer ${nom} d’activité`;

/** La consigne, pendant qu'on tient un dossier (planche `A-Glisser`). */
export function consigneDuDossier(activite: string | null): string {
  return activite
    ? `Relâchez pour passer dans ${activite}`
    : "Glissez-le sur une autre activité";
}

/** Le bandeau, une fois le dossier passé : il annule. */
export const bandeauDuDeplacement = (activite: string) =>
  `Passé dans ${activite}`;

// ── Le menu d'un dossier (M45.11) ────────────────────────────────────────────

/** Ce que le menu d'un dossier propose. */
export type GesteDeDossier = "modifier" | "deplacer" | "supprimer";

/**
 * Les gestes du menu. Un dossier ne change d'activité que s'il y en a une
 * autre ; il se modifie et se supprime toujours.
 */
export function gestesDuDossier(autres: number): GesteDeDossier[] {
  return autres > 0
    ? ["modifier", "deplacer", "supprimer"]
    : ["modifier", "supprimer"];
}

/** Les mots du menu d'un dossier et de la feuille « Modifier le dossier ». */
export const MENU_DE_DOSSIER = {
  modifier: "Modifier le dossier",
  deplacer: "Changer d’activité",
  supprimer: "Supprimer le dossier",
  enregistrer: "Enregistrer",
  fait: "Dossier modifié",
} as const;

/**
 * Ce qui part quand on enregistre un dossier modifié : ce qui a changé, et
 * rien d'autre — `null` quand rien n'a bougé, ou qu'il n'a plus de nom.
 */
export function dossierModifie(
  avant: { name: string; icon: string | null },
  saisie: { nom: string; icone: string | null },
): { name?: string; icon?: string | null } | null {
  const name = saisie.nom.trim();
  if (!name || name.length > NOM_DE_DOSSIER_MAX) return null;
  const change: { name?: string; icon?: string | null } = {};
  if (name !== avant.name) change.name = name;
  if (saisie.icone !== avant.icon) change.icon = saisie.icone;
  return Object.keys(change).length > 0 ? change : null;
}

/**
 * Supprimer un dossier n'efface rien : ses sujets restent dans son activité,
 * sans dossier. La feuille le dit, compté, avant de confirmer.
 */
export function suppressionDuDossier(
  nom: string,
  sujets: number,
  activite: string,
) {
  const phrase =
    sujets <= 0
      ? "Il ne range aucun sujet."
      : sujets === 1
        ? `Son sujet n’est pas effacé : il reste dans ${activite}, sans dossier.`
        : `Ses ${sujets} sujets ne sont pas effacés : ils restent dans ${activite}, sans dossier.`;
  return {
    question: `Supprimer ${nom} ?`,
    phrase,
    confirmer: "Supprimer le dossier",
    garder: "Annuler",
  } as const;
}

/** Le bandeau, une fois le dossier supprimé. */
export const bandeauDuDossierSupprime = (nom: string) => `${nom} est supprimé`;

// ── Le menu d'une activité, sa suppression (M45.8, planche `A-Supprimer`) ────

/** Ce que le menu d'une activité propose. */
export type GesteDActivite = "modifier" | "supprimer";

/**
 * Les gestes du menu : modifier, supprimer. La dernière activité d'un compte se
 * supprime comme les autres — supprimer efface, il n'y a rien à confier.
 */
export function gestesDeLActivite(): GesteDActivite[] {
  return ["modifier", "supprimer"];
}

/** Un nom d'activité tient en une ligne : la borne du parcours qui la crée. */
export { NOM_D_ACTIVITE_MAX };

// ── Modifier une activité (M45.12) ───────────────────────────────────────────

/** Les mots de la feuille « Modifier l'activité ». */
export const MODIFIER_L_ACTIVITE = {
  geste: "Modifier l’activité",
  nom: "Son nom",
  couleur: "Sa couleur",
  metier: "Son métier",
  bouton: "Enregistrer",
  fait: "Activité modifiée",
} as const;

/** Ce qu'on saisit d'une activité : les trois réglages de sa feuille. */
export type SaisieDActivite = ChoixDuMetier & {
  nom: string;
  couleur: string;
};

/**
 * Le métier d'une activité, tel que la feuille le montre : ses mots, ceux qui
 * sont des métiers proposés pris comme tels (`metierRelu`) ; sans métier, RIEN
 * n'est pris — ne pas avoir dit son métier n'est pas avoir dit « ce n'est pas
 * un métier ».
 */
export const metierSaisi = metierRelu;

/** La saisie peut-elle partir ? Un nom, que nulle autre activité ne porte. */
export function activitePrete(
  saisie: SaisieDActivite,
  autres: readonly string[],
): boolean {
  const nom = saisie.nom.trim();
  return (
    nom !== "" && nom.length <= NOM_D_ACTIVITE_MAX && !nomPris(nom, autres)
  );
}

/**
 * Ce qui part quand on enregistre une activité modifiée : ce qui a changé, et
 * rien d'autre — `null` quand rien n'a bougé. Plus aucun mot de pris, ou « ce
 * n'est pas un métier » : elle n'a plus de métier.
 */
export function activiteModifiee(
  avant: { name: string; color: string; metier: string | null },
  saisie: SaisieDActivite,
  metiers: readonly MetierPropose[],
): { name?: string; color?: string; metier?: string | null } | null {
  const change: { name?: string; color?: string; metier?: string | null } = {};
  const nom = saisie.nom.trim();
  if (nom !== avant.name) change.name = nom;
  if (saisie.couleur !== avant.color) change.color = saisie.couleur;
  const metier = metierEnClair(saisie, metiers);
  // Relu puis récrit, un métier garde ses mots : seul un vrai changement part.
  if (metier !== metierEnClair(metierRelu(avant.metier, metiers), metiers)) {
    change.metier = metier;
  }
  return Object.keys(change).length > 0 ? change : null;
}

/** Ce que la suppression d'une activité efface (`contenuDeLActivite`, dans le domaine). */
export type CeQuiSEfface = {
  dossiers: number;
  sujets: number;
  taches: number;
  instructions: number;
  conversations: number;
  contacts: number;
  /** Les messageries qui ne servent qu'elle : retirées. */
  messageries: readonly string[];
};

/**
 * SUPPRIMER UNE ACTIVITÉ EFFACE TOUT CE QU'ELLE PORTE. La feuille le dit sans
 * détour, COMPTÉ, avant qu'on confirme : ce qui est effacé, les messageries
 * qui partent avec elle, et le seul moyen de garder quelque chose — le
 * déplacer avant, à la main.
 */
export function suppressionDeLActivite(nom: string, contenu: CeQuiSEfface) {
  const ligne = (n: number, un: string, des: string): string[] =>
    n > 0 ? [n > 1 ? `${n} ${des}` : `1 ${un}`] : [];
  const efface = [
    ...ligne(contenu.dossiers, "dossier", "dossiers"),
    ...ligne(contenu.sujets, "sujet", "sujets"),
    ...ligne(contenu.taches, "tâche", "tâches"),
    ...ligne(contenu.conversations, "conversation", "conversations"),
    ...ligne(contenu.contacts, "contact", "contacts"),
    ...ligne(contenu.instructions, "instruction", "instructions"),
  ];
  const m = contenu.messageries;
  const liste =
    m.length <= 1
      ? (m[0] ?? "")
      : `${m.slice(0, -1).join(", ")} et ${m.at(-1)}`;
  return {
    question: `Supprimer ${nom} ?`,
    avertissement:
      efface.length + m.length === 0
        ? "Elle ne porte rien : il n’y a rien à effacer."
        : "Tout ce qu’elle porte est effacé, sans retour possible.",
    /** Ce qui est effacé, une ligne par chose, compté. */
    efface,
    /** Les messageries qui ne servent qu'elle : elles partent aussi. */
    messageries:
      m.length === 0
        ? null
        : m.length === 1
          ? `${liste} ne sert qu’elle : cette messagerie est retirée de Relvo, avec toutes ses conversations.`
          : `${liste} ne servent qu’elle : ces messageries sont retirées de Relvo, avec toutes leurs conversations.`,
    /** Le seul moyen d'en garder quelque chose. */
    avant:
      efface.length + m.length === 0
        ? null
        : "Pour garder un sujet, un dossier ou un contact, déplacez-le d’abord dans une autre activité.",
    confirmer: "Supprimer, et tout effacer",
    garder: "Annuler",
    enCours: "Suppression en cours…",
    attente:
      "J’efface tout ce qu’elle porte : cela peut prendre une minute. Gardez Relvo ouvert.",
  } as const;
}

/** Le bandeau, une fois l'activité supprimée. */
export function bandeauDeLaSuppression(nom: string) {
  return {
    mot: `${nom} est supprimée`,
    detail: "Tout ce qu’elle portait est effacé",
  };
}
