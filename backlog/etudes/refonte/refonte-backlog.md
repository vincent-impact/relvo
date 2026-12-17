# Relvo — Refonte : backlog en épiques

Le travail conçu du 15 au 17 décembre 2026, découpé pour Claude Code. Ce document porte **l'ordre et le découpage**. Les règles de chaque écran sont dans `refonte-specifications.md` (cité « spéc. § »), le rendu dans les maquettes, l'historique dans `refonte-decisions-actees.md`.

## Mode d'emploi

- **Numéros.** Le dernier numéro pris au commit `b7fa86b` (16 décembre 2026) est M34 : les épiques commencent à **M35**. Une autre session modifie le dépôt : **vérifier le premier numéro libre avant d'enregistrer**, et décaler tout le bloc si besoin. Un identifiant n'est jamais réattribué.
- **Format.** Chaque épique devient un fichier `backlog/epics/M<n>-<nom>.md` au format des épiques existantes (Objectif, Dépendances, Pourquoi, Ce qui ne change pas, tableau des items avec leur état). L'ordre va dans `backlog/product-backlog.md`, qui ne redécrit rien.
- **Avant la première épique** : déposer l'étude dans `backlog/etudes/refonte/` (ces documents et `maquettes/`), et inscrire les décisions dans `backlog/ecarts-et-propositions.md`.
- **Chaque item se clôt selon `backlog/definition-of-done.md`** : typage et lint à zéro, comportement couvert par un test, migration et `conception/02` dans le même commit, composant passé par le registre, pied `Client:`.
- **Une planche** se cite par son nom (`V-Jour`) ; elle est dans `maquettes/<nom>.dc.html`.
- **Étiquettes** : [décidé] par le dirigeant, [proposé] par le concepteur, [ouvert] à trancher avant de construire l'item.

## La stratégie de livraison [décidé le 17 décembre 2026]

La refonte change la navigation, le vocabulaire et le modèle en même temps : livrer une page neuve à côté de pages anciennes donnerait une application à deux visages.

**Livraison en une fois** : une branche longue pour la refonte, une seule mise en production, et la migration des données **compte par compte, à la première ouverture**, suivie du parcours « Ce qui change ». Ce qui ne dépend pas de la refonte (M49) part sur la branche principale sans attendre.

## L'ordre

| Épique | Ce qu'elle livre | Dépend de | Débloque |
|---|---|---|---|
| **M49 — Correctifs et dettes** | Les deux correctifs, le tableau du backlog, la console Google | — | peut partir tout de suite |
| **M35 — Le socle de la refonte** | Rendu « Verre », composants communs, dock, logo, vocabulaire | — | tout le reste |
| **M36 — Les activités** | Le modèle Activité › Dossier › Sujet, boîtes et contacts reliés | M35 | M37, M38 à M45 |
| **M37 — La migration des comptes** | Instantané, simulation, passage par compte | M36 | la mise en production |
| **M38 — La tâche et l'accueil** | La ligne et la feuille d'une tâche, l'accueil en trois cases | M35, M36 | M40, M42 |
| **M39 — Sujets, l'espace de travail** | La liste unique, ses filtres, ses gestes | M36, M38 | M40 |
| **M40 — La fiche d'un sujet** | Un texte, trois onglets, ses feuilles | M38, M39 | — |
| **M41 — Conversations** | La liste unique, la recherche, les filtres | M36 | M42 |
| **M42 — La page d'une conversation** | L'en-tête, la tâche dans le fil, la réponse | M38, M41 | — |
| **M43 — L'échange avec Relvo** | Le portail, l'historique tenu côté serveur | M35 | M46 |
| **M44 — Paramètres, Assistant, Contacts** | La page, ses cinq entrées, l'annuaire | M35, M36 | M45 |
| **M45 — Activités, l'espace de construction** | L'arborescence, la fiche, les messageries | M36, M44 | M46 |
| **M46 — Les parcours** | Le moteur, les six parcours, les dessins | M43, M45 | la mise en service |
| **M47 — Le Bilan** | Les mesures, testées, et l'écran | M36, M38 | — |
| **M48 — Entrer dans Relvo** | Connexion, inscription, mot de passe | M35 | — |

```
M49 (à part)
M35 ─→ M36 ─┬─→ M37 ───────────────────────────────→ mise en production
            ├─→ M38 ─┬─→ M39 ─→ M40
            │        ├─→ M42 ←─ M41
            │        └─→ M47
            ├─→ M44 ─→ M45 ─┐
M35 ─→ M43 ─────────────────┴─→ M46 (dont « Ce qui change », après M37)
M35 ─→ M48
```

**M36 est le verrou** : toute page montre la couleur d'une activité.

## Ce que la refonte fait des épiques existantes

À rapprocher par Claude Code, qui lit le détail de chaque épique. Constats au commit `b7fa86b`.

| Épique existante | Rapport avec la refonte |
|---|---|
| M33 — Les tâches et le calendrier (conçue, non construite) | Reprise par **M38** : feuille simplifiée, indicateurs, « À faire » en liste, tâche sans sujet. Le calendrier n'est plus une page. |
| M26 — Des chiffres vrais | Reprise par **M47** : les deux familles restent, les mesures changent. M26.3 (l'Usage) : l'espace passe dans Assistant, le plafond mensuel n'est pas repris. |
| M13 — Onboarding et bêta (dont M13.6 « Relvo dit ce qui a changé ») | Reprise par **M46** : la prise en main devient des parcours ; M13.6 devient le parcours « Ce qui change ». |
| M18 — Disposition générale, M19 — Direction artistique | Remplacées dans leur rendu par **M35** et **M44** (dock, menu, accueil, DA). |
| M23, M27, M28 — Les dossiers, la page Sujets à deux vues | Remplacées par **M36**, **M39**, **M45** : deux niveaux fixes, une seule vue. |
| M32 — La page d'une conversation | Ajustée par **M41** et **M42** : plus de rangs en cases, en-tête et tâche redessinés. |
| M10 — Échange avec Relvo | Étendue par **M43** : portail unique, historique côté serveur. |
| M24 — Dix boîtes par compte | La vérification Google en attente retire l'avertissement du parcours e-mail (**M46.5**). La migration vers le relais n'est pas redessinée. |
| M11 — Connaissances | Sans domicile dans le nouveau modèle : **à trancher** (spéc. §2). |
| M21 — Mini backoffice | Non redessiné ; seule son entrée dans Paramètres est à poser (**M44.2**). |

---

## M49 — Correctifs et dettes

**Objectif** — corriger ce qui gêne aujourd'hui, sans attendre la refonte. **Dépendances** : aucune.

**Pourquoi.** Deux défauts remontés par les clients ont un diagnostic écrit ; le parcours de mise à jour annonce « beaucoup de corrections » : elles doivent être vraies le jour où il s'ouvre.

| # | Item | Fait quand |
|---|---|---|
| M49.1 | **Le résumé du sujet ne se répète plus.** Détail dans « Relvo — Correctifs à mener dans Claude Code », correctif 1 : ne plus recopier le résumé dans `situationWhere`, garde d'affichage, reprise des données par script simulé puis journalisé. | Après une lecture qui ouvre puis rejoint un sujet, `situationWhere` est nul ou différent de `summary` (test d'intégration). |
| M49.2 | **Le bon nom d'expéditeur, et « Répondre à » vise la bonne personne.** Correctif 2 : diagnostic sur le message réel d'abord (accord du dirigeant concerné), puis une seule source pour le nom et l'adresse, `Reply-To` lu chez les deux fournisseurs, séparateurs français de transfert. | Les trois cas (deux noms sur une adresse, `Reply-To`, transfert en français) passent dans `email-ingestion.test.ts`. |
| M49.3 | **Les contacts en double.** Vérifier que le correctif du 16 décembre (`b7fa86b`) couvre les cas remontés ; mesurer ce qui reste, en agrégats. | Aucun doublon créé sur le jeu de test ; le compte de doublons restants est connu. |
| M49.4 | **La recherche améliorée.** Le parcours de mise à jour l'annonce : préciser avec le dirigeant ce qui a été amélioré ou doit l'être (recherche d'un message, d'un contact, d'un sujet par Relvo). [ouvert] | La phrase du parcours décrit un comportement livré et testé. |
| M49.5 | **La lecture améliorée.** Même exigence pour « Je comprends mieux vos messages » : rattacher la phrase à ce qui est livré (M31, M34). | Idem. |
| M49.6 | **Le tableau d'ordre du backlog.** `product-backlog.md` affiche M30 à M33 « à construire » alors que des items sont livrés. | Le tableau dit l'état réel. |
| M49.7 | **La console Google.** Remplacer l'ancien logo (l'éclat à quatre branches) par le logo retenu sur l'écran de consentement ; suivre la vérification de l'application. | L'écran de Google montre le nouveau logo. |

---

## M35 — Le socle de la refonte

**Objectif** — que toute page puisse être construite avec le rendu et les composants de la refonte. **Dépendances** : aucune.

**Pourquoi.** Mot d'ordre : concis. De l'ancien rendu, seul le violet est gardé. Spéc. §1, §3, §8. Planches : toutes ; pour les composants, `V-Tache-Formes`, `R-Dock`, `G-D1`, `G-D1-Accueil`.

**Ce qui ne change pas.** Téléphone en portrait seulement ; PWA ; les deux layouts racine ; le registre de composants avant toute écriture.

| # | Item | Fait quand |
|---|---|---|
| M35.1 | **L'étude au dépôt.** `backlog/etudes/refonte/` reçoit les spécifications, le backlog et les maquettes ; `ecarts-et-propositions.md` reçoit les décisions datées. | L'étude est lisible depuis le dépôt ; `CLAUDE.md` y renvoie. |
| M35.2 | **Les tokens du modèle « Verre ».** Manrope ; violet `#4A3FB5`, encre `#1B1A24`, secondaire `#4D4F60`, rouge `#B3261E` ; fond à trois halos sur `#F4F2FA` ; verre (blanc à 55 %, liseré, flou). `DESIGN.md` et `conception/design-system/` (brief, tokens) réécrits. | Les tokens sont la seule source des couleurs ; le contraste du texte tient 4,5:1. |
| M35.3 | **Les composants communs**, par le registre : carte en verre, feuille du bas, bandeau sombre « Annuler », case carrée, onglets soulignés, bouton principal unique, ligne « Ajouter … », barre de recherche et bouton de filtres, pastille de filtre posé, interrupteur. `02-composants.md` mis à jour. | Chaque composant existe une fois, testé, et sert au moins un écran. |
| M35.4 | **Le dock à cinq places** : Accueil · Sujets · Relvo · Conversations · Paramètres ; icônes fines, libellés entiers à 10,5 px, colonnes en miroir 63 · 78 · 64 · 78 · 63 ; pastille rouge et ondes sur le bouton central ; la dictée au maintien gardée. | Les libellés ne se touchent pas à la taille de texte par défaut ; comportement défini en grands caractères (repli « Conv. », « Params. »). |
| M35.5 | **Le retrait du menu latéral, du burger et de l'onglet Calendrier.** Redirections : `/calendrier` vers l'accueil ; `/canaux`, `/usage`, `/preferences`, `/recherche` vers leurs nouvelles adresses. | Aucune ancienne adresse ne mène à une page vide. |
| M35.6 | **Le logo retenu** partout : dock, en-têtes, parcours, page d'entrée, icônes de l'application (manifeste, écran d'accueil), favicon. | Plus aucun « R » tapé au clavier ni ancien logo dans l'application. |
| M35.7 | **Le vocabulaire.** En cours / Terminé / Corbeille ; Terminer ; Activité, Dossier ; Messageries ; Paramètres ; Assistant ; réponse préparée ; conversation ignorée. Invariants n° 7 et 35 réécrits (anciens marqués périmés, numéros neufs). | Une recherche des anciens mots dans l'interface ne trouve rien. |
| M35.8 | **Le fond à motifs** par onglet (fiche d'un sujet, page d'une conversation). | Le motif suit l'onglet ouvert et s'efface en haut de page. |
| M35.9 | **Les patterns de disposition** réécrits (`03-patterns.md`) : en-tête, liste, feuille, balayage annulable, défilement avec cases réduites. | Le document décrit ce qui est livré, au présent. |

---

## M36 — Les activités

**Objectif** — que tout ce que Relvo range ait une activité, et que boîtes, contacts et instructions s'y rattachent. **Dépendances** : M35.

**Pourquoi.** Les utilisateurs gèrent tous plusieurs entreprises et plusieurs adresses ; ils bricolent aujourd'hui une activité avec un dossier de premier niveau. Spéc. §2, §7. Planches : `A-Couleur`, `A-Arbre`.

**Ce qui ne change pas.** Le rangement déterministe d'un message dans sa conversation ; « ignorer, c'est ne plus importer » ; les règles de conservation ; jusqu'à dix boîtes, un WhatsApp.

| # | Item | Fait quand |
|---|---|---|
| M36.1 | **L'entité Activité** : nom, couleur, métier facultatif, ordre. Un compte en a au moins une. `02-modele-donnees.md` mis à jour. | Créer, renommer, recolorer une activité ; contraintes testées. |
| M36.2 | **Le dossier à un niveau** : il appartient à une activité, porte un nom et une icône, plus de couleur, plus de père. Invariant n° 16 réécrit. | Un dossier dans un dossier est impossible ; « Sans dossier » existe dans chaque activité. |
| M36.3 | **Le sujet porte son activité** ; le dossier est facultatif et appartient à la même activité. | Un sujet sans activité est impossible ; changer de dossier garde la cohérence d'activité. |
| M36.4 | **La tâche porte son activité**, même sans sujet (celle de son sujet, sinon celle choisie ou déduite). | Toute tâche créée par Relvo ou à la main a une activité. |
| M36.5 | **Boîte ↔ activités, à plusieurs** : une boîte e-mail sert une ou plusieurs activités ; WhatsApp aussi. | Les deux sens se lisent du domaine ; une boîte sans activité est signalée. |
| M36.6 | **La règle de rangement à la réception** : une boîte à une activité y range tout ; une boîte partagée laisse Relvo choisir d'après le contenu, parmi ses activités. `04-design-domaine.md` et `05-ia.md` mis à jour. | Banc d'essai : sur une boîte partagée, la part de messages rangés dans la bonne activité est mesurée avant le passage. |
| M36.7 | **Contact ↔ activités** : posées par Relvo d'après la messagerie où le contact écrit, corrigibles. | Un contact vu sur deux boîtes d'activités différentes porte les deux. |
| M36.8 | **Les instructions sur l'activité.** Relvo lit celles de l'activité concernée et celles qui valent partout. Invariant n° 17 réécrit. | Une instruction d'une activité n'influence pas une autre (test du contexte). |
| M36.9 | **Supprimer une activité n'efface rien** : ses dossiers et ses sujets en rejoignent une autre, au choix. [proposé] | Après suppression, aucun sujet orphelin. |
| M36.10 | **Relvo parle et agit en « Activité › Dossier »** : les outils de l'échange listent, créent, déplacent une activité ou un dossier, rangent un sujet. | Chaque opération de l'interface a son outil (invariant n° 25). |
| M36.11 | **Les couleurs suivent l'activité** partout : point d'une tâche, tranche d'un sujet, puce sur une conversation. | Aucune couleur de dossier ne subsiste. |
| M36.12 | **Les dossiers types par métier** : une liste large de métiers (restauration, bâtiment, coach, sport, développeur, business developer…), chacun avec ses dossiers proposés. [ouvert : la liste] | Choisir un métier propose ses dossiers ; « autre » n'en propose pas. |
| M36.13 | **Les connaissances et les instructions de sous-dossier.** [ouvert] Trancher leur domicile avant M37. | La décision est écrite dans `ecarts`. |

---

## M37 — La migration des comptes

**Objectif** — que chaque compte existant arrive dans le nouveau modèle sans rien perdre, rangé au plus près de ce que l'utilisateur avait construit. **Dépendances** : M36.

**Pourquoi.** Une dizaine d'utilisateurs, plusieurs entreprises chacun, des comptes à plus de 600 sujets : ni rangement à la main, ni devinette silencieuse. Spéc. §9.

**Ce qui ne change pas.** Les boîtes restent reliées. Aucun message n'est relu ni effacé. Aucun appel au modèle n'est nécessaire.

| # | Item | Fait quand |
|---|---|---|
| M37.1 | **L'instantané** de l'organisation d'un compte : arbre des dossiers (nom, couleur, père, instructions, connaissances), boîtes, rattachement de chaque sujet et de chaque contact. Gardé, relisible. | L'instantané suffit à rejouer le rangement ; il est pris avant toute écriture. |
| M37.2 | **La règle de rangement**, pure, dans le domaine : dossier principal → activité (couleur gardée) ; sous-dossier → dossier ; niveaux plus profonds remontés ; instructions du dossier principal → activité ; boîte → activité de ses sujets, **partagée** si ses sujets sont dans deux dossiers principaux ; sujet sans dossier → activité de sa boîte ; contact → activité de son dossier par défaut ou de sa boîte. | Tests sur des arbres types : un dossier par magasin avec sous-dossiers ; sept boîtes et sept dossiers ; un seul dossier ; aucun dossier. |
| M37.3 | **La simulation** : `activites:simuler <e-mail>` n'écrit rien et sort, en agrégats, les activités prévues, leurs boîtes, les dossiers, ce qui reste sans destination. `--production` par le rôle en lecture seule. | Les dix rapports sont relus par le dirigeant avant toute exécution. |
| M37.4 | **Les cas sans destination**, tranchés puis codés : dossier principal qui n'est pas une entreprise ; sujet sans dossier venu d'un WhatsApp partagé ; dossier « Général » ; seuil d'une boîte partagée. [ouvert] | Chaque cas a une règle écrite et un test. |
| M37.5 | **Le passage, par compte, à la première ouverture** : un à la fois, une transaction par étape, journalisé, repris en cas d'échec, sans retour ; l'utilisateur ne voit jamais l'état intermédiaire. Sur le modèle de `basculerSiBesoin`. | Un compte migré deux fois donne le même résultat ; un échec laisse le compte utilisable. |
| M37.6 | **Le filet** : le cron du matin migre les comptes qui ne se sont pas ouverts. | Aucun compte ne reste dans l'ancien modèle après le passage. |
| M37.7 | **Le parcours « Ce qui change » s'ouvre** à la première connexion d'un compte migré (construit en M46.9) et reçoit de la migration ses activités et ses boîtes à vérifier. | Le parcours montre les vraies activités du compte. |
| M37.8 | **Le retrait de l'ancien arbre** : colonnes, chemins « Clients › Franchises », glisser d'un dossier dans un autre, vue Dossiers. Après le passage de tous les comptes. | Le dépôt ne connaît plus de dossier à père. |

---

## M38 — La tâche et l'accueil

**Objectif** — que l'accueil dise ce qu'il y a à faire, et que la tâche se lise d'un coup d'œil partout. **Dépendances** : M35, M36. Reprend M33.

**Pourquoi.** Retours clients : trop d'écrans, des boutons trop gros, des options redondantes sur la tâche. Spéc. §4.2, §5. Planches : `V-*`.

| # | Item | Fait quand |
|---|---|---|
| M38.1 | **La ligne d'une tâche** : liseré à la couleur de l'activité ; intitulé avec la date ou l'heure à sa droite ; dessous le sujet en badge (teinte de l'activité, icône du dossier) ou le contact en texte, l'ancienneté, et le lien « Répondre › » ou « Décider › ». Un seul composant pour toutes les pages (invariant n° 31). | `V-Tache-Formes` est reproduite ; la zone de toucher du lien fait 44 px. |
| M38.2 | **Une tâche, une action** : dérivée de son état — ouvrir le message, décider, répondre ; aucune pour une tâche ajoutée à la main. Après le choix dans la conversation, elle devient « Répondre ». | La règle est une fonction pure, testée sur les quatre cas. |
| M38.3 | **La feuille d'une tâche** : activité et dossier, sujet, phrase de Relvo, provenance, un seul bouton ; date et heure sur deux lignes avec leur corbeille ; calendrier et molettes ; supprimer la date retire l'heure. | Les huit planches `V-Tache-Feuille*` sont couvertes. |
| M38.4 | **« Nouvelle tâche » propose l'activité** : dernière utilisée pré-choisie, celle du sujet si l'on en choisit un, rangée masquée avec une seule activité. | Les trois règles sont testées. |
| M38.5 | **L'accueil en trois cases** : Aujourd'hui · À faire · En retard, une liste à la fois ; « Bonjour Prénom » ; « Ajouter une tâche » en première ligne. Invariant n° 34 réécrit. | Les compteurs et les listes viennent des mêmes fonctions. |
| M38.6 | **Le calendrier sous « Aujourd'hui »** : semaine à faire glisser, ou mois ; en mois, les tâches du jour choisi ; au défilement, le mois se replie en semaine. Invariants n° 14 et 15 réécrits. | `V-Jour-Mois*` couvertes ; la page Calendrier n'existe plus. |
| M38.7 | **« À faire » et « En retard »** : tâches sans date, les plus récentes d'abord ; date dépassée en rouge. | Une tâche sans date est visible quelque part (le défaut que M33 relevait). |
| M38.8 | **Le défilement** : le bonjour sort, les cases se réduisent en pastilles collées, le dock reste. | `V-Jour-Charge-Defile`, `V-AFaire-Beaucoup`. |
| M38.9 | **Glisser une tâche** sur un jour ; depuis « À faire », la semaine apparaît le temps du geste ; bandeau « Annuler ». | `V-Glisser*`. |
| M38.10 | **La progression de la semaine** sous les cases ; elle ouvre le Bilan (M47). Masquée sans boîte reliée. | Le chiffre est celui du Bilan. |
| M38.11 | **La première ouverture** : cases à zéro, une carte « Reliez votre première boîte » qui lance les parcours. | `V-Premiere`, `B-Plus-Tard`. |
| M38.12 | **Le brief du matin et l'échange connaissent la nouvelle tâche** (activité, action unique, tâche sans sujet). | La notification et les outils de l'échange disent la même chose que l'écran. |

---

## M39 — Sujets, l'espace de travail

**Objectif** — une seule liste où l'on traite tout, filtrée vite. **Dépendances** : M36, M38.

**Pourquoi.** La vue Dossiers fait doublon avec les Activités, et trois niveaux retirent à la page sa capacité opérationnelle. Spéc. §4.3. Planches : `S-*`, `W-*`.

| # | Item | Fait quand |
|---|---|---|
| M39.1 | **Une seule vue, la liste** ; la vue Dossiers et l'interrupteur disparaissent. | `/fil?vue=` n'existe plus. |
| M39.2 | **Les pastilles d'activité** en tête ; la liste et les compteurs suivent ; masquées avec une seule activité. | `W-Liste-Activite`, `W-Seule`. |
| M39.3 | **Trois cases En cours · Terminés · Corbeille**, des totaux. | Les compteurs suivent l'activité et les filtres. |
| M39.4 | **La ligne d'un sujet** : tranche à la couleur de l'activité avec l'icône du dossier ; états à droite (Urgent, Nouveau, En attente, À terminer ?) ; barre des tâches et date d'ouverture ; plus de compteur de messages. | `S-Formes`. |
| M39.5 | **La recherche « Contact, sujet ou dossier »** et les **filtres** (contact, dossier, état) ; le filtre Dossier seulement quand une activité est choisie ; un dossier trouvé vient avec son activité. | `W-Filtres*`, `W-Recherche*`, `W-Contact`, `W-Dossier`. |
| M39.6 | **Les gestes sur En cours** : à droite terminer, à gauche corbeille, annulables ; confirmation s'il reste des tâches, qui dit combien. | `S-Geste-*`. |
| M39.7 | **Terminés** : remettre en cours ; supprimer pour de bon, toujours confirmé. | `S-Termines*`. |
| M39.8 | **La corbeille à trente jours** : la ligne dit les jours restants ; l'effacement suit les règles de conservation (`04` §11, `domain/nettoyage.ts`). | La simulation du nettoyage et l'écran disent la même chose. |
| M39.9 | **Créer un sujet** : intitulé, activité, puis dossier de cette activité, interlocuteur, urgence. | `S-Creer-Sujet*`. |
| M39.10 | **Les états vides** : aucun sujet, aucun terminé, corbeille vide. | `S-Liste-Vide`, `S-Termines-Vide`, `S-Corbeille-Vide`. |

---

## M40 — La fiche d'un sujet

**Objectif** — une fiche qui dit l'essentiel en une phrase, puis les tâches. **Dépendances** : M38, M39.

**Pourquoi.** Trois blocs de texte se répétaient ; l'onglet Journal n'informait pas. Spéc. §4.4. Planches : `F-*`.

| # | Item | Fait quand |
|---|---|---|
| M40.1 | **L'en-tête** : dossier (un appui le change), intitulé, interlocuteurs et leurs boîtes, Urgent et l'état. | `F-Taches`. |
| M40.2 | **Un seul texte de Relvo**, à la place de Résumé, Où on en est, Prochaine étape ; le crayon le remplace par le texte de l'utilisateur. La lecture n'écrit plus qu'un champ. | Aucune répétition possible ; `F-Texte`. |
| M40.3 | **Trois onglets soulignés** : Tâches · Conversations · Documents ; l'onglet Journal est retiré. | `F-Conversations`, `F-Documents`, `F-Documents-Vide`. |
| M40.4 | **Relvo propose** : terminer quand tout est fait ; un sujet proche, à fusionner ou à écarter. | `F-A-Terminer`, `F-Proche`. |
| M40.5 | **Les états de fin** : terminé, à la corbeille ; la fiche le dit et permet de remettre en cours. | `F-Termine`, `F-Corbeille`. |
| M40.6 | **Le menu** : Renommer, Fusionner, Terminer le sujet, Mettre à la corbeille. | `F-Menu`. |
| M40.7 | **Ranger** : la même liste que dans l'invite de création, limitée à l'activité du sujet ; changer d'activité reste possible. | `F-Ranger`. |
| M40.8 | **Retirer une conversation du sujet** d'un balayage ; rien n'est effacé ; annulable. | `F-Conversation-Retirer`, `F-Conversation-Retiree`. |
| M40.9 | **La fiche défilée** : l'en-tête se réduit, les onglets restent. | `F-Defile`. |

---

## M41 — Conversations

**Objectif** — une seule liste, et chacun filtre à sa manière. **Dépendances** : M36.

**Pourquoi.** Les cases À traiter · À classer · Ignorées imposaient un classement ; la boîte concernée ne se voyait nulle part. Spéc. §4.5. Planches : `C-*`.

| # | Item | Fait quand |
|---|---|---|
| M41.1 | **Une seule liste** : toutes les conversations sauf les ignorées ; les cases disparaissent. | `C-Liste`, `C-Defile`. |
| M41.2 | **La ligne** : à qui l'on parle, **par quelle boîte**, le dernier message ; la tâche qui attend ; les sujets nourris en puces à la couleur de l'activité. | `C-Formes`. |
| M41.3 | **La recherche de la page**, par contact, sujet ou dossier ; elle propose ce qu'elle reconnaît. | `C-Recherche`, `C-Recherche-Dossier`. |
| M41.4 | **Les filtres** : Afficher (Tout, À traiter, Ignorées), **Boîte**, Nature, Sujet ; posés, ils s'affichent sous la recherche. | `C-Filtres`, `C-Filtre-Actif`, `C-A-Traiter`, `C-Ignorees`. |
| M41.5 | **Le filtre par boîte** : par adresse reliée, plus seulement par canal. | Une conversation se retrouve par l'adresse où elle est arrivée. |
| M41.6 | **Les gestes** : ignorer (confirmation si un sujet s'en nourrit), classer, réactiver une ignorée ; annulables. | `C-Geste-*`. |
| M41.7 | **Les états vides** : aucun résultat, rien à traiter. | `C-Vide`, `C-Vide-Filtre`. |

---

## M42 — La page d'une conversation

**Objectif** — lire, décider et répondre au même endroit. **Dépendances** : M38, M41. Ajuste M32.

**Pourquoi.** La décision se prend dans la conversation, plus dans la tâche. Spéc. §4.6. Planches : `P-*`.

| # | Item | Fait quand |
|---|---|---|
| M42.1 | **L'en-tête** : à qui l'on parle, « Reçu sur … », la nature, un mot de Relvo ; le rang disparaît ; pas de dock. | `P-Fil`. |
| M42.2 | **Trois onglets soulignés, centrés** : Fil · Tâches · Sujets. | `P-Taches`, `P-Sujets`. |
| M42.3 | **La tâche dans le fil, un seul composant, toujours violet** : intitulé, décision à prendre et ses choix, « Rédiger la réponse ». | `P-Decision`, `P-Decidee`. |
| M42.4 | **La réponse préparée** arrive dans la zone de réponse (invariant n° 9). | `P-Brouillon`. |
| M42.5 | **La zone de réponse d'un e-mail** : « De … · À … » toujours ; à plusieurs, « Répondre à tous » ou un seul destinataire, l'adresse sous le nom. | `P-Plusieurs` ; rejoint M49.2. |
| M42.6 | **Un groupe WhatsApp.** | `P-WhatsApp`. |
| M42.7 | **L'onglet Sujets** : « Ajouter à un sujet » fait cocher les messages ; un balayage délie ; annulable. | `P-Choisir`, `P-Delier`. |
| M42.8 | **La conversation ignorée** : pas de zone de réponse, qui l'a ignorée et pourquoi, « Réactiver ». | `P-Ignoree`. |
| M42.9 | **Le menu** de la page. | `P-Menu`. |

---

## M43 — L'échange avec Relvo

**Objectif** — un seul portail pour parler à Relvo, et la trace de tout ce qui s'y est dit. **Dépendances** : M35. Étend M10.

**Pourquoi.** Deux onglets séparaient ce que Relvo demande de ce qu'on lui demande ; les échanges terminés ne se relisaient nulle part. Spéc. §4.7. Planches : `R-*`.

| # | Item | Fait quand |
|---|---|---|
| M43.1 | **Le portail unique, sans onglets** : « Relvo vous demande » en tête, une ligne par échange qui attend, une ligne vivante pour ce qu'il fait ; repliées en une seule dès qu'on lui parle, jamais dans le fil. | `R-Nouveau`, `R-Calme`, `R-Fil`. |
| M43.2 | **Un échange de Relvo, à part et nommé** : sa question en formulaire, son terme. | `R-Echange`, `R-Echange-Fin`, `R-Lecture`. |
| M43.3 | **L'historique tenu côté serveur** : tout échange, avec ce qu'il a produit. Invariant n° 23 réécrit. | Un échange d'un autre appareil se retrouve ; ses résultats sont enregistrés. |
| M43.4 | **Relire un échange** : ses résultats d'abord. | `R-Historique`, `R-Relu`, `R-Relu-Lecture`. |
| M43.5 | **Relvo agit** : ce qu'il a fait, à voir ou à annuler ; il retrouve un message. | `R-Action`, `R-Messages`. |
| M43.6 | **Le bouton du dock** : pastille rouge (échanges qui attendent), ondes (travail en cours), cumulables ; le prochain parcours à faire ne compte pas dans la pastille. | `R-Dock`. |
| M43.7 | **Les instructions qui valent partout**, sur cette page. | `R-Instructions`. |
| M43.8 | **La dictée** : toute la page écoute (existant, à reporter dans le nouveau rendu). | `R-Ecoute`. |

---

## M44 — Paramètres, Assistant, Contacts

**Objectif** — une page de réglages courte, et un annuaire qui rappelle l'activité. **Dépendances** : M35, M36.

**Pourquoi.** Le menu « Plus » portait mal son nom ; Canaux, Usage et Rechercher n'ont plus de raison d'être des pages. Spéc. §4.8, §4.9. Planches : `M-Menu*`, `M-Assistant*`, `M-Profil`, `M-Contact*`.

| # | Item | Fait quand |
|---|---|---|
| M44.1 | **Paramètres, une page du dock** : la carte du compte, cinq entrées (Activités, Contacts, Bilan, Parcours, Assistant), « Se déconnecter ». Une entrée dit quand elle demande l'attention. | `M-Menu`, `M-Menu-Alerte`. |
| M44.2 | **L'entrée du Backoffice** pour les administrateurs. [ouvert : son emplacement] | Un administrateur atteint `/admin` depuis Paramètres. |
| M44.3 | **Assistant** : l'assistant, les notifications de ce téléphone, l'espace en pourcentage ; cas limites (coupé, iPhone sans l'application, espace plein). | `M-Assistant`, `M-Assistant-Limites`. |
| M44.4 | **Profil** : prénom, nom, e-mail, mot de passe. | `M-Profil`, `E-Changer`. |
| M44.5 | **L'annuaire** : recherche « Nom ou entreprise », onglets Contacts · Groupes, « Ajouter un contact », par lettre, points d'activité. | `M-Contacts`, `M-Contacts-Recherche`, `M-Contacts-Vide`. |
| M44.6 | **Les groupes WhatsApp** : un groupe s'ouvre sur sa conversation ; un groupe ignoré le dit. | `M-Contacts-Groupes`. |
| M44.7 | **La fiche d'un contact** : nom, entreprise, rôle, puce d'activité, mot de Relvo, sa conversation, ses coordonnées, ses sujets en cours, une note. [ouvert : l'invariant « purement informative »] | `M-Contact`. |
| M44.8 | **Modifier, créer, supprimer un contact** ; ses activités. | `M-Contact-Modifier`, `M-Contact-Nouveau`. |
| M44.9 | **Le retrait** de Canaux, Usage, Rechercher, Préférences comme pages ; le plafond mensuel de l'Usage n'est pas repris. | Leurs adresses redirigent (M35.5). |

---

## M45 — Activités, l'espace de construction

**Objectif** — construire et relier : activités, dossiers, messageries, instructions. **Dépendances** : M36, M44.

**Pourquoi.** Sujets est l'espace de travail ; il faut un espace à part pour structurer. Spéc. §4.11. Planches : `A-*`.

| # | Item | Fait quand |
|---|---|---|
| M45.1 | **L'arborescence activités › dossiers**, sans cases ; toucher un dossier ouvre Sujets filtré ; tout replier. | `A-Arbre`, `A-Arbre-Plie`. |
| M45.2 | **Une activité sans messagerie** : « À relier », sans blocage. | `A-Arbre-Relier`, `A-Fiche-Relier`. |
| M45.3 | **La fiche d'une activité**, trois onglets : Messageries · Dossiers · Instructions. | `A-Fiche-Messageries`, `A-Fiche-Dossiers`, `A-Fiche-Instructions`. |
| M45.4 | **Une boîte** : son état, « Elle sert à » et ses interrupteurs par activité, « Retirer cette boîte » (efface ses messages, ne se défait pas). Une boîte partagée le dit dans la liste. | `A-Boite`, `A-Boite-Changer`, `A-Boite-Retirer`. |
| M45.5 | **Une boîte à reconnecter** : le dit dans la liste et dans Paramètres ; « Reconnecter avec Google ». | `A-Boite-Alerte`, `A-Boite-Reconnecter`. |
| M45.6 | **WhatsApp** : un interrupteur par activité. | `A-WhatsApp`. |
| M45.7 | **Créer un dossier** (son activité, son icône), **le changer d'activité** par une feuille ou en le glissant. | `A-Creer-Dossier`, `A-Deplacer`, `A-Glisser`. |
| M45.8 | **Supprimer une activité** : rien n'est effacé (M36.9). | `A-Supprimer`. |
| M45.9 | **« Ajouter une activité »** lance le parcours de création (M46.4). | Pas de feuille de création. |
| M45.10 | **La migration d'une boîte vers le relais Google** (« Relier avec Google ») : à dessiner avant d'être construite. [ouvert] | — |

---

## M46 — Les parcours

**Objectif** — que Relvo explique, demande et annonce par des parcours. **Dépendances** : M43, M45 ; M46.9 après M37. Reprend M13.

**Pourquoi.** Les utilisateurs sont peu familiers des SaaS ; les deux pas de Google où l'on se perd doivent être montrés ; toute mise à jour doit s'annoncer. Spéc. §6. Planches : `B-*`.

| # | Item | Fait quand |
|---|---|---|
| M46.1 | **Le moteur d'un parcours** : plein écran, sans dock, une idée par écran, une action en bas, la barre d'avancement, quitter et reprendre ; le dernier écran propose le suivant. État par compte : à faire, fait. `05` §11.11 réécrit. | Un parcours quitté reprend où il en était. |
| M46.2 | **Où les retrouver** : Paramètres › Parcours (faits, à faire, « Rejouer ») ; chez Relvo, une ligne pour le prochain ; dans un échange, Relvo propose le parcours. | `B-Retrouver-Plus`, `B-Retrouver-Relvo`, `B-Retrouver-Echange`. |
| M46.3 | **Découvrir Relvo**, six écrans, illustrations à main levée (SVG repris des planches). Remplace les six diapositives de `/bienvenue`. | `B-Decouvrir-1` à `-6`. |
| M46.4 | **Créer une activité** : nom, couleur avec aperçu, métier, messagerie notée sans la relier, dossiers modifiables (ajouter, retirer, changer l'icône), fin à deux choix ; se rejoue pour chaque activité. Remplace le script de prise en main. | `B-Activite-*` (dix planches). |
| M46.5 | **Relier une boîte e-mail** : ce que Relvo fera ; les quatre captures de Google avec le geste désigné ; l'écran « Il manque une case » ; les activités servies ; la lecture, qui continue Relvo fermé. | `B-Email-*` ; au retour de Google sans les deux autorisations, l'écran d'échec s'affiche. |
| M46.6 | **La fin d'une lecture** s'annonce comme un échange : ce qu'il y a à faire, ou rien. | `B-Email-Fin`, `B-Email-Vide`. |
| M46.7 | **Relier WhatsApp par un code à saisir** (code d'association par numéro chez l'agrégateur) ; trois captures de WhatsApp à faire. | `B-WhatsApp-*`. |
| M46.8 | **Installer Relvo** : iPhone, trois gestes dans Safari ; Android, un écran ; les notifications se demandent à la fin. | `B-Installer-*`. |
| M46.9 | **« Ce qui change »**, huit étapes, à la première connexion d'un compte migré ; ses activités et ses boîtes partagées viennent de M37. | `B-Change-*` ; s'ouvre une seule fois, se rejoue depuis Paramètres. |
| M46.10 | **Toute mise à jour est un parcours** : de quoi en écrire un nouveau sans toucher au moteur, et le proposer une fois à chaque compte. | Un parcours de mise à jour factice passe le test. |
| M46.11 | **Les parcours restent proposés** tant qu'ils ne sont pas tous joués ; la chaîne Découvrir › Créer une activité › Relier › Installer. | `B-Plus-Tard`, `B-Accueil-Lecture`. |
| M46.12 | **Les captures à refaire ou à vérifier** : si Google masque le lien derrière « Paramètres avancés » ; l'adresse floutée ; les captures WhatsApp. [ouvert] | Chaque capture montre l'écran réel du jour. |

---

## M47 — Le Bilan

**Objectif** — donner envie d'avancer, avec des chiffres vrais. **Dépendances** : M36, M38. Reprend M26.

**Pourquoi.** Le Bilan a été retiré de l'application tant qu'il n'est pas relié au journal : « un chiffre vrai est un chiffre testé ». Spéc. §4.10. Planches : `M-Bilan*`, `V-Bilan`.

**Ce qui ne change pas.** Deux familles de chiffres, jamais mêlées ; jamais de « temps gagné » ; le Bilan et le backoffice lisent les mêmes fonctions.

| # | Item | Fait quand |
|---|---|---|
| M47.1 | **Trancher les définitions** [ouvert] : « à faire jusqu'à maintenant » (tâches sans date comprises ?), la moyenne (celle de l'utilisateur), la fenêtre de la performance (sept jours), l'étoile d'une semaine, les seuils des quatre verdicts, « message qui ne demandait rien ». | Chaque mesure a une définition écrite dans `04`. |
| M47.2 | **L'efficacité** : part des tâches à faire jusqu'à maintenant qui sont faites ; les tâches datées dans le futur ne comptent pas. | À jour avec des tâches demain : 100 % (test). |
| M47.3 | **La performance** : le rythme récent face à la moyenne propre de l'utilisateur. | Testée sur un journal construit. |
| M47.4 | **L'élan** : tâches résolues par semaine sur six semaines, la moyenne, l'étoile. | Idem. |
| M47.5 | **La pression et la réponse**, tâches puis sujets, par jour sur quatorze jours ; le solde ; le verdict. | Les quatre verdicts sont atteints par quatre jeux de test. |
| M47.6 | **Ce que Relvo a fait** : messages lus, ceux qui ne demandaient rien, réponses préparées ; ce mois, ou tout. | Chiffres lus du journal, testés. |
| M47.7 | **L'écran** : deux indicateurs, l'élan, le panneau Tâches / Sujets à faire glisser, la zone de Relvo. | Les sept planches ; états courant, à jour, dépassé. |
| M47.8 | **Les accès** : Paramètres › Bilan, et la progression de la semaine sur l'accueil. | Les deux ouvrent le même écran. |
| M47.9 | **Le compte neuf** : que montre le Bilan sans historique ? [ouvert, non dessiné] | Un état vide existe. |

---

## M48 — Entrer dans Relvo

**Objectif** — des écrans d'entrée au rendu de la refonte, sans changer le tunnel. **Dépendances** : M35.

**Pourquoi.** C'est la première chose que l'on voit. Spéc. §4.1. Planches : `E-*`.

**Ce qui ne change pas.** L'inscription est libre, l'accès s'ouvre quand un administrateur valide ; les libellés et messages d'erreur du code.

| # | Item | Fait quand |
|---|---|---|
| M48.1 | **Connexion** et son erreur ; Google d'abord, bouton à la forme officielle. | `E-Connexion`, `E-Connexion-Erreur`. |
| M48.2 | **Inscription**, adresse déjà prise, demande notée, connexion avant l'ouverture de l'accès. | `E-Inscription`, `E-Inscription-Existe`, `E-Attente`, `E-Connexion-Attente`. |
| M48.3 | **Mot de passe oublié** : e-mail, lien parti, nouveau mot de passe, changé, lien expiré. | `E-Oublie`, `E-Envoye`, `E-Nouveau`, `E-Change`, `E-Invalide`. |
| M48.4 | **Changer son mot de passe** depuis le Profil. | `E-Changer`. |
| M48.5 | **« E-mail vérifié »** : à dessiner dans le même rendu. [non dessiné] | — |

---

## Ce qu'aucune épique ne porte encore

À enregistrer quand le dirigeant le décide.

- Le **Backoffice** dans le rendu de la refonte.
- Les **animations** : le bouton Relvo qui travaille, les transitions de page, une animation à la place d'un dessin de parcours.
- La **carte de première ouverture** de l'accueil, à main levée.
- Un **parcours de découverte** rejouable après la mise à jour (proposé en fin de « Ce qui change »).
- La **tablette**, l'ordinateur, le paysage.
- L'**application mobile** native, évoquée comme perspective.

## Les sept décisions à obtenir du dirigeant, dans l'ordre où elles bloquent

1. Les connaissances et les instructions des sous-dossiers (M36.13, avant M37).
2. Les cas de migration sans destination (M37.4).
3. La liste des métiers et la palette des couleurs d'activité (M36.12).
4. Les définitions du Bilan (M47.1).
5. La fiche d'un contact et l'invariant (M44.7).
6. Ce que recouvrent « recherche améliorée » et « messages mieux compris » (M49.4, M49.5).
7. Les captures : lien masqué chez Google, adresse floutée, WhatsApp (M46.12).
