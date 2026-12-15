# Étude — Conversations, sujets et tâches

> **Ce dossier garde le modèle conçu le 2026-12-01 et ses schémas, sous une forme qu'un humain
> peut lire.** Rien de ce qu'il décrit n'est construit. Il ne fait pas foi : dès qu'une tranche
> est livrée, la vérité passe dans `conception/` (règle « doc et code dans le même commit »), et
> ce dossier reste comme la trace de ce qui a été voulu.
>
> - **Le quoi construire** : les épiques [`M30`](../../epics/M30-conversation-par-personne.md),
>   [`M31`](../../epics/M31-lecture-en-cinq-questions.md),
>   [`M32`](../../epics/M32-page-conversation.md) et
>   [`M33`](../../epics/M33-taches-et-calendrier.md).
> - **Le pourquoi** : [`ecarts-et-propositions.md`](../../ecarts-et-propositions.md), les cinq
>   entrées du 2026-12-01.
> - **Où on en est** : [`sprints/2026-12-conversations-et-sujets.md`](../../sprints/2026-12-conversations-et-sujets.md).

## Ce que contient le dossier

| Fichier | Ce que c'est |
|---|---|
| Ce fichier | Le modèle, avec ses schémas en Mermaid |
| [`schemas/modele.html`](schemas/modele.html) | **L'image unique du modèle** : objets, fiche, chemin d'un message, appel au modèle, gestes, maquettes des écrans, simulation. À ouvrir dans un navigateur |
| [`schemas/liaison.html`](schemas/liaison.html) | L'algorithme de liaison, tel qu'il a été proposé puis tranché |
| [`schemas/second-appel.html`](schemas/second-appel.html) | Ce que le second appel écrivait à l'ouverture d'un sujet, et où chaque chose va dans la lecture |
| [`schemas/ouverture.html`](schemas/ouverture.html) | La question « mérite un sujet ? », ses quatre cas et ses critères |
| [`schemas/existant-chemin-message-entrant.html`](schemas/existant-chemin-message-entrant.html) | **L'existant avant la refonte** : le chemin d'un message entrant tel que le code le déroule le 2026-11-30 |
| [`simulation/`](simulation/) | Le script de la dernière simulation, son analyse, et les agrégats des quatre passes. **Matière d'étude, non maintenue** : les chemins y sont ceux du poste où elle a tourné |

Les pages HTML sont autonomes. Elles ne contiennent aucune donnée de testeur : les noms (Karim
Benali, Sauces du Sud…) sont ceux du jeu de démonstration, les chiffres sont des agrégats.

⚠️ **Les maquettes d'écrans de `modele.html` fixent des flux et des libellés, pas un rendu.**
Le rendu se construit avec le design system et le registre de composants.

---

## Le problème

Les testeurs de la bêta le disent tous : Relvo mélange dans un même sujet des conversations sans
rapport. La cause est dans le modèle, pas dans un réglage : une conversation entière entre dans
un sujet (« le rattachement prime », l'écoute d'un fil WhatsApp), et une conversation e-mail est
découpée par objet et par ensemble de destinataires, ce qui la prive de toute mémoire.

Mesuré en production avant la refonte, sur trente jours : la confiance déclarée par le modèle ne
filtre rien (878 avis « à traiter » sur 888 sont au-dessus du seuil) ; l'avis d'une conversation
n'est plus relu une fois qu'un sujet la porte ; aucune mémoire n'existe hors d'un sujet.

## Le modèle en dix règles

1. Une conversation est le fil des échanges avec une personne sur un canal, avec un groupe, ou
   un fil d'e-mails à plusieurs.
2. Un sujet est quelque chose qui se suit dans la durée. Il rassemble des messages, d'une ou de
   plusieurs conversations.
3. Un message appartient à un seul sujet, ou à aucun.
4. La conversation garde une actualité : le résumé de ce dont parlent ses derniers échanges.
5. À chaque message, Relvo répond à cinq questions : continuité, liaison, ouverture, action,
   résolution.
6. Un message entre dans un sujet sur preuve : il continue l'actualité ou l'un des deux sujets
   précédents, ou il parle de la même chose qu'un sujet ouvert ailleurs.
7. Un sujet s'ouvre quand un message le mérite, pas dès qu'il porte une tâche.
8. Une tâche née d'un message suit son message : dans son sujet s'il en a un, sinon dans la
   conversation.
9. Le dirigeant corrige d'un geste, et Relvo ne refait pas l'erreur.
10. Ignorer une conversation, c'est ne plus rien importer d'elle.

## Les objets

```mermaid
flowchart LR
  Contact["Contact"] -- "une conversation par canal" --> Conversation["Conversation"]
  Conversation -- "contient" --> Message["Message"]
  Message -- "appartient à un seul sujet, ou à aucun" --> Sujet["Sujet"]
  Sujet -- "se range dans" --> Dossier["Dossier"]
  Message -- "fait naître" --> Tache["Tâche"]
  Tache -- "dans le sujet de son message" --> Sujet
  Tache -- "sinon portée par" --> Conversation
```

## La conversation

Ce qui fait une conversation, c'est avec qui l'on parle et par où. Toutes les boîtes du compte
sont « vous ».

| Canal | Ce qui fait la conversation | Par rapport à l'existant |
|---|---|---|
| WhatsApp, tête-à-tête | Le numéro de la personne | Inchangé |
| WhatsApp, groupe | Le groupe | Inchangé |
| E-mail, avec une personne | L'adresse de la personne, **tous objets confondus** | Aujourd'hui : l'objet + l'adresse |
| E-mail, à plusieurs | **Le fil**, titré par son objet ; ses participants peuvent changer | Aujourd'hui : l'objet + l'ensemble exact des destinataires |

**Le fil décide.** Dans un fil à plusieurs, répondre à l'expéditeur seul ne crée pas une seconde
conversation : la réponse reste dans le fil, et le message dit à qui il est parti. À l'inverse,
un échange commencé avec une personne devient un fil quand quelqu'un y ajoute des
destinataires : les messages d'avant restent dans la conversation de la personne, et le sujet
réunit les deux. Quand le fournisseur ne donne pas d'identifiant de fil, l'objet en tient lieu.

Un contact qui a deux adresses et un numéro a trois conversations, reliées par sa fiche. Elles
peuvent avoir des natures différentes.

### La fiche d'une conversation

| Zone | Ce qu'elle porte | Qui l'écrit |
|---|---|---|
| Ce qu'elle est | Interlocuteur, canal, messages | La réception, sans modèle |
| Ce qui dure | La **nature** (une nature corrigée par le dirigeant tient) ; l'**état** : active ou ignorée | La lecture, le dirigeant |
| Fraîcheur | L'**actualité** : un titre (60 caractères), un résumé (200 caractères), le sujet auquel elle se rattache, sa date | La lecture, y compris sur un message envoyé ; un message creux ne récrit rien |
| Ce qui se déduit | Ses sujets, ses tâches, et son rang : **à traiter** si elle porte une tâche ouverte, sinon **à classer** | Personne : c'est calculé |

Quittent la fiche : la confiance (remplacée par la preuve gardée avec chaque rattachement) et la
raison (remplacée par l'actualité ; il ne reste que la note d'une conversation ignorée).

## La lecture d'un message : cinq questions

Un seul appel au modèle par e-mail ou par salve WhatsApp. Le code applique ensuite les réponses.

| # | Question | Ce que Relvo lit | Ce qu'il rend |
|---|---|---|---|
| 1 | **Continuité** — continue-t-il l'actualité, ou un sujet précédent de la conversation ? | L'actualité (C0), les deux sujets précédents (C1, C2), les faits établis | Le niveau où la continuité est forte, avec le lien cité |
| 2 | **Liaison** — sinon, parle-t-il de la même chose qu'un sujet ouvert ailleurs ? | Les candidats que le code propose | Le sujet relié, la force du lien, la chose commune nommée |
| 3 | **Ouverture** — sinon, mérite-t-il un nouveau sujet ? | Le message, les dossiers, les instructions | Oui ou non ; si oui, le titre et le dossier |
| 4 | **Action** — y a-t-il quelque chose à faire ? | Le message, les tâches déjà ouvertes | Les tâches à créer |
| 5 | **Résolution** — règle-t-il une tâche, ou le sujet lui-même ? | Les tâches ouvertes | Les tâches accomplies, sans objet ; le sujet à valider |

Les trois premières décident où va le message, et chacune n'est posée que si la précédente a
échoué. Les deux dernières valent pour tout message.

```mermaid
flowchart TD
  M(["Un message arrive"]) --> C["Le code trouve la conversation<br/>reçu ou envoyé, même chemin"]
  C --> U{"Un appel est-il utile ?"}
  U -- "non" --> S0["Sans appel au modèle<br/>conversation ignorée · expéditeur déjà jugé<br/>filtre de bruit · message creux"]
  U -- "oui" --> L["La lecture · un seul appel<br/>cinq questions, puis la mémoire"]
  L --> C0{"1 · Continuité<br/>continue l'actualité ?"}
  C0 -- "oui" --> AS{"L'actualité a un sujet ?"}
  AS -- "oui" --> E1[["Le message entre dans ce sujet<br/>validé, il se rouvre si une tâche naît"]]
  C0 -- "non, ou pas d'actualité" --> C12{"C1, C2<br/>un sujet précédent ?"}
  C12 -- "oui" --> E2[["Il entre dans ce sujet précédent"]]
  AS -- "non" --> LI
  C12 -- "non" --> LI{"2 · Liaison<br/>un sujet ouvert ailleurs ?"}
  K["Le code propose les candidats<br/>contact, participants, date, objet"] -.-> LI
  LI -- "lien fort" --> E3[["Il entre dans le sujet relié"]]
  LI -- "lien faible ou nul" --> O{"3 · Ouverture<br/>mérite un sujet ?"}
  O -- "oui" --> N[["Un nouveau sujet s'ouvre<br/>il emporte les messages de l'actualité qu'il continue"]]
  O -- "non" --> R[["Le message reste sans sujet<br/>sa tâche éventuelle vit dans la conversation"]]
```

Un sujet fermé ne se rouvre jamais. Une conversation déliée d'un sujet n'y revient plus
d'elle-même.

### 1 · Continuité

| Niveau | Définition | Effet |
|---|---|---|
| **Forte** | Le message répond à ce dont parle l'actualité, ou le prolonge, et Relvo **cite le lien** : la réponse à une question posée, la même commande, le même rendez-vous | Seul niveau qui fait entrer le message dans le sujet |
| Faible | Le thème est voisin, rien ne relie explicitement | S'il ouvre un sujet, celui-ci est marqué « proche de » |
| Nulle | Il parle d'autre chose | — |

Sans actualité, la question n'est pas posée : le code le sait et passe à la liaison. Pour
l'e-mail, une réponse dans le même fil est un indice donné à la lecture, pas une entrée d'office.

L'exemple qui a servi de fil rouge, dans la conversation WhatsApp avec Karim :

| Message | Continuité | Ce qui arrive |
|---|---|---|
| 09:40 « Autre chose : une palette de frites est bloquée à Narbonne… » | C0 nulle, aucun sujet précédent | Ouverture : oui. Le sujet Palette naît, avec sa tâche |
| 11:30 « Pour la sauce, je peux vous dépanner de 20 seaux… » | C0 nulle (l'actualité est la palette), **C1 forte** | Il entre dans Retard livraison |
| 14:05 « Au fait, il me faudrait votre RIB à jour. » | C0, C1, C2 nulles | Ouverture : non. Action : une tâche, sans sujet |

### 2 · Liaison

Un nouveau fil d'e-mails est une conversation neuve, pas forcément un sujet nouveau.

```mermaid
flowchart LR
  A["Le code propose<br/>les sujets candidats"] --> B{"Relvo juge le lien"}
  B -- "fort : la même chose concrète, nommée" --> C[["Le message entre dans le sujet"]]
  B -- "faible : thème voisin" --> D["Ouverture<br/>le sujet éventuel est « proche de »"]
  B -- "nul" --> E["Ouverture"]
```

**Premier temps, sans modèle.** Parmi les sujets ouverts ou validés, jamais les fermés, quatre
indices font monter un candidat : le **même contact** (quel que soit le canal), les **mêmes
participants ou la même société**, la **date** (plus le sujet a bougé récemment, plus il monte),
l'**objet** (proche du titre du sujet, ou de l'objet d'un fil qui y est déjà). Huit candidats au
plus. Passé trente jours sans message, un sujet n'est proposé que pour le même contact. Les
candidats du même contact partent à chaque lecture ; les plus larges seulement pour une
conversation neuve ou un nouveau fil.

**Second temps, dans la lecture.** Le lien est **fort** quand le message et le sujet portent sur
la même chose concrète, que Relvo nomme : la même commande, le même chantier, la même livraison.
Un mot partagé ne suffit pas. La liaison ne demande pas une réponse, elle demande la même chose.

### 3 · Ouverture

Posée seulement à un message que ni la continuité ni la liaison n'ont rangé. Elle est séparée de
l'action, ce qui donne quatre cas :

| | Mérite un sujet : oui | Mérite un sujet : non |
|---|---|---|
| **Quelque chose à faire** | Un sujet s'ouvre, avec sa tâche — « Une palette de frites est bloquée à Narbonne. Vous pouvez m'envoyer le BL signé ? » | Une tâche seule, sans sujet — « Au fait, il me faudrait votre RIB à jour. » |
| **Rien à faire** | Un sujet s'ouvre, sans tâche — « Ci-joint le contrat 2027, signé par nos soins. » | Ni sujet ni tâche — « Bonne année à toute l'équipe ! » |

Relvo répond oui si **un** critère est rempli : cela va **se suivre** (plusieurs échanges ou
étapes attendus), cela **engage** (argent, contrat, délai), ou il y a **une pièce à garder**.
**Dans le doute, non.** Trois cas tranchés : une facture à régler, non, une tâche seule ; une
demande d'offre d'un inconnu, oui ; une attestation reçue sans rien à faire, oui, pour qu'elle ne
s'efface pas à trente jours. Les instructions du dirigeant peuvent préciser ces critères.

### 4 · Action, 5 · Résolution

Une tâche par action demandée au dirigeant ; jamais une tâche déjà ouverte. Elle suit son
message. La lecture reçoit les tâches ouvertes de la conversation : elle coche celles que le
message montre accomplies, retire celles qu'il rend sans objet, et propose au dirigeant de
valider un sujet où plus rien n'est attendu. Relvo propose, le dirigeant valide.

## L'appel au modèle

- **Partie fixe, relue en cache** : les consignes, identiques pour tous les comptes ; les
  dossiers du compte, leurs instructions, et le registre des étiquettes.
- **Partie variable, toujours à la fin** : la conversation et sa nature ; son actualité et son
  sujet ; les deux sujets précédents ; les candidats de la liaison ; les tâches ouvertes ; les
  faits établis par le code ; le ou les nouveaux messages.

Six économies sont intégrées : un expéditeur déjà jugé sans intérêt n'est plus relu ; un message
creux suit le sujet du précédent sans appel ; ce qui change sort de la partie mise en cache ; la
lecture ne récrit que ce qui change ; le code donne les faits qu'il connaît ; le contexte dépend
de l'état de la conversation.

### Plus de second appel à l'ouverture d'un sujet

Avant la refonte, un second appel passait quand un sujet venait de s'ouvrir, parce que les
instructions d'un dossier ne pouvaient être chargées qu'une fois le dossier choisi. Ce qu'il
écrivait, et ce que la relecture écrivait à chaque message, se répartit dans la lecture :

| Écrit à part avant la refonte | Où cela va |
|---|---|
| Étiquettes, dossier proposé, question de Relvo | **Ouverture**, une fois, à la naissance du sujet |
| Sujet urgent | **Action** |
| En attente d'un tiers : de qui, de quoi | **Résolution** : en cours, en attente, ou réglé |
| Où on en est | **Mémoire** : le résumé du sujet, tenu à jour |
| Fiche du contact, lue dans la signature | **Mémoire**, pour toute conversation dont la fiche n'est pas vérifiée, sujet ou non |
| Prochaine étape, échéance | Lues des tâches ouvertes du sujet, sans modèle |
| Brouillon de réponse | À la demande : « Rédiger la réponse », sous la tâche |

Ce qu'on perd : les sujets validés semblables ne sont plus lus à l'ouverture ; ils servent au
brouillon. Ce qui n'est pas mesuré : si une lecture qui répond à plus de choses répond moins
bien à chacune. Le banc d'essai le vérifie avant toute bascule ; sinon le second appel revient,
réduit à ce qui gêne la lecture.

## Les gestes du dirigeant

- **Affecter se fait à un seul endroit** : l'onglet Sujets de la conversation. Attacher des
  messages à un sujet existant ou nouveau (l'écran d'attachement existant, les messages sans
  sujet de l'actualité cochés d'avance) ; délier (un toast annule). Les pièces et les tâches
  suivent leurs messages. Deux raccourcis restent : glisser une conversation dans la fiche d'un
  sujet, et le demander à Relvo.
- **Délier** ne crée un sujet que si la conversation a une actualité ou des tâches ; il naît dans
  le dossier de l'ancien, puis Relvo le corrige.
- **Une tâche née d'un message** garde le sujet de son message ; **une tâche créée à la main**
  garde le choix de son sujet.
- Chaque correction est journalisée : le taux de détachement et le taux de fusion servent à
  régler la lecture.

## Les écrans

Les maquettes sont dans [`schemas/modele.html`](schemas/modele.html), section 6. Ce qu'elles
fixent :

- **La liste des conversations** : un grand sélecteur à trois positions — **À traiter** (la
  conversation porte une tâche ouverte), **À classer** (toutes les autres), **Ignorées** — dont
  les compteurs sont des totaux et ne retombent pas à zéro ; un sélecteur fin, canal et nature ;
  des badges de couleur pour les sujets en cours, rien quand il n'y en a pas.
- **La page d'une conversation** : l'en-tête (icône du contact, nom, entreprise, icône du canal
  et identifiant ; pour un groupe ou un fil, un sélecteur qui déplie les participants) ; la zone
  de lecture rapide, qui montre l'actualité ; trois onglets, **Fil**, **Tâches**, **Sujets**. Le
  composer est toujours là, sauf si la conversation est ignorée.
- **Le fil** : les étiquettes de sujet le découpent ; une tâche se lit sous le message qui l'a
  créée et se déplie sur la décision et les réponses suggérées ; un e-mail qui n'est pas parti à
  tous le dit.
- **Répondre par e-mail** : avec une personne, un bouton « Répondre » qui montre les objets en
  cours (trente jours, trois visibles) et « Nouvel objet » ; dans un fil à plusieurs, « Répondre
  à tous » ou « Répondre à » l'expéditeur.
- **La feuille d'une tâche** : le titre, la date et l'heure se modifient, chaque changement
  s'enregistre aussitôt ; le reste se lit — son sujet s'il en a un, sa conversation, le résumé de
  Relvo, le lien vers le message, et l'action suggérée.
- **Le calendrier** : trois indicateurs, **Aujourd'hui**, **À faire**, **En retard**. « À
  faire » liste toutes les tâches ouvertes sans date. Une tâche sans date qui n'est pas faite se
  retire d'elle-même deux mois après sa création.
- **Deux sujets proches** : quand la liaison a trouvé un lien faible, la fiche du sujet le dit
  en une ligne, « Proche de », qui ouvre l'autre sujet. Deux gestes : « Fusionner », et « Ce
  n'est pas lié », qui retire la ligne. Fusionner fait passer les messages, les tâches et les
  pièces du plus récent dans le plus ancien, qui garde son titre et son dossier ; un toast
  annule. « Fusionner avec… », au crayon de la fiche, fusionne deux sujets que Relvo n'a pas
  rapprochés. Relvo ne fusionne jamais seul.

## Ce que les simulations ont mesuré

Quatre passes ont rejoué les mêmes sept jours (24 novembre → 1ᵉʳ décembre 2026) du courrier réel
de neuf comptes, hors groupes WhatsApp : 5 033 messages, soit 3 372 e-mails ou salves. Lecture
seule, rien d'écrit en base, données extraites effacées après chaque passe. Les agrégats sont
dans [`simulation/`](simulation/).

| | Sujets ouverts | Coût des sept jours | Ce que la passe rejouait |
|---|---|---|---|
| Production | 143 | 2,15 € | Tri, relecture, structuration |
| Passe 2 | 466 | 1,02 € | Une question ; toute tâche ouvrait un sujet |
| Passe 3 | 339 | 1,26 € | L'ouverture séparée de l'action, les tâches données à la lecture, l'e-mail à plusieurs par fil |
| Passe 4 | 271 | 1,36 € | La liaison, et le fil qui décide |

Sur la passe 4 : un événement sur cinq est traité sans appel ; la moitié des messages lus
restent sans sujet ; 95 rattachements se font par liaison, dont 81 sur des fils d'e-mails ; 883
tâches sont créées, dont 249 sans sujet ; 153 tâches sont réglées par la lecture d'un message.
Un seul compte concentre 139 des 271 sujets ; sur les huit autres, 132 contre 74 en production.

**Ce que la simulation ne dit pas** : qui a raison. Elle mesure des volumes et un coût. Elle part
à froid, laisse les groupes WhatsApp de côté, et ne donne à la lecture que les tâches de la
conversation. Le dirigeant a relu 44 décisions prises sur son propre compte et les a jugées
bonnes dans l'ensemble, sans relevé chiffré : la justesse se mesurera à l'usage.

## Le jour où un compte bascule

- **Le passé n'est pas relu.** La lecture ne vaut que pour les messages qui arrivent après la
  bascule ; les sujets existants restent tels quels, et le dirigeant les délie ou les laisse se
  fermer.
- **Les conversations e-mail d'une même adresse se regroupent**, comme celles d'un même fil à
  plusieurs. La conversation regroupée n'est ignorée que si toutes les anciennes l'étaient ; elle
  prend la nature de la plus récente.
- **L'actualité de départ** : une conversation dont un sujet est ouvert reçoit le titre et le
  résumé de ce sujet, sans appel au modèle. Les autres partent sans actualité.

## Ce qui reste ouvert

- **Les groupes WhatsApp dans ce modèle.** Ils restent lus deux fois par jour, et aussitôt sur
  mention, tant que la lecture n'a pas tourné sur les conversations en tête-à-tête. Un sujet né
  d'un groupe est un candidat comme un autre pour la liaison.
  **Dessiné le 2026-12-15** : l'étude [`groupes-et-lecture`](../groupes-et-lecture/README.md).
