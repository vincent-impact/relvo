// ENTRER DANS RELVO (M48, planches `E-*`) — les adresses du tunnel, ses mots
// et ses refus, purs. Les écrans (`components/auth/`) les rendent, les actions
// (`server/actions/auth.ts`) les renvoient, un test les tient contre les
// planches. Relvo y parle à la première personne : « Je lis vos messages… ».
//
// Ce qui ne bouge pas : l'inscription est libre et l'accès s'ouvre quand un
// administrateur valide la demande (M21.6) ; huit caractères au moins ; et le
// message d'un mot de passe oublié ne dit JAMAIS si l'adresse a un compte.

export const CONNEXION = "/connexion";
export const INSCRIPTION = "/inscription";
export const DEMANDE_NOTEE = "/inscription/attente";
export const REINITIALISER = "/reinitialiser-mot-de-passe";

/** Le témoin qui porte l'adresse d'une demande jusqu'à « Votre demande est notée. » */
export const TEMOIN_DE_DEMANDE = "relvo-demande";

/** Pourquoi un formulaire est refusé, quand l'écran doit le montrer autrement qu'en phrase. */
export const REFUS = {
  /** L'adresse ou le mot de passe est faux : le mot de passe se retape. */
  identifiants: "identifiants",
  /** Tout est juste, l'accès n'est pas encore ouvert : une attente, pas une faute. */
  attente: "attente",
  /** L'adresse a déjà un compte. */
  existe: "existe",
  /** Le lien a servi ou a expiré : l'écran change. */
  perime: "perime",
} as const;

export const MOTS_D_ENTREE = {
  ou: "ou",
  google: {
    connexion: "Continuer avec Google",
    inscription: "S’inscrire avec Google",
  },
  champs: {
    prenom: "Prénom",
    nom: "Nom",
    email: "E-mail",
    exemple: "nom@exemple.fr",
    motDePasse: "Mot de passe",
    oublie: "Oublié ?",
    nouveau: "Nouveau mot de passe",
    aide: "8 caractères au moins.",
  },
  retour: "Retour à la connexion",
  connexion: {
    titre: "Connexion",
    envoyer: "Se connecter",
    refus: "E-mail ou mot de passe incorrect.",
    attente:
      "Votre accès n’est pas encore ouvert. Vous recevrez un e-mail dès qu’il le sera.",
    pied: { question: "Pas encore de compte ?", lien: "Créer un compte" },
  },
  inscription: {
    titre: "Créer un compte",
    sous: "Je lis vos messages et je vous dis ce que vous avez à faire.",
    envoyer: "Créer mon compte",
    existe: "Un compte existe déjà avec cette adresse.",
    pied: { question: "Déjà inscrit ?", lien: "Se connecter" },
  },
  attente: {
    titre: "Votre demande est notée.",
    ouvre: "Relvo ouvre petit à petit.",
    rien: "D’ici là, rien à faire.",
  },
  oublie: {
    titre: "Mot de passe oublié",
    sous: "Votre e-mail, et je vous envoie un lien pour en choisir un nouveau.",
    envoyer: "Envoyer le lien",
  },
  envoye: { titre: "Regardez vos e-mails." },
  nouveau: { titre: "Nouveau mot de passe", envoyer: "Enregistrer" },
  change: {
    titre: "C’est changé.",
    texte: "Votre nouveau mot de passe est enregistré.",
    suite: "Se connecter",
  },
  invalide: {
    titre: "Ce lien ne marche plus.",
    pourquoi: "Il est incomplet ou il a expiré.",
    redemander: "Demandez-en un nouveau.",
    refaire: "Refaire une demande",
  },
  verifie: {
    titre: "Votre e-mail est vérifié.",
    texte: "Votre adresse est confirmée.",
    suite: "Continuer",
  },
} as const;

/**
 * « Relvo ouvre petit à petit. Vous recevrez un e-mail à <adresse> dès que
 * votre accès sera prêt. D’ici là, rien à faire. » — en trois morceaux, pour
 * que l'écran mette l'adresse en gras. Sans adresse (une demande venue par
 * Google), la phrase tient sans elle.
 */
export function direDeLAttente(adresse: string | null): {
  avant: string;
  adresse: string | null;
  apres: string;
} {
  const { ouvre, rien } = MOTS_D_ENTREE.attente;
  return adresse
    ? {
        avant: `${ouvre} Vous recevrez un e-mail à `,
        adresse,
        apres: ` dès que votre accès sera prêt. ${rien}`,
      }
    : {
        avant: `${ouvre} Vous recevrez un e-mail dès que votre accès sera prêt. ${rien}`,
        adresse: null,
        apres: "",
      };
}

/**
 * « Si un compte existe pour <adresse>, un lien vient de partir. » — la même
 * phrase que l'adresse ait un compte ou non : elle ne le dit jamais.
 */
export function direDeLEnvoi(adresse: string): {
  avant: string;
  adresse: string;
  apres: string;
} {
  return {
    avant: "Si un compte existe pour ",
    adresse,
    apres: ", un lien vient de partir.",
  };
}

/** Sur l'écran de connexion : où Google se pose, d'après ce qui vient d'être refusé. */
export function placeDeGoogle(
  code: string | undefined,
): "devant" | "derriere" | "absent" {
  if (code === REFUS.attente) return "absent";
  return code === REFUS.identifiants ? "derriere" : "devant";
}
