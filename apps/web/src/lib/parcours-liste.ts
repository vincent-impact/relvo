import {
  ACTIVITE,
  adresseDuParcours,
  BOITE,
  type CompteAuxParcours,
  concerne,
  type EtatDeParcours,
  INSTALLER,
  LES_PARCOURS,
  PARCOURS,
  type Parcours,
  tailleDuParcours,
  WHATSAPP,
} from "@/lib/parcours";
import { adresseDUneAutreBoite } from "@/lib/parcours-boite";

// OÙ RETROUVER LES PARCOURS (M46.2, planches `B-Retrouver-*`) — ses règles
// pures, tenues par `test/parcours-liste.test.ts`. Trois endroits lisent la
// même liste : la page Paramètres › Parcours (faits, à faire, « Rejouer »), la
// ligne de Paramètres qui y mène, et chez Relvo UNE ligne pour le prochain.
//
// Un parcours est FAIT quand il a été joué jusqu'au bout — ou quand le compte
// a déjà ce qu'il sert à faire : une activité, une boîte reliée, WhatsApp,
// Relvo sur son écran d'accueil. Un compte d'avant les parcours n'a pas à
// rejouer ce qu'il a construit.

/** Ce que le compte a déjà. `boites` : ses boîtes reliées, par leur adresse (« contact@exemple.fr »). */
export type FaitsDuCompte = {
  activites: number;
  boites: readonly string[];
  whatsapp: boolean;
  /**
   * Relvo a déjà été ouvert depuis son icône (`relvoEstInstalle`) : c'est
   * l'application installée qui le constate, et le compte le garde.
   */
  installee?: boolean;
  /**
   * Le compte ATTEND SON PASSAGE aux activités (M37, `passageAttendu`) : elles
   * arrivent avec sa carte, il n'en crée pas lui-même d'ici là.
   */
  attendSonPassage?: boolean;
};

/** Les parcours que les faits du compte valent : ils ne se proposent plus. */
export function dejaFaitsDuCompte(f: FaitsDuCompte): string[] {
  return [
    ...(f.activites > 0 ? [ACTIVITE.cle] : []),
    ...(f.boites.length > 0 ? [BOITE.cle] : []),
    ...(f.whatsapp ? [WHATSAPP.cle] : []),
    ...(f.installee ? [INSTALLER.cle] : []),
  ];
}

/**
 * Les parcours HORS DE PORTÉE du compte pour l'instant : ni faits, ni à faire —
 * ils ne se montrent pas. Un compte qui attend son passage n'a pas à créer
 * d'activité : sa carte les pose, et la jouer après lui serait impossible.
 */
export function horsDePortee(f: FaitsDuCompte): string[] {
  return f.attendSonPassage ? [ACTIVITE.cle] : [];
}

/** Ce qu'un parcours ne propose pas à la suite : ce qui est fait, et ce qui est hors de portée. */
export function aNePasProposer(f: FaitsDuCompte): string[] {
  return [...dejaFaitsDuCompte(f), ...horsDePortee(f)];
}

/**
 * Les parcours de CE compte : la chaîne, et les mises à jour annoncées depuis
 * qu'il existe — celles d'avant lui ne le concernent pas (`concerne`).
 */
export function parcoursDuCompte(
  compte: CompteAuxParcours,
  registre: readonly Parcours[] = PARCOURS,
): Parcours[] {
  return registre.filter((p) => concerne(p, compte));
}

export type LigneDeParcours = {
  parcours: Parcours;
  fait: boolean;
  /** « Fait · 3 activités », « À faire · 2 étapes ». */
  dire: string;
  /** Où il s'ouvre ; sa croix ramène à la page des parcours. */
  href: string;
  /** Le bouton d'un parcours fait : « Rejouer », « Une autre ». */
  geste: string | null;
};

const compte = (n: number, un: string, plusieurs: string) =>
  `${n} ${n > 1 ? plusieurs : un}`;

/** Ce qu'un parcours fait a laissé : les activités, la boîte. */
function ceQuIlEnReste(cle: string, f: FaitsDuCompte): string | null {
  if (cle === ACTIVITE.cle && f.activites > 0) {
    return compte(f.activites, "activité", "activités");
  }
  if (cle === BOITE.cle && f.boites.length > 0) {
    return f.boites.length === 1
      ? (f.boites[0] ?? null)
      : compte(f.boites.length, "boîte", "boîtes");
  }
  return null;
}

/** Le bouton d'un parcours qu'on n'a pas encore joué, quand Relvo le propose. */
export const COMMENCER = "Commencer";

/** Les lignes de la page Parcours, dans l'ordre du registre. */
export function lignesDesParcours(
  qui: CompteAuxParcours,
  etats: readonly EtatDeParcours[],
  faits: FaitsDuCompte,
  registre: readonly Parcours[] = PARCOURS,
  /** Où ramène la croix du parcours ouvert d'ici. */
  retour: string = LES_PARCOURS,
): LigneDeParcours[] {
  const joues = new Set([
    ...etats.filter((e) => e.faitLe).map((e) => e.cle),
    ...dejaFaitsDuCompte(faits),
  ]);
  const caches = new Set(horsDePortee(faits));
  const montres = parcoursDuCompte(qui, registre).filter(
    (p) => !caches.has(p.cle),
  );
  return montres.map((parcours) => {
    const fait = joues.has(parcours.cle);
    const reste = fait ? ceQuIlEnReste(parcours.cle, faits) : null;
    return {
      parcours,
      fait,
      dire: fait
        ? ["Fait", reste].filter(Boolean).join(" · ")
        : `À faire · ${parcours.taille}`,
      href:
        // Rejouer « Relier une boîte e-mail », c'est en relier une de plus.
        fait && parcours.cle === BOITE.cle
          ? adresseDUneAutreBoite(adresseDuParcours(BOITE.cle, retour), {})
          : adresseDuParcours(parcours.cle, retour),
      geste: fait
        ? parcours.cle === ACTIVITE.cle
          ? "Une autre"
          : "Rejouer"
        : null,
    };
  });
}

export type BilanDesParcours = {
  faits: number;
  total: number;
  aFaire: number;
  /** De 0 à 1. */
  part: number;
  /** « 3 parcours faits » */
  direFaits: string;
  /** « sur 5 » */
  direTotal: string;
  /** « 2 à faire », « Tous faits » — aussi la phrase de la ligne de Paramètres. */
  direReste: string;
};

/** Ce que la page compte en tête, et ce que la ligne de Paramètres en dit. */
export function bilanDesParcours(
  lignes: readonly Pick<LigneDeParcours, "fait">[],
): BilanDesParcours {
  const total = lignes.length;
  const faits = lignes.filter((l) => l.fait).length;
  const aFaire = total - faits;
  return {
    faits,
    total,
    aFaire,
    part: total > 0 ? faits / total : 1,
    direFaits: `${faits} parcours ${faits > 1 ? "faits" : "fait"}`,
    direTotal: `sur ${total}`,
    direReste: aFaire > 0 ? `${aFaire} à faire` : "Tous faits",
  };
}

/**
 * LE PROCHAIN PARCOURS, chez Relvo (planche `B-Retrouver-Relvo`) : le premier
 * qui reste à faire, en une ligne — « Parcours · 2 étapes · il vous en reste
 * 2 ». Rien quand tout est joué. Elle ne compte pas dans la pastille rouge.
 */
export function prochainParcours(
  lignes: readonly LigneDeParcours[],
  retour: string,
): { parcours: Parcours; href: string; dire: string } | null {
  const reste = lignes.filter((l) => !l.fait);
  const premier = reste[0];
  if (!premier) return null;
  return {
    parcours: premier.parcours,
    href: adresseDuParcours(premier.parcours.cle, retour),
    dire:
      reste.length > 1
        ? `${tailleDuParcours(premier.parcours)} · il vous en reste ${reste.length}`
        : tailleDuParcours(premier.parcours),
  };
}
