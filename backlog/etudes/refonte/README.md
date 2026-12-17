# Étude — La refonte (activités, parcours, nouveau rendu)

Conçue du 15 au 17 décembre 2026 avec le dirigeant, après trois mois de retours clients. **Une étude ne fait pas foi** : ce qui est livré passe dans `conception/`, au présent.

Ce fichier est aussi **la feuille de route de Claude Code**. L'instruction du dirigeant tient en une ligne : « Lis `backlog/etudes/refonte/README.md` et suis-le. »

## Ce que contient ce dossier

| Fichier | Ce qu'il porte |
|---|---|
| `refonte-specifications.md` | **Ce qu'il faut construire** : vocabulaire, invariants touchés, modèle, écrans, parcours, migration, points ouverts. À lire en premier. |
| `refonte-backlog.md` | **Le découpage** : quinze épiques, de M35 à M49, leur ordre, leurs items, leurs critères de fin. |
| `refonte-decisions-actees.md` | **Le journal daté des décisions**, pour `backlog/ecarts-et-propositions.md`. |
| `ecrans.md` | L'inventaire des 206 planches et le texte des notes du canevas, page par page. |
| `maquettes/` | Une planche par fichier `.dc.html` (HTML et styles en ligne, 390 × 844) et `canvas.json`, l'index. **Elles font foi sur le rendu.** Jamais buildées. |
| `captures-google/` | Les quatre captures de Google retouchées, pour le parcours « Relier une boîte e-mail ». Dans une planche, une image en `/_blob/…` est l'une d'elles, dans l'ordre `google-1.png` à `google-4.png`. |

Le canevas en ligne : https://claude.ai/artifact/CYp1RLfADbeA3U7qpLPc4Q

## La mission

Deux temps, enchaînés. S'arrêter **seulement** dans les cas dits plus bas.

### Temps 1 — Organiser le dépôt

Aucun code. Un commit `docs`, pied `Client: -`.

1. **Lire** `CLAUDE.md`, `conception/00-sources.md`, les invariants de `conception/01-principes.md` §14, `PITFALLS.md`, `backlog/definition-of-done.md`, puis les quatre documents de ce dossier.
2. **Partir d'un arbre propre.** Ce dossier a été déposé non suivi, sans commit, le 17 décembre 2026 ; l'arbre portait alors des modifications en cours (`backlog/epics/M12-transverses.md`). Ne pas les mêler à ce commit : les committer à part ou demander.
3. **Vérifier le premier numéro d'épique libre.** Le backlog suppose M35, relevé au commit `b7fa86b`. S'il est pris, décaler tout le bloc, ici et dans `refonte-backlog.md`. Un identifiant n'est jamais réattribué.
4. **Inscrire les décisions** dans `backlog/ecarts-et-propositions.md`, depuis `refonte-decisions-actees.md`, au format du fichier.
5. **Créer un fichier par épique** dans `backlog/epics/`, depuis `refonte-backlog.md`, au format des épiques existantes : Objectif, Dépendances, Pourquoi, Ce qui ne change pas, tableau des items avec leur état. Chaque épique renvoie à ce dossier, elle ne le recopie pas.
6. **Mettre à jour `backlog/product-backlog.md`** : l'ordre, le chemin critique, l'état réel de M30 à M34, et le sort des épiques que la refonte reprend ou remplace (M33, M26, M13, M18, M19, M23, M27, M28, M32, M10, M24, M11, M21). Le tableau de `refonte-backlog.md` a été écrit sur leurs seuls titres : **lire leur détail avant de trancher**, item par item.
7. **Ouvrir le sprint** : `backlog/sprints/2026-12-refonte.md`, avec son démarrage à froid.
8. **Ajouter le renvoi** vers cette étude dans `CLAUDE.md`, sans rien recopier.
9. **Ne pas toucher à `conception/`** : il décrit l'état actuel, et la refonte n'est pas livrée.
10. **Rendre compte** : ce qui a été créé, les écarts trouvés entre l'étude et le dépôt, les décisions qui restent à obtenir.

### Temps 2 — Construire

- **Livraison en une fois** (décidé le 17 décembre 2026) : une branche longue `refonte`, une seule mise en production, puis la migration des données compte par compte, à la première ouverture, suivie du parcours « Ce qui change ».
- **M49 part sur la branche principale**, sans attendre : elle ne dépend pas de la refonte.
- Ensuite l'ordre de `refonte-backlog.md` : M35, M36, puis le reste selon le chemin critique.
- **Un item, un commit**, conforme à la Definition of Done : typage et lint à zéro, comportement couvert par un test, migration et `conception/02` dans le même commit, composant passé par le registre, pied `Client:`.
- À la livraison d'un comportement, écrire dans `conception/` **l'état nouveau, au présent**, et marquer périmé l'invariant qu'il remplace.
- Pour le rendu, ouvrir la planche citée par l'item (`maquettes/<nom>.dc.html`) : disposition, libellés, états et couleurs y sont exacts. Les chiffres et les noms y sont de démonstration.

### Quand s'arrêter et demander

- Devant un item ou une règle marqués **[ouvert]** : ne jamais deviner. Les sept décisions à obtenir sont listées à la fin de `refonte-backlog.md`.
- Devant un désaccord entre une maquette et les spécifications, ou entre l'étude et le dépôt.
- Avant toute lecture du détail des messages d'un testeur (accord du dirigeant concerné), et avant toute écriture en production.
- À la fin de chaque épique : rendre compte, puis continuer.

### Ce qu'il ne faut pas faire

- Recopier l'étude dans `conception/` avant que le comportement soit livré.
- Réattribuer un numéro d'épique ou d'invariant.
- Écrire un composant à la main sans passer par le registre.
- Builder ou servir `maquettes/`.
- Afficher un chiffre qui n'est pas testé (le Bilan).
