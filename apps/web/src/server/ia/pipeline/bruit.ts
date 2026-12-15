// Filtre DÉTERMINISTE de la publicité (M7, tranche 4 ; `05 §9.5`, premier
// dispositif) — AVANT tout appel au modèle, zéro jeton. Un en-tête de
// désabonnement, un envoi marqué « bulk », un lien de désabonnement en fin de
// message : ces fils ne sollicitent personne et ne prolongent aucun sujet. Ils
// reçoivent un avis « rien à faire · publicité » avec sa règle, restent sans
// sujet, et allongent la série qui fait ignorer la conversation
// (`serieFaitIgnorer`, `../lecture/sans-appel`).
//
// Les signaux d'AUTOMATE — expéditeur sans réponse possible, en-tête
// auto-submitted, objet d'accusé ou de réponse automatique — ne concluent PAS
// ici : une confirmation de commande ou un accusé de réception est souvent le
// message qu'un sujet ouvert ATTENDAIT, et seul le modèle, qui voit les sujets
// ouverts, peut le rattacher (`05 §1.2`).
//
// Module PUR, sans base ni fournisseur. Les règles sont volontairement
// PRUDENTES : dans le doute, on laisse passer au modèle — un vrai message
// écarté coûte plus cher qu'une lecture.

export type EntreeBruit = {
  /** Adresse brute de l'expéditeur. */
  adresse: string | null;
  /** Nom d'affichage de l'expéditeur, s'il y en a un. */
  nom: string | null;
  objet: string | null;
  contenu: string;
  /**
   * En-têtes de l'e-mail, clés en minuscules, quand le transport les fournit.
   * Le webhook actuel ne les expose pas : le champ est là pour le jour où ils
   * arrivent, et les règles fonctionnent sans.
   */
  entetes?: Readonly<Record<string, string | readonly string[] | undefined>>;
};

export type VerdictBruit = {
  nature: "publicite";
  /** Nom court de la règle qui a conclu — journalisé, visible dans la liste à trier. */
  regle: string;
  raison: string;
};

/** Formules de désabonnement — cherchées en FIN de message, avec un lien. */
const DESABONNEMENT: RegExp =
  /(se |vous )?d[ée]sabonner|d[ée]sinscri(re|ption)|unsubscribe|ne plus recevoir (ces|nos|les) (e-?mails|messages|communications)|g[ée]rer (vos|mes) (pr[ée]f[ée]rences|abonnements)|manage (your )?(preferences|subscription)/i;

const LIEN = /https?:\/\/\S+/i;

function entete(entetes: EntreeBruit["entetes"], nom: string): string | null {
  if (!entetes) return null;
  const v = entetes[nom];
  if (v === undefined) return null;
  return Array.isArray(v) ? v.join(", ") : String(v);
}

/**
 * Rend un avis « rien à faire · publicité » quand une règle déterministe
 * conclut, sinon null — et null veut dire « au modèle de décider », pas « pas
 * de la publicité ».
 */
export function detecterBruitDeterministe(e: EntreeBruit): VerdictBruit | null {
  // 1. En-têtes, quand ils existent : les signaux les plus sûrs.
  if (entete(e.entetes, "list-unsubscribe")) {
    return {
      nature: "publicite",
      regle: "en-tete-desabonnement",
      raison: "Envoi en masse : l'e-mail porte un en-tête de désabonnement.",
    };
  }
  const precedence = entete(e.entetes, "precedence");
  if (precedence && /^(bulk|list|junk)$/i.test(precedence.trim())) {
    return {
      nature: "publicite",
      regle: "en-tete-precedence",
      raison:
        "Envoi en masse : l'e-mail est marqué « bulk » par son expéditeur.",
    };
  }

  // 2. Lien de désabonnement en fin de message : envoi en masse. Le corps doit
  //    porter un lien ET la formule dans son dernier tiers — un client qui écrit
  //    « je souhaite me désabonner » en deux lignes n'a ni lien ni fin de page.
  const contenu = e.contenu.trim();
  if (contenu.length >= 400 && LIEN.test(contenu)) {
    const queue = contenu.slice(Math.floor(contenu.length * (2 / 3)));
    if (DESABONNEMENT.test(queue)) {
      return {
        nature: "publicite",
        regle: "lien-desabonnement",
        raison:
          "Envoi en masse : le message se termine par un lien de désabonnement.",
      };
    }
  }

  return null;
}
