---
name: Relvo
description: Rendu « Verre » — un fond clair à trois halos pastel, des surfaces en verre, une encre presque noire, et le violet de Relvo pour tout ce qui se touche.
colors:
  relvo: "#4a3fb5"
  relvo-texte: "#3a2fa0"
  nuit: "#231b63"
  relvo-pale: "#e6e1fb"
  relvo-voile: "#efebff"
  relvo-filet: "#c9c2f2"
  encre: "#1b1a24"
  encre-feuille: "#16151d"
  secondaire: "#4d4f60"
  discret: "#5f6170"
  indication: "#6b6c7b"
  contour: "#8a8998"
  contour-doux: "#a9a7bd"
  contour-clair: "#d9d8e2"
  eteint: "#c9c8d6"
  bandeau-texte: "#d5d3e0"
  bandeau-action: "#cfc8ff"
  filet: "rgb(27 26 36 / 0.08)"
  filet-fort: "rgb(27 26 36 / 0.14)"
  filet-plein: "#e4e3ec"
  fond-puce: "#f1f0f6"
  blanc: "#ffffff"
  fond: "#f4f2fa"
  halo-violet: "#ddd4ff"
  halo-bleu: "#cfe4ff"
  halo-peche: "#ffdccb"
  verre: "rgb(255 255 255 / 0.55)"
  verre-lisere: "rgb(255 255 255 / 0.85)"
  voile: "rgb(22 21 45 / 0.42)"
  activite-sarcelle: "#0f9f8f"
  activite-bleu: "#2f6fde"
  activite-ocre: "#c98a00"
  activite-rose: "#c2417a"
  activite-ardoise: "#5b6b8c"
  activite-brun: "#8a5a3c"
  activite-cyan: "#1b8fb8"
  activite-olive: "#6e8b1f"
  urgent: "#b3261e"
  urgent-texte: "#8c1d18"
  fait: "#1e8e5a"
  fait-fond: "#d6f1e1"
  fait-texte: "#125c37"
  attente-fond: "#fde5c4"
  attente-texte: "#854700"
  bilan-pression: "#d9822b"
  bilan-avance: "#2a9d6a"
  bilan-etoile: "#e0a100"
  dessin-lilas: "#cfc8ff"
  dessin-sable: "#f2d2b0"
  dessin-papier: "#fffdf4"
  fichier-pdf: "#d93025"
  fichier-tableur: "#1a7f43"
  fichier-document: "#2b5fc7"
  fichier-presentation: "#c8511b"
typography:
  display:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: "36px"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: "28px"
    letterSpacing: "-0.02em"
    fontVariation: "tabular-nums"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: "20px"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "20px"
  secondary:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: "16px"
  dock:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "10.5px"
    fontWeight: 600
    lineHeight: "14px"
rounded:
  case: "7px"
  champ: "14px"
  bloc: "16px"
  ligne: "18px"
  carte: "20px"
  feuille: "28px"
  dock: "34px"
  pilule: "999px"
spacing:
  gouttiere: "16px"
  feuille: "20px"
motion:
  dur-presse: "120ms"
  dur-court: "160ms"
  dur-moyen: "240ms"
  dur-ecran: "400ms"
  dur-accompagnement: "480ms"
  courbe-sortie: "cubic-bezier(0.23, 1, 0.32, 1)"
  courbe-deplacement: "cubic-bezier(0.77, 0, 0.175, 1)"
  courbe-feuille: "cubic-bezier(0.32, 0.72, 0, 1)"
components:
  button-primary:
    backgroundColor: "{colors.relvo}"
    textColor: "{colors.blanc}"
    rounded: "{rounded.pilule}"
    height: "52px"
  button-secondary:
    backgroundColor: "{colors.blanc}"
    textColor: "{colors.encre-feuille}"
    rounded: "{rounded.pilule}"
    height: "52px"
  card:
    backgroundColor: "{colors.verre}"
    textColor: "{colors.encre}"
    rounded: "{rounded.carte}"
  list-row:
    backgroundColor: "{colors.verre}"
    textColor: "{colors.encre}"
    typography: "{typography.title}"
    rounded: "{rounded.ligne}"
  sheet:
    backgroundColor: "{colors.blanc}"
    textColor: "{colors.encre-feuille}"
    rounded: "{rounded.feuille}"
    padding: "10px 20px 20px"
  bandeau:
    backgroundColor: "{colors.encre}"
    textColor: "{colors.blanc}"
    rounded: "{rounded.ligne}"
    height: "56px"
  checkbox:
    backgroundColor: "transparent"
    rounded: "{rounded.case}"
    size: "24px"
  checkbox-checked:
    backgroundColor: "{colors.relvo}"
    textColor: "{colors.blanc}"
    rounded: "{rounded.case}"
    size: "24px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.secondaire}"
    height: "46px"
  tab-active:
    backgroundColor: "transparent"
    textColor: "{colors.encre}"
    height: "46px"
  dock:
    backgroundColor: "{colors.verre}"
    textColor: "{colors.encre}"
    typography: "{typography.dock}"
    rounded: "{rounded.dock}"
    height: "68px"
  button-relvo-disque:
    backgroundColor: "{colors.relvo}"
    textColor: "{colors.blanc}"
    rounded: "{rounded.pilule}"
    size: "52px"
  etiquette-attente:
    backgroundColor: "{colors.attente-fond}"
    textColor: "{colors.attente-texte}"
    rounded: "{rounded.pilule}"
  etiquette-a-terminer:
    backgroundColor: "{colors.fait-fond}"
    textColor: "{colors.fait-texte}"
    rounded: "{rounded.pilule}"
---

# Design System: Relvo

> Fichier d'outillage pour impeccable. La vérité de la matière vit dans
> [`conception/design-system/`](conception/design-system/) — le brief (`00-brief-da.md`), le
> sens des tokens (`01-tokens.md`), les règles de composition (`02-composants.md`), la
> disposition (`03-patterns.md`) — et les **valeurs** dans
> [`apps/web/src/app/globals.css`](apps/web/src/app/globals.css), tenues par
> `apps/web/test/design-tokens.test.ts`. Le frontmatter ci-dessus recopie ces valeurs pour les
> outils. En cas de contradiction, le code et `conception/` ont raison, et ce fichier se
> régénère.
>
> Les couleurs, la typographie, les rayons et le mouvement sont **relevés du code**, comme les
> pièces communes (`02-composants.md`, « Les pièces communes ») et le dock
> (`03-patterns.md`, « Le cadre »).

## Overview

**Creative North Star: « Verre »**

Relvo s'adresse à des dirigeants du food et du bâtiment qui ouvrent l'application debout, à une
main, en pleine lumière, puis la retrouvent posés au bureau. L'écran est **calme et clair** : un
fond lilas très pâle éclairé de trois halos pastel, des surfaces en verre posées dessus, une
encre presque noire. La matière s'efface ; ce qui reste à l'œil est le texte, et ce sur quoi on
peut agir — qui est violet.

**Key Characteristics:**
- Un fond à trois halos (violet, bleu, pêche) qui tient à l'écran pendant que la page défile
- Des cartes, des lignes et un dock en verre : blanc translucide, liseré blanc, flou, sans ombre
- Une seule police, Manrope ; la hiérarchie se lit à la graisse (400 le texte, 800 un titre)
- Ce qui se touche est violet, et ce qui est violet se touche
- Un seul style de bouton principal, en aplat ; un onglet est souligné, jamais rempli
- La couleur d'une tranche, d'un point, d'une icône est celle de l'**activité**
- Le rouge est rare : « en retard », et un geste qui efface
- Une case à cocher est carrée, partout
- Sur la fiche d'un sujet et la page d'une conversation, l'icône de l'onglet ouvert en motif gris
  très clair derrière le contenu, effacé vers le haut

## Colors

Le sens de chaque famille est écrit dans `01-tokens.md`.

### Primary — le violet de Relvo
- `relvo` : une action pleine — le bouton principal, une case cochée, le souligné de l'onglet
  ouvert, le disque du dock. Texte blanc dessus (7,9:1).
- `relvo-texte` : un lien. C'est lui, et non `relvo`, qui s'écrit sur le verre et le fond.
- `relvo-pale`, `relvo-voile`, `relvo-filet` : les fonds et le bord d'un bloc violet.

### Secondary — les activités
`activite-sarcelle`, `activite-bleu`, `activite-ocre`, `activite-rose`, `activite-ardoise`,
`activite-brun`, `activite-cyan`, `activite-olive`. Un aplat, un liseré, un point, une icône ;
**jamais un texte**. Une étiquette d'activité est la couleur très éclaircie avec un texte à
l'encre.

### Tertiary — les états, le Bilan, les dessins
- `urgent` / `urgent-texte` : en retard, urgent, un geste qui efface.
- `fait-fond` + `fait-texte`, `attente-fond` + `attente-texte` : une étiquette, fond et texte
  ensemble.
- `bilan-*` : le Bilan seul. `dessin-*` : les dessins à main levée des parcours seuls.

### Neutral
`encre` (le texte), `secondaire`, `discret` (sur le verre et le blanc), `indication` (dans un
champ blanc), `contour` et `contour-doux` (des traits, jamais du texte), `filet`, `fond`,
`verre`.

### Named Rules
- **Le contraste d'un texte tient 4,5:1**, vérifié par le test sur le fond, sur chacun des trois
  halos, sur le verre posé sur chaque halo et sur le blanc.
- **Chaque gris a son fond** : `discret` ne se pose pas à nu sur un halo ; `indication` ne sort
  pas d'un champ blanc ; `contour` n'est jamais un texte.
- **Aucune couleur en dur dans un composant** : un token, ou rien.

## Typography

Manrope, variable, chargée par `next/font`. Graisses : 400 le texte, 600 un libellé, 700 ce qui
porte (le titre d'une ligne, un nom), 800 un titre, un chiffre, le bouton principal, l'onglet.

### Hierarchy
- `display` — le titre d'une page : 28/36, 800, `-0.02em`.
- `headline` — un chiffre de case : 24/28, 800, tabulaire.
- `title` — le titre d'une ligne : 15/20, 700.
- `body` — le texte : 15/20, 400.
- `secondary` — une précision : 13/18.
- `label` — un libellé, une étiquette : 12/16, 600.
- `dock` — le libellé d'un onglet : 10,5/14.

### Named Rules
- Une seule famille : ni condensé, ni seconde police.
- Sous 12 px ne vivent que des repères (dock, graduation, initiales), jamais une phrase.
- Un chiffre qui se compare à un autre est tabulaire (`.chiffre`).

## Layout

Mobile d'abord : colonne unique calibrée pour 390 px, gouttière de 16 px, le desktop en hérite
sans remonter l'échelle (`03-patterns.md`). Le fond à halos se pose sur le cadre de l'écran et
sur sa zone de défilement (`.fond-halos`), jamais sur le contenu. Le dock est fixe, décollé du
bas et des bords. Cible tactile minimale : 44 px, même quand ce qu'elle porte est plus petit.

## Elevation & Depth

Le relief vient du **verre sur le fond**, pas de l'ombre : une surface en verre (`.verre`) est un
blanc à 55 %, un liseré blanc à 85 %, un flou de 16 px. Une feuille du bas est blanche et
opaque, sur un voile sombre.

### Shadow Vocabulary
- `ombre-souleve` (`0 16px 36px rgb(35 27 99 / 0.3), 0 2px 6px rgb(35 27 99 / 0.12)`) : une ligne
  qu'on tient et qu'on déplace. C'est la seule.

### Named Rules
- Le verre ne projette pas d'ombre — ni carte, ni ligne, ni dock.
- Pas de dégradé sur une surface ni sur un bouton : le seul dégradé de l'écran est son fond.

## Motion

Le mouvement est court et il sort vite : il **se sent, il ne se voit pas**. Cinq durées —
`presse` 120 ms (le retour d'un appui), `court` 160 ms (une couleur, un badge ; la durée par
défaut de toute transition), `moyen` 240 ms (une feuille, un menu, une liste qui arrive),
`ecran` 400 ms (un écran entier qui glisse), `accompagnement` 480 ms (la seule qu'on a le droit
de voir). Trois courbes — `sortie` pour tout ce qui entre ou sort, `deplacement` pour ce qui se
déplace à l'écran, `feuille` pour une feuille qui monte. Opacité et `transform` seulement ;
aucune durée ni courbe littérale dans un composant. `prefers-reduced-motion` ramène tout à un
fondu.

## Shapes

Rayons comptés : 7 une case à cocher · 14 un champ, un bouton d'icône · 16 un bloc dans une
feuille, la ligne « Ajouter » · 18 une ligne en verre, le bandeau · 20 une carte, une case
chiffrée · 28 les coins hauts d'une feuille du bas · 34 le dock. Un bouton est une pilule. Seul
ce qui est rond par nature (un point, un avatar, le disque de Relvo) est rond.

## Components

### Buttons
Un seul bouton principal : aplat `relvo`, texte blanc 16 px en 800, pilule de 52 px. Le bouton
secondaire est blanc, cerclé d'un trait gris clair. Un geste qui efface s'écrit en `urgent`.

### Cards / Containers
La carte et la ligne de liste sont en verre. La feuille du bas est blanche, coins hauts de
28 px, pour le détail d'une tâche, une création, une confirmation, des filtres.

### Lists
La première ligne d'une liste est « Ajouter … », en pointillé `contour-doux`.

### Inputs / Fields
Un champ est blanc, bordé de `contour` ; son texte d'exemple est `indication`. Une case à cocher
est carrée (24 px, coins de 7 px, bord de 2 px `contour`) ; cochée, elle est `relvo` plein.

### Navigation
Le dock : en verre, 68 px, coins de 34 px, cinq places — Accueil · Sujets · Relvo ·
Conversations · Paramètres — icônes au trait fin et libellés entiers. Au centre, le disque
`relvo` de 52 px, qui porte le logo. Les onglets d'une page sont soulignés : 46 px, 15 px en 800, un trait `relvo`
de 3 px sous l'onglet ouvert.

### Le bandeau (signature)
Après un geste, un bandeau `encre` en haut de l'écran dit ce qui vient d'être fait et propose
« Annuler ». C'est le seul aplat sombre de l'écran.

### Le logo
Un R entier et une étoile à cinq branches sur son coin supérieur gauche, détachée par un liseré
de la couleur du fond. Toujours dans son disque : `relvo` avec le logo blanc, ou blanc avec le
logo `relvo` sur un fond violet. De 20 px à l'icône du téléphone ; en dessous, l'étoile seule.

## Do's and Don'ts

### Do:
- Lire un token ; en créer un dans `globals.css` **et** dans `01-tokens.md` s'il manque.
- Poser le texte secondaire en `secondaire` quand le fond n'est ni le verre ni le blanc.
- Donner 44 px à toute zone de toucher.
- Dire un état par un mot, la couleur confirme.

### Don't:
- Une ombre sous une carte en verre, un dégradé sur un bouton, un second style de bouton
  principal.
- Un onglet en aplat violet, une case ronde, une seconde police.
- Une couleur d'activité en texte ; le rouge pour signaler une nouveauté ; du violet sur ce qui
  ne se touche pas.
- Lire un token de l'ancien rendu (`--ciel*`, `--domaine-*`, `--actor-*`, `--noir`,
  `--ombre-carte`…) dans un composant neuf : le test compte ces lectures, et le compte ne monte
  pas.
