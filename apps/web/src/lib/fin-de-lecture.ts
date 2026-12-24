import { enLettres } from "@/lib/nombres";
import { adresseDuParcours, BOITE } from "@/lib/parcours";
import { adresseDUneAutreBoite } from "@/lib/parcours-boite";

// LA FIN D'UNE LECTURE (M46.6, planches `B-Email-Fin`, `B-Email-Vide`) — ses
// règles pures, tenues par `test/fin-de-lecture.test.ts`. La lecture finie,
// son échange n'est plus un fil : c'est UNE annonce — ce qu'il y a à faire,
// ce qu'elle a ouvert, ce qu'elle propose, où aller ; ou rien, et ce qu'on
// peut faire d'autre. Elle montre ce que montre le dernier écran de « Relier
// une boîte e-mail » : les deux disent la même lecture.

export const MOTS_DE_LA_FIN = {
  fermer: "Fermer",
  aFaire: "C’est lu. Voici ce que vous avez à faire.",
  trouve: "C’est lu. Voici ce que j’en ai tiré.",
  rien: "C’est lu. Rien ne vous attend.",
  sujets: "Les sujets que j’ai ouverts",
  premieres: "À faire en premier",
  taches: "Voir mes tâches",
  autreBoite: {
    mot: "Relier une autre boîte",
    dire: "Une boîte par activité, si vous en avez plusieurs",
  },
  plusLoin: {
    mot: "Lire deux semaines de plus",
    dire: "Les deux semaines d’avant",
  },
  accueil: "Aller à l’accueil",
} as const;

/** L'accueil est la page des tâches : c'est là que « Voir mes tâches » mène. */
export const ACCUEIL = "/";

/** Ce que la lecture a couvert : « les deux dernières semaines ». */
export function periodeLue(semaines: number): string {
  if (semaines <= 1) return "la dernière semaine";
  return `les ${enLettres(semaines)} dernières semaines`;
}

export type FinDeLecture = {
  /** Rien à faire : l'écran propose autre chose. */
  vide: boolean;
  titre: string;
  texte: string;
};

/** L'annonce, d'après ce que la lecture laisse à faire. */
export function finDeLaLecture(b: {
  nom: string;
  messagesImported: number;
  semaines: number;
  taches: number;
  /** Ce qu'elle a donné d'autre que des tâches : des sujets, des propositions. */
  autre?: boolean;
}): FinDeLecture {
  const n = b.messagesImported;
  const lus =
    n === 0
      ? `Aucun message sur ${b.nom}`
      : `${n} ${n > 1 ? "messages" : "message"} sur ${b.nom}`;
  const quand = periodeLue(b.semaines);
  if (b.taches > 0) {
    return {
      vide: false,
      titre: MOTS_DE_LA_FIN.aFaire,
      texte: `${lus}, ${quand}.`,
    };
  }
  // Rien à faire, mais de quoi montrer : des sujets ouverts, des dossiers à
  // proposer — l'écran n'est pas vide.
  if (b.autre) {
    return {
      vide: false,
      titre: MOTS_DE_LA_FIN.trouve,
      texte: `${lus}, ${quand}.`,
    };
  }
  return {
    vide: true,
    titre: MOTS_DE_LA_FIN.rien,
    texte:
      n === 0
        ? `${lus}, ${quand}.`
        : `${lus}, ${quand} : ${n > 1 ? "aucun ne vous demande quelque chose" : "il ne vous demande rien"}.`,
  };
}

/** Les trois chiffres de l'annonce : ce qui reste à faire d'abord. */
export function chiffresDeLaFin(b: {
  taches: number;
  subjectsOpened: number;
  conversationsIgnored: number;
}): { n: number; un: string; des: string }[] {
  return [
    { n: b.taches, un: "tâche", des: "tâches" },
    { n: b.subjectsOpened, un: "sujet ouvert", des: "sujets ouverts" },
    { n: b.conversationsIgnored, un: "ignorée", des: "ignorées" },
  ];
}

/** « Relier une autre boîte » : le parcours, pour une boîte neuve, qui ramène ici. */
export function relierUneAutreBoite(retour: string): string {
  return adresseDUneAutreBoite(adresseDuParcours(BOITE.cle, retour), {});
}
