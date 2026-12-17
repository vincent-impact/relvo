# M43 — L'échange avec Relvo : le portail et l'historique

**Objectif** — un seul portail pour parler à Relvo, et la trace de tout ce qui s'y est dit.
**Dépendances** : M35. **Débloque** M46.

**Pourquoi.** Deux onglets séparaient ce que Relvo demande de ce qu'on lui demande ; les
échanges terminés ne se relisaient nulle part. Décision : `ecarts`, « L'échange avec Relvo : un
portail unique, un historique qui garde tout ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.7.
Planches : `R-*`.

**Ce qui ne change pas.** L'échange est plein écran, ouvert par le bouton central. Les outils
sont symétriques à l'interface et appellent la même fonction métier (M10.8, invariant n° 25).
Une réponse préparée ne part jamais seule. Un échange de Relvo se nomme par son origine
(`domain/echanges-relvo.ts`, `/relvo/echanges/[cle]`). La dictée : maintenir, relâcher envoie.

**Ce qu'elle étend.** M10, livrée : le stockage local des échanges (M10.2) et l'historique des
dix derniers sur l'appareil (M10.4) passent côté serveur ; les actions en blocs et leur
annulation (M10.9, M10.10) restent ; l'échange scripté (M10.16) garde la lecture du courrier, sa
prise en main devient des parcours (M46). Les échanges de Relvo séparés du fil (recette R17,
2026-11-01) sont déjà en production : M43.1 et M43.2 les redessinent, ils ne les inventent pas.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M43.1 | **Le portail unique, sans onglets** : « Relvo vous demande » en tête, une ligne par échange qui attend, une ligne vivante pour ce qu'il fait ; repliées en une seule dès qu'on lui parle, jamais dans le fil | `R-Nouveau`, `R-Calme`, `R-Fil` | ⬜ |
| M43.2 | **Un échange de Relvo, à part et nommé** : sa question en formulaire, son terme | `R-Echange`, `R-Echange-Fin`, `R-Lecture` | ⬜ |
| M43.3 | **L'historique tenu côté serveur** : tout échange, avec ce qu'il a produit. Invariant n° 23 réécrit | Un échange d'un autre appareil se retrouve ; ses résultats sont enregistrés | ⬜ |
| M43.4 | **Relire un échange** : ses résultats d'abord | `R-Historique`, `R-Relu`, `R-Relu-Lecture` | ⬜ |
| M43.5 | **Relvo agit** : ce qu'il a fait, à voir ou à annuler ; il retrouve un message | `R-Action`, `R-Messages` | ⬜ |
| M43.6 | **Le bouton du dock** : pastille rouge (échanges qui attendent), ondes (travail en cours), cumulables ; le prochain parcours à faire ne compte pas dans la pastille | `R-Dock` | ⬜ |
| M43.7 | **Les instructions qui valent partout**, sur cette page | `R-Instructions` | ⬜ |
| M43.8 | **La dictée** : toute la page écoute (existant, à reporter dans le nouveau rendu) | `R-Ecoute` | ⬜ |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **L'historique côté serveur garde le texte des échanges** : c'est une donnée nouvelle du
  compte. Sa durée de conservation et sa suppression avec le compte se posent dans `04` §11 et
  dans `02` avec M43.3 — l'étude ne les dit pas. **À demander en ouvrant M43.3.**
- **Les invariants n° 24** (sessions implicites : reprise de l'échange en cours en deçà d'un
  court délai) et **n° 36** (« le dialogue reste éphémère ; les questions et leurs réponses
  persistent ») bougent avec le n° 23, que l'étude est seule à citer.
- **Les instructions qui valent partout** sont celles du dossier « Général » (`/relvo/instructions`,
  M28.1) : leur page existe, leur support change avec M36.8.
