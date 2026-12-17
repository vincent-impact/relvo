import { Barlow, Barlow_Semi_Condensed, Manrope } from "next/font/google";

// Polices des DEUX layouts racine — `(shell)` (l'application) et `(public)`
// (ce qui se lit hors de l'application). Une seule définition des variables
// CSS que `globals.css` et les feuilles scopées consomment.
//
// L'APPLICATION n'a qu'une famille, Manrope (conception/design-system/
// 01-tokens.md) : le texte, les titres et les chiffres se distinguent par la
// graisse — 400 le texte, 600 un libellé, 700 ce qui porte, 800 un titre ou un
// chiffre — jamais par la police. Elle est variable : toutes les graisses
// viennent d'un seul fichier.
//
// LE SITE (`(public)/site`) garde Barlow et son condensé, que sa feuille
// scopée nomme : il n'est pas redessiné avec l'application.
//
// `next/font` auto-héberge les fichiers : rien n'est chargé depuis Google au
// runtime, la PWA les sert comme n'importe quel asset statique. Il exige un
// appel au niveau module, affecté à une constante : ce fichier n'existe que
// pour ça.

export const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const barlowCondensed = Barlow_Semi_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600"],
});

/** L'application : Manrope, et elle seule. */
export const fontClassNames = manrope.variable;

/** Le site : Manrope pour ce qui vient de la feuille globale, Barlow pour la sienne. */
export const fontClassNamesSite = `${manrope.variable} ${barlow.variable} ${barlowCondensed.variable}`;
