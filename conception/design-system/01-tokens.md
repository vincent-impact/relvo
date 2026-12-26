# Design system — 1. Tokens

> **Domicile des valeurs : [`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css).**
> Ce fichier ne recopie pas la liste des variables — il dit **ce que chaque famille signifie** et
> **ce qu'elle interdit**. Un token créé sans intention écrite ici est un token qui sera
> réinventé ailleurs. Le rendu en place est « Verre »
> ([`00-brief-da.md`](00-brief-da.md) §5) ; les tokens sont tenus par un test
> (`apps/web/test/design-tokens.test.ts`), pas par la vigilance.

## Le principe : un fond doux, du verre, et le violet pour ce qui se touche

Relvo s'adresse à des dirigeants qui ouvrent l'app entre deux services, en pleine lumière, à une
main, et qui la retrouvent posés au bureau. L'écran est donc **calme** : un fond clair à trois
halos, des surfaces en verre posées dessus, une encre presque noire. **La couleur a toujours un
rôle** : le violet dit « ceci se touche », la couleur d'une activité dit de quoi il s'agit, le
rouge dit ce qui est en retard ou ce qui efface. Tout le reste est encre, gris, verre.

Deux corollaires tenus partout. **Ce qui se touche est violet** — un lien, une action, une case
cochée, l'onglet ouvert — et ce qui est violet se touche : le violet n'habille rien. **La rareté
est le signal** : une étiquette rouge sur une ou deux lignes vaut plus que vingt badges colorés.

## Le violet de Relvo

| Token | Rôle |
|---|---|
| `--relvo` | une **action pleine** : le bouton principal, une case cochée, le souligné de l'onglet ouvert, le disque du dock. Le texte posé dessus est blanc |
| `--relvo-texte` | un **lien**, un mot qui se touche : le violet qui tient le contraste sur le verre et sur le fond |
| `--nuit` | un lien sous le doigt, et la teinte de l'ombre de ce qu'on soulève |
| `--relvo-pale` | le fond d'une étiquette violette, d'un avatar à initiales, d'un compte |
| `--relvo-voile` | le fond le plus clair d'un bloc violet : une proposition, une action à prendre |
| `--relvo-filet` | le bord d'un bloc violet |

**Il n'y a qu'un style de bouton principal** : un aplat `--relvo`, texte blanc. Pas de dégradé.
Un onglet n'est jamais un aplat violet : il est **souligné**, pour ne pas ressembler à un
bouton.

## L'encre et ses gris

Chaque gris a un rôle **et un fond où il a le droit de se poser** : c'est ce qui tient le
contraste d'un texte à 4,5:1, et le test le vérifie.

| Token | Rôle | Où |
|---|---|---|
| `--encre` | le texte, les traits d'icône, le fond du bandeau qui suit un geste | partout |
| `--encre-feuille` | le texte posé sur le blanc d'une feuille du bas | sur le blanc |
| `--secondaire` | le texte secondaire | partout |
| `--discret` | une provenance, une précision | sur le verre et sur le blanc — jamais à nu sur un halo |
| `--indication` | le texte d'exemple d'un champ | dans un champ blanc seulement |
| `--contour` | le bord d'un champ, d'une case à cocher | **un trait, jamais un texte** |
| `--contour-doux` | un pointillé, un chevron, un jour hors du mois | un trait ou un signe qu'on n'a pas besoin de lire |
| `--contour-clair`, `--eteint` | la poignée d'une feuille, le bord d'un bouton secondaire ; un interrupteur éteint | des aplats, jamais un texte |
| `--filet`, `--filet-fort` | entre deux lignes ; sous une rangée d'onglets | sur le verre |
| `--filet-plein`, `--fond-puce` | un bord et une puce neutre | sur le blanc d'une feuille |

## Le fond — trois halos

Le fond de l'écran est un lilas très clair (`--fond`) éclairé par **trois halos pastel** : violet
en haut à gauche, bleu en haut à droite, pêche en bas (`--fond-halos`). C'est du CSS ; aucune
image. Il se pose par `.fond-halos` sur le **cadre** de l'écran et sur sa zone de défilement,
jamais sur le contenu : les halos tiennent à l'écran, la page défile par-dessus. Il est opaque —
un écran qui glisse sur un autre le recouvre.

## Le verre

Une carte, une ligne de liste, le dock sont **en verre** (`.verre`) : un blanc translucide
(`--verre`), un liseré blanc (`--verre-lisere`), et le fond flouté derrière (`--verre-flou`).
**Le verre ne porte pas d'ombre** : c'est le fond qui lui donne son relief.

Une **feuille du bas** n'est pas en verre : elle est **blanche**, opaque, coins de
`--rayon-feuille`, posée sur un voile sombre (`--voile`) ; son texte est `--encre-feuille`. Le
**bandeau** qui suit un geste et propose « Annuler » est le seul aplat d'encre de l'écran ; ses
deux textes ont leur teinte (`--bandeau-texte`, `--bandeau-action`), qui ne sert que sur lui.

## Les activités — la couleur de ce dont il s'agit

Une activité porte une couleur ; ses dossiers, ses sujets et ses tâches l'héritent. La couleur
vient **de l'activité, jamais du dossier**, qui se reconnaît à son icône.

La palette, dans l'ordre où elle se propose : `--activite-sarcelle`, `--activite-bleu`,
`--activite-ocre`, `--activite-rose`, `--activite-ardoise`, `--activite-brun`,
`--activite-cyan`, `--activite-olive`, `--activite-orange`, `--activite-corail`,
`--activite-rouille`, `--activite-bordeaux`, `--activite-prune`, `--activite-marine`,
`--activite-sapin`, `--activite-sable`. Le domaine stocke la clé de l'activité, le rendu la
traduit (`lib/activites.ts`), et un test tient les deux inventaires ensemble. **Une
couleur d'activité est un aplat, un liseré, un point ou une icône — jamais un texte** : aucune
ne tient 4,5:1 sur le fond. Une étiquette d'activité est la couleur très éclaircie, et son texte
est à l'encre. **Aucune activité n'est violette** : le violet se touche. **Deux teintes se
distinguent d'un coup d'œil, et le blanc se lit sur chacune** — c'est ce qu'une teinte ajoutée
doit tenir. Là où la couleur se choisit, **celle qu'une autre activité porte reste visible,
pâlie sous un cadenas, et ne se prend pas** (`activites/choix-de-couleur.tsx`).

## Les états

| Token | Rôle |
|---|---|
| `--urgent`, `--urgent-texte` | **en retard**, urgent, et un geste qui efface. Le rouge ne dit jamais « arrivé » ni « nouveau » |
| `--fait`, `--fait-fond`, `--fait-texte` | ce qui est fait, relié, ou proposé à terminer |
| `--attente-fond`, `--attente-texte` | ce qui attend un tiers, ce qui reste à relier |
| `--vous-fond`, `--vous-texte` | ce que l'utilisateur a fait lui-même, quand il faut le distinguer de ce que Relvo a fait : « Ignorée par vous » |

« En attente » et « À terminer ? » s'écrivent en **étiquette** : un fond pâle et son texte
foncé, qui se lisent ensemble. « En retard » s'écrit en rouge. Ces couleurs ne servent qu'à ça :
elles ne sont jamais empruntées pour de la mise en forme. **L'état se dit par un mot**, la
couleur confirme : un daltonien lit l'écran.

## Le Bilan

`--bilan-pression` (ce qui arrive, et l'écart quand on est dépassé), `--bilan-avance` (l'écart
quand on devance), `--bilan-etoile` (une semaine finie sans retard). Elles ne servent qu'au
Bilan et à ses graphiques.

## Les dessins à main levée

Les parcours sont illustrés de dessins au trait : l'encre pour le trait, et des aplats
**décalés** du trait, comme un coloriage qui dépasse. Les mêmes objets reviennent, chacun avec
sa teinte : la bulle d'une messagerie (`--dessin-menthe`), le carton d'un sujet
(`--dessin-sable`, `--dessin-sable-clair` dessus, `--dessin-carton` à l'ombre), la chemise d'un
dossier (`--dessin-eau`), la boutique d'une activité (`--dessin-creme` pour son mur,
`--dessin-eau-fonce` pour sa porte, et la couleur de l'activité pour son enseigne), la feuille
des instructions (`--dessin-papier`) et son crayon (`--dessin-crayon`) ; ce que Relvo fait
est en `--dessin-lilas`. Ces teintes ne sortent pas des dessins.

Les tracés sont **repris des planches**, tels quels (`components/parcours/dessins/`) : leur
tremblé vient d'une graine fixe, on ne les retouche pas à la main. **Un dessin qui s'ajoute se
dessine à leur manière, par l'outil** (`scripts/dessins/main-levee.mjs`) : on y décrit ses
formes — un rond, une chemise, une flèche —, il rend le trait tremblé et l'aplat décalé, d'une
graine fixe ; changer un dessin, c'est changer sa description et le régénérer. Le logo n'est
jamais dans un tracé : il se pose par-dessus, depuis son composant.

## Les fichiers — la couleur qu'on leur connaît déjà

Un fichier se reconnaît à son **icône** avant son nom (`PieceIcone`) : une forme par famille, et
pour les quatre que tout le monde identifie à leur couleur, cette couleur — `--fichier-pdf`
(rouge), `--fichier-tableur` (vert), `--fichier-document` (bleu), `--fichier-presentation`
(orange) —, l'icône dans la teinte, sa puce dans la même teinte très éclaircie. Une image, un
son, une vidéo, une archive, un fichier inconnu gardent la puce grise : leur forme suffit, et un
arc-en-ciel n'apprendrait plus rien. Ces couleurs ne servent qu'à ça ; ce ne sont ni celles des
activités ni celles des états, même quand elles leur ressemblent. Sur une ligne en verre — les
documents d'un sujet —, la pièce se touche : sa forme seule, violette sur une tuile blanche.

## La typographie

**Une seule famille, Manrope** (`--font-sans`), chargée via `next/font`. Le texte, les titres et
les chiffres se distinguent par la **graisse** et le corps, jamais par la police :

| Graisse | Rôle |
|---|---|
| 400 | le texte courant |
| 600 | un libellé, un repère |
| 700 | ce qui porte : le titre d'une ligne, un nom |
| 800 | un titre, un chiffre, le bouton principal, l'onglet |

Un titre est en 800, resserré (`-0.02em`). Un chiffre qui se compare à un autre — un compteur,
un horaire — est **tabulaire** (`.chiffre`). Le texte courant est à 15 px. Sous 12 px ne vivent
que des **repères** — le libellé d'un onglet du dock, une graduation, des initiales —, jamais
une phrase. L'échelle de corps est **mobile d'abord** : calibrée pour un écran d'environ
390 px, le desktop en hérite sans la remonter.

Le site (`relvo.net`) garde sa propre typographie, dans sa feuille : il ne suit pas le rendu de
l'application.

## Les icônes — des pictogrammes pleins, des glyphes en trait

Un **pictogramme** (un cerveau, une enveloppe, une prise, un dossier) est **plein** : c'est le socle
que le dirigeant a verrouillé, et un trait de deux pixels au milieu d'icônes pleines se voit.
Tous viennent de `components/shared/picto.tsx`, qui pose la graisse une fois pour toutes. Les
quatre icônes du dock font exception : elles sont dessinées à part (`layout/dock-icons.tsx`),
**au trait fin**, et leur trait s'épaissit sur l'onglet ouvert. Un **glyphe**
(chevron, croix, plus, coche, flèche de rotation, loader) n'a pas de version pleine parce qu'il
*est* un trait : lucide les fournit, et rien d'autre. Un état ne se dit jamais par le
remplissage d'une icône (plein = actif, vide = inactif) : c'est la couleur et la forme de la
puce qui le portent. La ligne de partage est tenue par le test des tokens.

## Le logo

Un **R dessiné, entier**, et une **étoile à cinq branches** centrée sur son coin supérieur
gauche. L'étoile a la couleur de la lettre et un **liseré de la couleur du fond**, qui la
détache sans entamer la lettre. Le logo vit **toujours dans son disque** — c'est le disque qui
donne sa couleur au liseré : violet avec le logo blanc sur un fond clair, blanc avec le logo
violet sur un fond violet. Il n'existe pas sans disque, ni dans une autre couleur.

Il signe partout où Relvo se montre — le dock, ce que Relvo dit, les parcours, la page
d'entrée, l'icône du téléphone — de 20 px à la taille de l'icône. **Sous 20 px le R ne se lit
plus : c'est l'étoile seule qui signe**, à côté d'un mot ou dans une puce, de la couleur du
texte qu'elle accompagne.

Le tracé n'est écrit qu'à un endroit (`components/layout/relvo-logo.tsx`). Les icônes de
l'application, la pastille des notifications, le favicon et le fichier vectoriel **se
génèrent** depuis lui (`pnpm icons`) ; un test tient qu'aucun écran ne redessine le logo et
qu'il ne reste ni l'ancien, ni une lettre tapée à sa place.

## La matière : des rayons comptés, une seule ombre

Les **rayons sont comptés**, et chacun a son objet : `--rayon-case` pour une case à cocher ;
`--rayon-champ` pour un champ et un bouton d'icône ; `--rayon-bloc` pour un bloc dans une
feuille et la ligne « Ajouter » ; `--rayon-ligne` pour une ligne en verre et le bandeau ;
`--rayon-carte` pour une carte et une case chiffrée ; `--rayon-feuille` pour les coins hauts
d'une feuille du bas ; `--rayon-dock` pour le dock. Un bouton est une **pilule**
(`--rayon-pilule`). Seul ce qui est rond par nature (un point, un avatar, le disque de Relvo)
est rond ; **une case à cocher est carrée**, à coins arrondis, sur tous les écrans.

**Le verre ne projette pas d'ombre** — ni carte, ni ligne, ni dock. L'ombre est réservée à ce
qui se détache de la page : `--ombre-souleve` pour une ligne qu'on tient et qu'on déplace.

**Une zone de toucher fait 44 px** au moins, même quand ce qu'elle porte est plus petit : la
zone d'un lien dépasse son texte.

**Ce qui se presse s'enfonce** (`.pressable`). Un aplat de couleur n'est jamais le seul signal
d'un état.

## L'ancien rendu

Le backoffice, et quelques pièces qui n'ont pas été redessinées — les dialogues où l'on choisit
un sujet depuis une conversation, l'aperçu d'une pièce —, lisent un second jeu de tokens : un
en-tête en dégradé violet, des gris et des ombres de carte, rangés à part dans `globals.css`
sous leur marque. **Un composant neuf n'y touche pas.** Le test compte les fichiers qui le
lisent encore : ce compte ne peut que baisser, et le bloc disparaît avec le dernier.

## Le mouvement — court, et il sort vite

Une transition qu'on remarque est une transition trop longue sur une application qu'on ouvre
trente fois par jour. Le mouvement courant **se sent, il ne se voit pas** ; seul
l'**accompagnement** — les premiers pas, la carte vivante — a le droit d'être vu.

**Cinq durées** : `--dur-presse` (le retour d'un appui), `--dur-court` (une couleur, un
badge, une puce ; c'est la durée par défaut de toute transition), `--dur-moyen` (une feuille,
un menu, un écran poussé, une liste qui arrive), `--dur-ecran` (un écran entier qui glisse : il
traverse toute la largeur, on doit le voir passer), `--dur-accompagnement` (la seule qu'on voit
pour elle-même).
**Trois courbes** : `--courbe-sortie` pour tout ce qui entre ou sort — vite d'abord, l'œil
regarde ce moment-là —, `--courbe-deplacement` pour ce qui se déplace à l'écran,
`--courbe-feuille` pour une feuille qui monte. Jamais une courbe qui **démarre lentement** sur
une interface. Les utilitaires Tailwind (`transition-*`) partent d'eux-mêmes sur la durée
courte et la courbe de sortie ; une autre durée s'écrit `duration-(--dur-moyen)`, une autre
courbe `ease-feuille`. **Aucune durée ni courbe littérale dans un composant**, ni dans ceux du
registre : le test des tokens le tient.

**Cinq primitives**, toutes en opacité et en `transform` seulement, parce que ce sont les deux
propriétés qui ne redessinent pas la page :

- **Ce qui arrive apparaît** (`.apparait`) : ce que le serveur livre après coup — une liste, un
  bloc — monte de 6 px en s'opacifiant ; `.apparait-liste` échelonne ses enfants de 35 ms,
  huit au plus. Rien n'apparaît de nulle part : jamais depuis une échelle nulle.
- **Une fiche ouverte depuis la page Sujets glisse** (`layout/ecran-transition.tsx`) : elle entre
  de la droite par-dessus la page qu'on quitte, et la flèche retour la fait repartir vers la
  droite, la page d'avant déjà dessous — le retour défait le geste d'entrée — sur `--dur-ecran`
  et la courbe de feuille, dans les deux sens. Le dock ne bouge
  pas. C'est la navigation qui dit le sens ; sans lui (un onglet du dock, un retour au geste du
  système), rien ne s'anime. Un navigateur qui ne sait pas faire change de page comme avant.
- **Un écran poussé entre de la droite** (`.entre-ecran`, `<Screen entree>`) : une fiche, une
  création, l'échange. Un onglet du dock, lui, ne s'anime pas. Cette entrée courte vaut
  là où la transition d'écran ne s'applique pas ; elle ne connaît pas le sens de la navigation.
- **Une feuille monte, un menu s'ouvre** : les primitives du registre — la feuille sur
  `--dur-moyen` et la courbe de feuille ; un dialogue et un menu sur `--dur-court` et la courbe
  de sortie, le menu depuis son déclencheur, pas depuis son centre.
- **Ce qui se presse s'enfonce** (`.pressable`, `active:scale-[0.97]`) : 1 px de translation et
  l'ombre portée qui se raccourcit, en transition — jamais en images-clés, un appui
  s'interrompt. Un aplat de couleur n'est jamais le seul signal d'un état.
- **Ce qu'on saisit se soulève** : une tâche ou un dossier tenus pour être déplacés laissent
  leur place en pointillé, et une miniature blanche, un peu penchée, à l'ombre franche
  (`--ombre-souleve`), suit le doigt — le signal que le maintien a pris.
- **Une nouvelle se pose** (`.arrive`) : un chiffre qui change, une nouvelle qui se pose,
  descend de 4 px sur la durée d'accompagnement. **Relvo travaille** (`.respire`) : trois
  points qui respirent ; sur le dock, où il n'y a pas la place de trois points, deux anneaux
  partent du disque et s'éteignent en s'éloignant (`.ondes-dock`). **Relvo écoute** (`.voile-ecoute`) : quand on maintient un disque pour
  parler, la page entière se met à l'écoute — le disque qu'on tient est le point de chute, un
  impact violet y pulse au tempo des étoiles et des ondes en partent, qui s'étalent jusqu'en haut
  de l'écran et s'éteignent en s'éloignant, comme dans l'eau. Ce sont les seules boucles du
  produit.
- **Une réussite se fête, une fois** (`.cotillons`) : au dernier écran d'un parcours abouti, des
  cotillons partent du dessin, s'écartent et retombent en s'effaçant. C'est le seul mouvement
  qui ne sert qu'à faire plaisir, et il ne revient pas : une fête, pas une boucle. Aux couleurs
  des dessins ; rien à lire ni à toucher. Avec moins de mouvement, il ne reste que le dessin.

Le mouvement **réduit** du téléphone est respecté : moins et plus doux, pas zéro — ce qui aide
à comprendre (un fondu) reste, ce qui se déplace ne se déplace plus.

**Ce qui ne s'anime pas**, et c'est une liste à tenir : le changement d'onglet du dock et d'un
segmented ; la case qui s'ouvre en tête de page ; une liste refiltrée ; le fond et ses halos ;
le chiffre d'une case ; la saisie et le clavier ; un survol — le produit est tactile, un
`hover:` s'y déclenche au toucher et ment. Rien ne dure plus de 300 ms hors accompagnement, et
aucune transition ne porte « tout » : on nomme ce qui bouge.

> ⚠️ **Piège Tailwind v4.** Il n'y a pas de `tailwind.config.js`. Un rayon lu depuis une variable
> s'écrit `rounded-b-(--ma-var)` — **parenthèses**. `rounded-b-[--ma-var]` ne produit rien,
> silencieusement.
