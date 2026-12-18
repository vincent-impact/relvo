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
| M40.2 | **Un seul texte de Relvo**, à la place de Résumé, Où on en est, Prochaine étape ; le crayon le remplace par le texte de l'utilisateur. La lecture n'écrit plus qu'un champ | Aucune répétition possible ; `F-Texte` | ⬜ — porte M49.1 |
| M40.3 | **Trois onglets soulignés** : Tâches · Conversations · Documents ; l'onglet Journal est retiré | `F-Conversations`, `F-Documents`, `F-Documents-Vide` | 🟡 sur la branche — `SegTabs` reçoit une disposition **étalée** (mots à leur largeur, compte toujours dit, point rouge du non-lu) ; mots et comptes dans `ongletsDeFiche` ; conversations et documents en lignes de verre, la conversation dit sa boîte (`boiteCourte`, désormais dans `domain/channels`) ; en-tête des tâches avec sa barre, « Ajouter » en première ligne, la tâche dit son contact |
| M40.4 | **Relvo propose** : terminer quand tout est fait ; un sujet proche, à fusionner ou à écarter | `F-A-Terminer`, `F-Proche` | ⬜ |
| M40.5 | **Les états de fin** : terminé, à la corbeille ; la fiche le dit et permet de remettre en cours | `F-Termine`, `F-Corbeille` | 🟡 sur la branche — une ligne en verre en tête des tâches : « Terminé le … » ou « À la corbeille. Effacé dans N jours. », et « Remettre en cours », que le bandeau annule ; pas d'« Ajouter une tâche » sur un sujet fini (`subject/fiche-fin.tsx`, `finDeFiche`) |
| M40.6 | **Le menu** : Renommer, Fusionner, Terminer le sujet, Mettre à la corbeille | `F-Menu` | ⬜ |
| M40.7 | **Ranger** : la même liste que dans l'invite de création, limitée à l'activité du sujet ; changer d'activité reste possible | `F-Ranger` | ⬜ |
| M40.8 | **Retirer une conversation du sujet** d'un balayage ; rien n'est effacé ; annulable | `F-Conversation-Retirer`, `F-Conversation-Retiree` | ⬜ |
| M40.9 | **La fiche défilée** : l'en-tête se réduit, les onglets restent | `F-Defile` | ⬜ |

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
- **La carte « Relvo » du premier onglet attend M40.2** : jusque-là, l'onglet Tâches garde le
  « Résumé » d'aujourd'hui au-dessus des tâches.
- **Un compte sans activité** garde le chemin de son dossier dans la pastille, à la couleur de
  son premier niveau (M40.1).
