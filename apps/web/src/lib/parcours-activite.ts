import { z } from "zod";
import { sansAccent } from "@/lib/contacts";
import { relierLAdresse } from "@/lib/parcours-boite";

// LE PARCOURS « CRÉER UNE ACTIVITÉ » (M46.4, planches `B-Activite-*`) — ce qui
// s'y décide sans écran : ses mots, ce que le compte garde en route (le
// brouillon), ce que chaque écran laisse passer, ce qui part à la création, et
// ce que le dernier écran en dit. Pur — `parcours-activite.test.ts` le tient.
//
// Une question par écran : son nom ; sa couleur, avec un aperçu ; son métier,
// en un ou plusieurs mots, si c'en est un ; ses messageries, qu'on NOTE sans
// les relier ; ses dossiers, modifiables ; puis « elle est prête ».
// L'activité se crée en entrant sur le dernier écran, d'un geste
// (`fonderLActivite`, dans le domaine).
//
// C'EST UN PARCOURS DE FORMULAIRES : chaque écran se VALIDE, d'un bouton —
// rien ne s'y glisse, rien ne s'y remet à plus tard (`ecran.tsx`,
// `formulaire`).

/** Ses écrans, dans l'ordre : leur rang est celui de la barre. */
export const ECRANS_DE_L_ACTIVITE = [
  "nom",
  "couleur",
  "metier",
  "messagerie",
  "dossiers",
  "prete",
] as const;
export type EcranDeLActivite = (typeof ECRANS_DE_L_ACTIVITE)[number];

export const rangDeLEcran = (ecran: EcranDeLActivite) =>
  ECRANS_DE_L_ACTIVITE.indexOf(ecran);

export const MOTS_DE_L_ACTIVITE = {
  nom: {
    premiere: "Créons votre première activité.",
    autre: "Une nouvelle activité.",
    texte:
      "Une entreprise, une association, votre vie personnelle : ce que je dois suivre pour vous.",
    champ: "Son nom",
    exemple: "Exemple : Personnel, Mon association, Mon entreprise.",
    pris: "Une activité porte déjà ce nom.",
  },
  /** Le bouton qui valide un écran et mène au suivant. */
  continuer: "Continuer",
  couleur: {
    titre: "Sa couleur.",
    texte: "Elle marquera ses sujets et ses tâches, partout.",
    groupe: "Couleur de l’activité",
    apercu: "Aperçu",
  },
  metier: {
    titre: "Son métier.",
    texte:
      "Je lirai ses messages avec ces mots-là. Choisissez-en un ou plusieurs, ajoutez les vôtres.",
    chercher: "Chercher ou ajouter un métier",
    ajouter: "Ajouter un mot",
    ecrire: "Votre mot",
    aucunTrouve: "Aucun métier ne porte ce nom : ajoutez-le.",
    plein: "Six mots au plus : retirez-en un pour en ajouter un autre.",
    sans: "Ce n’est pas un métier",
  },
  messagerie: {
    titre: "Ses messageries.",
    texte: "Renseignez ici toutes les boîtes de messagerie de votre activité.",
    adresses: "Ses adresses e-mail",
    adresse: "Une adresse e-mail",
    aide: "Une adresse Gmail, ou une adresse pro que vous lisez dans Gmail.",
    ajouter: "Ajouter une adresse",
    numero: "Son numéro WhatsApp",
    ecrireLeNumero: "06 12 34 56 78",
    aRelier: "À relier",
    dejaRelie: "Déjà relié",
    /** Ce que dit l'interrupteur d'une messagerie déjà reliée. */
    sert: (quoi: string) => `${quoi} sert cette activité`,
    plusieurs: "Une adresse ou un numéro peut servir plusieurs activités.",
    pasUneAdresse: "Ce n’est pas une adresse e-mail.",
    pasUnNumero: "Ce n’est pas un numéro de téléphone.",
  },
  dossiers: {
    titre: "Ses dossiers.",
    texte:
      "Je les propose pour ranger ses sujets. Retirez-en, ajoutez-en, touchez une icône pour la changer.",
    texteSans:
      "Ils rangent ses sujets. Ajoutez-en maintenant, ou plus tard depuis sa fiche.",
    ajouter: "Ajouter un dossier",
    nouveau: "Nouveau dossier",
    nomDuDossier: "Nom du dossier",
    icone: "Icône",
    ajouterLeDossier: "Ajouter le dossier",
    creer: "Créer l’activité",
    aucun: "Aucun dossier pour l’instant",
    dejaLa: "Un dossier porte déjà ce nom.",
  },
  prete: {
    plusTard:
      "Vous pourrez créer d’autres activités quand vous voudrez, dans Paramètres › Activités.",
    terminer: "Terminer",
    autre: "Créer une autre activité",
  },
} as const;

export const NOM_D_ACTIVITE_MAX = 80;
export const NOM_DE_DOSSIER_MAX = 80;
export const DOSSIERS_MAX = 20;

/** Ce qu'un métier porte de mots, proposés et ajoutés ; et la longueur d'un mot ajouté. */
export const MOTS_DU_METIER_MAX = 6;
export const MOT_DU_METIER_MAX = 30;

/** Un métier proposé, tel que le domaine le donne (`METIERS`). */
export type MetierPropose = {
  cle: string;
  nom: string;
  dossiers: readonly { nom: string; icone: string }[];
};

const dossier = z.object({
  nom: z.string().max(NOM_DE_DOSSIER_MAX),
  icone: z.string().max(40).nullable(),
});
export type DossierDuBrouillon = z.infer<typeof dossier>;

const creee = z.object({
  id: z.string(),
  nom: z.string(),
  dossiers: z.number().int().min(0),
  /** Ce qui était déjà relié, et la sert. */
  reliees: z.array(z.string()),
  /** Ce qui est noté, à relier ensuite. */
  notees: z.array(
    z.object({ type: z.enum(["email", "whatsapp"]), value: z.string() }),
  ),
});
export type ActiviteCreee = z.infer<typeof creee>;

const brouillon = z.object({
  nom: z.string().max(200).default(""),
  couleur: z.string().max(20).nullable().default(null),
  /** Les métiers proposés qu'on a pris — leurs clés, dans l'ordre où on les a pris. */
  metiers: z.array(z.string().max(60)).max(MOTS_DU_METIER_MAX).default([]),
  /** Les mots qu'on a ajoutés soi-même. */
  mots: z
    .array(z.string().max(MOT_DU_METIER_MAX))
    .max(MOTS_DU_METIER_MAX)
    .default([]),
  /** « Ce n'est pas un métier » : dit, et non pas seulement rien de pris. */
  sansMetier: z.boolean().default(false),
  adresses: z.array(z.string().max(254)).max(20).default([]),
  numero: z.string().max(40).default(""),
  /** WhatsApp, déjà relié, sert cette activité. */
  whatsapp: z.boolean().default(true),
  dossiers: z.array(dossier).max(DOSSIERS_MAX).default([]),
  /** Les métiers dont les dossiers ont été proposés (`signatureDuMetier`) : en changer les repropose. */
  dossiersDe: z.string().max(60).nullable().default(null),
  /** Créée : il ne reste que le dernier écran. */
  creee: creee.nullable().default(null),
});
export type BrouillonDActivite = z.infer<typeof brouillon>;

export const BROUILLON_VIDE: BrouillonDActivite = brouillon.parse({});

/** Ce que le compte avait gardé, relu sans lui faire confiance. */
export function lireLeBrouillon(brut: unknown): BrouillonDActivite {
  const lu = brouillon.safeParse(brut ?? {});
  return lu.success ? lu.data : BROUILLON_VIDE;
}

/**
 * L'écran où l'on reprend : le dernier seulement si l'activité est créée, et
 * jamais un autre quand elle l'est — on ne la crée pas deux fois.
 */
export function ecranDeReprise(
  etape: number,
  b: Pick<BrouillonDActivite, "creee">,
): number {
  const dernier = rangDeLEcran("prete");
  if (b.creee) return dernier;
  return Number.isInteger(etape) && etape > 0 && etape < dernier ? etape : 0;
}

// ── 1. Son nom ───────────────────────────────────────────────────────────────

export const titreDuNom = (aDejaUneActivite: boolean) =>
  aDejaUneActivite
    ? MOTS_DE_L_ACTIVITE.nom.autre
    : MOTS_DE_L_ACTIVITE.nom.premiere;

/** Le nom est-il pris ? Sans casse ni accent — le domaine reste juge. */
export function nomPris(nom: string, prises: readonly string[]): boolean {
  const n = sansAccent(nom);
  return n !== "" && prises.some((p) => sansAccent(p) === n);
}

export function nomPret(nom: string, prises: readonly string[]): boolean {
  const n = nom.trim();
  return n !== "" && n.length <= NOM_D_ACTIVITE_MAX && !nomPris(n, prises);
}

// ── 2. Sa couleur ────────────────────────────────────────────────────────────

/** La première couleur qu'aucune activité ne porte ; toutes prises, la première. */
export function couleurProposee(
  palette: readonly string[],
  prises: readonly string[],
): string {
  return palette.find((c) => !prises.includes(c)) ?? palette[0]!;
}

// ── 3. Son métier ────────────────────────────────────────────────────────────

/** Les métiers qu'une recherche garde — sans casse ni accent. */
export function metiersTrouves<M extends { nom: string }>(
  metiers: readonly M[],
  recherche: string,
): M[] {
  const r = sansAccent(recherche);
  return r
    ? metiers.filter((m) => sansAccent(m.nom).includes(r))
    : [...metiers];
}

/** Ce qu'on a dit du métier : des métiers proposés, des mots ajoutés — ou que ce n'en est pas un. */
export type ChoixDuMetier = Pick<
  BrouillonDActivite,
  "metiers" | "mots" | "sansMetier"
>;

export const SANS_CHOIX_DE_METIER: ChoixDuMetier = {
  metiers: [],
  mots: [],
  sansMetier: false,
};

const combien = (c: ChoixDuMetier) => c.metiers.length + c.mots.length;

/** Reste-t-il de la place pour un mot de plus ? */
export const metierPlein = (c: ChoixDuMetier) =>
  combien(c) >= MOTS_DU_METIER_MAX;

/** Le métier est-il dit ? Au moins un mot, proposé ou ajouté. */
export function metierPret(c: ChoixDuMetier): boolean {
  return combien(c) > 0;
}

/** Prend un métier proposé, ou le rend. En prendre un, c'est dire que c'en est un. */
export function basculerLeMetier(c: ChoixDuMetier, cle: string): ChoixDuMetier {
  if (c.metiers.includes(cle)) {
    return { ...c, metiers: c.metiers.filter((m) => m !== cle) };
  }
  if (metierPlein(c)) return c;
  return { ...c, metiers: [...c.metiers, cle], sansMetier: false };
}

/** Un mot tel qu'il s'ajoute : sans virgule — elle sépare les mots —, sans espace autour. */
export function motEcrit(saisie: string): string {
  return saisie
    .replace(/[,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MOT_DU_METIER_MAX)
    .trim();
}

/**
 * Ajoute le mot qu'on a écrit. Un métier proposé qui porte ce nom est PRIS,
 * pas recopié ; un mot déjà là ne s'ajoute pas deux fois.
 */
export function ajouterLeMot(
  c: ChoixDuMetier,
  saisie: string,
  metiers: readonly Pick<MetierPropose, "cle" | "nom">[],
): ChoixDuMetier {
  const mot = motEcrit(saisie);
  if (!mot) return c;
  const propose = metiers.find((m) => sansAccent(m.nom) === sansAccent(mot));
  if (propose) {
    return c.metiers.includes(propose.cle)
      ? c
      : basculerLeMetier(c, propose.cle);
  }
  if (c.mots.some((m) => sansAccent(m) === sansAccent(mot))) return c;
  if (metierPlein(c)) return c;
  return { ...c, mots: [...c.mots, mot], sansMetier: false };
}

export const retirerLeMot = (c: ChoixDuMetier, mot: string): ChoixDuMetier => ({
  ...c,
  mots: c.mots.filter((m) => m !== mot),
});

/** « Ce n'est pas un métier » : plus aucun mot. */
export const SANS_METIER: ChoixDuMetier = {
  metiers: [],
  mots: [],
  sansMetier: true,
};

/** Ce qu'on a écrit dans la recherche peut-il s'ajouter ? Un mot, que rien ne porte déjà. */
export function motAAjouter(
  c: ChoixDuMetier,
  recherche: string,
  metiers: readonly Pick<MetierPropose, "nom">[],
): string | null {
  const mot = motEcrit(recherche);
  if (!mot) return null;
  const deja = [...metiers.map((m) => m.nom), ...c.mots];
  return deja.some((d) => sansAccent(d) === sansAccent(mot)) ? null : mot;
}

/** Le métier tel qu'il s'écrit sur l'activité : ses mots, séparés d'une virgule — ou rien. */
export function metierEnClair(
  c: ChoixDuMetier,
  metiers: readonly Pick<MetierPropose, "cle" | "nom">[],
): string | null {
  if (c.sansMetier) return null;
  const mots = [
    ...c.metiers.flatMap((cle) => {
      const m = metiers.find((p) => p.cle === cle);
      return m ? [m.nom] : [];
    }),
    ...c.mots,
  ];
  return mots.length > 0 ? mots.join(", ") : null;
}

/**
 * Le métier d'une activité, RELU de ce qu'elle porte : un mot qui est un
 * métier proposé est pris, les autres sont ses mots à elle. Sans métier, RIEN
 * n'est pris — ne pas avoir dit son métier n'est pas avoir dit « ce n'est pas
 * un métier ».
 */
export function metierRelu(
  metier: string | null,
  metiers: readonly Pick<MetierPropose, "cle" | "nom">[],
): ChoixDuMetier {
  const lu: ChoixDuMetier = { metiers: [], mots: [], sansMetier: false };
  // Tel qu'elle le porte : un métier écrit avant cette règle garde tous ses
  // mots, si longs soient-ils — relire n'abrège rien.
  for (const brut of (metier ?? "").split(",")) {
    const mot = brut.replace(/\s+/g, " ").trim();
    if (!mot) continue;
    const propose = metiers.find((m) => sansAccent(m.nom) === sansAccent(mot));
    if (propose) {
      if (!lu.metiers.includes(propose.cle)) lu.metiers.push(propose.cle);
    } else if (!lu.mots.some((m) => sansAccent(m) === sansAccent(mot))) {
      lu.mots.push(mot);
    }
  }
  return lu;
}

/** Ce qui dit QUELS métiers proposent leurs dossiers : en changer les repropose. */
export function signatureDuMetier(c: ChoixDuMetier): string {
  return c.sansMetier ? "aucun" : [...c.metiers].sort().join("+");
}

// ── 4. Sa messagerie ─────────────────────────────────────────────────────────

/** Une adresse telle qu'on la note : sans espace, en minuscules ; `null` si ce n'en est pas une. */
export function adresseEcrite(brut: string): string | null {
  const a = brut.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a) ? a : null;
}

/** Un numéro plausible : des chiffres, sept à quinze — le domaine le met en forme. */
export function numeroEcrit(brut: string): string | null {
  const n = brut.trim();
  if (!n || /[^\d\s().+\-/]/.test(n)) return null;
  const chiffres = n.replace(/\D/g, "").length;
  return chiffres >= 7 && chiffres <= 15 ? n : null;
}

/** Ce que le compte a déjà relié : ses boîtes, et WhatsApp s'il l'est. */
export type MessageriesReliees = {
  adresses: readonly string[];
  whatsapp: string | null;
};

export const estReliee = (adresse: string, relie: MessageriesReliees) =>
  relie.adresses.includes(adresse);

/** Les adresses notées qu'aucune boîte ne porte encore : celles qui restent à relier. */
export const adressesARelier = (
  adresses: readonly string[],
  relie: MessageriesReliees,
) => adresses.filter((a) => !estReliee(a, relie));

/** Une boîte déjà reliée sert l'activité, ou ne la sert plus : un interrupteur. */
export function brancherLAdresse(
  adresses: readonly string[],
  adresse: string,
  sert: boolean,
): string[] {
  const sans = adresses.filter((a) => a !== adresse);
  return sert ? [...sans, adresse] : sans;
}

export type AjoutDAdresse =
  | { ok: true; adresses: string[] }
  | { ok: false; erreur: string };

/**
 * Note l'adresse en cours de saisie. Vide, ou déjà notée : rien ne change, et
 * ce n'est pas une faute. Mal écrite : elle est refusée, et dit pourquoi.
 */
export function noterLAdresse(
  adresses: readonly string[],
  saisie: string,
): AjoutDAdresse {
  if (!saisie.trim()) return { ok: true, adresses: [...adresses] };
  const adresse = adresseEcrite(saisie);
  if (!adresse) {
    return { ok: false, erreur: MOTS_DE_L_ACTIVITE.messagerie.pasUneAdresse };
  }
  return {
    ok: true,
    adresses: adresses.includes(adresse)
      ? [...adresses]
      : [...adresses, adresse],
  };
}

// ── 5. Ses dossiers ──────────────────────────────────────────────────────────

/**
 * Les dossiers à montrer en arrivant sur l'écran : ceux de ses métiers la
 * première fois — chacun une fois, dans l'ordre où on a pris les métiers —,
 * et de nouveau si les métiers ont changé ; sinon ceux qu'on a retouchés.
 */
export function dossiersALEcran(
  b: ChoixDuMetier & Pick<BrouillonDActivite, "dossiers" | "dossiersDe">,
  metiers: readonly MetierPropose[],
): Pick<BrouillonDActivite, "dossiers" | "dossiersDe"> {
  const signature = signatureDuMetier(b);
  if (b.dossiersDe === signature) {
    return { dossiers: b.dossiers, dossiersDe: b.dossiersDe };
  }
  const proposes: DossierDuBrouillon[] = [];
  for (const cle of b.sansMetier ? [] : b.metiers) {
    for (const d of metiers.find((m) => m.cle === cle)?.dossiers ?? []) {
      if (proposes.length >= DOSSIERS_MAX) break;
      if (proposes.some((p) => sansAccent(p.nom) === sansAccent(d.nom))) {
        continue;
      }
      proposes.push({ nom: d.nom, icone: d.icone });
    }
  }
  return { dossiers: proposes, dossiersDe: signature };
}

/** Le dossier qu'on ajoute est-il recevable ? Un nom, pas déjà là, de la place. */
export function dossierAAjouter(
  dossiers: readonly DossierDuBrouillon[],
  saisie: { nom: string; icone: string | null },
): { dossier: DossierDuBrouillon } | { refus: string | null } {
  const nom = saisie.nom.trim();
  if (!nom || nom.length > NOM_DE_DOSSIER_MAX) return { refus: null };
  if (dossiers.length >= DOSSIERS_MAX) return { refus: null };
  if (dossiers.some((d) => sansAccent(d.nom) === sansAccent(nom))) {
    return { refus: MOTS_DE_L_ACTIVITE.dossiers.dejaLa };
  }
  return { dossier: { nom, icone: saisie.icone } };
}

// ── La création ──────────────────────────────────────────────────────────────

/** Ce qui part au domaine (`fonderLActivite`), ou rien tant qu'il manque le nom ou la couleur. */
export function activiteACreer(
  b: BrouillonDActivite,
  metiers: readonly MetierPropose[],
  relie: MessageriesReliees,
  avecDossiers = true,
) {
  const name = b.nom.trim();
  if (!name || !b.couleur) return null;
  return {
    name,
    color: b.couleur,
    metier: metierEnClair(b, metiers),
    dossiers: avecDossiers
      ? b.dossiers.map((d) => ({ name: d.nom, icon: d.icone }))
      : [],
    adresses: b.adresses,
    // WhatsApp déjà relié : c'est lui qui la sert, si on l'a gardé.
    whatsapp: relie.whatsapp
      ? b.whatsapp
        ? relie.whatsapp
        : null
      : numeroEcrit(b.numero),
  };
}

export type ActiviteACreer = NonNullable<ReturnType<typeof activiteACreer>>;

// ── 6. Elle est prête ────────────────────────────────────────────────────────

export const titreDeLaFin = (nom: string) => `${nom} est prête.`;

/**
 * CE QUE FAIT LE BOUTON DU DERNIER ÉCRAN — il le dit lui-même, sans carte
 * au-dessus pour l'annoncer : relier l'adresse qu'elle a notée, ouvrir le
 * parcours qui suit, ou terminer quand il n'y a plus rien à faire.
 */
export function gesteDeLaFin(
  aRelier: string | null,
  suite: { nom: string } | null,
): string {
  if (aRelier) return relierLAdresse(aRelier);
  return suite ? suite.nom : MOTS_DE_L_ACTIVITE.prete.terminer;
}

const s = (n: number) => (n > 1 ? "s" : "");

/** Ce que le dernier écran dit de ce qui vient d'être créé : deux lignes. */
export function bilanDeLActivite(a: ActiviteCreee): string[] {
  const notees = a.notees.length;
  const reliees = a.reliees.length;
  const messagerie =
    notees + reliees === 0
      ? "Aucune messagerie pour l’instant : vous la relierez depuis sa fiche."
      : notees === 0
        ? reliees === 1
          ? "Sa messagerie est déjà reliée."
          : `Ses ${reliees} messageries sont déjà reliées.`
        : reliees === 0
          ? notees === 1
            ? "1 messagerie notée. Elle n’est pas encore reliée : c’est l’étape suivante."
            : `${notees} messageries notées. Aucune n’est encore reliée : c’est l’étape suivante.`
          : `${notees + reliees} messageries, dont ${reliees} déjà reliée${s(reliees)}. Le reste se relie à l’étape suivante.`;
  const dossiers =
    a.dossiers === 0
      ? "Aucun dossier pour l’instant : vous en ajouterez depuis sa fiche."
      : a.dossiers === 1
        ? "1 dossier prêt, à sa couleur."
        : `${a.dossiers} dossiers prêts, à sa couleur.`;
  return [messagerie, dossiers];
}
