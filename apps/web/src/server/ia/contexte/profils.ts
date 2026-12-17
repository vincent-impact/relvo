import { coucheProduit, coucheProduitEchange, estimerJetons } from "../produit";
import { coucheCompteComplete, coucheDomaine } from "./couches";
import { briefCompte, ficheContact, ficheSujet } from "./fiches";
import { coucheInstant } from "./instant";
import type {
  BriefCompte,
  CompteContexte,
  ContactContexte,
  DomaineContexte,
  InstantContexte,
  SujetContexte,
  TacheContexte,
} from "./types";

// Un PROFIL par sollicitation (`05 §10.1`) : brouillon, étiquette de pièce
// jointe, échange — la lecture en cinq questions assemble le sien
// (`../lecture/contexte`). Chaque profil dit quelles couches il charge et dans
// quel ordre, et porte un BUDGET par couche, tenu par un test.
//
// ⚠️ `system` ne porte QUE la couche Produit ; tout ce qui varie par compte ou
// par appel va dans `prompt`, du plus stable au plus volatil (PITFALLS.md #49 :
// un octet changé dans le message système annule tout son cache).

export type Couche = "produit" | "compte" | "domaine" | "situation" | "instant";

export type Contexte = {
  system: string;
  prompt: string;
  /** Les blocs, couche par couche, pour la mesure et les tests. */
  couches: Record<Couche, string>;
};

export type Profil = "brouillon" | "etiquette-piece-jointe" | "echange";

/**
 * Budgets en jetons (estimés), par profil et par couche. Dépassement = test
 * rouge. La couche Produit vaut le socle plus deux secteurs (`BUDGET_PRODUIT`).
 */
export const BUDGETS: Record<Profil, Record<Couche, number>> = {
  brouillon: {
    produit: 3_700,
    compte: 1_600,
    domaine: 3_500,
    situation: 3_500,
    instant: 120,
  },
  "etiquette-piece-jointe": {
    produit: 3_700,
    compte: 0,
    domaine: 0,
    situation: 300,
    instant: 0,
  },
  // L'échange (M10) : la couche Produit porte en plus le socle de l'échange ;
  // la Situation est le brief et la fiche de la page, trois messages au plus.
  // Relevé avec le socle de l'échange, du bloc sur la tâche (M38.12).
  echange: {
    produit: 4_670,
    compte: 1_600,
    domaine: 3_500,
    situation: 3_000,
    instant: 150,
  },
};

/**
 * Jetons (estimés) du PRÉFIXE STABLE d'un contexte — ce que le cache de prompt
 * du fournisseur doit relire d'un appel au suivant sur le même compte : la
 * couche Produit (message système), puis les couches Compte et Domaine, en
 * tête du message utilisateur. Rendu au client (`prefixeStable`) et consigné
 * avec la mesure : confronté aux jetons lus en cache, c'est ce qui rend un
 * cache silencieusement cassé visible (M7.13).
 */
export function prefixeStable(c: Contexte): number {
  return estimerJetons(
    [c.couches.produit, c.couches.compte, c.couches.domaine]
      .filter(Boolean)
      .join("\n\n"),
  );
}

export function mesurerCouches(c: Contexte): Record<Couche, number> {
  return {
    produit: estimerJetons(c.couches.produit),
    compte: estimerJetons(c.couches.compte),
    domaine: estimerJetons(c.couches.domaine),
    situation: estimerJetons(c.couches.situation),
    instant: estimerJetons(c.couches.instant),
  };
}

function assembler(
  couches: Record<Couche, string>,
  question: string,
): Contexte {
  return {
    system: couches.produit,
    prompt: [
      couches.compte,
      couches.domaine,
      couches.instant,
      couches.situation,
      question,
    ]
      .filter(Boolean)
      .join("\n\n"),
    couches,
  };
}

/**
 * Les DÉCISIONS (`05 §3.1`) : ce qu'un message demande au dirigeant devient un
 * formulaire sur la tâche qui se répond — jamais un choix dans le texte.
 */
export const CONSIGNE_DECISIONS = `Quand le message demande une DÉCISION au dirigeant — valider un devis, choisir entre des options, donner une date ou une quantité —, la tâche de réponse porte ses « decisions » : une question par décision, courte, avec de deux à quatre options COMPLÈTES et courtes (« Oui, commandez », « Non », « 8 m³ », « 12 m³ »), la plus probable en premier, et une précision chiffrée quand elle aide (montant, délai). Une seule tâche de réponse porte toutes les décisions du message. Aucune décision sur une tâche qui ne se répond pas, et aucune si le message n'en demande pas.`;

/** BROUILLON (`05 §3.1`) : la fiche, le contact, la tâche de réponse avec ses décisions prises, les derniers messages. */
export function contexteBrouillon(args: {
  compte: CompteContexte;
  domaine: DomaineContexte | null;
  sujet: SujetContexte;
  contact: ContactContexte | null;
  tache: TacheContexte;
  instant: InstantContexte;
}): Contexte {
  // Les décisions RÉPONDUES de la tâche : le brouillon les affirme. Celles
  // sans réponse n'arrivent pas ici — le pipeline ne rédige pas avant.
  const decisions = (args.tache.decisions ?? []).filter((d) => d.reponse);
  return assembler(
    {
      produit: coucheProduit(args.compte.secteurs),
      compte: coucheCompteComplete(args.compte),
      domaine: coucheDomaine(args.domaine),
      instant: coucheInstant(args.instant.maintenant),
      situation: [
        ficheSujet(args.sujet, { messages: 3 }),
        args.contact ? ficheContact(args.contact) : null,
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
    [
      `# Ton brouillon`,
      `Rédige la réponse qui accomplit la tâche « ${args.tache.titre} », au nom du dirigeant, dans le ton des échanges précédents, sans rien inventer. Texte seul, prêt à envoyer, sans objet ni signature.`,
      decisions.length
        ? `Le dirigeant a DÉCIDÉ :\n${decisions.map((d) => `- ${d.question} → ${d.reponse}`).join("\n")}\nLa réponse le dit clairement, sans revenir dessus.`
        : null,
      `JAMAIS de crochets, d'alternative ni de blanc à compléter dans le texte : tu ne décides jamais à la place du dirigeant, mais tu n'écris pas non plus « [8 m³ / 12 m³] ». Si une information manque, la phrase la plus simple qui reste vraie suffit (« nous revenons vers vous sur ce point »). Tu ne refuses jamais de rédiger.`,
      `« texte » porte la réponse seule. « sources » cite ce sur quoi elle s'appuie : les titres EXACTS des instructions ou des documents lus ci-dessus dont tu tires une règle ou une information (un tarif, un délai, une procédure), rien d'autre — et vide si la réponse n'en utilise aucun.`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

/** ÉTIQUETTE D'UNE PIÈCE JOINTE (`05 §6.1`) : ne charge presque rien. */
export function contexteEtiquettePieceJointe(args: {
  compte: CompteContexte;
  nomFichier: string;
  typeMime: string | null;
  extrait: string | null;
}): Contexte {
  return assembler(
    {
      produit: coucheProduit(args.compte.secteurs),
      compte: "",
      domaine: "",
      instant: "",
      situation: [
        `# Pièce jointe`,
        `Fichier : ${args.nomFichier}${args.typeMime ? ` (${args.typeMime})` : ""}`,
        args.extrait
          ? `Extrait :\n${args.extrait.slice(0, 800)}`
          : `Aucun extrait lisible.`,
      ].join("\n"),
    },
    `# Ton étiquette\nDonne une catégorie courte à cette pièce jointe (devis, facture, bon de livraison, contrat, photo, autre…).`,
  );
}

/**
 * Le contexte de l'ÉCHANGE (M10, `05 §10.1`, `05 §11.5`) — un tour de parole
 * du dirigeant, pas une sollicitation en un coup. Le cache de prompt est un
 * préfixe, et la conversation se rejoue à chaque tour : l'ordre est donc
 * décidé ici.
 *
 *   • `system` : la couche Produit de l'échange — identique pour tous les
 *     comptes d'un même secteur (PITFALLS.md #49).
 *   • `prefixe` : Compte et Domaine — le premier message de la conversation,
 *     stable pendant toute la session.
 *   • `volatil` : Instant (date, HEURE française, page) et Situation (brief,
 *     fiche de la page) — poussé AVEC le dernier message du dirigeant, parce
 *     qu'il change à chaque tour : en tête, il annulerait le cache de tout
 *     l'historique.
 *
 * `prompt` concatène les deux pour la mesure et les budgets.
 */
export type ContexteEchange = Contexte & { prefixe: string; volatil: string };

export function contexteEchange(args: {
  compte: CompteContexte;
  domaine: DomaineContexte | null;
  brief: BriefCompte;
  sujet: SujetContexte | null;
  contact: ContactContexte | null;
  instant: InstantContexte;
}): ContexteEchange {
  const couches: Record<Couche, string> = {
    produit: coucheProduitEchange(args.compte.secteurs),
    compte: coucheCompteComplete(args.compte),
    // Hors d'une fiche, pas de couche Domaine du tout — « aucun domaine »
    // parle d'un sujet non classé, ce qui n'a pas de sens ici.
    domaine: args.domaine ? coucheDomaine(args.domaine) : "",
    instant: coucheInstant(args.instant.maintenant, args.instant.page),
    situation: [
      briefCompte(args.brief),
      args.sujet ? ficheSujet(args.sujet, { messages: 3 }) : null,
      args.contact ? ficheContact(args.contact) : null,
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
  const prefixe = [couches.compte, couches.domaine]
    .filter(Boolean)
    .join("\n\n");
  const volatil = [couches.instant, couches.situation].join("\n\n");
  return {
    system: couches.produit,
    prompt: [prefixe, volatil].join("\n\n"),
    prefixe,
    volatil,
    couches,
  };
}
