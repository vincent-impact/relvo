# M41 — Conversations

**Objectif** — une seule liste, et chacun filtre à sa manière. **Dépendances** : M36.
**Débloque** M42.

**Pourquoi.** Les cases À traiter · À classer · Ignorées imposaient un classement ; la boîte
concernée ne se voyait nulle part. Décision : `ecarts`, « Conversations : une seule liste, une
recherche, des filtres ». Étude : [`etudes/refonte/`](../etudes/refonte/README.md) —
`refonte-specifications.md` §4.5. Planches : `C-*`.

**Ce qui ne change pas.** Le rang se déduit toujours des tâches ouvertes
(`conversationFilterWhere`) : « À traiter » devient un filtre, sur la même fonction. Une
conversation ignorée ne reçoit plus rien. La page reste la seule surface d'affichage et de
réponse d'un fil.

**Ce qu'elle ajuste.** De M32, livrée : la liste à trois positions et son sélecteur fin
(M32.1) → une liste, une recherche, des filtres ; les badges de sujet d'une ligne (M32.2) → des
puces à la couleur de l'activité.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M41.1 | **Une seule liste** : toutes les conversations sauf les ignorées ; les cases disparaissent | `C-Liste`, `C-Defile` | 🟡 sur la branche — le filtre `toutes` du domaine et `countConversationItems`, qui compte comme la liste lit ; le titre sans ciel, la ligne de compte (`phraseDuCompte`), « Afficher » dans la feuille (`?filtre=a-traiter\|ignorees`, tout autre lien mène à la liste entière) ; la recherche et les filtres collés au défilement (`conversations/conversation-filters.tsx`) ; `getConversationRangs` est retirée |
| M41.2 | **La ligne** : à qui l'on parle, **par quelle boîte**, le dernier message ; la tâche qui attend ; les sujets nourris en puces à la couleur de l'activité | `C-Formes` | 🟡 sur la branche — `conversations/ligne-de-conversation.tsx`, règles dans `lib/conversation-row.ts` (`etiquettesDIgnoree`, `apercuDeLigne`) ; la tâche qui attend vient du domaine (`ConversationListItem.tache`) ; tenu par `conversation-ligne-rendu.test.ts` |
| M41.3 | **La recherche de la page**, par contact, sujet ou dossier ; elle propose ce qu'elle reconnaît | `C-Recherche`, `C-Recherche-Dossier` | 🟡 sur la branche — la barre et la carte de la page Sujets (`shared/suggestions-de-recherche.tsx`), l'ordre dossier, sujet, contact ; la base cherche, sans casse ni accent (`matiereDeRecherche`, `listConversationItems({ q, contactId, subjectId, folderId })`) ; un choix devient un filtre posé (`?contact=`, `?nourrit=`, `?dossier=`) ; la règle est dans `04 §8` |
| M41.4 | **Les filtres** : Afficher (Tout, À traiter, Ignorées), **Boîte**, Nature, Sujet ; posés, ils s'affichent sous la recherche | `C-Filtres`, `C-Filtre-Actif`, `C-A-Traiter`, `C-Ignorees` | 🟡 sur la branche — `conversations/filtres-de-conversations.tsx` : Boîte, Nature, Sujet, posés en pastilles, comptés sur le bouton ; règles dans `lib/conversations.ts` ; les puces d'une feuille de filtres sont communes (`shared/recherche.tsx`). « Afficher » y entre avec M41.1, quand les cases disparaissent |
| M41.5 | **Le filtre par boîte** : par adresse reliée, plus seulement par canal | Une conversation se retrouve par l'adresse où elle est arrivée | 🟡 sur la branche — dans le domaine : `listConversationItems({ boite })` lit les messages (`parBoite`), `listBoitesDeConversations` donne ce par quoi l'on filtre ; la règle est dans `04 §8` ; la feuille des filtres s'en sert (M41.4) |
| M41.6 | **Les gestes** : ignorer (confirmation si un sujet s'en nourrit), classer, réactiver une ignorée ; annulables | `C-Geste-*` | 🟡 sur la branche — `conversations/conversation-list.tsx` : gris pour ignorer, violet pour classer et réactiver ; la confirmation est la feuille du bas commune, et sa phrase nomme les sujets (`coutDIgnorer`, `lib/conversations.ts`) ; le bandeau dit le geste, à qui, et l'annule par le geste inverse |
| M41.7 | **Les états vides** : aucun résultat, rien à traiter | `C-Vide`, `C-Vide-Filtre` | 🟡 sur la branche — la carte commune (`ListeVide`) sous le pictogramme de ce dont on parle ; les phrases ont leur règle (`listeVide`, `lib/conversations.ts`), tenue par `conversations-page.test.ts` |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Une conversation avec une personne traverse les boîtes** (M30.1 : son adresse, toutes boîtes
  du compte confondues ; elle porte la boîte de son dernier message). « Par quelle boîte » sur la
  ligne et le filtre de M41.5 se lisent donc sur les messages, pas sur la conversation : une
  même conversation peut répondre à deux boîtes. Règle à écrire dans `04` en construisant.
- **« Classer »** : le geste existe (M32.1 : glisser une ligne à droite ouvre la conversation sur
  son onglet Sujets). La planche `C-Geste-*` dit s'il garde ce sens.
- **Ouverture par défaut** : la liste s'ouvrait sur « à traiter » (M32.1) ; elle s'ouvre
  désormais sur tout, sans les ignorées.

**Écarts de construction** :

- **L'icône de la boîte est celle du canal** (M41.2) — le logo de WhatsApp, l'enveloppe —, pleine,
  comme sur la fiche d'un sujet ; la planche dessine une bulle au trait.
- **Une ligne nomme trois sujets au plus**, puis compte le reste (M41.2) : la planche n'en montre
  jamais plus d'un.
- **Le non-lu est un point, plus un nombre** (M41.2), comme sur la planche ; le nombre reste dit
  à qui ne voit pas l'écran.
- **Une personne sans fiche ni nom lisible** — un numéro, une adresse — montre un pictogramme de
  personne à la place d'initiales (M41.2).
- **Un fil à plusieurs ne se termine plus par « vous »** dans la liste de ses participants (M41.2),
  comme sur la planche.
- **La boîte ne se propose qu'à partir de deux** (M41.4) : avec une seule, le filtre ne
  restreindrait rien.
- **L'adresse dit `?boite=`**, plus `?canal=` (M41.4) ; l'ancien `?canal=whatsapp` vaut encore la
  messagerie.
- **Choisir un sujet proposé filtre la liste** (M41.3), il n'ouvre pas sa fiche comme sur la page
  Sujets : ici on cherche des conversations, et la pastille dit « Sujet : … ».
- **La recherche ne propose que les sujets en cours** qu'une conversation nourrit, et les
  contacts à qui l'on parle (M41.3) — rien qui mènerait à une liste vide par construction.
- **Ce qu'on tape part après un court délai** (M41.3) : la liste n'est pas chargée en entier,
  c'est la base qui cherche.
- **« Afficher » se pose comme un filtre** (M41.1) : « À traiter » et « Ignorées » se lisent en
  pastille et se comptent sur le bouton, comme sur `C-A-Traiter` et `C-Ignorees` ; « Tout effacer »
  les retire aussi.
- **L'adresse nue est la liste entière** (M41.1) : `/conversations`, sans `?filtre=` ; les anciens
  liens `a-classer`, `sans-sujet`, `suivies` y mènent.
- **Taper dans la recherche quand la page a défilé la ramène sous la rangée collée** (M41.1) :
  c'est là que se lit ce qu'elle propose ; la planche ne dessine pas ce cas.
- **Annuler une réactivation ignore de nouveau la conversation, par vous** (M41.6) : ce que Relvo
  a relu en la réactivant reste importé, et elle n'est plus « ignorée par Relvo ». Quand la
  relecture n'a pas tout retrouvé, le bandeau le dit et ne propose pas d'annuler.
- **Annuler « Ignorer » est une réactivation** (M41.6) : le journal en garde la trace, et le
  backoffice la compte parmi les réactivations.
- **Au-delà de trois sujets, la confirmation compte les autres** (M41.6) : « … et 2 autres » ;
  la planche n'en montre qu'un.
- **« Classer » ne s'annule pas** (M41.6) : il mène à l'onglet Sujets, il ne change rien.
- **Deux états vides de plus que les planches** (M41.7) : aucune conversation ignorée — la liste
  apprend le geste, comme la corbeille des sujets — et aucune conversation du tout — sans boîte
  reliée, elle mène à en relier une, à la place du bloc de Relvo d'avant.
- **Un filtre de trop passe avant « Rien à traiter »** (M41.7) : dès qu'un autre filtre ou une
  recherche restreint la liste, c'est lui qu'on invite à retirer.
- **Un token de plus** (M41.2) : `--vous-fond` / `--vous-texte`, le bleu de « Ignorée par vous »,
  que le nouveau rendu n'avait pas.
