import { jourDecale, jourParis } from "@relvo/db/temps";
import { urlEchangeRelvo } from "@/lib/echanges-regles";
import type { IconeDeParcours } from "@/lib/parcours";

// LE PORTAIL DE RELVO (M43.1, planches `R-Nouveau`, `R-Calme`, `R-Fil`) — ses
// règles pures, tenues par `test/relvo-portail.test.ts`. Un seul écran pour
// parler à Relvo : ce qu'il demande en tête, une ligne par échange qui attend
// et une ligne vivante pour ce qu'il fait ; puis ce qu'on peut lui demander,
// et les derniers échanges. Dès qu'on lui parle, ses demandes se replient en
// une seule ligne, épinglée sous l'en-tête : elles n'entrent jamais dans le fil.

/** Une ligne de « Relvo vous demande ». */
export type LigneDeDemande = {
  cle: string;
  href: string;
  titre: string;
  /** Où on en est : « 2 questions », « 128 fils lus sur 212 ». */
  sousTitre: string;
  /** Relvo y travaille : la ligne respire, et n'attend rien de nous. */
  enCours: boolean;
  /** Où il en est de ce travail, de 0 à 1 — null quand il ne sait pas encore. */
  part: number | null;
  /** Elle attend une réponse : elle compte dans la pastille. */
  attend: boolean;
};

/**
 * Le prochain parcours à faire, sous ce que Relvo demande (M46.2, planche
 * `B-Retrouver-Relvo`) : une ligne, une seule, qui ne compte pas dans la
 * pastille rouge — un parcours se propose, il n'attend pas de réponse.
 */
export type LigneDeParcoursAFaire = {
  href: string;
  nom: string;
  icone: IconeDeParcours;
  /** « Parcours · 2 étapes · il vous en reste 2 » */
  dire: string;
};

/** Ce qu'une lecture qui tourne dit sur sa ligne, et la part faite quand elle se connaît. */
export function avancementDeLecture(l: {
  messagesImported: number;
  messagesTriaged: number;
  candidatesTotal?: number | null;
  importDone?: boolean;
}): { sousTitre: string; part: number | null } {
  if (l.importDone && l.candidatesTotal != null && l.candidatesTotal > 0) {
    const lus = Math.min(l.messagesTriaged, l.candidatesTotal);
    return {
      sousTitre: `${lus} ${lus > 1 ? "fils lus" : "fil lu"} sur ${l.candidatesTotal}`,
      part: lus / l.candidatesTotal,
    };
  }
  // Tant que la boîte se synchronise, le total n'est pas connu : pas de barre.
  if (l.messagesImported === 0) return { sousTitre: "Ça commence", part: null };
  return {
    sousTitre: `${l.messagesImported} ${l.messagesImported > 1 ? "messages reçus" : "message reçu"}, la boîte se synchronise`,
    part: null,
  };
}

/**
 * La pastille rouge, en mots — celle du disque du dock et celle de la ligne
 * repliée du portail : elles comptent la même chose, des ÉCHANGES qui
 * attendent une réponse.
 */
export function motDeLAttente(n: number): string {
  return n > 1
    ? `${n} échanges attendent votre réponse`
    : `${n} échange attend votre réponse`;
}

/** Ce que la ligne repliée dit de l'ensemble : combien attendent, et si Relvo travaille. */
export function resumeDesDemandes(lignes: readonly LigneDeDemande[]): {
  attendent: number;
  travaille: boolean;
} {
  return {
    attendent: lignes.filter((l) => l.attend).length,
    travaille: lignes.some((l) => l.enCours),
  };
}

/**
 * La place de ce qui suit les demandes : quand Relvo demande, ses lignes
 * passent devant — moins de suggestions, moins de derniers échanges.
 */
export function mesureDuPortail(demandes: number): {
  suggestions: number;
  derniers: number;
} {
  return demandes > 0
    ? { suggestions: 2, derniers: 2 }
    : { suggestions: 4, derniers: 3 };
}

/**
 * Ce qu'on peut demander à Relvo, hors de toute page : des phrases qu'on
 * dirait, dont une nomme un sujet du compte quand il y en a un en cours.
 */
export function suggestionsGenerales(sujet: string | null): string[] {
  return [
    "Qu’ai-je à faire aujourd’hui ?",
    ...(sujet ? [`Où en est ${sujet} ?`] : []),
    "Quels sujets attendent une réponse ?",
    "Qu’est-ce qui est urgent aujourd’hui ?",
  ];
}

/**
 * Quand un échange a eu lieu, au plus court : l'heure aujourd'hui, « hier »,
 * sinon le jour — en jours civils français (PITFALLS #55).
 */
export function quandLEchange(quand: Date, maintenant: Date): string {
  const jour = jourParis(quand);
  if (jour === jourParis(maintenant)) {
    return quand.toLocaleTimeString("fr-FR", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Europe/Paris",
    });
  }
  if (jour === jourDecale(maintenant, -1).toISOString().slice(0, 10)) {
    return "hier";
  }
  return quand.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Paris",
    ...(quand.getUTCFullYear() !== maintenant.getUTCFullYear()
      ? { year: "numeric" }
      : {}),
  });
}

/** Une ligne de l'historique : un échange à soi, ou un échange de Relvo terminé. */
export type EchangeDeLHistorique = {
  cle: string;
  href: string;
  titre: string;
  /** Ce qui en est sorti, en une ligne. */
  resume: string;
  /** Quand, au plus court. */
  quand: string;
};

/**
 * L'HISTORIQUE (M43.4) fond les échanges du dirigeant et ceux de Relvo qui
 * sont terminés, les plus récents d'abord. Un échange à soi se rouvre et se
 * relit (`?reprendre=`) ; un échange de Relvo se relit à son adresse.
 */
export function historiqueFondu(
  aSoi: readonly {
    id: string;
    title: string;
    summary: string;
    page: string | null;
    lastTurnAt: Date;
  }[],
  deRelvo: readonly {
    cle: string;
    titre: string;
    resume: string;
    finLe: string;
  }[],
  maintenant: Date,
  opts: { limite?: number; retour?: "historique" } = {},
): EchangeDeLHistorique[] {
  const retour = opts.retour ? `&retour=${opts.retour}` : "";
  const lignes = [
    ...aSoi.map((e) => ({
      le: e.lastTurnAt,
      cle: e.id,
      href: `/relvo?reprendre=${encodeURIComponent(e.id)}${e.page ? `&from=${encodeURIComponent(e.page)}` : ""}${retour}`,
      titre: e.title,
      resume: e.summary,
    })),
    ...deRelvo.map((e) => ({
      le: new Date(e.finLe),
      cle: e.cle,
      href: urlEchangeRelvo(
        e.cle,
        opts.retour ? "/relvo/historique" : "/relvo",
      ),
      titre: e.titre,
      resume: e.resume,
    })),
  ].sort((a, b) => b.le.getTime() - a.le.getTime());
  return (opts.limite ? lignes.slice(0, opts.limite) : lignes).map(
    ({ le, ...ligne }) => ({ ...ligne, quand: quandLEchange(le, maintenant) }),
  );
}
