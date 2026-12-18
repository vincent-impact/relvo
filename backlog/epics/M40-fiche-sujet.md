# M40 — La fiche d'un sujet

**Objectif** — une fiche qui dit l'essentiel en une phrase, puis les tâches. **Dépendances** :
M38, M39.

**Pourquoi.** Trois blocs de texte se répétaient ; l'onglet Journal n'informait pas. Décision :
`ecarts`, « La fiche d'un sujet : un seul texte de Relvo, trois onglets ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.4.
Planches : `F-*`.

**Ce qui ne change pas.** La fiche n'affiche pas les messages : la conversation reste la seule
surface de lecture et de réponse. Le journal s'écrit toujours — l'annulation et les corrections
du backoffice s'y appuient ; seul son onglet part. Fusionner garde ses règles (`domain/fusion.ts` :
le plus ancien garde, un toast annule, Relvo ne fusionne jamais seul).

**Ce qu'elle reprend.** De M32, livrée : « proche de » et ses deux gestes (M32.13) → M40.4 ;
« Fusionner avec… » (M32.14) → M40.6. De M27 : la feuille « Ranger dans… » (M27.4) → M40.7,
limitée à l'activité du sujet. Elle tranche la proposition du 2026-11-11, « Le journal d'un
sujet ne sert pas ».

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M40.1 | **L'en-tête** : dossier (un appui le change), intitulé, interlocuteurs et leurs boîtes, Urgent et l'état | `F-Taches` | 🟡 sur la branche — plus de ciel : deux boutons en verre, la pastille « Activité › Dossier » (ou l'invitation à ranger), l'intitulé, tous les interlocuteurs et toutes les boîtes, « Urgent » qui s'enfonce, les états de la ligne, depuis quand (`subject/fiche-entete.tsx`, `lib/sujet-fiche.ts`) ; le domaine livre l'activité et les boîtes du sujet |
| M40.2 | **Un seul texte de Relvo**, à la place de Résumé, Où on en est, Prochaine étape ; le crayon le remplace par le texte de l'utilisateur. La lecture n'écrit plus qu'un champ | Aucune répétition possible ; `F-Texte` | 🟡 sur la branche — porte M49.1 : la lecture n'écrit plus que `summary` ; `texteDuSujet` (domaine) choisit entre le texte de l'utilisateur et celui de Relvo, pour la fiche comme pour ce que le modèle relit ; carte « Relvo » et feuille « Ce que Relvo en dit » (`subject/fiche-texte.tsx`) ; « Où on en est » et « Prochaine étape » retirés de l'écran, du contexte et de la recherche de l'échange |
| M40.3 | **Trois onglets soulignés** : Tâches · Conversations · Documents ; l'onglet Journal est retiré | `F-Conversations`, `F-Documents`, `F-Documents-Vide` | 🟡 sur la branche — `SegTabs` reçoit une disposition **étalée** (mots à leur largeur, compte toujours dit, point rouge du non-lu) ; mots et comptes dans `ongletsDeFiche` ; conversations et documents en lignes de verre, la conversation dit sa boîte (`boiteCourte`, désormais dans `domain/channels`) ; en-tête des tâches avec sa barre, « Ajouter » en première ligne, la tâche dit son contact |
| M40.4 | **Relvo propose** : terminer quand tout est fait ; un sujet proche, à fusionner ou à écarter | `F-A-Terminer`, `F-Proche` | 🟡 sur la branche — une forme pour les deux (`subject/fiche-propose.tsx`) : une phrase, un bouton plein, un lien ; terminer se propose à la suite du texte de Relvo, d'après `proposeDeTerminer`, et le bandeau l'annule ; la carte « Sujet proche » remplace « Proche de » ; l'ancien bandeau de résolution est retiré |
| M40.5 | **Les états de fin** : terminé, à la corbeille ; la fiche le dit et permet de remettre en cours | `F-Termine`, `F-Corbeille` | 🟡 sur la branche — une ligne en verre en tête des tâches : « Terminé le … » ou « À la corbeille. Effacé dans N jours. », et « Remettre en cours », que le bandeau annule ; pas d'« Ajouter une tâche » sur un sujet fini (`subject/fiche-fin.tsx`, `finDeFiche`) |
| M40.6 | **Le menu** : Renommer, Fusionner, Terminer le sujet, Mettre à la corbeille | `F-Menu` | 🟡 sur la branche — le bouton aux trois points ouvre une feuille au nom du sujet (`subject/fiche-menu.tsx`, `gestesDuMenu`) ; terminer et jeter passent par le crochet que le balayage emploie désormais aussi (`hooks/use-fin-de-sujet.ts`) ; renommer se fait dans la feuille, plus sur place ; « Fusionner avec… » quitte l'en-tête |
| M40.7 | **Ranger** : la même liste que dans l'invite de création, limitée à l'activité du sujet ; changer d'activité reste possible | `F-Ranger` | 🟡 sur la branche — `subject/ranger-le-sujet.tsx` : les dossiers de l'activité du sujet en boutons radio, « Sans dossier » en tête, « Passer dans une autre activité » avec plusieurs activités ; la carte de choix sort de « Nouveau sujet » pour être commune (`shared/choix.tsx`) ; le bandeau annule (`sujetRange`) |
| M40.8 | **Retirer une conversation du sujet** d'un balayage ; rien n'est effacé ; annulable | `F-Conversation-Retirer`, `F-Conversation-Retiree` | 🟡 sur la branche — la ligne d'une conversation se balaie vers la gauche (`SwipeRow`, fond gris « Retirer ») : `delierConversation`, le bandeau « Conversation retirée du sujet » et son nom, « Annuler » (`annulerDeliaison`) ; sur un sujet en cours seulement |
| M40.9 | **La fiche défilée** : l'en-tête se réduit, les onglets restent | `F-Defile` | 🟡 sur la branche — `subject/subject-body.tsx` : quand les onglets arrivent en haut (`usePasseLeHaut`), une bande en verre se colle — le retour, l'intitulé en une ligne, le menu, les onglets ; l'en-tête dessous est inerte et masqué ; un onglet court ouvert depuis la bande tient sous elle |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **M40.2 porte M49.1** (tranché par le dirigeant le 2026-12-17). Le sujet a aujourd'hui
  `summary`, `situationWhere` et `situationNextStep`, et la lecture recopie le premier dans le
  deuxième (`domain/lecture-ecriture.ts`) : c'est le résumé qui se répète, remonté par les
  clients. Il ne se corrige pas à part : M40.2 réduit les trois à un champ. À tenir en le
  construisant — le test qui exige la copie (`lecture-ecriture.test.ts`), le contexte donné au
  modèle, qui porte la phrase deux fois (`server/ia/contexte/fiches.ts`), et les sujets déjà
  écrits, repris par un script simulé puis journalisé. Ce que devient le texte
  de l'utilisateur quand la lecture repasse (il remplace celui de Relvo : la lecture ne doit
  plus l'écraser) est à poser dans `04` en construisant.
- **Une exception à l'invariant n° 31**, notée par l'étude : dans la fiche, une tâche montre son
  contact, pas le badge de son sujet. L'invariant, tel qu'il est écrit — « seul le contexte
  affiché varie » —, la porte déjà : il n'est pas récrit (M40.3).
- **« Retirer une conversation du sujet »** (M40.8) : depuis M34, un sujet ne tient plus une
  conversation mais des messages (`SubjectConversation` n'est qu'un inventaire). Le geste délie
  donc les messages de cette conversation, par la fonction de l'onglet Sujets (`domain/affectation.ts`).

**Écarts de construction** :

- **Le nom de l'activité s'écrit en entier** dans la pastille de tête, et se coupe à la
  largeur (M40.1) : la planche l'abrège (« Le Comptoir »), et une activité n'a pas de nom court.
- **Les interlocuteurs sont un texte** (M40.1), comme sur la planche : ils ne mènent plus à
  la fiche du contact, que la fiche d'aujourd'hui ouvrait d'un appui.
- **« Urgent » enfoncé est plein et rouge** (M40.1) : la planche ne le montre que relâché.
- **« Nouveau » ne se montre pas sur la fiche** (M40.1) : l'ouvrir, c'est l'avoir vu.
- **Le pictogramme d'un état de fin est plein** (M40.5), comme partout dans l'application : la
  planche le dessine au trait.
- **« Remettre en cours » laisse sur la fiche** (M40.5), et son bandeau annule comme celui du
  balayage — avec la même conséquence : annuler redate la fin du sujet.
- **Le point rouge du non-lu reste sur l'onglet Conversations** (M40.3), après son compte, et
  une ligne de conversation garde le nombre de ses non-lus : les planches ne les dessinent pas,
  l'application d'aujourd'hui les montre.
- **L'icône de la boîte sur une ligne de conversation est celle du canal** (M40.3) — le logo
  de WhatsApp, l'enveloppe —, pleine ; la planche dessine une bulle au trait.
- **« Ajouter une conversation » ne se montre que si une boîte est reliée** (M40.3), comme
  aujourd'hui ; la liste a son état vide (« Aucune conversation. »), que les planches ne
  dessinent pas.
- **Aucun script de reprise n'est écrit** (M40.2), alors que l'épique en prévoyait un : plus
  rien ne lit `situation_where` — ni la fiche, ni le contexte du modèle, ni la recherche de
  l'échange —, les copies déjà écrites ne se montrent donc plus nulle part, et un script
  n'aurait eu aucun effet visible pour une écriture en production. Le retrait des colonnes est
  enregistré à part (M49.8), après la mise en production : les retirer dans la même livraison
  casserait l'application d'avant pendant le déploiement.
- **La carte est signée « Votre texte »** quand l'utilisateur a écrit le sien (M40.2) : la
  planche ne montre que « Relvo », et le signer de son nom un texte qu'il n'a pas écrit serait
  faux. Les mots viennent de la feuille (« Votre texte remplace celui de Relvo… »).
- **Un sujet sans aucun texte** — créé à la main — montre une ligne « Décrire ce sujet » à la
  place de la carte, et sa feuille porte ce titre (M40.2) : les planches ne dessinent pas ce cas.
- **Ce que le modèle relit d'un sujet change** (M40.2) : le texte une fois au lieu de deux, celui
  de l'utilisateur quand il existe, et plus de « prochaine étape ». `eval:echange` est à
  rejouer avant la mise en production.
- **La bande ne paraît qu'une fois l'en-tête parti** (M40.9) : entre les deux, la flèche a défilé
  avec la page, comme sur les autres écrans (`03-patterns`). La planche ne montre que l'état
  défilé.
- **Deux menus, un seul qui se touche** (M40.9) : celui de l'en-tête et celui de la bande sont
  le même composant posé deux fois ; l'en-tête est inerte tant que la bande est là.
- **Le volet des tâches est rendu côté serveur** (M40.9), et le corps de la fiche ne rend qu'un
  volet (M40.8) : React, en développement, réclamait une clé à ce qu'un composant client range
  parmi plusieurs enfants quand cela lui arrive du serveur.
- **Ce qui sort d'un sujet avec une tâche à faire ouvre un sujet** (M40.8) : c'est la règle du
  geste « délier » ; le bandeau le dit alors sous le nom de la conversation, ce que la planche
  ne montre pas. « Annuler » défait aussi ce sujet.
- **Un sujet terminé ou à la corbeille ne se balaie pas** (M40.8) : on le remet d'abord en cours.
- **Le pictogramme de « Retirer » est plein** (M40.8), comme les autres ; la planche le trace.
- **« Passer dans une autre activité » ne déplace rien** (M40.7) : il montre les dossiers de
  l'autre activité, et c'est le choix fait là — un dossier, ou « Sans dossier » — qui déplace
  le sujet. La planche ne dessine pas ce second temps ; une seule écriture, un seul bandeau.
- **Un compte sans activité garde la feuille en arbre** (M40.7), jusqu'à son passage.
- **Le menu suit l'état du sujet** (M40.6) : terminé, il ne propose que Renommer et Fusionner ;
  à la corbeille, que Renommer. La planche ne montre que le menu d'un sujet en cours.
- **Renommer change la feuille du menu en un champ** (M40.6) : la planche ne dessine pas ce
  second temps. L'intitulé ne se modifie plus en le touchant dans l'en-tête.
- **Après « Terminer » ou « Mettre à la corbeille » depuis le menu, on reste sur la fiche**
  (M40.6), qui dit sa fin et permet de revenir — comme « Remettre en cours ».
- **La feuille « Fusionner avec… » garde son rendu d'avant** (M40.6) : aucune planche ne la
  redessine.
- **Relvo ne propose de terminer que si plus aucune tâche n'est ouverte** (M40.4) : sa
  proposition n'est retirée en base que par une tâche *rouverte*, pas par une tâche *ajoutée*.
  Sur la fiche, l'étiquette « À terminer ? » et les deux gestes suivent la même règle ; la
  ligne du sujet, dans la liste, garde la sienne.
- **L'intitulé du sujet proche ouvre ce sujet** (M40.4) : la planche l'écrit en texte, mais on
  regarde l'autre avant de fusionner — la fiche d'aujourd'hui le permettait.
- **Quand le texte montré est celui de l'utilisateur**, la proposition de terminer prend sa
  propre carte signée « Relvo » (M40.4) : les planches ne dessinent pas ce cas.
- **La carte « Sujet proche » n'a pas été vue à l'écran** (M40.4) : aucun sujet de la
  démonstration n'en a un, et rien n'est écrit en base à la main. Elle a la forme de la
  proposition de terminer, vérifiée, et un test tient ses mots.
- **`etapeDesTaches` est retirée** (M40.2) : elle ne servait que la ligne « Prochaine étape ».
- **Un compte sans activité** garde le chemin de son dossier dans la pastille, à la couleur de
  son premier niveau (M40.1).
