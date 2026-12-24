# 1. Principes structurants

> **Fait foi sur les INVARIANTS** (§14). Le reste de ce document porte le *pourquoi* : le
> problème résolu, le public visé, la posture produit. C'est la partie qui n'a **aucun homologue
> dans le code**, donc celle qui ne peut pas mentir.
>
> Le *persisté* fait foi dans [`02-modele-donnees.md`](02-modele-donnees.md), le *comportement*
> dans [`04-design-domaine.md`](04-design-domaine.md). Cf. [`00-sources.md`](00-sources.md).

---

## 1. Le produit ne pilote pas des messages, il pilote des sujets

Le cœur de Relvo n'est ni la boîte mail ni la messagerie. C'est l'**Sujet** (`Subject`).

Un sujet rassemble en un seul endroit les messages, les pièces jointes, les tâches et les
événements liés à une **situation métier en cours de traitement**. C'est l'intention fondatrice
du projet : transformer un flux désordonné de sollicitations en dossiers clairs et suivis.

Le message, lui, n'est ni l'unité de pilotage ni l'unité de regroupement : il **alimente** une
conversation, et c'est de messages qu'un sujet se compose. La mécanique complète — le
rangement déterministe, la lecture, l'affectation — fait foi dans `04-design-domaine.md`.

## 2. À qui s'adresse Relvo

**Des dirigeants des secteurs food et bâtiment.** Ils ne sont pas familiers des SaaS bureautiques
— Notion, Hubspot, Pipedrive leur sont étrangers — mais ils sont **à l'aise avec ChatGPT et
Claude**. Leur modèle mental natif est la **conversation**, pas la navigation par menus.

Ils vivent sur téléphone, entre deux services, souvent en pleine lumière et à une main. La
promesse doit être lisible immédiatement, et l'interface tenir dans un pouce.

Deux conséquences qui gouvernent tous les arbitrages :

- **Une interface bariolée est illisible** pour eux. La couleur est un signal, pas une
  décoration, et la rareté fait le signal.
- **Une fonctionnalité qui demande un apprentissage est une fonctionnalité qui ne sera pas
  utilisée.** Un geste, un effet, toujours le même.

## 3. La posture produit

> **L'UI sert à accéder à l'info ; Relvo sert à agir.**

L'essentiel des actions passera par l'échange avec l'agent, pas par les écrans. Cette phrase
n'est pas un slogan : c'est le **réflexe d'arbitrage** de tout le produit. Devant une
fonctionnalité, la question n'est pas « est-ce utile ? » mais « est-ce que ça renforce Relvo
comme surface d'action, ou est-ce que ça ajoute un écran de plus à apprendre ? »

C'est aussi ce qui explique une décision qui surprend : **la liste des conversations n'est pas la
surface principale du produit.** Exposer en permanence tous les fils reviendrait à réafficher une
boîte de réception que le dirigeant a déjà dans sa messagerie — on lui *ajouterait* du travail au
lieu de lui en retirer. La charge mentale doit rester sur les **sujets**, pas sur les messages.

## 4. Le triptyque d'acteurs

Chaque chose affichée vient de quelqu'un, et ce quelqu'un est l'une de trois voix :

| UI | Modèle | Ce que c'est | Ce qui la fait reconnaître |
|---|---|---|---|
| **Moi** | `user` | l'utilisateur | ce qu'il a écrit est en violet plein |
| **Relvo** | `ai` | l'assistant | son bloc violet clair, cerné de violet, sous son nom |
| **Externe** | `contact` | le monde extérieur | ce qu'on reçoit est en verre |

C'est **la matière qui sépare les voix**, pas une couleur par acteur, et elle est tenue
partout : les messages d'un fil, une tâche née d'un message, une réponse préparée, ce que Relvo
a fait dans un échange.

> **Note de nommage.** Dans l'interface, on dit **Relvo** — « Relvo a préparé une réponse… » —
> jamais « l'IA ». Dans la documentation technique et le modèle, on conserve « IA » et la valeur
> `ai`, pour rester neutre.

## 5. Relvo aide à décider et à exécuter

**Aide à la décision** — Relvo lit le message et propose des tâches pertinentes, dans la limite
de ce que le contenu permet de déduire.

**Aide à l'exécution** — Relvo prépare des actions concrètes, au premier rang desquelles une
**réponse préparée** : destinataire, messagerie et contenu déjà posés. Elle est présentée dans
la zone de réponse, clairement identifiée comme une suggestion, et l'utilisateur l'édite, en
demande une autre ou l'efface.

**Ce que Relvo ne peut pas faire, et pourquoi c'est structurant.** Relvo ne propose que ce qui
est **déductible du contenu disponible**. « Confirmer ou refuser le remplacement » se déduit d'un
message ; « Appeler le shop de Montpellier » ou « Vérifier les stocks de Béziers » relève du
savoir de terrain. Relvo ne sait pas, à la lecture d'un message seul, quels magasins sont
impactés ni comment l'organisation est structurée.

C'est précisément ce que la mémoire du compte (§8) sert à combler.

### L'acquittement implicite

Le produit fait un choix de **légèreté maximale** : aucune validation explicite à donner aux
suggestions. **Ouvrir la fiche d'un sujet vaut acquittement** de tout ce qui s'y trouve — tâches
proposées, réponse préparée, suggestion de validation. L'utilisateur agit ensuite naturellement, à son
rythme.

**Pourquoi.** Un bouton « valider les suggestions » ajoute un geste à chaque sujet pour un
bénéfice nul : l'utilisateur qui lit la suggestion l'a déjà acquittée dans sa tête. Le produit ne
lui demande pas de le prouver.

## 6. Tâche et action ne sont pas la même chose

**La tâche** dit ce qu'il faut faire. **L'action** est l'opération concrète exécutée dans l'outil
— en V1, essentiellement : envoyer un message.

« Répondre au fournisseur » est une tâche ; l'ouverture du composer et l'envoi effectif sont une
action. L'action est le **mécanisme d'exécution** de certaines tâches, pas la tâche elle-même.

## 7. Tout ce qui se passe alimente un journal de bord

Des messages arrivent, des tâches se créent et se cochent, des actions s'exécutent, un sujet
change d'état. Chaque événement est identifié par **son type** et **son acteur**, et le triptyque
Moi / Relvo / Externe structure la lecture de l'activité dans toute la plateforme.

Le journal n'est pas un mécanisme technique de traçabilité : c'est ce qui permet à l'utilisateur
de **comprendre d'un coup d'œil qui agit dans son système**. Il n'a pas d'écran à lui : il
nourrit ce qui se lit ailleurs — ce qui a bougé dans un sujet, la source d'une tâche — et garde
la trace des décisions prises sur un sujet.

## 8. Les Dossiers sont la mémoire de Relvo

Relvo ne lit pas que les messages entrants. Il s'appuie sur une **base de connaissances propre au
compte**, alimentée par l'utilisateur — c'est ce qui transforme un assistant générique en un
assistant **qui connaît le métier**.

Cette base **n'a pas sa propre page**. Elle vit à l'intérieur des Dossiers, aux côtés des sujets
du même périmètre. Le modèle mental est celui d'un **classeur physique** : on ouvre son dossier
« Fournisseurs » et on y trouve à la fois les sujets en cours et les documents de référence qui
servent à les traiter. C'est l'unité de classement la plus intuitive pour un public non rompu aux
SaaS — un dossier, c'est concret.

**Nommage : « Dossiers ».** Le dirigeant range, et ranger veut dire des dossiers qu'il nomme,
qu'il emboîte, qu'il déplace — le réflexe de vingt ans de bureautique, que le produit ne combat
pas. Chaque dossier est aussi **un dossier de la mémoire de Relvo**. L'utilisateur comprend qu'il
**enrichit la mémoire de son assistant**.

### Deux natures de connaissances, et pourquoi la distinction compte

- **Connaissances** — fichiers de référence figés : organigrammes, contrats, chartes tarifaires. Non
  modifiables dans l'app. Ce sont des **références auxquelles on se fie** (le modèle les nomme
  « Document »).
- **Instructions** — texte rédigé dans l'app, que l'utilisateur fait évoluer : règles internes,
  ton de réponse, particularités d'un fournisseur, leçons apprises. C'est une **mémoire qu'on
  façonne**.

**La sensation de contrôle vient des instructions.** Ce sont elles qui donnent à l'utilisateur la
maîtrise de ce que Relvo « sait ». Sans elles, la base de connaissances est une boîte noire.

### Les citations rendent Relvo auditable

Quand Relvo propose une tâche ou une réponse en s'appuyant sur un document, il indique la
**source**. Cette traçabilité n'est pas un ornement : sans elle, l'utilisateur ne peut ni
vérifier ni corriger ce sur quoi Relvo s'appuie — et un assistant qu'on ne peut pas vérifier
n'est pas un assistant qu'on garde.

## 9. Le calendrier matérialise la dimension temporelle du travail

Une tâche n'est pas seulement « ce qu'il reste à faire » : c'est aussi quelque chose qui se
positionne dans le temps. Le calendrier n'existe qu'à un endroit : **sur l'accueil, sous
« Aujourd'hui »** — une **semaine** à faire glisser, ou un **mois**, et dessous les tâches du
jour choisi. Une tâche y porte la couleur de son activité, et se replanifie par glissement.

**Pourquoi deux vues, au même endroit.** La semaine répond à « qu'est-ce qui m'attend ? » ; le
mois répond à « quand est-ce que je peux caser ça ? ». Deux questions, posées à des moments
différents — mais sur les mêmes tâches : une page à part pour le mois obligeait à quitter sa
liste pour regarder plus loin. Le mois se replie en une semaine dès qu'on fait défiler la
liste, pour lui laisser l'écran.

Le retard se lit à deux endroits : dans sa liste, « En retard », et **sur le calendrier**, où
un jour passé qui porte encore des tâches a son point rouge — on y remonte pour traiter ou
replanifier. Une pile de tâches en retard qu'on ne peut que regarder décourage ; une tâche
qu'on peut faire glisser sur un jour se traite.

## 10. Relvo aide aussi à prendre du recul

Relvo n'est pas qu'un outil de gestion de l'urgence. Il sert aussi à **rendre visible la valeur
qu'il apporte** — pour l'utilisateur, qui doit pouvoir constater que sa charge mentale baisse ;
pour le produit, parce que **sans cette visibilité, on perd vite confiance en un assistant**.

Le KPI structurant est le **pourcentage de tâches issues d'une suggestion de Relvo**. C'est le
plus parlant, parce qu'il ne mesure pas l'activité de l'outil mais le travail qu'il a réellement
retiré à l'utilisateur — sans pour autant invalider les tâches métier que seul l'utilisateur peut
créer (§5).

La vue d'ensemble complète — courbe d'évolution, charge face à la capacité estimée, fil
chronologique — est reportée. En V1, seuls les indicateurs essentiels sont portés sur la page des
actions, et les questions transversales passent par l'échange avec Relvo.

## 11. Mobile-first, agent au centre

Deux invariants gouvernent l'interface :

1. **Mobile-first.** Chaque écran est conçu d'abord pour un téléphone tenu à une main. Le desktop
   est un **enrichissement progressif**, jamais le point de départ. Une vue n'est finie que si
   elle marche en colonne unique, au pouce.
2. **L'agent est central.** L'échange avec Relvo est **le lieu par défaut**, pas un ajout.

**Pourquoi cette inversion.** Le public cible vit sur téléphone et ne connaît pas les codes des
SaaS de bureau — une barre latérale leur est étrangère. En revanche, ils dialoguent
quotidiennement avec un assistant. On n'a donc rien à leur apprendre : l'app **est** une
conversation, augmentée de vues structurées quand on veut creuser.

### L'accueil dit ce qu'il y a à faire

La page d'atterrissage répond à « qu'est-ce qui m'attend ? » d'un coup d'œil : la date, un
bonjour, puis **trois cases chiffrées** — **Aujourd'hui**, **À faire**, **En retard** — qui
ouvrent chacune sa liste, **une seule à la fois**. « Aujourd'hui » montre la semaine et les
tâches du jour choisi ; « À faire », les tâches sans date ; « En retard », celles dont la date
est passée. Chaque case compte ce que sa liste montre, et une tâche s'y lit comme partout.
On ajoute une tâche par le « + » de l'en-tête : une liste ne montre que ses tâches. **L'accueil est la
page des tâches** : rien d'autre ne s'y montre, et ce que Relvo a à dire passe par son bouton,
au centre du dock — une lecture du courrier qui tourne n'y montre rien, c'est le bouton qui
respire. **Vide, elle dit par où commencer** : tant qu'aucune messagerie n'est reliée et que
rien n'est à faire, les cases restent, à zéro, et une carte tient la place des listes — ce que
Relvo fait d'un message, et les deux gestes qui relient une boîte e-mail ou WhatsApp. Le jour est aussi **poussé** : une notification à l'heure d'ouverture, avec
les compteurs du jour — « deux réponses attendues, une urgence ». Elle ouvre l'accueil et dit
ce qu'il montre : ses chiffres sont ceux des cases, et de ce que leurs lignes proposent. Un
calcul, aucune génération.

### Quatre vues, un centre

La barre d'onglets porte cinq places, et rien de plus : **Accueil · Sujets · Relvo ·
Conversations · Paramètres**. Relvo est au centre, sans libellé : c'est le seul aplat de couleur
du dock, et il est sous le pouce. L'échange proprement dit est une **surface plein écran**,
atteinte depuis ce bouton, présent au même endroit sur toutes les pages, et qui transmet le
contexte de la page d'origine. Quand Relvo attend une réponse, le bouton porte un badge.

Tout ce qu'on ouvre moins d'une fois par jour vit derrière la dernière place, **Paramètres** :
une page, pas un volet. Le compte en tête, qui ouvre le Profil ; puis une ligne par page — les
Activités, les Contacts, les Parcours, l'Assistant ; « Se déconnecter » en pied. Il n'y a pas de page de
recherche : chaque liste a la sienne, en tête. Un
écran de configuration n'a pas sa place dans une barre qu'on regarde trente fois par jour : il
a la sienne derrière une ligne, et sa flèche ramène à Paramètres.

### La prise en main se fait en parcours, pas en tutoriel

Personne n'apprend Relvo par des infobulles. La première connexion s'ouvre sur le parcours
**« Découvrir Relvo »** — six écrans dessinés à main levée, une idée par écran, qui disent ce
que Relvo fait : du contexte, pas un mode d'emploi. Ce qui se construit ensuite passe par un
second parcours, **« Créer une activité »** : son nom, sa couleur, son métier, ses messageries,
ses dossiers — des formulaires, qu'on valide un à un. Un troisième, **« Relier une boîte e-mail »**, confie à Relvo la
boîte où arrive le courrier : il montre les écrans du fournisseur avant d'y envoyer, parce que
c'est là qu'on se perd. À la connexion, Relvo lit le courrier récent et montre ce qu'il trouve
à mesure. Rien n'est bloqué pendant qu'il travaille ; la lecture **se voit d'où qu'on
soit** — l'accueil la dit, le disque du dock respire. Le détail vit dans `05-ia.md` §11.11.

### Relvo rend les mêmes composants que l'interface

Les réponses de Relvo ne sont pas que du texte : il **rend les composants structurés du produit
directement dans le fil**. Demander « montre-moi mes sujets urgents » fait apparaître de vraies
cartes cliquables, pas une liste à puces.

Une seule bibliothèque, deux surfaces — c'est ce qui rend l'agent crédible comme surface
d'action, et ce qui garantit qu'un correctif suffit.

### Les limites de l'action-capable, assumées

Toute action de Relvo est **visible** dans le fil sous forme de bloc structuré et **annulable** —
sauf une : un message envoyé. Aussi Relvo n'envoie-t-il **jamais de lui-même**. Une réponse
préparée se pose dans la zone de réponse ; un message ne part que si l'utilisateur appuie sur envoyer, ou s'il
demande à Relvo de l'envoyer.

**Pourquoi l'envoi reste dans la main de l'utilisateur.** Le coût d'un envoi à tort est
asymétrique — il engage la parole de l'utilisateur auprès d'un tiers, et aucune annulation ne le
rattrape. Quand l'utilisateur dit « envoie », Relvo envoie donc ce qu'il a dicté, ou ce qu'il a
lu et approuvé ; jamais un texte qu'il n'a pas vu, sauf s'il l'a demandé ainsi. Et jamais sans
qu'il l'ait demandé.

---

## 12. Ce que Relvo ne fait pas

Trois refus délibérés, écrits ici parce qu'ils reviendront sur la table :

- **Relvo ne pilote pas le cycle de vie d'un sujet.** Il peut *suggérer* qu'elle semble
  terminée ; c'est l'utilisateur qui valide et qui ferme.
- **Relvo ne crée pas de contact dans le vide.** Un expéditeur inconnu reste une chaîne brute
  jusqu'à ce qu'un sujet existe.
- **Relvo n'envoie jamais de message de lui-même.** Il envoie quand l'utilisateur le lui
  demande, et seulement alors.

## 13. Le vocabulaire

Le produit tient un vocabulaire, et il le tient partout. Ce n'est pas de la cosmétique : chaque
mot dit ce que le geste fait vraiment.

| On dit | On ne dit pas | Parce que |
|---|---|---|
| **ouvrir** un sujet, le **terminer** | créer / valider | Un sujet est un espace de travail, pas un enregistrement ; on le termine quand le travail est fait |
| **En cours** / **Terminé** / **Corbeille** | Ouvert / Validé / Fermé | Trois états, trois mots de tous les jours. Dans `02` et `04`, ils gardent leur nom de modèle — `ouvert`, `validé`, `fermé` |
| **mettre à la corbeille** / **remettre en cours** | fermer / supprimer / restaurer / rouvrir | Ce qu'on écarte s'efface au bout de trente jours : « corbeille » le dit, et dit aussi qu'on peut encore l'en sortir |
| **Messagerie** | Canal | Une boîte e-mail, WhatsApp : ce par quoi les messages arrivent, avec le mot que tout le monde emploie |
| **Assistant** | Préférences / Usage | La page règle ce que fait Relvo, pas l'application : son travail, ses notifications, l'espace qu'il occupe |
| **réponse préparée** | brouillon | Relvo prépare, le dirigeant envoie : le mot dit ce qui est prêt, pas ce qui est inachevé. Dans `02` à `05` et dans le code, l'objet garde son nom — `brouillon` |
| conversation **ignorée** | en sourdine | Elle ne reçoit plus rien : « sourdine » laissait croire qu'elle continuait |
| **attacher** / **délier** des messages | rattacher un fil | Un sujet prend des messages, jamais une conversation entière |
| **Interlocuteur** | Destinataire | Un fil a deux sens |
| **échange** avec Relvo | conversation | « Conversation » désigne une entité du modèle : le fil avec un tiers |
| **Dossiers**, et des dossiers dans des dossiers | Domaines, catégories, tags | Ranger est le geste que les dirigeants connaissent ; une consigne donnée à un dossier vaut pour ce qu'il contient |

---

## 14. Invariants produit

> **C'est la section qu'on relit à chaque session, et le domicile UNIQUE de ces règles.** Elles
> ne sont recopiées nulle part ailleurs — ni dans `CLAUDE.md`, ni dans le backlog. **Les lire
> avant tout arbitrage de périmètre ou de modèle. Aucun code ne doit les contredire.**
>
> ⚠️ **Un numéro n'est JAMAIS réattribué**, même si un invariant devient faux — on le marque
> périmé, on ne recycle pas son numéro. Ces numéros sont cités dans le code source en une
> vingtaine d'endroits : les renuméroter rendrait ces citations fausses.

**Modèle et acteurs**

1. `Account` est le tenant. Toutes les ressources portent `account_id`, **toujours dérivé de la
   session**, jamais d'un paramètre client. Pas de clé étrangère utilisateur sur les ressources.
2. *Périmé — voir le n° 45.*
3. « **Relvo** » dans l'UI, « IA » dans la documentation technique. L'enum reste `ai`.

**Sujets, conversations, tâches, contacts**

4. L'**sujet** est l'entité centrale, pas le message. Chaîne :
   **Message → Conversation → Subject → Task → Action → LogEvent**.
5. Le rangement en conversation est **déterministe et infaillible à la réception** : il n'existe
   pas de message orphelin. Ce qui reste à classer est une **conversation** dont les derniers
   messages ne sont portés par aucun sujet. *(`triage_hint` n'est plus alimenté ; le champ est conservé pour l'historique.)*
6. Une **tâche est rattachée à le sujet, pas à un utilisateur**. Sa source (Relvo / Moi) est
   visible et permanente. L'affectation à une personne est reportée.
7. *Périmé — voir le n° 39.*
8. **Priorité à 2 valeurs**, drapeau urgent **rare** — la rareté est le signal. Le geste de swipe
   dépend de la **surface**, jamais du canal. → détail : `04 §4` et `04 §7`.
9. La **réponse préparée par Relvo vit dans la zone de réponse**, jamais affichée comme un
   message du fil, et **jamais envoyée automatiquement** : un message ne part que par le geste
   de l'utilisateur, ou sur sa demande à Relvo.
10. **Acquittement implicite** : ouvrir un sujet vaut acquittement de ses suggestions. Pas de
    bouton « valider ».
11. La `Conversation` est une entité à **deux sous-types** (e-mail / messagerie). La fiche d'une
    sujet en affiche une **liste** ; l'écran de conversation est la **seule** surface d'affichage
    **et** de réponse. → détail : `04 §3`.
12. **Relvo ne crée un contact qu'à la création d'un sujet**, jamais dans le vide. La création
    manuelle par l'utilisateur reste permise. L'auto-rattachement des entrants consulte les
    coordonnées **primaires et secondaires**.
13. Les sujets sont **multi-contacts**. Une conversation e-mail porte un **set** de contacts ;
    une conversation de messagerie en porte **un seul** (ou un groupe).

    **13bis.** On diverge par canal sur le **rendu** et les **gestes**, **jamais sur le
    domaine**. → détail et garde : `04 §14`.

**Dates et planning**

14. Une tâche porte **quatre champs de date optionnels**. La deadline vit dans les champs de
    début ; les champs de fin expriment une durée.
15. *Périmé — voir le n° 44.*

**Dossiers et connaissances**

16. *Périmé — voir le n° 41.*
17. *Périmé — voir le n° 42.*
18. Un `KnowledgeDocument` est soit un **Document** — une **connaissance** pour le dirigeant,
    qu'il dépose lui-même dans un dossier — (référence figée, non modifiable, à lire jusqu'à ce
    que Relvo l'ait lue ou écartée), soit une **Instruction** (texte éditable).
19. **Deux stockages, jamais un seul.** Le stockage objet est la **source de vérité et la seule
    voie d'affichage** ; la copie d'inférence est en **écriture seule**. L'envoi se fait du
    navigateur vers le stockage, en direct.
20. En V1, **seul l'utilisateur édite les Instructions**. Relvo les consulte sans les modifier.

**Échange avec Relvo**

21. **Deux modes** : l'accueil est un **brief structuré**, pas un chat ; l'**échange** est une
    surface plein écran accessible partout.
22. L'échange est **plein écran**, ouvert depuis un bouton présent au même endroit sur toutes les
    pages, et **conscient de la page d'origine**.
23. **L'historique garde tout échange, avec ce qui en est sorti.** Il est tenu côté serveur :
    un échange se retrouve d'un appareil à l'autre, se relit — ses résultats d'abord — et se
    reprend. Il reste tant que le compte existe ; rien ne s'y efface à la main.
24. **Sessions implicites** : reprise de l'échange en cours en deçà d'un court délai, d'où
    qu'on l'ouvre, sinon nouvel échange.
25. **Action-capable dès le premier jour** : chaque opération de l'interface a un outil
    correspondant qui appelle **la même fonction métier**. Les actions sont rendues en blocs
    visuels **annulables**.
26. **Conscient de la page** : l'URL et le contexte sont transmis à chaque tour.
27. Outillage : SDK IA et **appel direct du fournisseur** (pas de passerelle), appels d'outils
    natifs (**pas de MCP en V1**), mise en cache de prompt, API de fichiers, citations.
28. **État vide** : quelques exemples de questions contextuels à la page, jamais de fausses
    bulles.
29. **Pas de recherche vectorielle** : contexte long et mise en cache pour les connaissances,
    appels d'outils pour les données dynamiques.

**Actions et tâches**

30. **Périmé.** ~~La page d'accueil (« Actions ») est la page des tâches, pas des sujets.~~
    Remplacé par 34. Ce qui en reste : la barre d'indicateurs est **contextuelle par page** —
    jamais deux lentilles sur un écran.
31. **Présentation unique des tâches partout** : même rendu dans la liste d'un sujet et dans une
    liste à plat, seul le contexte affiché varie. La ligne se balaie, comme un sujet : vers la
    droite elle se termine — faite, elle se remet à faire —, vers la gauche elle se supprime, et
    le bandeau annule ; la toucher ouvre sa feuille, où sa case se coche — sur la ligne, la case
    n'est qu'un témoin ; le liseré porte la couleur de l'activité — celle du dossier de premier
    niveau pour un compte qui n'a pas d'activité.
32. **Une tâche peut n'avoir aucun sujet** — créée à la volée, ou détachée.

**Suivi de projet**

33. **Périmé.** ~~La page de suivi du client est alimentée par une liste blanche de champs
    structurés.~~ Il n'y a plus de page de suivi ; rien du dépôt n'est publié vers le client.

**Disposition**

34. *Périmé — voir le n° 43.*
35. *Périmé — voir le n° 40.*
36. **Relvo parle en premier** : ce qu'il attend de l'utilisateur est une `RelvoQuestion`
    persistée, qui porte le badge du bouton et la notification. Un échange de Relvo n'a pas
    d'autre mémoire que ses questions et leurs réponses.
37. **Deux familles de chiffres, jamais mêlées** : ce que Relvo a fait (cumulatif) et où en est
    l'utilisateur (flux). Aucun « temps gagné » estimé, nulle part.
38. **L'usage d'inférence se montre en pourcentage du plafond, jamais en euros.**
39. **Un sujet est en cours, terminé ou à la corbeille** — trois états exclusifs. **Terminer**
    dit que le travail est fait : le sujet se garde, et il se remet en cours de lui-même si une
    tâche y naît. **Mettre à la corbeille** écarte sans détruire sur le moment : le sujet se
    remet en cours pendant trente jours, puis il s'efface. → détail : `04 §9` et `04 §11`.
40. **Cinq places dans la barre d'onglets** : Accueil, Sujets, Relvo au centre, Conversations,
    Paramètres. Une entrée ne s'ajoute pas à la barre, elle en remplace une ; ce qu'on ouvre
    moins d'une fois par jour n'y a pas sa place.
41. **Activité › Dossier › Sujet, deux niveaux fixes.** Une **activité** est ce que le
    dirigeant mène — une entreprise, un magasin, une association, sa vie personnelle — et
    c'est elle qui porte la **couleur**. Un **dossier** appartient à une activité, porte un nom
    et une **icône**, et ne contient que des sujets : il n'y a pas de dossier dans un dossier.
    Il est **facultatif** : « sans dossier » est un état normal, dans chaque activité.
42. **Les instructions sont portées par l'activité.** Relvo lit celles de l'**activité
    concernée** et celles qui **valent partout** — jamais celles d'une autre activité. Celles
    qui valent partout s'écrivent sur la page de Relvo et n'ont **ni dossier ni activité** :
    c'est ce qui les fait valoir partout. Tant qu'un compte a l'arbre de ses dossiers, celles
    de son dossier **« Général »** valent partout aussi — il est auto-créé, **purement
    documentaire**, **non supprimable**, et ne contient **jamais** de sujet —, et ce sont les
    instructions de la chaîne des dossiers d'un sujet qui tiennent le rôle de l'activité.
43. L'**accueil est la page des tâches** : trois cases chiffrées — Aujourd'hui, À faire, En
    retard —, **une seule liste à la fois**. Chaque case compte ce que sa liste montre. Sous
    les cases, la progression de la semaine — ce qui est fait, ce qui reste — ouvre le Bilan ;
    son chiffre est celui du Bilan. L'accueil ne porte rien d'autre : ce que Relvo a à dire
    passe par son bouton.
44. **Le calendrier n'existe que sur l'accueil, sous « Aujourd'hui »** : une semaine à faire
    glisser, ou un mois, et dessous les tâches du jour choisi. Il n'a pas de page à lui. Une
    tâche s'y replanifie par glissement.
45. Type partagé `Actor`. UI : **Moi / Relvo / Externe** — trois voix que **la matière**
    sépare, pas une couleur par acteur : ce que l'utilisateur a écrit est en violet plein, ce
    qu'il reçoit en verre, et ce que Relvo demande, propose ou a fait vit dans son bloc violet
    clair, cerné de violet.
