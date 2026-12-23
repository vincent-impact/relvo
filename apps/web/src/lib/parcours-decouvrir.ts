// « DÉCOUVRIR RELVO » (M46.3, planches `B-Decouvrir-1` à `-6`) — ce que Relvo
// fait, en six écrans dessinés à main levée : du contexte, pas un mode
// d'emploi. Les mots sont ici, purs ; les dessins sont dans
// `components/parcours/dessins/decouvrir.ts`.

export type EcranDeDecouvrir = {
  /** Le dessin de l'écran, par son nom dans `dessins/decouvrir.ts`. */
  dessin:
    | "DECOUVRIR_1"
    | "DECOUVRIR_2"
    | "DECOUVRIR_3"
    | "DECOUVRIR_4"
    | "DECOUVRIR_5"
    | "DECOUVRIR_6";
  titre: (prenom: string) => string;
  texte: string;
};

export const ECRANS_DE_DECOUVRIR: readonly EcranDeDecouvrir[] = [
  {
    dessin: "DECOUVRIR_1",
    titre: (prenom) => (prenom ? `Bonjour ${prenom}.` : "Bonjour."),
    texte:
      "Je suis Relvo. Je lis vos messages et je vous dis ce que vous avez à faire.",
  },
  {
    dessin: "DECOUVRIR_2",
    titre: () => "Je range vos tâches dans des sujets.",
    texte:
      "Une conversation crée des tâches. Les tâches d’une même affaire ouvrent un sujet : je vous aide à le suivre du début à la fin.",
  },
  {
    dessin: "DECOUVRIR_3",
    titre: () => "Et je classe ces sujets dans vos dossiers.",
    texte:
      "Tout s’organise autour de vos activités : une entreprise, un magasin, votre vie personnelle.",
  },
  {
    dessin: "DECOUVRIR_4",
    titre: () => "Une activité est connectée.",
    texte:
      "Elle est reliée à ses propres boîtes de messagerie, et possède ses instructions IA, que vous pouvez commander selon vos process.",
  },
  {
    dessin: "DECOUVRIR_5",
    titre: () => "Je prépare vos réponses.",
    texte:
      "Vous relisez, vous corrigez, vous envoyez. Rien ne part sans votre accord.",
  },
  {
    dessin: "DECOUVRIR_6",
    titre: () => "Et vous me parlez quand vous voulez.",
    texte: "Le bouton au centre, c’est moi. À l’écrit ou à la voix.",
  },
];

export const MOTS_DE_DECOUVRIR = {
  continuer: "Continuer",
  terminer: "Terminer",
  plusTard: "Plus tard",
} as const;
