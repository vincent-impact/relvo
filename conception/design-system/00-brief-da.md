# Design system — 0. Brief de direction artistique

> **L'entrée unique de toute direction artistique.** Ce fichier dit *ce qu'est le produit*, *à qui
> il s'adresse*, *quel registre viser*, *ce qui est verrouillé* et *ce qui est libre*, et il nomme
> **la direction en place**. Une direction se construit à partir de lui et de rien d'autre :
> **ce qui n'y est pas écrit sera réinventé.** Les valeurs des tokens vivent dans
> [`01-tokens.md`](01-tokens.md) et dans le code ; les règles de composition dans
> [`02-composants.md`](02-composants.md) ; la disposition dans [`03-patterns.md`](03-patterns.md).
> Ce brief ne les recopie pas.
>
> **Ce qu'on attend d'une direction** : une identité visuelle distinctive — couleurs,
> typographie, matière, profondeur, mouvement, composants signature — **pas une refonte des
> flux**, qui sont tranchés. On part de la disposition pour poser la matière.

---

## 1. Le produit en une phrase

**Relvo est un assistant qui transforme le flux désordonné de messages reçus par un dirigeant —
e-mails, messagerie — en sujets métier structurées**, avec tâches, journal de bord et aide à la
décision. Ce n'est ni une boîte mail, ni un CRM, ni un outil de notes : c'est un **agent** auquel
on parle, qui range et fait avancer les sujets en cours à votre place.

L'unité centrale n'est pas le message mais l'**Sujet** : un espace de travail qui rassemble
messages, pièces jointes, tâches et événements autour d'une *situation métier en cours de
traitement* (« Rupture sauce blanche », « Contrôle hygiène annoncé »).

## 2. L'objectif

- **Réduire la charge mentale** d'un dirigeant débordé de sollicitations. La promesse doit être
  **lisible immédiatement** : on ouvre l'app, on voit l'essentiel sans poser de question.
- **Faire ressentir que Relvo agit** — pas un tableau de bord passif de plus, mais un copilote qui
  a déjà préparé des tâches et des réponses.
- **Inspirer confiance** : un dirigeant confie ses échanges professionnels à cet outil.
  L'esthétique doit être *rassurante, sérieuse, premium* — sans être froide ni
  corporate-bureautique.
- **Prendre par la main** : un produit encore vide n'est pas une suite de panneaux muets. Les
  premiers pas se font dans l'échange avec Relvo, et chaque état vide guide au lieu de constater.

## 3. À qui on s'adresse — le cœur du brief

**Public cible : dirigeants des secteurs food et bâtiment.** Concrètement : le gérant d'une
franchise de restauration rapide (le persona de référence, *Tasty Crousty*, poulet, riz et
sauces), un patron d'entreprise de BTP, un restaurateur.

Caractéristiques déterminantes pour la direction artistique :

- **Pas familiers des SaaS bureautiques.** Une barre latérale dense, des tables à colonnes, des
  réglages de power-user les perdent. → **Minimalisme, gros titres, peu d'éléments par écran,
  cibles tactiles généreuses.**
- **À l'aise avec les assistants conversationnels.** Leur modèle mental natif est la
  **conversation**. → La direction doit faire sentir qu'on **dialogue avec un agent**, pas qu'on
  remplit un logiciel.
- **Deux scènes à parts égales.** Debout, en mouvement — cuisine, chantier, camion : une main,
  lumière forte, trente secondes — et posé au bureau, dix minutes pour faire le point et
  répondre. → **Mobile-first strict**, colonne unique, navigation au pouce, lisibilité en pleine
  lumière ; dense quand on est posé.
- **Pressés, peu patients.** L'info doit se lire en trente secondes. → Hiérarchie visuelle forte,
  signal sur bruit maximal, **la rareté est le signal**.

**Registre émotionnel visé** : *calme, premium, rassurant, humain, moderne.* À éviter : le froid
corporate-bleu-SaaS générique, le ludique-gadget, la densité dashboard-analytics, et **l'aplat
d'informations** — un écran de texte et de filets sans zone délimitée, où l'utilisateur est
perdu. On veut quelque chose qui respire, avec une **personnalité chaleureuse mais sérieuse** —
l'app d'un assistant de confiance, pas d'un ERP. Le dirigeant trouve lourd ce qui est dense,
contrasté sans raison, et ce qui porte plus que ce qui sert : une direction allège autant
qu'elle habille, **mais alléger n'est pas aplatir**.

## 4. La posture produit qui guide toute l'UI

Deux invariants gouvernent chaque écran. Ils ne sont pas négociables, ils orientent la direction.

1. **« L'UI sert à accéder à l'info, Relvo sert à agir. »** L'essentiel des actions passe par
   l'**échange** avec Relvo, une surface plein écran atteinte depuis le **bouton central du
   dock**, présent au même endroit sur toutes les pages. Les écrans structurés sont des
   *destinations* où l'on creuse — pas le centre de gravité.
2. **Mobile-first, agent au centre.** L'**Accueil** est la page des **tâches** : la date, un
   bonjour, trois cases chiffrées — *Aujourd'hui*, *À faire*, *En retard* — et une seule liste
   à la fois. Rien d'autre ne s'y montre : ce que Relvo a à dire passe par son bouton.

**La disposition est tranchée** et ne se rouvre pas dans une direction artistique :

- **Cinq places dans le dock** : Accueil · Sujets · **Relvo** · Conversations · Paramètres. Relvo
  au centre, sans libellé, **le seul aplat du dock** ; il porte une pastille quand Relvo attend
  une réponse.
- **La page Paramètres**, dernière place du dock, pour tout ce qu'on ouvre moins d'une fois
  par jour : le compte, puis une ligne en verre par page. La flèche retour, à gauche, est
  réservée aux écrans poussés. Les boutons propres à une page se posent **à droite** du header.
- **Il n'y a pas de zone de saisie permanente** en bas d'écran : l'accès à Relvo est le bouton
  central, le composer n'existe que dans l'échange et dans une conversation, où il prend la
  place du dock.
- **Relvo parle en premier** : ce qu'il attend de l'utilisateur est une question persistée, qui
  porte le badge du bouton et la notification ; elle se répond dans
  l'échange, par un formulaire.

Une direction qui veut contester un de ces points le fait **explicitement**, par une entrée du
registre des écarts — jamais par une planche qui le contourne. La disposition ne fixe **ni** la
hauteur du header, **ni** la forme des chiffres, **ni** l'anatomie d'une ligne, **ni** ce qu'une
zone montre en premier : c'est le terrain d'une direction, et une direction qui n'y touche pas
n'est qu'un thème.

**Trois voix, qu'on ne confond pas.** Chaque chose affichée vient de quelqu'un : l'utilisateur,
Relvo, ou le monde extérieur. C'est **la matière** qui les sépare, pas une couleur par acteur :

| Voix | Ce qu'on lit | Sa matière |
|---|---|---|
| L'utilisateur | ce qu'il a écrit | le violet plein |
| Le monde extérieur | ce qu'il reçoit — contacts, fournisseurs, clients | le verre |
| Relvo | ce que l'agent demande, propose ou a fait | un bloc violet très clair, cerné de violet, sous son nom |

Le **violet est la livrée de Relvo**, et il est **ce qui se touche**. Ce qui dit « c'est Relvo
qui parle » n'est donc pas la teinte seule mais **son bloc** : une question, ce qu'il a fait,
une tâche dans un fil, la réponse qu'il a préparée. C'est la convention que l'utilisateur
apprend sans qu'on la lui explique, et le fil identitaire à soigner en priorité.

## 5. La direction en place : « Verre »

Un écran **calme et clair**, qu'on lit d'un coup d'œil en plein service : un fond doux, des
surfaces en verre posées dessus, une encre presque noire, et **le violet de Relvo pour tout ce
qui se touche**. La matière s'efface ; ce qui reste à l'œil, c'est le texte, et ce sur quoi on
peut agir.

**Ce que la direction pose :**

- **Le fond à trois halos.** Un lilas très clair éclairé de trois halos pastel — violet, bleu,
  pêche. Il tient à l'écran : la page défile par-dessus. Du CSS, jamais une image.
- **Le verre.** Une carte, une ligne de liste, le dock sont un blanc translucide à liseré
  blanc, le fond flouté derrière. Le verre ne porte pas d'ombre.
- **Une seule police, Manrope.** Le texte est régulier, un titre et un chiffre sont très gras :
  la hiérarchie se lit à la graisse et au corps, jamais à un changement de police.
- **Ce qui se touche est violet.** Un seul style de bouton principal, en aplat violet ; un lien
  est violet ; une case cochée est violette. Un **onglet est souligné**, pour ne pas ressembler
  à un bouton.
- **La couleur dit l'activité.** Une tranche, un point, une icône à la couleur de l'activité ;
  le dossier se reconnaît à son icône, pas à une couleur.
- **Le dock en verre**, à cinq places, flottant, chaque onglet avec son icône au trait fin et
  son libellé écrit en entier ; au centre, le disque violet de Relvo et son logo.
- **La feuille du bas**, blanche, pour le détail d'une tâche, une création, une confirmation,
  des filtres ; et le **bandeau sombre** qui suit un geste et propose « Annuler ».
- **La case carrée**, à coins arrondis, sur tous les écrans.
- **Le fond à motifs** de la fiche d'un sujet et de la page d'une conversation : l'icône de
  l'onglet ouvert, en grand, répétée en gris très clair, presque absente en haut.
- **Les dessins à main levée** des parcours : un trait d'encre et des aplats décalés, comme un
  coloriage qui dépasse.
- **Le rouge est rare** : « en retard », et un geste qui efface. Il ne dit jamais « arrivé ».

**Ce que la direction refuse** : une ombre sous le verre, un dégradé sur un bouton, un second
style de bouton principal, un onglet en aplat, une case ronde, une seconde police, le rouge
pour signaler une nouveauté, une couleur d'activité en texte, un compteur à zéro affiché.

## 6. Contraintes sémantiques verrouillées — à respecter, pas à réinventer

Ces choix portent du **sens métier**. Une direction peut les sublimer (nuances, profondeur,
matière) mais **pas en changer la signification**.

### Les rôles de couleur

Les rôles sont des **décisions**, les teintes sont des **réglages**. Le violet est ce qui se
touche et la voix de Relvo ; la couleur d'une tranche, d'un point, d'une icône est celle de
l'**activité** ; le rouge dit le retard, l'urgence et un geste qui efface ; le vert, ce qui est
fait ; l'ambre, ce qui attend sans être une faute. Une direction qui fait évoluer la palette
**conserve ces associations** ou propose un mapping équivalent explicite. Le bloc violet clair
est réservé à la voix de Relvo : un geste de l'utilisateur n'y ressemble jamais. La
signification de chaque famille de tokens vit dans [`01-tokens.md`](01-tokens.md).

### Le bouton Relvo

Le **bouton Relvo** est le seul aplat du dock : un disque violet, à plat, au centre, sans
libellé, qui porte le logo. Ce qui le désigne, c'est la couleur, pas un relief : si une tuile
ou un panneau se met à briller, ou si un second objet du dock se colore, on perd « ce qui se
détache, c'est Relvo ».

### Les états d'un sujet — à rendre visuellement, sans les compliquer

- **Un sujet est en cours, terminé, ou à la corbeille** — un seul des trois. « En cours » ne
  s'écrit pas sur la ligne : un mot porté par presque tous les sujets n'informe pas. Terminés
  et corbeille vivent dans leurs listes ; on en **remet** un sujet en cours du même geste.
- **Ses états se cumulent, et se calculent** : **Nouveau** (né de la lecture et jamais ouvert),
  **Urgent** (levé seulement sur la priorité — **la rareté est le signal**), **En attente** (on
  attend le retour d'un tiers), **À terminer ?** (Relvo propose de le terminer). Ce sont des
  étiquettes qui s'écrivent, deux au plus par ligne.
- **L'urgence est une étiquette rouge pleine**, à droite de la ligne ; la tranche garde la
  couleur de l'activité.
- **Le retard se lit sur la tâche**, pas sur le sujet : un point rouge, une date rouge.
- **Le non-lu se compte sur la conversation** : la ligne d'un sujet ne compte pas les
  messages — elle dit où en sont ses tâches.
- **On n'ignore pas un sujet, on ignore une source** : une conversation est active ou
  ignorée. Les gestes suivent : sur une ligne de sujet, → **Terminer** / ← **Corbeille** ; sur
  une ligne de conversation, ← **Ignorer**. Rien n'est détruit sur le moment, et le bandeau
  annule.

→ Enjeu de direction : **hiérarchiser ces signaux sans saturer la ligne**. L'urgent doit sauter
aux yeux *parce qu'il est rare*. Le reste reste discret et lisible.

### Les activités et leurs dossiers

Un sujet se range dans une **activité**, puis dans un de ses **dossiers** : deux niveaux, pas
davantage. **La couleur est celle de l'activité** — elle se lit sur la tranche d'un sujet, le
liseré d'une tâche, un point devant un nom — ; **le dossier se reconnaît à son icône**, posée
en blanc sur cette tranche. Les couleurs d'activité sont des teintes distinctes, lisibles sans
lire les noms ; aucune n'est violette, et aucune n'écrit un texte.

### Le rendu par canal

Le rendu d'un message **diverge par canal** et c'est voulu : **des bulles** en messagerie — en
verre ce qu'on reçoit, en violet plein ce qu'on a écrit — ; **une carte en verre, pleine
largeur**, en e-mail, avec qui l'écrit, son objet et sa date — un fond teinté fatigue sur du
texte long. Le détail de cette divergence (typographie, en-têtes, séparateurs) est libre ; son
principe ne l'est pas.

## 7. Ce qu'une direction habille

La direction produit un **langage de composants** cohérent. L'inventaire vit dans le code
(`apps/web/src/components/`) et les règles de composition dans [`02-composants.md`](02-composants.md) ;
voici les pièces **signature**, celles qui portent l'identité :

**Le cadre**
- Le **dock** en verre à cinq places et le **bouton Relvo** en son centre — l'élément
  signature du produit.
- Le **fond à halos**, et l'en-tête posé dessus sans bandeau : un titre en grand, ou une flèche
  et un nom.
- Les **trois cases chiffrées** en tête de l'accueil et de la page Sujets : des onglets, qui se
  réduisent en pastilles quand la page défile.

**Les lignes — réutilisées dans les écrans ET dans l'échange**
- La **ligne de sujet** : tranche à la couleur de l'activité avec l'icône du dossier, titre,
  contact et boîte, ses états à droite, la barre de ses tâches, depuis quand.
  **Le composant le plus important du produit.**
- La **ligne de tâche** : présentation unique partout — sa case carrée, l'intitulé, son heure
  ou son jour à droite, le badge de son sujet.
- La **ligne de conversation** : à qui l'on parle, par quelle boîte, le dernier message, la
  tâche qui attend et les sujets qu'elle nourrit.
- Les **étiquettes d'état** et le **point du non-lu**.
- La **feuille du bas**, et le **bandeau sombre** qui suit un geste et l'annule.

**Les surfaces de l'échange**
- Le **portail de Relvo**, plein écran : ce qu'il demande en tête, l'utilisateur en bulle
  violette, Relvo à nu, la **saisie** et son disque de dictée. C'est le cœur « agent ».
- La **réponse préparée par Relvo**, dans la zone de réponse d'une conversation ; le **bloc de
  ce que Relvo a fait** ; la **question en formulaire**, à réponses en lignes.
- Les **parcours**, une idée par écran, avec leurs dessins à main levée ; la **carte vivante**
  d'une lecture ; les états vides qui guident.

**Un composant rendu par Relvo est celui de l'écran.** Une seule bibliothèque, deux surfaces.

## 8. Ce qui est figé et ce qui est libre

| Figé | Libre — le terrain de jeu d'une direction |
|---|---|
| La disposition : cinq places, Relvo au centre, la page Paramètres, l'accueil en trois cases | Hauteur du header, forme des chiffres, anatomie d'une ligne, ce qu'une zone montre en premier |
| Le violet de Relvo pour ce qui se touche, le contraste du texte à 4,5:1, la zone de toucher de 44 px | Le fond, la matière, la typographie, la densité |
| Les rôles sémantiques de couleur (le violet qui se touche et la voix de Relvo, la couleur de l'activité, urgent, fait, en attente) | Température et saturation des teintes, la palette des activités |
| Le bouton Relvo, seul aplat du dock, en son centre | Sa matière, tant qu'elle reste plate |
| En cours, terminé ou corbeille ; les états calculés ; la rareté de l'urgent | La forme des étiquettes |
| La divergence de rendu par canal | Le détail de cette divergence |
| Mobile-first, colonne unique, cible tactile généreuse, thème clair | Densité, espacements |
| Stack : Tailwind v4 + shadcn/ui sur Base UI — la direction reste **implémentable en tokens CSS et en variants** | Tout le reste |

> **Contrainte d'implémentation.** La direction se traduit en **design tokens** (variables CSS :
> couleurs, typographie, rayons, élévations, durées et courbes) et en **variants de composants**,
> jamais en maquettes figées. **Aucune valeur en dur dans un composant** : l'inventaire des tokens
> est tenu par un test, pas par la vigilance.

## 9. Ce sur quoi une direction se juge, et ce qu'elle livre

- **Rendue en navigateur avant d'être montrée.** Une planche qui n'a pas été regardée n'existe
  pas.
- **L'application elle-même**, avec le compte de démonstration : les captures du point zéro, au
  format téléphone, en mode sombre émulé — l'iPhone du dirigeant est en mode sombre et l'app est
  claire seulement, c'est là que les dérives se voient.
- **Trois écrans héros** d'abord — **Accueil** (la vitrine de l'identité, la ligne d'une tâche),
  **Sujets** (la ligne de sujet, brique centrale), **Échange** (l'âme agent) — puis **tous les
  écrans** : une direction qui ne tient pas sur les trois premiers ne tiendra pas ailleurs, et
  une direction validée sur trois écrans se vérifie sur les seize autres.
- **De vraies données**, à volumes plausibles : les planches portent les données de
  démonstration ; la direction se vérifie ensuite sur le compte du dirigeant, avec ses longs noms
  et ses listes vides. **Les données de démonstration ne dimensionnent rien.**
- **Le nom caché** : l'écran se lit-il comme un produit de sa catégorie, mieux fini que les
  références du dirigeant et plus distinctif ? Les zones sont-elles nettes, la hiérarchie
  évidente, le geste signature trouvable au premier regard ?

Une direction livre **un monde nommé** (ce qu'il apporte, ce qu'il refuse), **une palette mappée
sur les rôles**, **une typographie**, **une matière**, **un geste signature**, **les composants
signature habillés** et **les écrans rendus**. Plusieurs directions se comparent visuellement
avant de converger, sur un socle commun ; une seule survit dans `conception/`, les autres ne
vivent que dans l'artefact des planches. La décision, et ce qu'elle a retenu contre quoi, vit
dans le registre des écarts.

---

### Données de référence — pour peupler des exemples réalistes

Cas *Tasty Crousty* (chaîne de restauration poulet, riz et sauces), dirigeante **Mam's** :
**Karim Benali** (SoGood Distribution, fournisseur — rupture de sauce blanche, décision avant
vendredi) · **Rachid** (équipe — renfort samedi soir) · **Sonia Marchand** (fournisseur — achat
groupé d'huile de friture) · **DDPP Hérault** (administration — contrôle hygiène, relevés de
températures) · **Metro Pro** (fournisseur — livraisons) · **ClimaPro** (administration —
contrat climatisation) · un **devis de friteuse à Montpellier** (travaux) · **AS Épinay
Football** (communication — partenariat).
