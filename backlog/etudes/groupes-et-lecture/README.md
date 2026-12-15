# Étude — Les groupes WhatsApp passent à la lecture

> **Ce dossier garde le chemin retenu le 2026-12-15 pour les groupes de messagerie, et son
> schéma.** Il ne fait pas foi : ce qui est livré passe dans `conception/` (règle « doc et code
> dans le même commit »), et ce dossier reste comme la trace de ce qui a été voulu.
>
> - **Le quoi construire** : l'épique [`M34`](../../epics/M34-groupes-a-la-lecture.md).
> - **Le pourquoi** : [`ecarts-et-propositions.md`](../../ecarts-et-propositions.md), « Les
>   groupes de messagerie passent à la lecture : huit points ».
> - **Ce qu'elle prolonge** : l'étude [`conversations-et-sujets`](../conversations-et-sujets/README.md),
>   qui laissait ce point ouvert.

| Fichier | Ce que c'est |
|---|---|
| Ce fichier | Le chemin retenu, avec ses schémas en Mermaid |
| [`schemas/groupes-et-lecture.html`](schemas/groupes-et-lecture.html) | La page qui a servi à trancher : le chemin d'avant, le chemin retenu, les huit points avec ce qui a été écarté. À ouvrir dans un navigateur |

La page HTML est autonome et ne contient aucune donnée de testeur.

---

## Le problème

Un e-mail ou un message d'une personne entre sans sujet, puis la lecture en cinq questions le
range sur preuve. Un groupe WhatsApp suivait encore l'ancien chemin, et ce chemin range sans
preuve à deux endroits :

- **l'écoute** — tant qu'un sujet écoute un groupe, tout message du groupe entre d'office dans
  ce sujet, sans avoir été lu : le déjeuner de midi rejoint le sujet de la livraison ;
- **le verdict unique** — la lecture du matin ou de la mi-journée rend un seul verdict pour
  tout ce qui s'est dit depuis la dernière fois, et tout ce qui a été lu part dans le même
  sujet, même quand on y a parlé de trois choses.

## Avant : quatre chemins selon le cas

```mermaid
flowchart LR
  A["Le groupe n'a jamais été jugé"] --> A1["Jugé une fois : titre, taille, derniers messages"] --> A2["Hors du champ professionnel, sans doute : ignoré<br/>sinon gardé, avec un avis"]
  B["Le dirigeant est mentionné,<br/>ou on répond à l'un de ses messages"] --> B1["Tri aussitôt, autour de la mention"] --> B2["Un sujet ouvert, puis un second appel<br/>ou rattaché, puis relecture<br/>ou un avis seul"]
  C["Pas de mention,<br/>aucun sujet n'écoute"] --> C1["Le matin ou la mi-journée :<br/>un appel, UN SEUL VERDICT"] --> C2["Un sujet au plus · ou rien<br/>trois lectures hors champ : ignoré"]
  D["Un sujet écoute le groupe"] --> D1["Le message rejoint ce sujet D'OFFICE,<br/>sans avoir été lu"] --> D2["Le sujet est relu à la fin de la salve"]
```

## Retenu : un seul chemin, celui de la lecture

```mermaid
flowchart TD
  M(["Un message arrive dans un groupe : il entre sans sujet"]) --> Q{"Quand Relvo le lit"}
  Q -- "le dirigeant est mentionné" --> T1["Aussitôt"]
  Q -- "le groupe porte un sujet en cours<br/>ou une tâche ouverte" --> T2["À la fin de la salve"]
  Q -- "sinon" --> T3["Le matin et à la mi-journée"]
  T1 --> L
  T2 --> L
  T3 --> L
  L["La lecture · un appel<br/>tout ce qui s'est dit depuis la dernière lecture<br/>cinq questions · Relvo désigne les messages<br/>qui vont avec sa réponse"] --> D["Le code décide et garde la preuve"]
  D --> S1[["Les messages désignés rejoignent un sujet,<br/>ouvert ou existant"]]
  D --> S2[["Ce qui est demandé au dirigeant<br/>devient une tâche"]]
  D --> S3[["Les autres messages restent sans sujet"]]
  D --> S4[["L'actualité et la nature du groupe<br/>sont à jour"]]
```

Le moment de la lecture ne change pas. Ce qui change est ce que la lecture fait des messages :
elle nomme ceux qui vont dans le sujet, et plus rien n'y entre d'office.

## Les huit points tranchés

| # | Le point | Tranché | Écarté |
|---|---|---|---|
| 1 | Quand Relvo lit un groupe qui ne porte ni sujet ni tâche | Rien ne change : aussitôt sur mention ou réponse à un message du dirigeant ; sinon le matin et à la mi-journée, au tarif différé | Lire chaque salve, comme pour une personne : un groupe bavard coûterait un appel par salve |
| 2 | Quand le groupe porte un sujet en cours ou une tâche ouverte | Il se lit à la fin de chaque salve, comme une conversation avec une personne — le rythme d'un groupe écouté | Le matin et à la mi-journée seulement : une réponse donnée à 14 h ne serait lue que le lendemain |
| 3 | Une lecture où l'on a parlé de plusieurs choses | **Une chose par lecture** : celle qui mérite le plus d'être suivie. Relvo désigne ses messages, eux seuls rejoignent le sujet. Ce que les autres échanges demandent au dirigeant devient des tâches portées par la conversation ; le reste reste sans sujet | Plusieurs choses par lecture, chacune avec son sujet (réponse plus longue, plus chère, plus de sujets d'un coup) ; ou tout dans le même sujet, comme avant |
| 4 | La découverte d'un groupe | La première lecture reçoit le titre et la taille du groupe. « Personnel » ou « indésirable » : ignoré aussitôt. Le jugement à part disparaît | Attendre trois lectures, comme pour une personne |
| 5 | Faire taire un groupe gardé | Trois lectures de suite hors du champ professionnel. Jamais un groupe professionnel où il ne se passe rien, jamais un groupe qui porte un sujet suivi ou une tâche ouverte | Relvo n'ignore jamais seul un groupe gardé |
| 6 | L'écoute | **Elle disparaît.** Chaque lecture range sur preuve. Au passage, un sujet qui écoutait garde ses messages, et le groupe prend son titre et son résumé comme actualité de départ. Ce que le dirigeant envoie dans un groupe se lit comme le reste | Garder l'écoute, donc l'ancien chemin à côté de la lecture |
| 7 | Le garde-fou des sujets nés des groupes | Gardé pour les lectures du matin et de la mi-journée : six sujets au plus par compte et par lecture. Au-delà, les messages restent sans sujet et les tâches sont créées quand même | Le retirer — à ne décider qu'après la mesure |
| 8 | Mesurer avant de passer tout le monde | Le banc d'essai s'étend aux groupes et rejoue sept jours : le compte du dirigeant d'abord, puis ceux des testeurs avec l'accord de chacun, en agrégats seuls. Puis tous les comptes passent en même temps | Construire, passer tout le monde, mesurer en production |

## Ce que les huit points entraînent

Ces règles découlent des points tranchés ; elles ne demandaient pas d'autre décision.

- **Une tâche suit son message.** Dans un groupe, chaque tâche que la lecture propose dit quel
  message la demande. Si ce message est de ceux que Relvo a désignés, la tâche vit dans le
  sujet ; sinon elle est portée par la conversation.
- **Pas de message désigné, pas de rattachement.** C'est la règle de la preuve, appliquée aux
  messages : une lecture qui rejoint ou ouvre un sujet sans dire avec quels messages ne range
  rien.
- **Un sujet né dans un groupe n'emporte rien d'autre.** Avec une personne, un sujet qui reprend
  une actualité sans sujet emporte les messages de cette actualité. Dans un groupe, ce serait
  faire revenir ce qui n'a pas été désigné : seuls les messages désignés entrent.
- **Une tâche pour le dirigeant, pas pour le groupe.** Ce qui est demandé à quelqu'un d'autre ou
  à tout le groupe n'est pas une tâche ; une mention, une réponse à l'un de ses messages, son
  nom, en sont le signe.
- **Un sujet pour le dirigeant, pas pour le groupe.** La même rigueur, tranchée à la première
  mesure : un nouveau sujet ne s'ouvre que si le dirigeant est concerné — mentionné, nommé, on
  répond à l'un de ses messages, il écrit lui-même dans l'échange, ou la chose ne peut revenir
  qu'à lui. Ce qui se règle entre d'autres membres reste l'actualité du groupe ; rejoindre un
  sujet qui existe ne demande pas cette condition (`ecarts`, « Dans un groupe, un sujet ne
  s'ouvre que si le dirigeant est concerné »).
- **Dans le doute, professionnel.** La nature d'un groupe se juge sur son titre, sa taille et ce
  qui s'y dit ; ignorer un groupe sur sa première lecture demande que ce soit évident.
- **Un groupe se lit comme un fil à plusieurs** : pas de fiche contact complétée, et « le même
  contact », pour la liaison, est l'auteur du message.

## Ce qui ne change pas

- Un groupe ignoré n'importe plus rien.
- L'historique d'avant la connexion du numéro ne se lit pas.
- Une lecture montre au plus les quarante derniers messages.
- Les sujets nés du matin ou de la mi-journée font une seule notification par compte.
- Une conversation personnelle n'ouvre jamais de sujet.

## Ce qui part une fois tous les comptes passés

- Le tri sur mention, le jugement à part, la lecture du jour dans sa forme d'avant.
- Le second appel à l'ouverture d'un sujet, et la relecture.
- L'écoute, dans le domaine et dans la base.
- Leurs consignes, leurs schémas de sortie, leurs tests.
- Les colonnes devenues mortes, en deux déploiements.

## L'ordre de construction

1. **Le banc d'essai s'étend aux groupes** : la lecture d'un groupe existe d'abord pour lui
   seul, sans rien écrire en base.
2. **La mesure** : sept jours rejoués, le coût et le nombre de sujets contre la production.
3. **La lecture des groupes en production**, et le passage : l'actualité de départ des groupes
   qu'un sujet écoutait.
4. **Le retrait** de l'ancien chemin et de l'écoute.

## Ce qui reste à mesurer

Trois inconnues, que le banc d'essai doit lever avant le passage :

- ce que coûte un groupe lu à la salve ;
- le nombre de sujets que la lecture ouvre contre l'ancien tri ;
- la justesse des messages que Relvo désigne.

Le banc existe (`pnpm --filter web eval:lecture --groupes`). Deux passes ont rejoué sept jours
du compte du dirigeant le 2026-12-15 : la mécanique tient de bout en bout, mais quatre groupes
y ont parlé, dix-huit messages en tout — trop peu pour répondre à l'une des trois
(`ecarts`, « Le banc d'essai lit les groupes »).

Trois passes ont ensuite rejoué trois jours des comptes des testeurs, en agrégats seuls
(`ecarts`, « Dans un groupe, un sujet ne s'ouvre que si le dirigeant est concerné ») :

- **le coût tient** — un peu moins que l'ancien chemin ;
- **le nombre de sujets ne tenait pas** — douze à quatorze fois celui de l'ancien chemin ; la
  règle « le dirigeant est concerné » le ramène à trois ou quatre fois, sur une seule passe ;
- **la justesse des messages désignés reste à lire** — elle ne se juge que sur le détail, donc
  sur le compte d'un administrateur.
