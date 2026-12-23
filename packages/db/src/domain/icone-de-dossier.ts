// L'ICÔNE D'UN DOSSIER SE LIT DE SON TITRE. Un dossier qui naît sans qu'on lui
// en ait choisi une — au passage d'un compte aux activités, quand Relvo le
// crée, quand le dirigeant ne touche pas la grille — reçoit celle que son nom
// appelle : « Administratif » des papiers, « Technique » une roue dentée,
// « Fournisseurs » un colis, « Formation » une toque. Deux dossiers ne se ressemblent que s'ils parlent de
// la même chose.
//
// La règle est PURE — ni base, ni rendu : la création la passe (`creerLeDossierDans`,
// le passage), et la feuille « Nouveau dossier » la montre pendant qu'on écrit.
// Elle rend une CLÉ du jeu d'icônes, que le rendu tient (`lib/folders.ts`) ; un
// test garde les deux d'accord. Sans mot reconnu, elle ne rend rien : le dossier
// porte l'icône nue, et le dirigeant en choisit une s'il le veut.
//
// C'est le PREMIER mot reconnu qui décide — « Fournisseurs et commandes » est
// un dossier de fournisseurs.

/** Un tour qui se lit en plusieurs mots, cherché avant les mots seuls. */
const TOURS: readonly (readonly [string, string])[] = [
  ["ressources-humaines", "badge"],
  ["reseaux-sociaux", "megaphone"],
  ["r-d", "lightbulb"],
  ["point-de-vente", "storefront"],
  ["points-de-vente", "storefront"],
  ["note-de-frais", "receipt"],
  ["notes-de-frais", "receipt"],
  ["service-apres-vente", "lifebuoy"],
  ["site-web", "laptop"],
  ["site-internet", "laptop"],
];

/** Un mot entier : trop court, ou trop proche d'un autre, pour se reconnaître à son début. */
const MOTS: Readonly<Record<string, string>> = {
  rh: "badge",
  paie: "calculator",
  paye: "calculator",
  tva: "calculator",
  admin: "files",
  droit: "scale",
  bon: "receipt",
  bons: "receipt",
  pret: "bank",
  prets: "bank",
  sav: "lifebuoy",
  btp: "hardhat",
  local: "key",
  bail: "key",
  baux: "key",
  bien: "building",
  biens: "building",
  siege: "building",
  carte: "utensils",
  menu: "utensils",
  menus: "utensils",
  rdv: "calendar",
  cours: "calendar",
  it: "laptop",
  site: "laptop",
  web: "laptop",
  kpi: "chart",
  don: "gift",
  dons: "gift",
  labo: "flask",
  // Un produit qu'on conçoit ; des produits, ce sont ceux qu'on stocke.
  produit: "lightbulb",
};

/** Le début d'un mot, sans accent : « fourniss » reconnaît « Fournisseurs ». */
const DEBUTS: readonly (readonly [string, string])[] = [
  // Les personnes de la maison
  ["equipement", "wrench"],
  ["equipe", "users"],
  ["salari", "users"],
  ["personnel", "users"],
  ["collaborat", "users"],
  ["adherent", "users"],
  ["membre", "users"],
  ["acquereur", "users"],
  ["benevol", "users"],
  ["recrut", "badge"],
  ["embauche", "badge"],
  ["candidat", "badge"],
  // Ceux avec qui l'on traite
  ["client", "handshake"],
  ["partena", "handshake"],
  ["reseau", "network"],
  ["prospect", "target"],
  ["objectif", "target"],
  ["commerc", "target"],
  ["strategi", "target"],
  ["offre", "briefcase"],
  ["mission", "briefcase"],
  ["carriere", "briefcase"],
  ["societe", "briefcase"],
  ["affaire", "briefcase"],
  ["business", "briefcase"],
  ["direction", "briefcase"],
  ["holding", "briefcase"],
  // Ce qu'on achète, ce qu'on reçoit
  ["fourniss", "boxes"],
  ["stock", "boxes"],
  ["produits", "boxes"],
  ["marchandise", "boxes"],
  ["colis", "boxes"],
  ["commande", "cart"],
  ["achat", "cart"],
  ["approvisionn", "truck"],
  ["logisti", "truck"],
  ["livraison", "truck"],
  ["transport", "truck"],
  ["prestataire", "truck"],
  ["expedi", "truck"],
  // Les papiers, puis le droit
  ["administr", "files"],
  ["document", "files"],
  ["courrier", "files"],
  ["papier", "files"],
  ["dossier", "files"],
  ["archive", "files"],
  ["secretariat", "files"],
  ["juridi", "scale"],
  ["legal", "scale"],
  ["justice", "scale"],
  ["contrat", "gavel"],
  ["contentieux", "gavel"],
  ["litige", "gavel"],
  ["avocat", "gavel"],
  // Se faire connaître
  ["marketing", "megaphone"],
  ["communic", "megaphone"],
  ["marque", "megaphone"],
  ["publicit", "megaphone"],
  ["presse", "megaphone"],
  // L'argent
  ["financ", "banknote"],
  ["tresorerie", "banknote"],
  ["budget", "banknote"],
  ["vente", "banknote"],
  ["vendeur", "banknote"],
  ["paiement", "banknote"],
  ["comptab", "calculator"],
  ["fiscal", "calculator"],
  ["impot", "calculator"],
  ["factur", "receipt"],
  ["devis", "receipt"],
  ["recouvr", "receipt"],
  ["redevance", "receipt"],
  ["banqu", "bank"],
  ["credit", "bank"],
  ["emprunt", "bank"],
  // Ce qui se garantit, ce qui se contrôle
  ["qualit", "shield"],
  ["conform", "shield"],
  ["hygiene", "shield"],
  ["assuranc", "shield"],
  ["securit", "shield"],
  ["norme", "shield"],
  ["audit", "clipboard"],
  ["rapport", "clipboard"],
  ["controle", "clipboard"],
  ["inventaire", "clipboard"],
  // Les rouages, le chantier, la réparation
  ["techni", "gear"],
  ["process", "gear"],
  ["mecani", "gear"],
  ["machine", "gear"],
  ["travaux", "hardhat"],
  ["chantier", "hardhat"],
  ["construction", "hardhat"],
  ["renovation", "hardhat"],
  ["mainten", "wrench"],
  ["repar", "wrench"],
  ["entretien", "wrench"],
  ["intervention", "wrench"],
  ["depann", "wrench"],
  ["outillage", "wrench"],
  // Les murs : ceux qu'on loue, ceux qu'on possède
  ["locaux", "key"],
  ["loyer", "key"],
  ["locat", "key"],
  ["copropri", "building"],
  ["immobili", "building"],
  ["bureau", "building"],
  // L'enseigne et ses adresses
  ["franchis", "storefront"],
  ["enseigne", "storefront"],
  ["magasin", "storefront"],
  ["boutique", "storefront"],
  ["restaurant", "storefront"],
  ["exploitation", "storefront"],
  ["etablissement", "storefront"],
  ["implantation", "pin"],
  ["ouverture", "pin"],
  ["secteur", "pin"],
  ["tournee", "pin"],
  // La table, le froid, la fabrique
  ["cuisine", "utensils"],
  ["restauration", "utensils"],
  ["traiteur", "utensils"],
  ["repas", "utensils"],
  ["sauce", "utensils"],
  ["recette", "utensils"],
  ["froid", "snowflake"],
  ["surgel", "snowflake"],
  ["frigo", "snowflake"],
  ["climatis", "snowflake"],
  ["producti", "factory"],
  ["fabrication", "factory"],
  ["atelier", "factory"],
  ["usine", "factory"],
  // Ce qui a une date
  ["reunion", "calendar"],
  ["rendez", "calendar"],
  ["planning", "calendar"],
  ["agenda", "calendar"],
  ["evenement", "calendar"],
  ["seance", "calendar"],
  ["salon", "calendar"],
  // Apprendre
  ["formation", "graduation"],
  ["mentor", "graduation"],
  ["coaching", "graduation"],
  ["ecole", "graduation"],
  ["stage", "graduation"],
  ["apprenti", "graduation"],
  ["etude", "graduation"],
  // Au-delà des frontières
  ["international", "globe"],
  ["export", "globe"],
  ["etranger", "globe"],
  // L'ordinateur et ce qui y tourne
  ["outil", "laptop"],
  ["plateforme", "laptop"],
  ["abonnement", "laptop"],
  ["compte", "laptop"],
  ["informati", "laptop"],
  ["logiciel", "laptop"],
  ["application", "laptop"],
  ["systeme", "laptop"],
  ["numerique", "laptop"],
  ["digital", "laptop"],
  // Conduire la maison, la faire grandir
  ["pilotage", "chart"],
  ["reporting", "chart"],
  ["indicateur", "chart"],
  ["statisti", "chart"],
  ["bilan", "chart"],
  ["developpement", "rocket"],
  ["lancement", "rocket"],
  ["projet", "rocket"],
  ["croissance", "rocket"],
  // Chercher, essayer
  ["innovation", "lightbulb"],
  ["idee", "lightbulb"],
  ["recherche", "lightbulb"],
  ["laboratoire", "flask"],
  ["test", "flask"],
  ["essai", "flask"],
  // Ce qui ne va pas : on aide, ou on alerte
  ["reclam", "lifebuoy"],
  ["ticket", "lifebuoy"],
  ["support", "lifebuoy"],
  ["assistance", "lifebuoy"],
  ["incident", "warning"],
  ["urgence", "warning"],
  ["sinistre", "warning"],
  ["probleme", "warning"],
  ["alerte", "warning"],
  // Soi et les siens
  ["sante", "heart"],
  ["medical", "heart"],
  ["famil", "house"],
  ["maison", "house"],
  ["perso", "house"],
  ["domicile", "house"],
  ["cadeau", "gift"],
  ["surplus", "gift"],
  ["mecenat", "gift"],
];

/** Toutes les clés que la règle peut rendre — le rendu doit les connaître toutes. */
export const ICONES_DE_LA_REGLE: readonly string[] = [
  ...new Set([
    ...TOURS.map(([, cle]) => cle),
    ...Object.values(MOTS),
    ...DEBUTS.map(([, cle]) => cle),
  ]),
];

/** Le titre en mots nus : sans accent, sans casse, sans ponctuation. */
function motsDuTitre(nom: string): string[] {
  return nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * L'icône que le titre d'un dossier appelle, ou rien quand aucun de ses mots
 * n'en dit une.
 */
export function iconeDuNom(nom: string): string | null {
  const mots = motsDuTitre(nom);
  if (mots.length === 0) return null;
  const titre = `-${mots.join("-")}-`;
  // Où commence, dans le titre, ce que chaque règle reconnaît : le premier gagne.
  let rangTrouve = Infinity;
  let cleTrouvee: string | null = null;
  for (const [tour, cle] of TOURS) {
    const rang = titre.indexOf(`-${tour}-`);
    if (rang >= 0 && rang < rangTrouve) {
      rangTrouve = rang;
      cleTrouvee = cle;
    }
  }
  let rang = 0;
  for (const mot of mots) {
    const cle =
      MOTS[mot] ?? DEBUTS.find(([debut]) => mot.startsWith(debut))?.[1] ?? null;
    if (cle) {
      if (rang < rangTrouve) cleTrouvee = cle;
      break;
    }
    rang += mot.length + 1;
  }
  return cleTrouvee;
}

/**
 * L'icône d'un dossier qu'on renomme. Tant qu'elle est celle que son ancien
 * titre appelait, elle suit le nouveau ; une icône que le dirigeant a choisie,
 * ou retirée, reste ce qu'il en a fait.
 */
export function iconeApresRenommage(
  avant: { name: string; icon: string | null },
  nom: string,
): string | null {
  return avant.icon === iconeDuNom(avant.name) ? iconeDuNom(nom) : avant.icon;
}
