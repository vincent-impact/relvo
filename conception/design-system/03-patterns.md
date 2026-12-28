# Design system — 3. Patterns

> Les règles de **disposition** : ce qui vaut sur tous les écrans, et ce qui change avec la
> taille de l'appareil. Le *pourquoi* produit vit dans [`../01-principes.md`](../01-principes.md).

## Mobile d'abord, littéralement

On dessine pour un téléphone tenu à une main : une vue n'est finie que si elle fonctionne en
**colonne unique, au pouce**. Sur un écran plus large, l'application reste cette colonne, à la
largeur d'un téléphone, centrée et bordée d'un filet — rien ne s'étale, rien ne passe en
plusieurs volets.

**Règle d'écriture** : aucune largeur fixe qui ne tienne pas dans la colonne, et aucune
disposition en plusieurs colonnes sans son repli en une seule.

## Le cadre : le fond, l'en-tête, le dock

Trois choses encadrent chaque écran et ne lui appartiennent pas : le **fond**, l'**en-tête**
en haut, le **dock** en bas. Ce qui se trouve entre les deux appartient à l'utilisateur.

### Le fond

Le fond est clair, éclairé de trois halos pastel, et il **tient à l'écran** : il est posé sur la
zone de défilement, pas sur son contenu, et les halos restent en place quand la page défile.
Tout ce qui se lit est posé dessus **en verre** — une carte, une ligne, le dock. Le fond est
opaque : un écran qui glisse sur un autre ne laisse rien voir dessous.

Sur la fiche d'un sujet et la page d'une conversation, il porte en plus le **motif de l'onglet
ouvert** ([`02-composants.md`](02-composants.md), « Rendu et fond »).

### L'en-tête

L'en-tête est **posé sur le fond**, sans bandeau ni couleur à lui : ce qui le distingue du reste
de la page, c'est la taille et la graisse de ce qu'il écrit. Il respire sous la barre d'état du
téléphone — collé à l'heure et à la batterie, il étouffe. Trois formes, selon ce qu'on regarde :

- **Une page du dock** s'ouvre sur son **titre, en grand**, seul sur sa ligne : « Sujets »,
  « Conversations », « Paramètres » ; l'accueil écrit la date au-dessus et salue. Elle n'a ni
  flèche ni bouton d'en-tête : ce qu'on y fait est dans la page.
- **Un écran poussé** — une page ouverte depuis Paramètres, un échange de Relvo, une
  création — porte **une rangée** : la flèche, le nom de ce qu'on regarde, et dessous, en
  petit, où on en est quand il y a lieu ; son bouton, s'il en a un, à droite
  (`layout/entete-d-ecran`). Le nom tient sur une ligne. Une page qui n'a que lui en tête
  l'écrit en grand.
- **Une fiche** — un sujet, une conversation, un contact, une activité — porte la flèche et,
  à droite, le bouton aux trois points de son menu ; dessous, **qui c'est** : son nom en grand,
  où il est rangé, à qui l'on parle, ses états ([`02-composants.md`](02-composants.md)).

**Ce qui se touche en tête d'écran est un carré en verre de 44 px** : la flèche, le menu, un
bouton de page. La flèche est à gauche, les boutons de la page à droite, et **la flèche
n'existe que sur un écran poussé** — elle fait repartir l'écran vers la droite.

Le portail de Relvo, un parcours et les écrans par où l'on entre ont leur propre tête (plus
bas). Le **backoffice** est au même rendu : son accueil porte des **widgets** — une
carte entière qui s'ouvre d'un appui, avec un état en un mot, un chiffre et un petit graphique
—, et chaque page qu'il ouvre est un écran poussé. Ses graphiques sont du SVG sans
bibliothèque : des barres, deux courbes, une surface, un anneau, une bande partagée dont la
légende est en montants, un semainier.

### Le dock

Le **dock** est une pilule **en verre** décollée du bas et des bords, **fixe** : il ne se
masque pas au défilement — un élément de navigation qui disparaît est un élément qu'on cherche.
Il a **cinq places**, et une entrée ne s'y ajoute pas, elle en remplace une : Accueil · Sujets ·
Relvo · Conversations · Paramètres (`lib/dock.ts`). Chaque onglet porte une icône au trait fin
et son nom **écrit en entier** ; l'onglet ouvert se lit à trois choses à la fois — le violet, la
graisse du mot, le trait de l'icône qui s'épaissit. Les colonnes sont **en miroir** autour du
centre, les deux mots longs dans les colonnes larges. Quand un nom ne tient plus dans la sienne
avec sa réserve — un téléphone étroit, des grands caractères —, « Conversations » et
« Paramètres » se replient **ensemble** en « Conv. » et « Params. » : deux abréviations côte à
côte se lisent, un mot coupé non ; le nom dit au lecteur d'écran reste entier.

L'accès à Relvo vit **au centre**, à la même place sur toutes les pages : un disque violet,
plat, sans libellé — le seul aplat du dock. Il dit deux choses, qui se cumulent : une
**pastille rouge** compte les échanges de Relvo qui attendent une réponse (des échanges, pas
des questions — le compte de la ligne des notifications repliée), et des **ondes** partent
de lui tant que Relvo lit le courrier. Ce que Relvo propose sans rien attendre ne fait ni
l'un ni l'autre. On le touche
pour ouvrir l'échange, on le maintient pour parler. Le dock est présent sur les pages à onglet
et les pages ouvertes depuis Paramètres, et sur la fiche d'un sujet ; il **cède la place au composer** dans une
conversation et dans l'échange, où l'on écrit.

### Paramètres, la page de ce qu'on règle

La dernière place du dock ouvre une **page**, pas un volet : son titre posé sur le fond, sans
ciel ; le **compte** en tête — son disque, son nom, son adresse —, qui ouvre le Profil ; puis
**une ligne en verre par page**, chacune avec son icône au trait dans un carré violet pâle — une
boutique pour les activités, qui sont des entreprises, un robot pour l'assistant —, son
nom, ce qu'elle tient en une ligne, et un chevron ; « Se déconnecter » en pied, en gris. Pour un
administrateur, la dernière ligne est le Backoffice. **Sous son nom, une ligne compte ce que
sa page tient** — sous Activités, les activités et les messageries qui les relient ; sous
Contacts, les contacts et les groupes de l'annuaire —, le mot accordé ; une ligne qui n'a rien à compter garde sa phrase, et aucun chiffre ne s'affiche qui
ne soit compté. **Une ligne dit quand elle demande l'attention** : une boîte à reconnecter
passe devant le compte de la ligne Activités, en ambre et en gras, derrière un point
d'exclamation cerclé — c'est la phrase qui alerte, jamais une pastille de plus ni la couleur
seule. **L'alerte se suit jusqu'au geste** : dans l'arborescence, la bande de l'activité
concernée porte « À reconnecter », et sa fiche le dit sur la ligne de la boîte. Chaque page ouverte de là
est un écran poussé : sa flèche ramène à Paramètres, et l'onglet reste allumé. La ligne est
une pièce (`parametres/ligne`), les phrases vivent dans `lib/parametres.ts`.

**Une page de réglages est une pile de cartes en verre, un réglage par carte** : son nom en
gras, ce qui se règle à droite — un interrupteur, un chiffre —, et dessous **la phrase de
Relvo**, à la première personne, qui dit ce que cela change. La phrase suit l'état : coupé,
elle dit ce qui continue ; impossible sur ce téléphone, elle dit pourquoi et quoi faire, et
l'interrupteur reste, éteint — on voit ce qu'on n'a pas. Un changement se lit sur la carte : il
ne demande pas un message de plus. L'espace se montre par un pourcentage et une jauge, rouges
quand il est plein. Règles dans `lib/assistant.ts`.

**L'annuaire est rangé par lettre, une carte en verre par lettre.** En tête, la recherche
« Nom ou entreprise », puis deux onglets soulignés — Contacts · Groupes —, chacun avec son
compte, zéro compris ; « Ajouter un contact » est le « + » de l'en-tête. La lettre est la première
du nom tel qu'il s'écrit — « Karim Benali » sous K. **Une ligne** : un disque violet pâle à ses
initiales, son nom en gras, dessous son entreprise et son rôle, et **au bout un point à la
couleur de chaque activité qu'il sert** — leurs noms sont dits à qui ne voit pas les points.
Une fiche créée par Relvo et pas encore vérifiée porte « À compléter », dans une étiquette
grise. **Dès qu'on cherche**, les lettres et l'ajout s'effacent : il reste ce qui est trouvé,
compté (« 2 contacts »), le passage trouvé marqué dans le nom, et les onglets comptent ce qui
est trouvé. On cherche par le nom ou par l'entreprise, sans casse ni accent, sur place. Vide,
l'annuaire dit qu'il se remplit tout seul, et sans boîte reliée il mène à en relier une.
Règles dans `lib/contacts.ts`.

**Un groupe de la messagerie a la ligne d'un contact, et s'ouvre sur sa conversation.**
L'onglet Groupes le dit d'une phrase, puis une seule carte en verre, le groupe qui a parlé le
plus récemment en tête : le pictogramme d'un groupe dans le disque, son nom, « Dernier message
hier » — l'heure le jour même, le jour dans la semaine, la date au-delà —, et au bout un point
à la couleur de chaque activité dont il nourrit un sujet. **Un groupe ignoré le dit** :
« Ignoré », dans une étiquette grise, à la place des points. De sa conversation, la flèche
ramène à l'onglet.

**La fiche d'un contact mène à ce qu'on a échangé avec lui, elle ne le montre pas.** Un écran
poussé, sans ciel : la flèche et le crayon, puis **qui c'est** — ses initiales dans un disque
blanc, son nom, son entreprise, et en puces son rôle, chacune de ses activités avec son point de
couleur, et « À compléter » tant que la fiche créée par Relvo n'est pas vérifiée. Dessous, dans
l'ordre : **ce que Relvo en sait**, dans sa carte signée — absente quand il n'a rien à dire ;
**sa conversation**, une ligne qui l'ouvre et dit quand il a écrit pour la dernière fois et par
quelle boîte — une ligne par conversation quand il en a plusieurs ; **ses coordonnées**, dans
une seule carte, les adresses puis les numéros, chacune nommée, et celle d'où est parti son
dernier message le dit en violet : « il vous écrit d'ici » — une adresse écrit, un numéro
appelle ; **ses sujets en cours**, comptés, la ligne de toutes les pages ; puis **la note du
dirigeant**, « Ajouter une note » en pointillé tant qu'il n'y en a pas, une carte signée
« Votre note » ensuite. Aucun message ne s'y lit et l'on n'y répond pas : de la conversation
comme d'un sujet, la flèche ramène à la fiche. Règles dans `lib/contact-fiche.ts`.

**Un contact se modifie sur un écran poussé, et se crée dans une feuille — les mêmes champs.**
Prénom et nom côte à côte, l'entreprise, puis des puces : **le rôle**, une seule se prend,
violette pleine, et se lâche d'un second toucher ; **l'activité**, chacune avec son point de
couleur, cernée et teintée à sa couleur quand elle est prise — plusieurs se prennent. Puis les
adresses et les numéros, la principale d'abord ; « Ajouter un e-mail », « Ajouter un
téléphone » en ajoutent, une croix retire celles qui suivent. Un refus se dit sous son champ et
s'efface dès qu'on reprend la saisie. **Modifier** : « Enregistrer » ramène à la fiche, et
dessous, à l'écart et en rouge, « Supprimer le contact » — le seul endroit où il se supprime ;
une feuille le confirme toujours, en nommant le contact et en disant ce qui reste.
**Créer** : la feuille « Nouveau contact » ne demande ni rôle ni seconde coordonnée, la première
activité du compte y est prise d'office, et son bouton dit ce qu'il fait : « Ajouter le
contact ». Elle sert aussi à enregistrer, depuis une conversation, quelqu'un qu'on ne connaît
pas encore : ce qu'on sait de lui y est déjà écrit. Règles dans `lib/contact-saisie.ts`.

**Le Profil est un formulaire nu, posé sur le fond** : prénom et nom côte à côte, l'e-mail, le
bouton principal — pas de carte autour, les champs sont leur propre matière. Dessous, une
ligne de réglages (`parametres/ligne`, la ligne de Paramètres) pousse l'écran du mot de passe :
l'actuel, avec « Oublié ? » à droite de son nom, le nouveau et ce qu'il attend ; enregistré,
on revient au Profil. Un compte entré par Google n'a pas de mot de passe actuel : le champ
n'y est pas, et la ligne dit « En définir un ».

### Activités, l'espace de construction

Sujets est l'endroit où l'on travaille ; **Activités est celui où l'on construit et où l'on
relie** — une page ouverte depuis Paramètres, sans cases chiffrées ni recherche. Elle montre
**l'arborescence, sur deux niveaux et pas un de plus** : une **bande par activité**, teintée à
sa couleur — son point, son nom, et ce qui la relie et la range en une ligne (« 4 boîtes ·
WhatsApp · 3 dossiers » ; une seule boîte se nomme, « coach@vm-coaching.fr » ; sans boîte ni WhatsApp, elle
dit « Aucune messagerie ») —, puis **ses dossiers en lignes de verre**, le long d'un filet de
la même couleur : la tranche à la couleur de l'activité avec l'icône du dossier, son nom, ses
sujets en cours. **La couleur dit l'activité, l'icône dit le dossier.** La bande ouvre la fiche
de l'activité ; son chevron replie ses dossiers — la première activité s'ouvre dépliée, tout
peut se replier, et l'appareil le retient ; **toucher un dossier ouvre la page Sujets, filtrée
sur lui**. La lecture vient du domaine (`arbreDesActivites`), les phrases de
`lib/construction.ts`, le rendu de `components/activites/`.

**La fiche d'une activité** est un écran poussé depuis l'arborescence : la flèche, puis **qui
elle est** — un carré à sa couleur, son nom, son métier s'il y en a un —, et **trois onglets
soulignés**, chacun avec son compte : **Messageries** (ce qui la relie), **Dossiers** (ce qui
la range), **Instructions** (ce que Relvo doit savoir ou faire pour elle). Chaque onglet
commence par une phrase qui dit ce qu'il tient, et **son ajout suit sa liste** — ici la liste
est courte et se lit d'abord. L'onglet ouvert s'écrit dans l'adresse.

**Une messagerie est une ligne de réglages, un cran plus serrée** (`parametres/ligne`,
`CorpsDeLigne`) : son pictogramme dans un carré violet pâle, son adresse, et dessous **une seule chose, la plus utile** — elle sert aussi une autre activité (« sert aussi
à… », l'article du nom fondu : « au Comptoir… ») ; Relvo la lit encore ; sinon quand elle a
reçu son dernier message. **WhatsApp est unique** : chaque fiche le montre, qu'il serve
l'activité ou non, et dit qui d'autre il sert. Une boîte qui ne sert aucune activité se montre
sur chaque fiche, sa phrase en ambre. « Relier une boîte e-mail » lance le parcours du même
nom, qui montre ce que Google demandera avant d'y partir ; sa croix ramène à la fiche.

**Une boîte e-mail se nomme par son adresse, écrite en entier** (« contact@comptoir-arenes.fr »),
partout où elle se dit — une ligne, un titre, une phrase de Relvo, un bouton : son seul début ne
dit pas de quelle boîte on parle (`nomDeBoite`, dans le domaine). Trop longue pour sa ligne ou
son bouton, elle se coupe d'une ellipse ; dans un titre de parcours et en tête de sa feuille,
elle passe à la ligne.

**Une boîte s'ouvre en feuille.** Sa ligne porte un chevron ; la feuille porte son adresse,
puis **son état** dans une carte grise — un point vert ou ambre, un mot, ce qu'on sait d'elle
de plus récent —, **ce qu'elle sert** dans une carte bordée — « Elle sert à », ses activités
nommées derrière leurs points, « Modifier » en violet —, et en pied, seul et en rouge,
« Retirer cette boîte ». « Modifier » change la feuille en place : **un interrupteur par
activité** du compte dans un cadre, la règle de rangement dans la voix de Relvo, et
« Enregistrer », éteint tant que rien n'a changé. Le retrait passe par la feuille de
confirmation, bouton rouge : elle dit ce qui s'efface et que cela ne se défait pas.

**Une boîte que Relvo ne peut plus lire le dit avant tout le reste.** Dans la liste, sa
phrase commence par « À reconnecter », seul en ambre et en gras, puis depuis quand elle se
tait (« plus rien depuis hier ») ; le point d'exclamation cerclé prend la place du chevron.
Dans sa feuille, le point de l'état passe à l'ambre, Relvo dit qui ne le laisse plus lire et
depuis quand il n'a rien reçu, et **un bouton plein** rouvre la boîte chez son fournisseur —
« Reconnecter avec Google » pour une boîte du relais. Le retour ramène à la fiche.

**Une boîte à relier à nouveau avec Google le dit en violet, pas en ambre** : elle est lue,
c'est une invitation. Dans la liste, sa phrase commence par « À relier avec Google », en
violet et en gras, à la place d'« E-mail », et son chevron passe au violet. Dans sa feuille,
son état reste « Connectée » ; dessous, **un bloc violet** le dit dans la voix de Relvo, et
**un bouton plein**, « Relier avec Google », lance le parcours pour cette boîte — jamais la
page de Google directement. Une boîte que Relvo ne peut plus lire dit d'abord qu'elle est à
reconnecter.

**WhatsApp porte un interrupteur par activité.** Sur sa ligne, celui de l'activité qu'on
regarde ; le reste de la ligne ouvre sa feuille — son état (« Connecté », son numéro, son
dernier message), « Il sert à » et **tous** ses interrupteurs, la règle dans la voix de Relvo,
« Retirer WhatsApp » en pied. Un interrupteur **agit tout de suite** : il n'y a pas de bouton
pour enregistrer, et il bouge sous le doigt sans attendre. Tant que WhatsApp n'est pas relié,
« Relier WhatsApp » tient sa place en pointillé, sous l'ajout d'une boîte.

**Un dossier se crée et se déplace d'ici.** « Ajouter un dossier » suit les dossiers : un
lien violet sous ceux d'une activité dépliée, la ligne en pointillé à la fin de l'onglet
Dossiers. Il ouvre la feuille **« Nouveau dossier »** : le nom derrière la tuile de son icône,
à la couleur de l'activité choisie ; l'activité en lignes de choix, celle d'où l'on vient déjà
prise ; l'icône dans une grille, celle qui est prise à la couleur de l'activité. **L'icône
est déjà là** : tant qu'on n'a pas touché la grille, c'est celle que le titre appelle, et elle
change pendant qu'on écrit — « Administratif » des papiers, « Technique » une roue dentée,
« Fournisseurs » un colis. **Une icône dit la chose, pas son symbole.** La grille range le jeu
par famille, sept par rangée. Deux dossiers
ne portent la même icône que s'ils parlent de la même chose. Un dossier n'a pas de couleur à
lui.

**Dès qu'il y a une autre activité, un dossier peut y passer**, et sa ligne porte une
**poignée** — six points, à côté du lien. Dans l'arborescence, la ligne **maintenue se
soulève** : sa place reste en pointillé, une miniature à son nom suit le doigt, une consigne
dit où elle ira (« Relâchez pour passer dans… »), la bande survolée se cerne de violet ; lâchée
sur une autre activité, elle y passe, et **le bandeau annule**. La poignée ouvre la même chose
en feuille, **« Changer d'activité »** : ce que le déplacement emporte — la couleur change, ses
sujets le suivent, comptés —, les activités en lignes de choix, « Déplacer le dossier ».

**Un dossier maintenu ouvre son menu** — la feuille de toutes les fiches, à son nom :
« Modifier le dossier », « Changer d'activité » dès qu'il y en a une autre, et, en rouge,
« Supprimer le dossier ». Sur la fiche d'une activité, la feuille s'ouvre sous le doigt ; dans
l'arborescence, où la ligne maintenue se soulève, elle s'ouvre quand le doigt la lâche **sans
avoir bougé**. La souris a son clic droit. **Modifier** reprend les pièces de « Nouveau
dossier » : le nom derrière la tuile de l'icône, la grille, « Enregistrer ». **Supprimer
n'efface rien**, et la feuille le dit, compté : ses sujets restent dans l'activité, sans
dossier ; le geste ne se défait pas, il se confirme toujours.

**Le menu d'une activité** est le bouton aux trois points de sa fiche, et la feuille de toutes
les fiches : son nom, puis « Modifier l'activité » et, en rouge, « Supprimer l'activité ».
**Modifier** tient ses trois réglages dans une feuille, avec les pièces du parcours qui la
crée : son nom dans un champ nommé — refusé, en rouge, si une autre activité le porte —, sa
couleur dans la palette, serrée — celles des autres activités pâlies, sous un cadenas —, son
métier en puces qu'on prend à plusieurs, « Ajouter un mot » qui ouvre un champ et « Ce n'est
pas un métier » qui le retire ; « Enregistrer » n'envoie que ce qui a changé. **Supprimer
efface tout**, et la feuille le dit avant tout, en rouge : « Tout ce qu'elle porte est effacé,
sans retour possible. » Dessous, **ce qui part, compté, en pastilles rouges** — ses dossiers,
ses sujets, ses tâches, ses conversations, ses contacts, ses instructions — ; puis les
messageries qui ne servent qu'elle, nommées, « retirées de Relvo » ; puis le seul moyen d'en
garder quelque chose : le déplacer d'abord dans une autre activité. Aucune activité d'arrivée
à choisir : rien ne se déplace. Le bouton rouge dit ce qu'il fait — « Supprimer, et tout
effacer » —, et « Annuler ». Le geste ne se défait pas ; on revient à l'arborescence. La
dernière activité d'un compte se supprime comme les autres.

**Une activité que rien ne relie le dit, sans rien bloquer.** Sa bande porte l'étiquette ambre
« À relier » ; en tête de son onglet Messageries, une carte ambre remplace la phrase —
« Aucune messagerie », ce que cela empêche dans la voix de Relvo, et le geste qui y remédie en
bouton plein. Ses dossiers et ses instructions se construisent quand même.

## La liste

**Une liste est une suite de lignes en verre**, chacune la sienne, séparées d'un souffle — un
sujet, une conversation, une tâche, un dossier, un réglage : il n'y a pas de carte autour.
Une seule liste réunit ses lignes dans une carte, séparées d'un filet : l'annuaire, une carte
par lettre, parce que la lettre fait le groupe. Une ligne se **touche pour entrer** — elle
ouvre la fiche de ce qu'elle montre — et se **balaie pour agir**. Ce qu'elle a de cochable se
coche sur place, sans l'ouvrir.

**On crée par le « + » de l'en-tête.** Une page qui se nourrit porte un « + » en haut à
droite : une liste ne montre que ce qu'elle contient, et une ligne « Ajouter … » parmi les
siennes l'alourdit. Sous un onglet d'une fiche, où l'en-tête porte son menu, l'ajout reste une
ligne en pointillé.

**Une liste vide dit quoi faire**, d'une phrase, à la place des lignes — jamais un écran blanc,
jamais un chiffre de démonstration. Quand la liste est toute la page, comme sur l'accueil, le
pictogramme de sa case occupe la place en grand, gris clair : le vide se voit avant de se lire.

**Ce que le serveur livre après coup apparaît**, il ne surgit pas : une liste pose ses
premières lignes l'une après l'autre, les suivantes d'un bloc.

## La feuille du bas

Ce qui se règle **sans quitter l'écran** monte du bas dans une feuille blanche : le détail
d'une tâche, une création, un choix (« Ranger dans… »), une confirmation, des
filtres. La page reste visible derrière, assombrie ; toucher le voile referme la feuille.

- **Une feuille porte une chose** : son titre, ce qu'on y règle, et un seul bouton principal.
- **Ce qu'on y touche se modifie en place** : il n'y a pas de mode lecture puis de mode
  édition, et pas de toucher intermédiaire pour commencer à écrire.
- **Une feuille qui s'ouvre ne fait pas monter le clavier** : un champ n'y prend le focus
  qu'après un toucher. Sur un téléphone, le clavier qui monte seul recouvre la feuille avant
  qu'on l'ait lue.
- **Une feuille n'est pas une page.** Ce qui a son adresse — une fiche, une création longue —
  est un écran poussé, avec sa flèche retour.

## Le balayage, et le bandeau qui annule

Une ligne de liste se **balaie** pour l'action qu'on fait trente fois par jour : le fond qui se
découvre sous elle dit le geste — son mot, sa couleur — **avant** qu'on lâche. En deçà du
seuil, la ligne revient ; au-delà, elle se retire aussitôt de la liste, sans attendre le
serveur.

| Liste | Vers la droite | Vers la gauche |
|---|---|---|
| Sujets en cours | Terminer | Mettre à la corbeille |
| Sujets terminés, corbeille | Remettre en cours | Supprimer |
| Conversations | Classer — ouvre ses sujets | Ignorer ; dans les ignorées, Réactiver |
| Conversations d'un sujet | — | Retirer du sujet |
| Sujets d'une conversation | — | Délier de la conversation |

**Un geste se défait, il ne se confirme pas.** Ce qui vient d'être fait s'écrit dans le
**bandeau** en haut de l'écran, et le bandeau porte de quoi revenir : « Annuler » après avoir
rangé, délié, fusionné, glissé, ignoré, réactivé ; le geste inverse, du même balayage, dans la
liste d'à côté.
Demander « êtes-vous sûr ? » avant chaque balayage apprendrait à répondre oui sans lire.

**Une confirmation n'apparaît que si elle apprend quelque chose** : terminer un sujet dont des
tâches restent à faire les ferait disparaître, alors le geste s'arrête et la confirmation en
dit **le nombre** ; ignorer une conversation dont un sujet en cours se nourrit le priverait de
ses messages, alors la confirmation **nomme** ce sujet ; supprimer pour de bon se confirme
aussi. Le reste du temps, le balayage ne coûte aucun toucher de plus.

**Un geste est le même d'où qu'il parte** : terminer un sujet depuis le menu de sa fiche,
ignorer une conversation depuis le menu de sa page, c'est le balayage de la liste — même
bandeau, même « Annuler », même confirmation. On reste alors sur l'écran, qui dit son nouvel
état. De même, **retirer une conversation d'un sujet et délier un sujet d'une conversation
sont un seul geste**, pris par un bout ou par l'autre : un balayage vers la gauche, sur le
gris neutre — rien n'est effacé —, et le bandeau remet tout en place.

**Le bandeau peut proposer la suite, sans l'imposer** : mettre un sujet à la corbeille propose
d'ignorer aussi sa conversation. Ne rien faire vaut non.

**Le balayage ne vole pas le défilement** : un doigt qui monte ou descend fait défiler, et
n'ouvre ni ne balaie rien. Glisser une tâche sur un jour, ou un dossier dans une autre
activité, demande un maintien, pour la même raison.

## Le défilement

**Une seule zone défile par écran**, de haut en bas.

- **Ce qui tient à l'écran** : le fond et ses halos, le motif d'un onglet, le dock. Le dock ne
  se masque pas — la page réserve sa place en bas, et son dernier élément se lit au-dessus de
  lui.
- **Ce qui part avec la page** : l'en-tête, sur une liste et sur une fiche. Le haut de l'écran
  rend alors toute sa hauteur au contenu.
- **Les trois cases se réduisent** : sur l'accueil et sur la page Sujets, le titre parti, les
  cases reviennent en trois pilules sur une bande de verre collée en haut — le chiffre et le
  mot sur une ligne, la même liste ouverte, le même geste. Sous « Aujourd'hui », la semaine se
  colle juste dessous, et le mois se replie en semaine ; sa poignée le rouvre.
- **Une fiche se réduit** : sur la fiche d'un sujet et la page d'une conversation, l'en-tête parti
  laisse une bande en verre collée en haut — le retour, le nom sur une ligne, les autres
  actions, et les onglets dessous (`layout/fiche-defilante`, écrit une fois pour les deux).
  La bande paraît quand les onglets arrivent en haut, là où ils passaient : rien ne saute. Une
  conversation s'ouvre sur son dernier message : elle paraît donc déjà réduite.
  Un onglet ouvert depuis la bande commence sous elle, même court ; la page ne retrouve son
  en-tête qu'en revenant en haut.
- **Ce qui se colle** : sur la page Conversations, la recherche et le bouton des filtres
  restent en haut quand la liste défile. C'est la même rangée, qui prend son verre en se
  collant : le champ ne change pas de place, et taper y ramène la page là où ce qu'il propose
  se lit.
- **Rien ne se déplace quand une bande se colle** : un repère posé dans la page dit quand elle
  arrive en haut, et elle prend son verre à ce moment-là.
- **Ce qui reste en haut** : l'en-tête de l'échange avec Relvo ; dans une conversation, la
  bande réduite dit toujours à qui l'on parle. Le fil défile jusqu'à la zone de réponse, et
  reste lisible jusqu'à son dernier message quand elle grandit.
- **Un écran poussé entre de la droite** et repart vers la droite ; un onglet du dock change
  sans mouvement.

## Le portail de Relvo

L'échange avec Relvo est **un seul écran, sans onglets**, posé sur le fond de la page, sans
ciel. Trois zones, de haut en bas, et seule celle du milieu défile.

**L'en-tête** : la croix, qui referme l'échange et rend la page d'où l'on vient ; le signe de
Relvo et son nom ; à droite, l'historique et les instructions qui valent partout. Rien d'autre.

**Ce que Relvo demande ne se mêle jamais à ce qu'on lui demande.** Dans l'échange vide, c'est
la première chose qu'on lit : « Notification de Relvo » — accordé à leur nombre —, puis **une ligne par échange**, violette et
cernée — ce n'est pas une ligne de liste, c'est Relvo qui parle. Une ligne qui attend dit
combien de questions ; une ligne où il **travaille** est vivante : trois points qui respirent à
la place du chevron, et la barre de ce qui est fait dès qu'il sait combien il y a à faire.
**Dès qu'on lui parle, ces lignes se replient en une seule**, épinglée sous l'en-tête : son
titre, le nombre d'échanges qui attendent en pastille rouge, les points s'il travaille, un
chevron qui la déplie. Elle ne défile pas avec le fil, et rien de ce qu'elle porte n'y entre.

**L'échange vide est vierge** : « Que puis-je faire pour vous ? », gros, et rien d'autre — ni
phrases à toucher, ni derniers échanges, qu'on prenait pour un échange en cours. **Le champ où
l'on écrit se voit** : blanc sur une barre presque blanche, un filet le cerne, violet dès qu'on
y écrit.

**Le fil** : ce qu'on écrit est une **bulle violette**, à droite. Ce que Relvo répond se lit **à
nu** sur le fond, sous son étiquette — le signe et « Relvo » — : un tour n'est pas une carte. Ce
qu'il montre s'y pose tel que sur sa page — une tâche est la ligne de tâche, un sujet la ligne
de sujet, une conversation sa ligne ; ce que le produit n'a pas en lignes tient dans une carte de
verre, un filet entre ses rangs. **Ce qu'il est en train de faire** est une ligne grise sous un
petit anneau violet qui tourne ; **ce qu'il a cherché**, une ligne grise qui compte ses
recherches. **Un message qu'il retrouve est une carte de verre** : les initiales dans un disque
violet pâle, le nom, la date à droite ; l'objet en gras, les premiers mots, et ses pièces jointes
en pastilles blanches — puis, dessous, une ligne grise qui dit qu'un appui l'ouvre dans sa
conversation.

**La saisie** est collée en bas : le champ « Écrire à Relvo », blanc, et un disque violet. Le
disque est le **micro** tant que le champ est vide — on le maintient pour dicter, la ligne
dessous le dit —, l'avion dès qu'on écrit. Sans micro sur l'appareil, il reste l'avion et la
ligne disparaît.

**Tant qu'on maintient un micro, toute la page écoute** — celui de la saisie comme le disque du
dock. Un **violet profond** la recouvre, du violet de Relvo en haut au violet de nuit en bas, et
on ne lit plus que lui : au milieu, le micro au trait dans un **disque blanc**, porté par deux
anneaux blancs translucides qui respirent ; dessous, « Je vous écoute », gros, puis le geste qui
reste. Relâché, les anneaux se posent le temps que Relvo écrive. C'est le seul écran plein de
couleur du produit, et il ne dure que le temps d'un geste.

**Un échange de Relvo est un écran poussé** depuis le portail : la flèche, son **nom**, et
dessous où il en est. Le fil y est le même — Relvo à nu, les réponses données en bulles
violettes. **Le violet cerné est réservé à trois choses** : une notification de Relvo,
**une question en formulaire** — la question en gras, des réponses complètes en lignes blanches,
puis en liens ce qui n'engage rien —, et **ce que Relvo a fait** : une coche, la phrase, et en pilules cernées ce qu'on peut en
faire. La **carte vivante** d'une lecture est de la même matière : où elle en est, les points
tant qu'elle tourne, la barre quand le total est connu, trois chiffres sur des tuiles blanches.
Terminé, l'échange rend la page d'où l'on vient par une pilule de verre qui la nomme.

**L'historique est une liste de verre**, « Nouvel échange » en « + » dans son en-tête : un
échange y tient en une ligne — son nom, ce qui en est sorti dessous, quand à droite. **Relu, un échange montre
d'abord ses résultats** : une carte de verre en tête, « Ce qui en est sorti », une ligne par
chose faite — la coche, ce qui a changé, une pilule « Voir » —, puis le fil. Sans résultat, pas
de carte.

**Les instructions sont une liste de phrases** : une phrase dit ce qu'elles sont, puis la ligne
« Ajouter une instruction », en pointillé, puis **une ligne de verre par instruction** — ce
qu'elle dit, et un crayon au trait. Rien n'y porte le signe de Relvo : c'est le
dirigeant qui écrit. Le crayon, comme l'ajout, ouvre **une feuille à un seul champ** — une
instruction est une phrase, elle n'a pas de titre à remplir. La même feuille porte
l'interrupteur « Relvo l'applique » et, en pied, « Supprimer cette instruction », confirmé ;
désactivée, la ligne s'éteint et le dit d'une puce. C'est la liste des instructions d'une
activité : seul change l'endroit où elles valent.

## Un parcours : une idée par écran

Un parcours (`05-ia.md` §11.11) est **plein écran, sans dock**, posé sur le fond de la page.
Tous ses écrans ont le même cadre (`parcours/ecran.tsx`) :

- **en tête**, **la croix**, un bouton en verre qui quitte et ne fait rien d'autre — absente
  tant que le parcours n'a jamais été joué, sa place gardée —, et **la barre d'avancement**, un
  trait par écran, pleins jusqu'à celui qu'on regarde ; dessous, en violet, le signe des
  parcours et son nom, « Parcours · Découvrir Relvo » ;
- **au milieu, une idée**. Quand l'écran porte un **dessin à main levée**, il prend la place et
  l'idée se lit dessous : un titre en grand, une phrase. Quand il pose une **question**, son
  titre est en tête et ce qu'on y règle dessous, qui défile si l'écran est petit ;
- **en bas, le rappel du geste** — « Glissez pour continuer », une ligne grise et sa flèche
  violette, qui se touche aussi — **ou une action**, le bouton plein, quand l'écran FAIT quelque
  chose : partir, créer, enregistrer, finir. Jamais les deux, et jamais un bouton pour passer à
  l'écran suivant. Dessous, au plus un second geste qui n'engage rien, en lien : « Plus tard ».
  Quand ce second geste est un vrai choix, il est un bouton cerné.

**Le dernier écran propose le parcours suivant** dans un bloc violet au-dessus de l'action :
« Ensuite », son nom, sa taille. Ce bloc n'est pas un bouton : l'action y mène. Quand
l'action peut dire elle-même ce qui suit — « Relier contact@comptoir-arenes.fr » —, il n'y a
pas de bloc : un bouton ne répète pas ce qu'une carte vient d'annoncer.

**On navigue au doigt.** Glisser vers la gauche tire l'écran suivant, vers la droite ramène
celui d'avant ; toucher la moitié droite avance, la gauche recule — sauf sur un écran qui porte
de quoi régler, où un toucher à côté d'un champ ne tourne pas la page : celui-là ne se tourne
qu'en glissant. Sous le doigt, l'écran suit ; lâché trop tôt, il revient. L'idée arrive du côté
d'où on la tire — de la droite quand on avance, de la gauche quand on recule —, et la barre se
remplit. Un écran qui attend son bouton ne se glisse pas vers l'avant ; un champ de saisie ne
tourne pas la page, le doigt y déplace le curseur. Les règles du geste sont pures
(`lib/parcours.ts` : `sensDuGlisse`, `sensDuToucher`).

**Les étapes d'un parcours se disent en vignettes** : quand un écran annonce ce qui va se
passer, chaque étape a son petit dessin à main levée, son rang en violet et sa phrase — pas une
liste à pictogrammes. **Relvo qui réfléchit respire** : sur l'écran où l'on regarde une lecture,
son disque porte deux anneaux qui se dilatent lentement — le geste de l'écoute, sur un souffle
plus long ; la lecture finie, il laisse sa place à ce qu'elle a donné. **Ce qu'une lecture
propose** se montre de la même façon sur cet écran et sur l'annonce de sa fin
(`relvo-chat/propositions-de-lecture.tsx`) : d'abord **ce que Relvo a compris**, une phrase
dans un bloc violet, au nom de l'activité ; puis ses propositions, **rangées par ce qu'elles
font** — des dossiers à ajouter, des dossiers qui ne servent pas, des mots à ajouter ou à
retirer à son métier. Une ligne en verre chacune : un carré à la couleur de l'activité — gris
pour ce qu'on retire —, le nom, la raison de Relvo en une phrase, et **une pilule violette qui
dit le geste** — « Créer », « Retirer », « Ajouter » — et devient une coche verte, « Créé »,
une fois pris. Rien ne se coche d'avance : il propose, on prend.

**Un écran de formulaire ne se glisse pas** (`formulaire`). Dans un parcours qui demande une
saisie à chaque écran, le doigt de côté ne tourne rien : **le bouton plein valide** ce qu'on a
écrit — « Continuer », éteint tant qu'il manque de quoi —, **une flèche en verre, en tête à
gauche, ramène à l'écran d'avant**, et la croix passe à droite pour lui laisser sa place. Aucun
rappel du geste, aucun « Plus tard ». Ce qu'on y choisit suit les formes de l'application : un
champ nommé avec son exemple dessous, des puces qu'on prend à plusieurs, et **un interrupteur
pour ce qui est déjà relié** — une boîte, WhatsApp —, le même que sur la fiche d'une activité.

**La première connexion ouvre « Découvrir Relvo »** : un compte qui ne l'a jamais ouvert ne
voit pas le cadre de l'application — on ne montre pas une barre d'onglets avant d'avoir dit à
quoi elle sert. Six écrans dessinés disent ce que Relvo fait, pas comment on s'en sert. « Plus
tard », sur le premier, ramène à l'accueil : le parcours reste à faire, et ne s'impose plus.

## Entrer dans Relvo

Se connecter, c'est déjà être dans l'application : son fond à halos, sans ciel ni carte, et
aucun dock. **Un écran de formulaire** se lit de haut en bas, calé à gauche : le logo dans son
disque violet, le titre, une phrase au besoin, puis les champs nommés et **un** bouton plein ;
en pied, la porte d'à côté (« Pas encore de compte ? Créer un compte »). Un écran où l'on
arrive d'un autre porte la flèche de retour, au-dessus du logo.

**Google passe devant**, à la forme que Google impose — blanc, un filet, son « G » en couleurs —
et à la hauteur des autres boutons ; « ou » le sépare du formulaire.

**Un refus se dit dans un bandeau, au-dessus des champs** : un signe, une phrase, en rouge. Ce
qui était écrit reste écrit, sauf le mot de passe : son champ se cerne de rouge et reprend la
main, et Google passe sous le formulaire — on vient de choisir l'autre chemin. **Ce qui attend
sans être une faute est en ambre** : un accès pas encore ouvert n'a rien de faux, et Google se
retire, il n'y changerait rien.

**Une nouvelle a son écran** — la demande est notée, le lien est parti, le mot de passe est
changé, l'e-mail est vérifié, le lien ne marche plus : rien à remplir, donc tout se centre.
Une icône dans un carré au violet léger, un titre qui finit par un point, une phrase, et en bas
la seule suite possible : un bouton plein quand il y a quelque chose à faire, un lien quand il
n'y a qu'à repartir.

## Cibles tactiles et zones sûres

Cible tactile minimale : **44 px**. Les zones sûres iOS (`env(safe-area-inset-*)`) sont
respectées : le dock flotte au-dessus de l'inset bas, et l'en-tête commence sous la barre
d'état.

## PWA — installable, plein écran, sans store

`apps/web` est installable en PWA. C'est ce qui donne un rendu quasi-natif sans coût de store ni
seconde base de code.

- **Manifest** : `display: standalone`, `orientation: portrait`, icônes **192 et 512** —
  cette paire d'icônes est une **exigence d'installabilité** Chrome, pas une préférence.
- **Meta tags** : `apple-mobile-web-app-capable` **et** son équivalent générique
  `mobile-web-app-capable`. Les deux.
- ⚠️ **Sur iOS, le plein écran est accordé par la meta tag, pas par le navigateur.**
  L'installation « Sur l'écran d'accueil » fonctionne donc depuis Safari **comme** depuis
  Chrome iOS (tous deux WebKit). La seule friction réelle est l'absence d'invite automatique :
  le geste est manuel, et il s'accompagne.
- **Status bar** : en `black-translucent`, la vue occupe tout l'écran, status bar comprise, et
  le téléphone y écrit l'heure en blanc. Un bandeau fixe, violet sombre, de la hauteur de
  l'inset haut remplit donc la zone derrière elle, pour qu'elle se lise sur le fond clair —
  invisible hors mode installé, où l'inset vaut zéro. `viewport-fit: cover` active les insets.
- ⚠️ **L'icône PWA exige un fond opaque.** Avec de la transparence, iOS compose l'icône sur du
  noir au lieu de la respecter.

## Ce qui n'est pas encore tranché

L'enrichissement des grands écrans — un second volet, un rail à la place du dock — n'a pas été
dessiné. C'est un manque assumé, pas un oubli : le produit se vérifie d'abord sur téléphone.
