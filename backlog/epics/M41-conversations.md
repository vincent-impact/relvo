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
| M41.1 | **Une seule liste** : toutes les conversations sauf les ignorées ; les cases disparaissent | `C-Liste`, `C-Defile` | ⬜ |
| M41.2 | **La ligne** : à qui l'on parle, **par quelle boîte**, le dernier message ; la tâche qui attend ; les sujets nourris en puces à la couleur de l'activité | `C-Formes` | ⬜ |
| M41.3 | **La recherche de la page**, par contact, sujet ou dossier ; elle propose ce qu'elle reconnaît | `C-Recherche`, `C-Recherche-Dossier` | ⬜ |
| M41.4 | **Les filtres** : Afficher (Tout, À traiter, Ignorées), **Boîte**, Nature, Sujet ; posés, ils s'affichent sous la recherche | `C-Filtres`, `C-Filtre-Actif`, `C-A-Traiter`, `C-Ignorees` | ⬜ |
| M41.5 | **Le filtre par boîte** : par adresse reliée, plus seulement par canal | Une conversation se retrouve par l'adresse où elle est arrivée | ⬜ — voir « Écarts » |
| M41.6 | **Les gestes** : ignorer (confirmation si un sujet s'en nourrit), classer, réactiver une ignorée ; annulables | `C-Geste-*` | ⬜ |
| M41.7 | **Les états vides** : aucun résultat, rien à traiter | `C-Vide`, `C-Vide-Filtre` | ⬜ |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Une conversation avec une personne traverse les boîtes** (M30.1 : son adresse, toutes boîtes
  du compte confondues ; elle porte la boîte de son dernier message). « Par quelle boîte » sur la
  ligne et le filtre de M41.5 se lisent donc sur les messages, pas sur la conversation : une
  même conversation peut répondre à deux boîtes. Règle à écrire dans `04` en construisant.
- **« Classer »** : le geste existe (M32.1 : glisser une ligne à droite ouvre la conversation sur
  son onglet Sujets). La planche `C-Geste-*` dit s'il garde ce sens.
- **Ouverture par défaut** : la liste s'ouvrait sur « à traiter » (M32.1) ; elle s'ouvre
  désormais sur tout, sans les ignorées.
