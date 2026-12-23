import { z } from "zod";
import { sansAccent } from "@/lib/contacts";

// LE PARCOURS « CRÉER UNE ACTIVITÉ » (M46.4, planches `B-Activite-*`) — ce qui
// s'y décide sans écran : ses mots, ce que le compte garde en route (le
// brouillon), ce que chaque écran laisse passer, ce qui part à la création, et
// ce que le dernier écran en dit. Pur — `parcours-activite.test.ts` le tient.
//
// Une question par écran : son nom ; sa couleur, avec un aperçu ; son métier,
// si c'en est un ; sa messagerie, qu'on NOTE sans la relier ; ses dossiers,
// modifiables ; puis « elle est prête ». L'activité se crée en entrant sur le
// dernier écran, d'un geste (`fonderLActivite`, dans le domaine).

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
    toucher: "Ou d’un toucher :",
    pris: "Une activité porte déjà ce nom.",
  },
  couleur: {
    titre: "Sa couleur.",
    texte: "Elle marquera ses sujets et ses tâches, partout.",
    groupe: "Couleur de l’activité",
    apercu: "Aperçu",
  },
  metier: {
    titre: "Son métier.",
    texte: "Je lirai ses messages avec ces mots-là.",
    chercher: "Chercher un métier",
    autre: "Un autre métier…",
    ecrire: "Son métier, en quelques mots",
    aucunTrouve: "Aucun métier ne porte ce nom : écrivez le sien.",
    sans: "Ce n’est pas un métier",
  },
  messagerie: {
    titre: "Sa messagerie.",
    texte:
      "Où reçoit-elle ses messages ? Notez-le ici : nous relierons ce qui ne l’est pas juste après.",
    adresses: "Ses adresses e-mail",
    adresse: "Une adresse e-mail",
    aide: "Une adresse Gmail, ou une adresse pro que vous lisez dans Gmail.",
    ajouter: "Ajouter une adresse",
    numero: "Son numéro WhatsApp",
    ecrireLeNumero: "06 12 34 56 78",
    aRelier: "À relier",
    dejaRelie: "Déjà relié",
    plusieurs: "Une adresse ou un numéro peut servir plusieurs activités.",
    pasUneAdresse: "Ce n’est pas une adresse e-mail.",
    pasUnNumero: "Ce n’est pas un numéro de téléphone.",
    plusTard: "Plus tard",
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
    suite: "Passer à la suite",
    terminer: "Terminer",
    autre: "Créer une autre activité",
  },
} as const;

/** Ce qu'on propose d'un toucher, sous le champ du nom. */
export const NOMS_D_UN_TOUCHER = ["Personnel", "Mon association"] as const;

export const NOM_D_ACTIVITE_MAX = 80;
export const NOM_DE_DOSSIER_MAX = 80;
export const DOSSIERS_MAX = 20;

/** Le métier qui s'écrit à la main, et « ce n'est pas un métier ». */
export const METIER_ECRIT = "autre";
export const SANS_METIER = "aucun";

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
  /** La clé d'un métier, `METIER_ECRIT`, `SANS_METIER` — ou rien encore. */
  metier: z.string().max(60).nullable().default(null),
  metierEcrit: z.string().max(200).default(""),
  adresses: z.array(z.string().max(254)).max(20).default([]),
  numero: z.string().max(40).default(""),
  /** WhatsApp, déjà relié, sert cette activité. */
  whatsapp: z.boolean().default(true),
  dossiers: z.array(dossier).max(DOSSIERS_MAX).default([]),
  /** Le métier dont les dossiers ont été proposés : en changer les repropose. */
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

/** Le métier est-il dit ? Un métier proposé, ou un métier écrit qui a ses mots. */
export function metierPret(
  b: Pick<BrouillonDActivite, "metier" | "metierEcrit">,
): boolean {
  if (b.metier === null) return false;
  return b.metier !== METIER_ECRIT || b.metierEcrit.trim() !== "";
}

/** Le métier tel qu'il s'écrit sur l'activité : son nom, ses mots, ou rien. */
export function metierEnClair(
  b: Pick<BrouillonDActivite, "metier" | "metierEcrit">,
  metiers: readonly MetierPropose[],
): string | null {
  if (b.metier === METIER_ECRIT) return b.metierEcrit.trim() || null;
  return metiers.find((m) => m.cle === b.metier)?.nom ?? null;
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
 * Les dossiers à montrer en arrivant sur l'écran : ceux du métier la première
 * fois, et de nouveau si le métier a changé ; sinon ceux qu'on a retouchés.
 */
export function dossiersALEcran(
  b: Pick<BrouillonDActivite, "metier" | "dossiers" | "dossiersDe">,
  metiers: readonly MetierPropose[],
): Pick<BrouillonDActivite, "dossiers" | "dossiersDe"> {
  if (b.dossiersDe === b.metier) {
    return { dossiers: b.dossiers, dossiersDe: b.dossiersDe };
  }
  const proposes = metiers.find((m) => m.cle === b.metier)?.dossiers ?? [];
  return {
    dossiers: proposes.map((d) => ({ nom: d.nom, icone: d.icone })),
    dossiersDe: b.metier,
  };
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
