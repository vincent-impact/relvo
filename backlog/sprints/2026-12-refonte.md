# Chantier « La refonte » — M35 à M49, 17 décembre 2026

## Démarrage à froid — à lire en premier

> ▶ **En production depuis le 2026-12-23.** La refonte est fusionnée dans la branche principale
> et déployée ; ses seize migrations sont appliquées. **Les comptes se passent aux activités un
> par un** (`activites:simuler` puis `activites:migrer`, avec la carte de chaque compte, hors du
> dépôt) : `activites:a-passer --production` dit ceux qui restent — tant qu'un compte attend, il
> lit « Vos activités arrivent ». Les correctifs se font sur la branche principale, poussés sur
> décision du dirigeant. Les deux dernières entrées du journal disent le détail.
>
> ▶ **Ce qui a été construit** (2026-12-17 → 2026-12-22, sur la branche `refonte`) : M35 (le rendu
> Verre, le fond à motifs, les patterns, « réponse préparée », la page Paramètres — ses neuf
> items sont faits, les trois derniers fermés le 2026-12-21 une fois les écrans construits),
> puis **M36, le modèle des
> activités, construit et testé sans écran** : l'activité (M36.1), le dossier à un niveau
> (M36.2), le sujet et la tâche qui portent leur activité (M36.3, M36.4), le lien boîte ↔
> activités (M36.5), la règle de rangement à la réception (M36.6), contact ↔ activités
> (M36.7), les instructions sur l'activité (M36.8), la suppression qui n'efface rien (M36.9),
> les couleurs qui suivent l'activité (M36.11), le domicile des connaissances (M36.13).
> **L'échange parle et agit en « Activité › Dossier »** (M36.10), essayé contre le modèle sur
> le jeu de démonstration local, que la migration a fait passer. **Reste dans M36** : les
> dossiers types par métier (M36.12), ouverts, qui ne bloquent que M46.4. **M37, la migration des comptes, a ses outils** :
> l'instantané (M37.1), la règle et ses ajustements (M37.2, M37.4), la simulation (M37.3), le
> passage (M37.5), le relevé de ce qui reste à passer (M37.6), et le dossier d'analyse d'où se
> propose la carte de chaque compte (M37.9) — **un compte s'analyse, reçoit sa carte, puis se
> passe**. **Chaque compte qui porte des sujets a sa carte, simulée sur la production en
> lecture seule** (2026-12-22) — elles sont hors du dépôt, une par compte ; **aucun compte
> n'est passé** : le passage attend les migrations de la refonte, et chaque carte se resimule
> juste avant d'être jouée, sur décision du dirigeant. **D'ici là, un compte qui attend son
> passage ne crée pas d'activité** (2026-12-22) : il porte une marque, que seul le passage
> lève, et la page Activités lui dit qu'elles arrivent. M37.7 est construit avec M46.9 ; **le retrait de l'ancien arbre se fait en
> deux temps** (tranché le 2026-12-21) : ses écrans et ses gestes sont partis (M37.8), ses
> colonnes et le code du passage partiront dans une migration à part, après le passage de tous
> (M37.10). **M38, la tâche et l'accueil, est
> construite** : la ligne d'une tâche (M38.1), son action unique (M38.2), sa feuille (M38.3),
> « Nouvelle tâche » qui propose l'activité (M38.4), l'accueil en trois cases (M38.5), son
> calendrier (M38.6), « À faire » et « En retard » (M38.7), le défilement (M38.8), le glisser
> d'une tâche (M38.9), le brief du matin et l'échange (M38.12), la première ouverture (M38.11,
> avec M46.11), la progression de la semaine (M38.10, avec M47.8) ; ses choix sont validés par
> le dirigeant. **M39, Sujets, l'espace de travail, est construite** : une seule vue (M39.1), les
> pastilles d'activité (M39.2), les trois cases (M39.3), la ligne d'un sujet (M39.4), la
> recherche et les filtres (M39.5), les gestes sur « En cours » (M39.6), les terminés (M39.7),
> la corbeille à trente jours (M39.8), « Nouveau sujet » (M39.9), les états vides (M39.10) ;
> ses choix sont validés par le dirigeant (`ecarts`). **M40, la fiche d'un sujet, est
> construite** (M40.1 à M40.9), ses choix validés par le dirigeant (`ecarts`). **M41,
> Conversations, est construite** : la ligne (M41.2), le filtre par boîte (M41.5), la feuille
> des filtres (M41.4), la recherche (M41.3), la liste unique (M41.1), les gestes (M41.6), les
> états vides (M41.7) ; ses choix sont validés par le dirigeant (`ecarts`). **M42, la page
> d'une conversation, est construite** (M42.1 à M42.9), ses choix validés par le dirigeant (`ecarts`). **M43, l'échange avec
> Relvo, est construite** (M43.1 à M43.8) : le portail, les échanges de Relvo, l'historique tenu
> côté serveur, ce que Relvo fait et retrouve, la pastille du dock, les instructions qui valent
> partout, la dictée ; ses choix sont validés par le dirigeant (`ecarts`). **M44, Paramètres,
> Assistant et Contacts, est construite** : la page Paramètres, ses comptes et son alerte
> (M44.1), la page Assistant (M44.3), le Profil et son mot de passe (M44.4), l'annuaire (M44.5)
> et ses groupes (M44.6), la fiche d'un contact (M44.7), sa modification et sa création
> (M44.8), le retrait de Rechercher puis de Canaux (M44.9). La ligne Parcours est venue avec
> M46.2, la ligne Bilan avec M47.8.
> Ses choix sont validés par le dirigeant (`ecarts`). **M45, Activités, l'espace de
> construction, est construite** : l'arborescence (M45.1), « À relier » (M45.2), la fiche d'une
> activité et ses trois onglets (M45.3), la feuille d'une boîte (M45.4), la boîte à reconnecter
> (M45.5), WhatsApp et son interrupteur par activité (M45.6), créer un dossier et le changer
> d'activité (M45.7), le menu d'une activité et sa suppression qui n'efface rien (M45.8) ; la
> page Canaux est retirée, Paramètres porte la ligne Activités ; « Ajouter une activité » lance
> son parcours (M45.9, M46.4). M45.10, dessiné puis tranché le 2026-12-22, est construit : une boîte que l'agrégateur lit encore se relie à nouveau par le parcours. Ses choix sont validés par
> le dirigeant (`ecarts`). Deux gestes que les planches ne dessinent pas, tranchés le
> 2026-12-21, sont construits et validés : le menu d'un dossier (M45.11) et « Modifier
> l'activité » (M45.12) ; la migration d'une boîte reste sans réponse. **M46, les parcours, est construite** : le
> moteur (M46.1), où les retrouver (M46.2), « Découvrir Relvo » (M46.3), « Créer une activité »
> (M46.4), « Relier une boîte e-mail » (M46.5), la fin d'une lecture (M46.6), « Relier
> WhatsApp » par un code (M46.7), « Installer Relvo » et les notifications (M46.8), « Ce qui
> change », qui s'ouvre au passage du compte (M46.9), la mise à jour factice (M46.10), la
> chaîne et l'accueil sans messagerie (M46.11). Reste M46.12, **[ouvert]** : les captures à
> refaire. Ses choix sont validés par le dirigeant (`ecarts`). **M47, le Bilan, est
> construite** (M47.1 à M47.9) : ses définitions tranchées (`04` §15), le relevé quotidien que
> le nettoyage n'efface pas, les cinq mesures testées sur un journal construit, l'écran, ses
> deux accès — Paramètres › Bilan et « Cette semaine » sur l'accueil —, le compte neuf. Ses
> choix sont validés par le dirigeant (`ecarts`). Sa
> migration (`daily_tallies` et deux triggers) reprend l'existant à la livraison. **M48, entrer dans Relvo, est
> construite** (M48.1 à M48.5) : le tunnel au rendu de l'application, sans ciel ni carte — la
> connexion, l'inscription et la demande notée, le mot de passe oublié, « E-mail vérifié » ; ses
> mots sont ceux des planches, ses règles n'ont pas bougé. Ses choix sont validés par le
> dirigeant (`ecarts`) ; un reste à confirmer hors du dépôt : la police du bouton Google, à la
> vérification de l'application par Google. Le journal ci-dessous dit chaque item.
>
> ▶ **L'étude** est dans [`etudes/refonte/`](../etudes/refonte/README.md), ses décisions dans
> `ecarts` (« La refonte : activités, parcours, nouveau rendu » et les entrées qui la suivent),
> ses quinze épiques dans `epics/M35-…` à `epics/M49-…`, leur ordre dans `product-backlog.md`.
> `conception/` reçoit la refonte à la livraison de chaque comportement, sur la branche : les
> deux mondes — l'ancien arbre des dossiers et les activités — y vivent côte à côte jusqu'au
> retrait du premier : l'arbre n'a plus d'écran (M37.8), il reste dans le domaine jusqu'au
> passage de tous les comptes (M37.10).
>
> ▶ **L'ordre.** M49 d'abord, **sur la branche principale** : elle ne dépend pas de la refonte.
> Puis une branche longue, **`refonte`**, ouverte à partir de M35 : M35 → M36 (le verrou) → le
> reste selon le chemin critique de `product-backlog.md`. **Une seule mise en production**, à la
> fin ; chaque compte est alors passé aux activités, un à un, par script et après sa simulation
> (M37), et voit le parcours « Ce qui change » (M46.9).
>
> ▶ **Un item, un commit**, conforme à la Definition of Done : typage et lint à zéro, le
> comportement couvert par un test, la migration et `conception/02` dans le même commit, tout
> composant passé par le registre. **Aucun pied `Client:`** — l'étude le demande, le dépôt l'a
> retiré le 2026-12-15, et le dirigeant a confirmé le 2026-12-17. À la livraison d'un
> comportement, `conception/` dit l'état nouveau, au présent, et l'invariant remplacé est marqué
> périmé sous son numéro.
>
> ▶ **Pour le rendu, la planche fait foi** : `etudes/refonte/maquettes/<nom>.dc.html`, ouverte
> avant d'écrire l'écran. Ses chiffres et ses noms sont de démonstration. `maquettes/` ne se
> builde ni ne se sert.
>
> ▶ **La suite** (2026-12-21). La construction sur la branche est finie. **La refonte part
> directement en production** : la préproduction (M50) est enregistrée et **reportée**, les
> corrections se feront à la volée. On reprend par **l'analyse des comptes réels** (M37.9).
> **Elle lit la production telle qu'elle est** (2026-12-22) : l'analyse, la simulation et le
> relevé des comptes demandent à la base si elle a déjà les activités. La première carte — le
> compte du dirigeant — est sortie, et **il l'a refusée : elle sortait de la règle**. ⚠️ **Une
> carte se construit par jugement** (`ecarts`, 2026-12-22) : une activité est une entreprise,
> nommée par l'adresse des boîtes et par ceux qui écrivent, jamais par un dossier de l'ancien
> arbre ; elle propose les dossiers de chaque activité et place chaque sujet. **Elle
> s'applique** : les ajustements d'un compte créent des dossiers et placent sujets et tâches,
> le passage les suit. **Un doute se tranche, il ne se pose pas au dirigeant** (`04`) : il ne
> peut pas décider pour le compte d'un autre. La carte du dirigeant est écrite et simulée.
> Les cartes des testeurs demandent son accord, compte par compte ; dossiers d'analyse et
> cartes s'écrivent hors du dépôt.
> ⚠️ **Jamais vu à l'écran : un compte pas encore passé aux
> activités** — ce sera l'état de tous les comptes entre le déploiement et leur passage.
>
> ▶ **S'arrêter et demander au dirigeant** — c'est sa consigne, elle prime sur l'autonomie
> habituelle :
>
> - devant tout item ou toute règle marqués **[ouvert]** : ne jamais deviner ;
> - devant un désaccord entre une planche et les spécifications, ou entre l'étude et le dépôt ;
> - avant de lire le détail des messages d'un testeur, et avant toute écriture en production ;
> - **à la fin de chaque épique**, pour rendre compte.
>
> ⚠️ **Ne pas pousser la branche `refonte` sans avoir vérifié l'isolation des migrations**
> (`PITFALLS.md` #24) : le build d'une preview exécute les migrations, et sans isolation par
> branche elles s'appliquent à la production. Pousser la branche principale, c'est la
> production : M49 se pousse item par item, CI et déploiement vérifiés.
>
> ⚠️ **Aucun chiffre du Bilan ne s'affiche avant M47.1** : un chiffre vrai est un chiffre testé.

## Ce qui attend le dirigeant

Le détail est dans `ecarts`, « La refonte : ce qui reste à trancher avant de construire ».
Dans l'ordre où cela bloque :

| Ce qui bloque | Item | Bloque |
| --- | --- | --- |
| Ce que recouvrent « recherche améliorée » et « messages mieux compris » | M49.4, M49.5 | la fin de M49, le dernier écran de M46.9 |
| La liste des métiers et leurs dossiers types | M36.12 | M46.4 |
| « En attente de vous » et la ligne d'une question de Relvo sur l'accueil | M38.5 | l'invariant n° 36 |
| La migration d'une boîte vers le relais Google, à dessiner | M45.10 | — |
| Les captures : le lien masqué chez Google, l'adresse floutée, WhatsApp | M46.12 | M46.5, M46.7 |
| Les définitions du Bilan ; le Bilan d'un compte neuf | M47.1, M47.9 | tout M47, M38.10 |

## Ce que l'enregistrement a trouvé

L'étude a été écrite sur les titres des épiques, au commit `b7fa86b`. Lues dans leur détail
(`ecarts`, « L'étude de la refonte et le dépôt : les écarts relevés ») :

- **M30 à M33 sont en production** depuis le 2026-12-04 — l'étude croyait M33 « conçue, non
  construite ». M38, M41 et M42 redessinent du livré ; chaque épique dit, item par item, ce
  qu'elle reprend.
- **`basculerSiBesoin` et `reprise:simuler`**, modèles cités pour M37, ont quitté le dépôt le
  2026-12-15 ; ils se lisent sur la branche `ancien-systeme`.
- **M49.2 et M49.3 sont livrés** depuis le 2026-12-16 (`b87e34b`, `0529be1`, `7bed451`,
  `cb7c830`, `b7fa86b`), leurs tests passent. **M49.1 ne l'est pas** : le code recopie toujours
  le résumé dans « où on en est » (`epics/M49-…`, « Écarts »).
- **Les quatre captures de Google** sont au dépôt en l'état, sur l'accord du dirigeant :
  l'adresse du développeur de l'application se lit sur deux d'entre elles.

## Journal

### 2026-12-17 — Temps 1 : organiser le dépôt

Deux commits, aucun code. Le premier porte M12.13 seul : la ligne attendait dans l'arbre et n'a
rien à voir avec la refonte. Le second dépose l'étude, inscrit ses décisions dans `ecarts`, crée
les quinze épiques, met le tableau d'ordre à l'état réel (M49.6), ouvre ce sprint et pose le
renvoi dans `CLAUDE.md`. M35.1 et M49.6 sont livrés par lui. Rien n'est poussé.

### 2026-12-17 — M49 : ce que l'historique porte déjà

Le dirigeant a indiqué que les correctifs du document avaient été appliqués la veille.
L'historique relu : M49.2 et M49.3 y sont, leurs tests passent (trente-trois dans
l'application, vingt-huit dans le domaine). M49.1 n'y est pas — aucun commit, et le code
produit toujours la répétition. Rien n'est construit tant qu'il n'a pas répondu.

Réponse du dirigeant, le même jour : **M49.1 ne se construit pas à part** — le résumé est
simplifié par la refonte, la répétition part avec M40.2. Il reste à M49 deux phrases à rendre
vraies (M49.4, M49.5, à trancher) et le logo de la console Google (M49.7, après M35.6).

### 2026-12-17 — M35.2 : les tokens du rendu « Verre »

Premier commit de la branche `refonte`. `globals.css` porte le rendu en tête de `:root` et
l'ancien rendu sous une marque ; l'application charge Manrope, le site garde Barlow ; le fond à
trois halos est posé sur le cadre de l'écran et sur sa zone de défilement. Le test des tokens
est récrit : inventaire, matière, **contraste calculé** (le texte à 4,5:1 sur le fond, sur
chaque halo, sur le verre posé sur chaque halo et sur le blanc), et un cliquet sur l'ancien
rendu — quatre-vingt-dix fichiers le lisent encore. `01-tokens.md`, la direction du brief et
`DESIGN.md` sont récrits. Vérifié : types, lint, les tests de l'application, le build, et le
rendu à l'écran, au format téléphone : l'accueil, Sujets, Conversations, la connexion, le site. Ce que l'item a trouvé est dans l'épique M35,
« Écarts ».

### 2026-12-17 — M35.3 : les pièces communes

Dix pièces, chacune une fois : le bouton, le verre, la feuille du bas, le bandeau « Annuler »,
la case carrée, l'interrupteur, les onglets soulignés, la ligne « Ajouter », la recherche avec
son bouton de filtres et sa pastille. La case et la carte viennent du registre ; le reste
adapte ce qui était installé. Un test neuf les rend en chaîne et vérifie matière, libellés pour
lecteur d'écran et zones de toucher ; `vitest` compile désormais le JSX. Huit pièces servent
déjà un écran ; le bouton de filtres et la pastille attendent M39 et M41 — l'item reste ouvert
sur ce point. Vérifié à l'écran : l'accueil, la fiche d'un sujet, les préférences, la
recherche, la feuille « Ranger dans… » et le bandeau après un rangement. Le plafond de l'ancien
rendu descend à quatre-vingt-sept fichiers.

⚠️ Le serveur local a servi une feuille périmée pendant la vérification (`PITFALLS.md` #76) :
vider `apps/web/.next/dev` avant de juger d'une règle de `globals.css`.

### 2026-12-17 — M35.4 : le dock à cinq places

Accueil · Sujets · Relvo · Conversations · Paramètres, en verre, aux mesures de la planche
(`V-Jour`, `R-Dock`) : 68 px de haut, décollé de 16, colonnes en miroir, icônes au trait qui
s'épaissit sur l'onglet ouvert, noms entiers à 10,5 px. Le disque est plat ; la pastille rouge
compte les échanges qui attendent, deux anneaux partent de lui quand Relvo lit ; toucher ouvre
l'échange, maintenir dicte, comme avant. Les places et la règle du repli sont dans
`lib/dock.ts`, tenues par un test qui rend aussi la barre. Mesuré à l'écran : à 390 px les noms
tiennent en entier ; à 375 et 320 px, et en grands caractères, « Conv. » et « Params. ». Le
plafond de l'ancien rendu descend à quatre-vingt-quatre fichiers.

⚠️ Le flou du dock ne prenait pas : son parent portait le calque de transition de vue
(`PITFALLS.md` #90, écrit). Un verre se juge avec du contenu derrière.

### 2026-12-17 — M35.6 : le logo retenu

Le R entier et son étoile à cinq branches, d'après la planche `G-D1`, dans un seul fichier.
Il remplace l'ancien logo partout : le disque du dock, ce que Relvo dit, la connexion, les
diapositives, le site, les deux « R » tapés au clavier des pastilles d'acteur. Sous 20 px,
l'étoile seule signe. Les icônes de l'application, le favicon, le fichier vectoriel et une
pastille de notification se régénèrent depuis le tracé (`pnpm icons`) ; le manifeste gagne une
version à fond perdu pour Android. Un test tient le tout : un seul tracé, plus d'ancien logo,
plus de lettre tapée, rien d'entier sous 20 px. Vérifié à l'écran : l'accueil, Sujets, la
connexion.

### 2026-12-17 — M35.7 : le vocabulaire

Un sujet est en cours, terminé ou à la corbeille ; on le termine, on le met à la corbeille, on
le remet en cours. La page des canaux s'appelle Messageries, celle des préférences Assistant ;
une conversation n'est plus « en sourdine », elle est ignorée. Les mots sont ceux des planches
(`S-Liste`, `S-Geste-*`, `S-Termines-Vide`, `F-A-Terminer`, `F-Corbeille`). Le journal, les
erreurs du domaine et la consigne de Relvo suivent. Les invariants n° 7 et 35 sont périmés,
récrits sous les n° 39 et 40. Un test lit tous les textes des écrans, des actions et du
domaine — pas le code — et refuse les anciens mots. Les états gardent leur nom dans le code.

« Brouillon » n'a pas bougé : la planche `P-Brouillon` et les spécifications se contredisent,
la question est posée. L'item reste ouvert sur ce mot.

Tranché le même jour par le dirigeant : « réponse préparée ». Le mot est écrit partout où
l'utilisateur lit, Relvo le dit dans l'échange, le test du vocabulaire le tient ; `01` §13 et
l'invariant n° 9 le portent. L'item est clos.

### 2026-12-17 — M35.8 : le fond à motifs

La fiche d'un sujet et la page d'une conversation portent, derrière leur contenu, l'icône de
l'onglet ouvert répétée en gris très clair : tâches, conversations, documents, sujets. Le motif
change avec l'onglet, ne défile pas, et s'efface vers le haut de l'écran. Une seule pièce
(`shared/fond-motifs`) enveloppe la zone de défilement des deux écrans ; un test tient son
dessin, son fondu, les deux écrans qui le portent — et qu'aucun autre ne le pose. Vérifié à
l'écran : les trois onglets de la fiche, les trois de la conversation, la fiche défilée.

### 2026-12-17 — M35.9 : les patterns de disposition

`03-patterns.md` est récrit par pattern — le cadre, la liste, la feuille du bas, le balayage et
le bandeau qui annule, le défilement — sur ce que l'application fait aujourd'hui, chaque geste
relu dans le code. Deux passages étaient faux et sont corrigés : les paliers d'écran, la fin
de la première connexion. L'item reste ouvert : l'en-tête des planches et le défilement à cases
réduites ne sont pas construits (M38, M40, M42), et un document de conception ne les décrit
pas avant.

### 2026-12-17 — M35.5 : le menu latéral est retiré

Le dirigeant a tranché l'entrée du backoffice : dans Paramètres, à la fin. Le menu latéral et
le burger n'existent plus. `/parametres` est une page du dock, sur la planche `M-Menu` : le
compte, qui ouvre le Profil ; une ligne en verre par page — Messageries, Contacts, Assistant,
Usage, Rechercher, et le Backoffice pour les administrateurs ; « Se déconnecter ». Chaque page
s'ouvre en écran poussé, sa flèche ramène à Paramètres. Le Calendrier s'atteint depuis
l'accueil. Un test tient les entrées, la garde du Backoffice, et que le menu ne revient pas.
Vérifié à l'écran : Paramètres, Profil, Messageries.

Les redirections de l'item ne sont pas parties : leurs pages d'arrivée n'existent pas encore
(M37, M38.6, M44.3, M44.9). Chacune partira avec la page qui la remplace ; l'item reste ouvert.

### 2026-12-17 — M36.1 : l'entité Activité

Une table `activities` (migration additive : rien ne la lit encore) et son domaine : lister,
créer, renommer, recolorer, dire ou retirer le métier, réordonner — chaque écriture au journal.
Un nom par compte, une couleur de la palette, un rang sans trou ; onze tests d'intégration.
La palette est celle de la planche `B-Activite-2` (huit couleurs), le métier un texte libre.
`02-modele-donnees.md` porte l'entité.

### 2026-12-17 — M36.2 : le dossier à un niveau

Un dossier porte son activité, et alors il n'a ni père ni fils : une vérification et un trigger
le refusent en base, le domaine le dit en clair. Créer, renommer, changer d'icône, glisser dans
une autre activité, supprimer (les sujets restent, « sans dossier »). L'ancien arbre vit à
côté, sans mélange, jusqu'à la migration des comptes. Invariant n° 16 périmé, récrit sous le
n° 41 ; `02` porte les deux mondes et les deux nouvelles contraintes, que le test du catalogue
tient. Onze tests.

### 2026-12-17 — M36.3 : le sujet porte son activité

Une colonne `activity_id` sur le sujet (migration additive) et trois garde-fous en base : le
dossier d'un sujet est de son activité, un dossier qui change d'activité emmène ses sujets, et
un sujet a une activité dès que son compte en a une — vérifié à la fin de la transaction, pour
que le passage d'un compte se fasse d'un seul tenant. Le domaine résout avant la base :
l'activité du dossier, sinon celle qu'on nomme, sinon la seule du compte ; à plusieurs, il
refuse de deviner. Ranger dans un dossier d'une autre activité y emmène le sujet ; changer
d'activité le sort de son dossier ; le journal dit chaque mouvement. L'arbre des activités
compte les sujets en cours de chaque dossier et ceux « sans dossier ». Annuler une fusion rend
au sujet son activité. Vingt-trois tests ; `02` porte la règle et les trois contraintes.

Rien n'appelle encore la création avec une activité : la lecture (M36.6), l'échange (M36.10)
et l'écran (M40) viendront. Aucun compte n'ayant d'activité avant sa migration, l'application
d'aujourd'hui ne change pas.

### 2026-12-17 — M36.4 : la tâche porte son activité

Une colonne `activity_id` sur la tâche (migration additive). Dans un sujet, la base pose
elle-même l'activité du sujet et la fait suivre — le sujet qui change d'activité, la tâche qui
change de sujet, une fusion. Sans sujet, la tâche a celle qu'on lui donne, sinon la seule du
compte ; à plusieurs, le domaine refuse de deviner. Requise dès que le compte a une activité,
comme pour un sujet. Le journal dit un changement d'activité ; une tâche rendue après une
suppression retrouve la sienne. Dix-neuf tests ; `02` porte le champ et les trois contraintes.

La déduction d'après la boîte du message attend M36.5 et M36.6.

### 2026-12-17 — M36.5 : boîte ↔ activités

Une table de lien `channel_activities` (migration additive) : une boîte e-mail sert une ou
plusieurs activités, WhatsApp aussi. Le domaine donne à une boîte son jeu d'activités — en
entier, ou par l'interrupteur d'une activité —, lit le lien dans les deux sens (les activités
d'une boîte ; les boîtes d'une activité et ce qu'elles servent aussi), dit qu'une boîte est
partagée, et signale celle qui ne sert aucune activité. Changer le lien ne déplace rien de ce
qui est rangé ; chaque changement est au journal. Quinze tests ; `02` porte le lien.

### 2026-12-17 — M36.8 : les instructions sur l'activité

Une instruction a un domicile, et un seul : un dossier ou une activité — deux vérifications en
base, et seule une instruction vit sur une activité. Le contexte d'un sujet qui a une activité
porte les instructions de cette activité et celles qui valent partout, jamais celles d'une
autre : douze tests en base, dont celui du contexte, et la couche Domaine le dit en clair
(« Activité », « Instructions de l'activité »). Invariant n° 17 périmé, récrit sous le n° 42 ;
`02` et `05` portent le domicile et la règle de lecture.

Fait avant M36.6 : la règle de rangement bute sur un cas marqué ouvert, à trancher.

### 2026-12-17 — M36.9 : supprimer une activité n'efface rien

`deleteActivity` demande l'activité d'arrivée et y envoie, d'un seul tenant, ce que portait
la première : dossiers, sujets rangés ou non, tâches, instructions, boîtes. Un dossier du même
nom arrive renommé du nom de l'activité quittée ; le rang des activités se resserre ; le
journal garde le compte de ce qui a bougé. `contenuDeLActivite` donne ce que la feuille
annonce. Neuf tests, dont « aucun sujet ni aucune tâche orphelins ». `02` porte la règle.

### 2026-12-17 — M36.7 : contact ↔ activités

Une table de lien `contact_activities` et l'instant de la correction sur la fiche (migration
additive). À l'entrée de tout message reçu d'un contact connu, Relvo lui pose l'activité de la
boîte quand elle n'en sert qu'une — une fois, journalisé ; vu sur deux boîtes, le contact
porte les deux. Le dirigeant donne le jeu entier et sa version l'emporte. Le lien se lit dans
les deux sens, suit une fonte de fiches et la suppression d'une activité. Quatorze tests ;
`02` porte la règle.

### 2026-12-17 — M36.11 : les couleurs suivent l'activité

La projection que toutes les listes lisent (`presentationDe`) prend la couleur de l'activité
dès que ce qu'elle présente en a une : un sujet rangé ou non, une tâche avec ou sans sujet,
les puces et le fil d'une conversation, le Calendrier, le brief. Le chemin se lit « Activité ›
Dossier », l'icône est celle du dossier. Côté rendu, la palette des activités du design system
passe de trois teintes à huit (planche `B-Activite-2`), traduite depuis les clés du domaine
(`lib/activites.ts`) ; un test tient ensemble le domaine, la traduction et la feuille de
style. Six tests en base, six côté application ; `02`, `01-tokens.md` et `DESIGN.md` à jour.

Non vu à l'écran : aucun compte local n'a d'activité avant la migration (M37).

### 2026-12-17 — M36.13 : les connaissances rejoignent l'activité

Tranché par le dirigeant : instructions et connaissances d'un sous-dossier rejoignent son
activité, et seules les instructions comptent dans cette mise à jour. La vérification qui
réservait l'activité aux instructions est levée ; dans une activité, un dossier ne porte plus
rien — une instruction ne s'y écrit pas, et ce qu'il porterait encore rejoint l'activité à sa
suppression, au lieu de la bloquer.

### 2026-12-17 — M36.6 : la règle de rangement à la réception

Ce qui naît d'une lecture — un sujet, une tâche sans sujet — naît dans une activité. La boîte
qui en sert une y range tout ; sur une boîte partagée, ou sans activité, les preuves tranchent
dans l'ordre : ce que Relvo nomme en lisant, le contact, le dernier sujet de la conversation,
puis la première activité de la boîte (`domain/rangement-activite.ts`). La lecture montre les
activités de la boîte du message, avec leurs dossiers et leurs instructions, et ne demande
l'activité au modèle que sur une boîte partagée — la consigne commune n'a pas bougé. Le
contact prend l'activité du sujet où son message est rangé, sur preuve.

Banc d'essai (`eval:lecture --cas`) : un jeu de sept cas écrits pour une boîte partagée, 7 sur
7 dans la bonne activité sur trois passes ; les douze cas de la lecture inchangés, 19 sur 19.
Non mesuré sur du courrier réel : aucun compte n'a d'activité avant M37.

### 2026-12-17 — M37.1 : l'instantané

L'organisation d'un compte se lit d'un coup (`lireInstantane`) : l'arbre des dossiers,
« Général » compris, leurs instructions et connaissances, les boîtes, et le rattachement de
chaque sujet, de chaque tâche sans sujet, de chaque contact. Aucun message. Il se garde
(`organisation_snapshots`), avec les ajustements décidés pour le compte ; le dernier fait foi.

### 2026-12-17 — M37.2 et M37.4 : la règle de rangement d'un compte

Pure (`domain/migration-regle.ts`) : de l'instantané et des ajustements du dirigeant à un
plan — les activités et leur couleur la plus proche, les dossiers gardés et ce qui y remonte,
les instructions qui rejoignent l'activité, les boîtes et leurs parts, les contacts, et ce qui
n'a pas de dossier, rangé par sa boîte, son contact, ou par défaut. « Général » disparaît. Les
ajustements portent les cas tranchés au cas par cas : un dossier principal entre dans une
activité, une boîte ne sert que telles activités, une activité change de nom ; ce qui ne
désigne rien est refusé. Vingt-deux tests sur les arbres décrits par le dirigeant ; le
classement des couleurs proches est recalculé des teintes du rendu par un test.

### 2026-12-17 — M37.3 : la simulation

`activites:simuler <e-mail>` lit un compte et imprime le relevé de son rangement, sans rien
écrire : les activités prévues et leur couleur, leurs dossiers, la part des sujets de chaque
boîte par activité, ce qui se range par défaut, ce qui ne passe pas. `--ajustements` rejoue le
plan avec ce que le dirigeant décide ; `--production` lit par le rôle en lecture seule.
Essayée sur le jeu de démonstration local : six dossiers principaux qui ne sont pas des
entreprises — le cas même des ajustements —, fondus en une activité par un fichier de six
lignes. Aucun compte réel n'a été simulé.

### 2026-12-17 — M37.5 : le passage

`activites:migrer <e-mail>` passe un compte, d'un seul tenant (`migrerLeCompte`) : l'instantané
gardé, les activités créées, les instructions portées à l'activité, les dossiers profonds
remontés puis supprimés, les dossiers gardés entrés dans leur activité — leurs sujets et leurs
tâches suivent par les triggers de M36 —, les boîtes et les contacts reliés, « Général »
supprimé. Idempotent, journalisé, refusé sur un compte qui mélange déjà les deux mondes.

Essayé sur le jeu de démonstration local, avec ses ajustements : aucun sujet ni tâche sans
activité, plus aucun dossier hors activité ; les dix-neuf pages de l'application répondent.
« Mes instructions » s'y affiche vide. **Le compte de démonstration local est donc passé** ;
`pnpm db:seed` le ramène à l'ancien arbre.

### 2026-12-17 — M37.6 : le relevé de ce qui reste à passer

Un compte est à passer tant qu'il a un dossier de l'arbre. `comptesAPasser` les relève, du plus
chargé au moins chargé ; le cron du matin en journalise le compte, `activites:a-passer` les
liste. Aucun des deux ne migre : le filet prévu par l'étude est devenu un relevé.

### 2026-12-17 — M37.9 : le dossier d'analyse d'un compte

Demandé par le dirigeant au compte rendu de M37 : avant tout passage, chaque compte est analysé
par l'IA, dans la session de travail, qui propose la carte de son organisation en activités.
`activites:analyser <e-mail> --sortie <fichier>` en sort la matière — l'arbre et ce que chaque
dossier porte, les descriptions et les instructions, les boîtes et où vont leurs sujets, ce que
la règle ferait seule ; `--titres` y ajoute les titres des sujets. Rien n'est écrit en base, le
fichier s'écrit hors du dépôt. Rendu vérifié sur l'instantané gardé du jeu de démonstration.
Les ajustements restent les trois d'origine : ils s'étendront selon les cartes.

### 2026-12-17 — M36.10 : Relvo parle et agit en « Activité › Dossier »

Construit après M37, comme convenu : le jeu de démonstration local n'a d'activités qu'une fois
passé. Dans un compte organisé en activités, les outils de l'échange prennent le sens du
modèle : un rangement se dit par le nom d'une activité, « Activité › Dossier » ou le nom d'un
dossier seul à le porter, et un nom ambigu rend ses candidats (`domain/rangement-dit.ts`) ;
lister rend les activités et leurs dossiers ; un dossier se crée dans une activité et en
change ; un sujet prend une activité ou un dossier ; une tâche sans sujet, un sujet, une
instruction prennent l'activité nommée, sinon la seule du compte — à plusieurs, Relvo demande.
Deux outils neufs, cachés aux comptes sans activité : créer une activité, changer leur ordre.
Le contexte du tour décrit le compte par ses activités ; chaque geste se défait. Un compte
sans activité garde ses outils et son préfixe au caractère près.

Essayé sur la démo locale passée aux activités : les outils appelés à la main, puis contre le
modèle — les neuf cas de `jeu/echange/activites.jsonl` appellent le bon outil ; sur le jeu
d'origine, à deux activités, la tâche et l'instruction sans activité dite rendent une
question, comme voulu. Rendu vérifié dans le fil : la liste, une activité créée, « Annuler ».
La démo est revenue à son état d'avant l'essai. Écarts à l'épique : ni renommer ni supprimer,
pas d'outil pour les liens boîte et contact avant leurs écrans.

### 2026-12-17 — M38.2 : une tâche, une action

Construit avant M38.1, qui en a besoin pour son lien. La règle est une fonction pure du
domaine : ouvrir le message, décider, répondre — ou rien pour une tâche ajoutée à la main ou
faite. Un choix attendu passe avant la réponse ; sans conversation où répondre, il reste à
ouvrir le message. La tâche enrichie la porte, donc toutes les listes. Huit tests, dont les
quatre cas de l'item. Aucun écran ne change encore.

### 2026-12-17 — Correctif de M36.11 : la teinte d'une activité

Trouvé par le test de rendu de la ligne d'une tâche (M38.1), sur le jeu de démonstration passé
aux activités : une activité « rose » sortait du rose des anciens dossiers. Trois clés sont
communes aux deux palettes ; la projection du domaine marque maintenant celle d'une activité,
le rendu lit la bonne palette, et un nom d'activité ne s'écrit plus à sa couleur. Un compte
sans activité ne change pas.

### 2026-12-17 — M38.1 : la ligne d'une tâche

`TaskItem` récrit d'après `V-Tache-Formes` : une ligne en verre par tâche, le liseré à la
couleur de l'activité, l'heure ou le jour à droite de l'intitulé, le sujet en badge teinté avec
l'icône de son dossier — sans sujet, le contact —, l'ancienneté d'une tâche sans date, et au
bout « Répondre › » ou « Décider › » sur une zone de toucher de 44 px. Ses sept usages le
prennent (accueil, Calendrier, fiche d'un sujet, page d'une conversation, échange) ; une suite
de tâches n'est plus une carte. Le domaine donne l'icône du dossier et, sans sujet, la personne
de la conversation ; la fiche d'un sujet, qui montait ses lignes à la main, lit la projection
commune. Vingt tests côté rendu, deux d'intégration. Vérifié à l'écran sur les trois
listes du Calendrier. Le design system et l'invariant n° 31 disent la nouvelle ligne.

### 2026-12-17 — M38.3 : la feuille d'une tâche

`TaskSheet` récrit d'après les planches `V-Tache-Feuille*` : une feuille du bas — où la tâche se
range en tête, la case et l'intitulé, la date et l'heure sur deux lignes avec leur corbeille,
ce que Relvo en dit avec sa provenance, un seul bouton (l'action de M38.2), « Supprimer la
tâche ». Le calendrier du mois se déplie sous la date, avec un point sous les jours qui portent
une tâche ; deux molettes sous l'heure. Retirer la date retire l'heure et le dit dans un
bandeau qui annule. La feuille n'est plus portée par sa ligne : un hôte unique, dans la
coquille, la garde ouverte quand la tâche quitte sa liste. Le domaine donne le rangement en
clair, la provenance (la conversation du message d'origine) et les jours chargés. Sept tests de
calcul, treize de rendu, trois d'intégration. Vérifié à l'écran sur le jeu de démonstration :
ouverture, calendrier, molettes, heure posée, date retirée puis rendue par « Annuler » — la
tâche d'essai est revenue à son état.

### 2026-12-17 — M38.4 : « Nouvelle tâche » propose l'activité

L'ancienne modale de création laisse la place à une feuille du bas, d'après
`V-Tache-Feuille-Nouvelle` : le sujet où ajouter en tête, l'intitulé, la rangée « Activité »,
la date et l'heure de la feuille d'une tâche, « Ajouter la tâche ». La règle est pure : la
dernière activité utilisée est pré-choisie, un sujet choisi impose la sienne, un compte à une
seule activité ne voit pas la rangée. Le domaine dit les activités du compte et la dernière
utilisée — celle de la dernière tâche posée à la main. La pastille et le choix du sujet sont
communs aux deux feuilles. Quatre tests d'intégration, six de la règle, trois de rendu.
Vérifié à l'écran sur la démo avec deux activités d'essai, retirées ensuite : la dernière
utilisée revient pré-choisie, un sujet fige la rangée, une seule activité la masque.

### 2026-12-17 — M38.5 : l'accueil en trois cases

L'accueil devient la page des tâches, d'après `V-Jour`, `V-AFaire` et `V-Retard` : plus de
ciel, la date, le salut, trois cases chiffrées — Aujourd'hui, À faire, En retard — et une seule
liste à la fois, « Ajouter une tâche » en première ligne. Chaque case compte ce que sa liste
montre (`lib/accueil.ts`). Les quatre zones du brief sortent, avec leurs composants et leur
cache ; l'invariant n° 34 est périmé, le n° 43 le remplace, le n° 36 est corrigé. La page
Calendrier montre la même pièce en semaine et garde le mois, jusqu'à M38.6. Cinq tests de la
règle, trois de rendu ; le cliquet de l'ancien rendu descend de deux fichiers. Vérifié à
l'écran sur la démo, les trois listes. Ce que le domaine calculait pour le brief reste, sans
lecteur : à trancher avec le dirigeant (écarts de l'épique).

### 2026-12-17 — M38.6 : le calendrier sous « Aujourd'hui »

Le calendrier n'a plus de page : il vit sur l'accueil, d'après `V-Jour`, `V-Jour-Autre` et
`V-Jour-Mois*`. Une semaine de sept jours qui glisse d'un doigt, ou un mois entre deux
chevrons ; aujourd'hui plein, un autre jour cerclé, un point sous les jours qui portent encore
des tâches ; dessous, les tâches du jour choisi. Quand la page défile, la semaine reste collée
sur sa bande de verre et le mois se replie en semaine ; sa poignée le rouvre. Le serveur charge
un mois et ses semaines voisines, l'adresse garde le mois regardé. `/calendrier` et `/planning`
ramènent à l'accueil ; la page, sa grille du mois et son bouton d'ajout sont retirés.
L'invariant n° 15 est périmé, le n° 44 le remplace. Six tests de la règle, un de rendu ; le
cliquet de l'ancien rendu descend encore de deux fichiers. Vérifié à l'écran sur la démo : les
deux vues, un autre jour, la semaine glissée, le mois suivant, le repli et la poignée, le
retour à aujourd'hui, les redirections. Le glisser d'une tâche sur un jour n'a pas été rejoué
à l'écran : il est repris par M38.9.

### 2026-12-17 — M38.7 : « À faire » et « En retard »

Les deux listes disent d'abord ce qu'elles montrent — « Sans date, les plus récentes d'abord »,
« De la plus récente à la plus ancienne » —, d'après `V-AFaire`, `V-AFaire-Beaucoup` et
`V-Retard`. Une longue liste montre trente tâches, puis « N autres tâches… ». La coupe à
cinquante des retards est levée : la case compte toute sa liste. Les listes sont deux pièces à
part (`home/listes-de-taches.tsx`). Quatre tests d'intégration — toute tâche sans date est
dans « À faire », les retards ne s'arrêtent pas à cinquante —, deux de la règle, cinq de rendu.
Vérifié à l'écran sur la démo, les deux listes.

### 2026-12-17 — M38.8 : le défilement

Quand l'accueil défile, le bonjour sort et les trois cases se réduisent en pastilles, sur une
bande de verre collée en haut, d'après `V-Jour-Charge-Defile` et `V-AFaire-Beaucoup` ; la
semaine se colle juste dessous. Le dock ne bougeait déjà plus. Un seul repère de défilement
sert les deux bandes (`hooks/use-passe-le-haut.ts`) : il porte son seuil en CSS, encoche du
téléphone comprise, et rien ne se déplace quand une bande arrive. Un test de rendu. Vérifié à
l'écran sur la démo : les pastilles sur les trois listes, la semaine et le mois replié dessous,
le changement de liste depuis les pastilles, le retour en haut.

### 2026-12-17 — M38.9 : glisser une tâche sur un jour

Un appui long soulève une tâche, d'après `V-Glisser`, `V-Glisser-AFaire` et `V-Glisser-Depose` :
sa place reste en pointillé, une miniature suit le doigt, le jour survolé s'allume et la
consigne dit où elle ira. Depuis la liste d'un jour le geste déplace ; depuis « À faire », la
semaine apparaît sur une carte et le geste date. Lâchée, un bandeau nomme la tâche et annule.
Les pièces du geste sont communes aux deux listes (`home/glisser.tsx`), et ses capteurs sont
ceux de la page Sujets. Trois tests de la règle, trois de rendu. Joué à la souris dans un
navigateur, sur la démo, depuis le jour et depuis « À faire », « Annuler » compris — la démo
est revenue à son état ; le geste au doigt reste à essayer sur le téléphone.

### 2026-12-17 — M38.12 : le brief du matin et l'échange connaissent la nouvelle tâche

Un seul compte des tâches dans le domaine (`compterLesTaches`) : les trois cases de l'accueil,
et ce qui attend le dirigeant d'après l'action de chaque ligne. La notification du matin et le
brief de l'échange le lisent tous deux ; un test le compare aux listes que l'accueil charge.
`list_tasks` cherche par action et par activité, `get_kpis` rend les trois cases dans leurs
mots, et la consigne de l'échange dit la tâche comme l'écran — une activité, une seule action,
nommée « Répondre », « Décider » ou « Ouvrir le message ». Six tests du domaine, deux de
l'application. Le banc `eval:echange` reste à rejouer avant la mise en production.

### 2026-12-18 — Compte rendu de M38, puis M39.1 : une seule vue

Le dirigeant valide les choix de M38 (« Tes choix me vont ») — enregistré dans `ecarts`. M39
commence : la page Sujets n'a plus qu'une vue, la liste. L'arbre des dossiers, son
glisser-déposer, l'ajout en fin de branche et l'interrupteur du ciel sont retirés, avec leurs
règles (`lib/arbre-depot.ts`) ; `/dossiers` et `/memoire` retombent sur Sujets. Dans M39, les
trois cases (M39.3) se construisent avant les pastilles d'activité (M39.2) : elles portent la
page au nouveau rendu, où les pastilles se posent.

### 2026-12-18 — M39.3 : trois cases, En cours · Terminés · Corbeille

Les cases de l'accueil deviennent une forme commune (`shared/cases.tsx`) ; la page Sujets
prend les siennes, d'après `S-Liste` et `S-Liste-Defile` : le titre sans ciel, trois cases
qui ouvrent chacune sa liste, des pastilles collées quand la page défile, « Ajouter un sujet »
en première ligne de ce qui est en cours. Les règles sont pures (`lib/sujets.ts`), trois
tests. Vérifié à l'écran sur la démo. Les lignes gardent leur ancienne forme jusqu'à M39.4.

### 2026-12-18 — M39.2 : les pastilles d'activité

En tête de la page Sujets, « Toutes » puis une pastille par activité, d'après `S-Liste` et
`W-Liste-Activite` : la liste et les trois compteurs suivent celle qu'on choisit ; rien ne se
montre avec une seule activité (`W-Seule`). Le fil des sujets porte les activités du compte et
chaque ligne la sienne. Ce qu'on regarde tient dans l'adresse. Cinq tests de plus. Vérifié à
l'écran avec trois activités d'essai sur la démo locale, posées par le domaine.

### 2026-12-18 — M39.4 : la ligne d'un sujet

`SubjectRow` récrite d'après `S-Formes` : une ligne en verre, la tranche à la couleur de
l'activité avec l'icône du dossier, le contact et la boîte, les états à droite, la barre des
tâches et la date d'ouverture ; terminé, barré et daté ; à la corbeille, les jours qui restent.
Plus de compteur de messages. La même ligne sert la page Sujets, la fiche d'un dossier, la
recherche et l'échange — partout en lignes séparées, sans carte autour. Le domaine donne à un
sujet sa boîte et sa date d'effacement, par la borne même du nettoyage. Le balayage accepte
une ligne en verre ; ses fonds et sa confirmation restent ceux d'avant jusqu'à M39.6. Vingt-cinq
tests de plus. Vérifié à l'écran sur En cours et Terminés ; la corbeille de la démo est vide,
sa ligne est tenue par les tests et se verra avec M39.8.

### 2026-12-18 — M39.5 : la recherche et les filtres

Sous les cases, la recherche « Contact, sujet ou dossier » et le bouton des filtres — les
pièces communes de M35, qui servent là leur premier écran. Pendant la frappe, des
propositions : dossiers avec leur activité, contacts, sujets ; choisir un dossier pose son
activité et son filtre. La feuille « Filtrer » : contact, dossier de l'activité regardée
(sur « Toutes », elle dit pourquoi il n'y en a pas), état. Un filtre posé se lit sous la
recherche et se retire d'un toucher ; tout tient dans l'adresse. Les compteurs ne suivent que
l'activité, comme sur les planches — le backlog de l'étude disait aussi « les filtres » : à
confirmer. Seize tests de plus. Vérifié à l'écran sur la démo locale.

### 2026-12-18 — M39.6 : les gestes sur « En cours »

Un sujet en cours se balaie : à droite « Terminer » sur fond violet, à gauche « Corbeille »
sur fond rouge, d'après `S-Geste-*`. Le bandeau nomme le sujet et annule. S'il reste des
tâches, une feuille du bas le dit — combien — et la ligne reste ouverte derrière elle ; cette
confirmation devient une pièce commune. `04 §7` et `§9` passent au vocabulaire En cours ·
Terminé · Corbeille. Un désaccord entre l'étude et le dépôt est noté pour le dirigeant : la
proposition d'ignorer la conversation, que le bandeau de la corbeille portait, n'a pas de
place sur la planche — elle reste en attendant. Trois tests de plus. Vérifié à l'écran :
confirmation, terminer puis annuler, corbeille puis annuler.

### 2026-12-18 — M39.7 : les sujets terminés

Un sujet terminé se balaie d'après `S-Termines-*` : à droite « Remettre », sur fond violet, et
le bandeau annule ; à gauche « Supprimer », sur fond rouge, toujours confirmé par une feuille
qui dit que le geste ne s'annule pas. Le balayage commun montre désormais son geste en
colonne sous toute ligne en verre, et sait rester ouvert le temps d'une confirmation. Le point
qui attendait le dirigeant — un geste qui efface — se lève par constat : le dépôt le faisait
déjà, et `04` le dit ; rien ne se récrit. Deux tests de plus. Vérifié à l'écran : la
confirmation, remettre puis annuler.

### 2026-12-18 — M39.8 : la corbeille à trente jours

La corbeille dit son délai en tête de sa liste, d'après `S-Corbeille`. Les trois endroits qui
en parlent — cette phrase, le bandeau du geste, la ligne — et la date de la fiche ne portent
plus de chiffre à eux : ils descendent de la borne du nettoyage, la fiche lit la règle du
domaine au lieu de la recalculer, et un test tient l'accord. Quatre tests de plus. Vérifié à
l'écran : un sujet jeté, « effacé dans 30 j », puis remis en cours.

### 2026-12-18 — M39.9 : créer un sujet

« Ajouter un sujet » ouvre une feuille, d'après `S-Creer-Sujet` et `S-Creer-Sujet-Choix` :
l'intitulé, puis une rangée de puces — l'activité, un dossier de cette activité, un
interlocuteur, l'urgence —, chacune dépliant son choix sous la rangée. Les règles sont à part
(`lib/sujet-nouveau.ts`) : l'activité proposée est celle qu'on regarde, changer d'activité
retire le dossier. La puce « + … » en pointillé devient une forme commune, partagée avec
« Nouvelle tâche » ; l'inventaire des pointillés descend d'un. Dix-sept tests de plus. Vérifié
à l'écran : les trois choix, puis une création complète — sujet d'essai supprimé ensuite.
`/sujets/nouveau` reste pour la fiche d'un dossier, jusqu'à M45.

### 2026-12-18 — M39.10 : les états vides

Les trois listes de la page Sujets disent leur état quand elles sont vides, d'après
`S-Liste-Vide`, `S-Termines-Vide` et `S-Corbeille-Vide` : une carte en verre, centrée sous le
pictogramme de la case. La règle est à part (`listeVide`) ; `ListeVide` prend sa seconde
forme. Sans boîte reliée, la liste des sujets en cours mène à en relier une. Six tests de
plus. Vérifié à l'écran : les terminés et la corbeille vides.

### 2026-12-18 — Compte rendu de M39, puis M40.1 : l'en-tête de la fiche

Le dirigeant valide les choix de M39 (« Tes choix me vont ») — enregistré dans `ecarts`. M40
commence par l'en-tête de la fiche, d'après `F-Taches` : le ciel violet s'en va, remplacé par
deux boutons en verre, la pastille « Activité › Dossier », l'intitulé, les interlocuteurs et
leurs boîtes, « Urgent » qui s'enfonce, les états et depuis quand. Le domaine livre l'activité
et les boîtes du sujet. Les puces de contexte quittent l'onglet. Le bouton de droite reste
« Fusionner avec… » et l'intitulé se renomme encore sur place, jusqu'au menu (M40.6) ; la date
d'effacement d'un sujet à la corbeille revient avec les états de fin (M40.5), construits
aussitôt après. Vingt tests de plus. Vérifié à l'écran sur la démo.

### 2026-12-18 — M40.5 : les états de fin

Construit avant les onglets, pour que la fiche ne reste pas muette sur un sujet fini : une
ligne en verre en tête des tâches dit « Terminé le … » ou « À la corbeille. Effacé dans
N jours. », d'après `F-Termine` et `F-Corbeille`, et porte « Remettre en cours », que le
bandeau annule. Les jours restants viennent du même calcul que sur la ligne du sujet, d'après
la date que le nettoyage tient. Sept tests de plus. Vérifié à l'écran sur un sujet terminé.

### 2026-12-18 — M40.3 : trois onglets soulignés

Tâches · Conversations · Documents, d'après `F-Taches`, `F-Conversations`, `F-Documents` et
`F-Documents-Vide`. Les onglets communs (`SegTabs`) reçoivent une disposition étalée plutôt
qu'un second composant : mots à leur largeur, compte toujours dit et accordé, point rouge du
non-lu. Conversations et documents deviennent des lignes en verre ; une conversation dit sa
boîte, du même mot que la ligne du sujet (`boiteCourte` passe dans `domain/channels`). L'onglet
Tâches prend son en-tête à barre et « Ajouter une tâche » en première ligne ; une tâche y dit
son contact. Le cliquet de l'ancien rendu descend de deux fichiers. Vérifié à l'écran : les
trois onglets, l'état vide des documents, le point de non-lu. « Ajouter une conversation » n'a
pas pu l'être — la démonstration n'a pas de boîte reliée —, il est tenu par un test.

### 2026-12-18 — M40.2 : un seul texte de Relvo

Le résumé ne se répète plus (M49.1). La lecture n'écrit que `summary` ; une fonction du
domaine, `texteDuSujet`, choisit entre le texte de l'utilisateur et celui de Relvo, et la
fiche comme le contexte du modèle la lisent. Sur la fiche : une carte en verre signée
« Relvo », un crayon, la feuille « Ce que Relvo en dit » d'après `F-Texte` ; « Où on en est »
et « Prochaine étape » disparaissent de l'écran, du contexte et de la recherche de l'échange.
Une lecture qui repasse ne touche pas au texte de l'utilisateur — tenu par un test
d'intégration. Pas de script de reprise : plus rien ne lit les copies. Le retrait des colonnes
devient M49.8, après la mise en production. Vérifié à l'écran : la carte, la feuille, écrire
son texte, le vider. `eval:echange` reste à rejouer avant la mise en production — ce que le
modèle relit d'un sujet a changé.

### 2026-12-18 — M40.4 : Relvo propose

Une seule forme pour ce que Relvo propose sur la fiche : une phrase, un bouton plein, un lien.
Terminer se propose à la suite de son texte, dans sa carte, d'après `F-A-Terminer` ; le bandeau
annule, « Pas encore » retire la proposition. Elle ne se montre que si plus aucune tâche n'est
ouverte — la démonstration portait une proposition devant deux tâches à faire. La carte
« Sujet proche » remplace « Proche de », d'après `F-Proche`. L'ancien bandeau de résolution
est retiré. Vérifié à l'écran : la proposition, terminer, annuler ; la carte du sujet proche
est tenue par un test seulement.

### 2026-12-18 — M40.6 : le menu

Le bouton aux trois points ouvre une feuille au nom du sujet, d'après `F-Menu` : Renommer,
Fusionner avec un autre sujet, Terminer le sujet, Mettre à la corbeille. Terminer et jeter
sont sortis du balayage dans un crochet (`use-fin-de-sujet`) que la liste et la fiche
partagent : même bandeau, même annulation, même proposition d'ignorer la conversation. La
confirmation est celle de la liste. Renommer se fait dans la feuille ; le titre modifiable sur
place et le bouton « Fusionner avec… » de l'en-tête sont retirés. Vérifié à l'écran : le menu,
la confirmation, la corbeille puis la remise en cours, un renommage aller-retour.

### 2026-12-18 — M40.7 : ranger, dans son activité

La pastille de tête ouvre « Ranger dans… » d'après `F-Ranger` : les dossiers de l'activité du
sujet, « Sans dossier » en tête. « Passer dans une autre activité » montre ceux d'une autre ;
le choix fait là déplace le sujet, le domaine emmenant l'activité avec le dossier. Le bandeau
nomme la destination et annule. La carte de choix à boutons radio sort de « Nouveau sujet »
pour être commune. Vérifié à l'écran, avec deux activités d'essai posées puis retirées : la
feuille, le passage dans une autre activité, l'annulation.

### 2026-12-18 — M40.8 : retirer une conversation du sujet

Sur la fiche d'un sujet en cours, la ligne d'une conversation se balaie vers la gauche : fond
gris, « Retirer ». C'est le geste « délier » de la page d'une conversation, pris par l'autre
bout — ses messages sortent du sujet, rien n'est effacé — ; le bandeau nomme la conversation et
annule. `04` ne dit plus qu'on affecte « à un seul endroit ». Le corps de la fiche ne rend plus
qu'un volet à la fois : React, en développement, réclamait une clé au volet qui se chargeait
encore. Vérifié à l'écran : le balayage, le bandeau, l'annulation qui remet la conversation.

### 2026-12-18 — M40.9 : la fiche défilée

Quand les onglets de la fiche arrivent en haut de l'écran, une bande en verre s'y colle, d'après
`F-Defile` : la flèche, l'intitulé en une ligne, le menu, et les trois onglets. Elle paraît là
où les onglets passaient ; l'en-tête, dessous, ne se touche ni ne se voit. Un onglet court
ouvert depuis la bande tient sous elle, et la page ne retrouve son en-tête qu'en revenant en
haut. Vérifié à l'écran : la bande, un changement d'onglet depuis elle, son menu, le retour en
haut ; la console est propre sur les trois onglets.

### 2026-12-18 — M41.2 : la ligne d'une conversation

M40 est validée (« Tes choix me vont ») ; M41 commence par sa ligne, qui ne dépend de rien. Une
conversation est une ligne en verre d'après `C-Formes` : à qui l'on parle, par quelle boîte, le
dernier message, la tâche qui attend — le domaine la donne : la plus tôt datée, sinon la plus
ancienne —, les sujets nourris en puces à la couleur de leur activité ; ignorée, qui l'a fait
taire et sa nature. L'ordre de construction de l'épique : la ligne, le filtre par boîte dans le
domaine, la feuille des filtres, la recherche, puis la liste unique, les gestes, les états vides.
Vérifié à l'écran dans les trois rangs d'aujourd'hui.

### 2026-12-18 — M41.5 : le filtre par boîte, dans le domaine

Une conversation avec une personne traverse les boîtes du compte : filtrer par boîte se lit
donc sur ses messages, et elle répond à chacune de celles où l'un d'eux est passé. La liste
prend une boîte — une adresse reliée, ou toute la messagerie —, et le domaine donne les boîtes
par lesquelles on filtre, par leur nom court. Rien à l'écran encore : la feuille des filtres
(M41.4) s'en sert.

### 2026-12-18 — M41.4 : les filtres des conversations

Le sélecteur fin — trois listes déroulantes — devient la feuille « Filtrer » de `C-Filtres` :
Boîte, Nature, Sujet, chaque choix posé aussitôt, le bouton disant ce qu'il reste à voir. Ce
qui est posé se lit en pastilles, et le bouton aux trois traits le compte. Les puces d'une
feuille de filtres sortent de la page Sujets pour être communes. Le regard sur la page — rang
et filtres — a ses règles dans `lib/conversations.ts`, lues par la page, la liste et le
défilement. Les trois cases restent jusqu'à M41.1 ; « Afficher » entrera alors dans la feuille.
Vérifié à l'écran : la feuille, deux filtres posés, la liste et le compte qui suivent.

### 2026-12-18 — M41.3 : la recherche des conversations

La barre « Contact, sujet ou dossier » se pose à gauche du bouton des filtres, et la carte de ce
qu'elle reconnaît est celle de la page Sujets, devenue commune
(`shared/suggestions-de-recherche.tsx`) ; `suggestions` reçoit l'ordre des genres — ici
dossier, sujet, contact, comme sur `C-Recherche`. La liste n'étant pas chargée en entier, c'est
la base qui cherche : le texte part vers l'adresse après un court délai, et le domaine le
compare sans casse ni accent aux contacts à qui l'on parle, aux sujets en cours qu'une
conversation nourrit et à leur dossier (`matiereDeRecherche`, `parTexte`). Un choix devient un
filtre exact, posé en pastille (`?contact=`, `?nourrit=`, `?dossier=`) ; la page ne pose que
ce qu'elle sait nommer (`nomsDesFiltres`). Vérifié à l'écran : la carte pendant la frappe, un
contact choisi, sa pastille, la liste et les totaux qui suivent.

### 2026-12-18 — M41.1 : une seule liste

Les trois cases et le ciel partent : un titre, une ligne dessous, la recherche, et toutes les
conversations qui ne sont pas ignorées. Le domaine gagne le filtre `toutes` — les deux rangs
réunis — et `countConversationItems`, qui compte avec le filtre et les bornes de la liste ;
`getConversationRangs` n'a plus de lecteur et s'en va. « Afficher » entre dans la feuille et se
pose comme un filtre : `afficher` rejoint les filtres du regard, qui n'a plus de rang ; l'adresse
nue est la liste entière. La rangée de la recherche se colle en haut au défilement
(`usePasseLeHaut`) : la même rangée, qui prend son verre — pas une copie, le champ garde ce
qu'on y tape. Vérifié à l'écran : la liste, la page défilée, la feuille, « À traiter » et
« Ignorées » posés, leur ligne de compte.

### 2026-12-18 — M41.6 : les gestes de la liste

Ignorer se découvre sur le gris, classer et réactiver sur le violet, comme sur les planches.
L'ancienne boîte de dialogue part : la confirmation est la feuille du bas commune, elle ne
s'ouvre que si un sujet en cours se nourrit de la conversation, et sa phrase le nomme
(`coutDIgnorer`). Le geste fait, le bandeau dit lequel, à qui, et porte « Annuler » — le geste
inverse ; la ligne n'est que masquée le temps du geste, et revient à sa place s'il est annulé ou
n'aboutit pas. Vérifié à l'écran : ignorer et annuler, la feuille et « Garder la conversation »,
classer, réactiver et annuler.

### 2026-12-18 — M41.7 : les états vides, et M41 construite

Une liste de conversations vide se dit dans la carte commune (`ListeVide`), sous le pictogramme
de ce dont on parle ; ses phrases ont leur règle (`listeVide`, `lib/conversations.ts`) : un
filtre ou une recherche de trop invite à le retirer, quoi qu'on affiche ; « Rien à traiter »
dit que Relvo préviendra ; les ignorées apprennent le geste ; et sans boîte reliée la liste
mène à en relier une — le bloc de Relvo qui le disait part. La liste ne lit plus aucun token
de l'ancien rendu : le cliquet recule d'un fichier. Vérifié à l'écran : « Aucune conversation
ne correspond » sous deux puis trois filtres ; « Rien à traiter » ne se voit pas sur la
démonstration, qui a des tâches ouvertes — c'est la même carte, tenue par son test.

M41 est construite sur la branche ; ses choix de construction sont dans l'épique, à valider.

### 2026-12-18 — M42.1 : l'en-tête d'une conversation

M41 est validée (« Tes choix me vont »). Avant de commencer M42, la question laissée à
l'enregistrement est posée au dirigeant : **le choix de l'objet d'un e-mail vivra dans la
feuille qu'ouvre « De … · À … »** (`ecarts`) — M42.5 le construira.

L'en-tête de la page n'a plus de ciel (`conversations/page-entete.tsx`, règles dans
`lib/conversation-page.ts`) : à qui l'on parle, « Reçu sur … », la nature, un mot de Relvo ;
le rang n'y est plus. Il part avec la page et laisse une bande collée : le mécanisme de la
fiche d'un sujet est extrait (`layout/fiche-defilante.tsx`) et sert aux deux écrans — `Screen`
ne pose plus de motif. Le fil prend le rendu de `P-Fil` : l'e-mail en verre qui dit son objet,
replié en une ligne, l'étiquette du sujet et son trait. La fiche du domaine dit la boîte.
Vérifié à l'écran contre `P-Fil` et `P-Plusieurs`, et la bande sur une conversation longue ;
les onglets, la tâche dans le fil et la zone de réponse gardent l'ancien rendu jusqu'à leurs
items.

### 2026-12-18 — M42.9 : le menu de la page

Fait avant les onglets : le disque de l'en-tête ne se touche plus, c'est le menu qui mène au
contact. Le bouton aux trois points ouvre la feuille de la fiche d'un sujet, devenue commune
(`shared/feuille-de-menu.tsx`) : Voir la fiche du contact, Ajouter à un sujet, Ignorer la
conversation (`gestesDuMenu`). Trois cas que la planche ne montre pas : sans fiche, le menu
propose d'enregistrer le contact ; un groupe y montre ses participants ; une conversation
ignorée se réactive. Ignorer et réactiver sont le geste de la liste, extrait
(`hooks/use-sourdine.ts`) : même bandeau, même « Annuler », même confirmation qui nomme le
sujet ; on reste sur la page. Vérifié à l'écran contre `P-Menu`, avec la confirmation et les
participants d'un groupe.

### 2026-12-18 — M42.2 : les trois onglets

Fil · Tâches · Sujets, soulignés, à parts égales ; les mots s'accordent à leur compte, qui se
dit toujours (`ongletsDeConversation`). D'après les planches, **« Tâches » compte tout, fait
compris** — la fiche d'un sujet, elle, compte ce qu'il reste. L'onglet Tâches : « 2 tâches,
dont 1 faite », « Masquer les faites » s'il y en a, puis la ligne de tâche commune ; vide, la
carte commune. `SegTabs` gagne le mode `comptes` et perd `fort`, que plus rien n'appelait.
Vérifié à l'écran contre `P-Taches`, rempli et vide.

### 2026-12-18 — M42.3 : la tâche dans le fil

Un seul composant violet (`tache-du-fil.tsx`) remplace la ligne de tâche du fil, le formulaire
de décisions et son relevé (`decision-sheet.tsx`, supprimé). Les règles sont pures : le mot de
la date, le compte de ce qu'il reste à décider, ce que le pied montre (`piedDeLaTache`).
Choix de construction : à plusieurs décisions, une décision prise est étiquetée par sa question
(la planche n'en montre qu'une, étiquetée « Décision prise ») ; le compte « N décisions à
prendre » coiffe la première qu'il reste à prendre ; une décision changée après la préparation
de la réponse rallume « Rédiger la réponse », qui la refait ; faite, la tâche garde ses
décisions prises, sans bouton. Vérifié à l'écran contre `P-Decision` et `P-Decidee`, sur une
tâche de démonstration posée en base locale par le domaine (la démo n'en porte pas). « Rédiger
la réponse » n'a pas été déclenché à l'écran : il appelle le modèle.

### 2026-12-18 — M42.4 : la réponse préparée dans la zone de réponse

La page d'une conversation a sa zone de réponse (`zone-de-reponse.tsx`) : champ en pilule,
bouton rond gris puis violet. La réponse préparée s'y pose, cernée de violet, sous
l'étiquette « Réponse préparée » ; la tâche du fil dit seulement qu'elle y est.
`RecipientComposer` reste à l'échange avec Relvo (M43). Écarts consignés dans l'épique : pas de
trombone (M20.2 n'est pas livré) ; les sources et les deux boutons de la réponse préparée,
absents des planches, sont gardés. Vérifié à l'écran contre `P-Brouillon`, sur une réponse
réellement rédigée en local.

### 2026-12-18 — M42.5 : la zone de réponse d'un e-mail

« De … · À … » au-dessus du champ, toujours ; la ligne ouvre la feuille « Votre réponse » — la
boîte qui écrit (les boîtes e-mail reliées, celle de la conversation d'office), les
destinataires avec leur adresse sous leur nom, et l'objet avec une personne (tranché le
2026-12-18). Dans un fil à plusieurs, le segment « Répondre à tous · À X seulement ». La barre
« Répondre » qu'il fallait toucher d'abord et les puces « Dans quel objet ? » disparaissent :
la zone est là dès l'ouverture. Chaque e-mail d'un fil dit à qui il est parti. Les champs
passent à 16 px. Vérifié à l'écran contre `P-Fil` et `P-Plusieurs` ; le choix entre plusieurs
boîtes n'a pas pu se voir à l'écran (la démo n'en a qu'une de reliée) : il est tenu par le test
de la règle. Aucun e-mail n'a été envoyé pendant la vérification.

### 2026-12-18 — M42.6 : un groupe WhatsApp

Les bulles du fil : en verre ce qu'on reçoit, en violet plein ce qu'on a écrit, l'heure dans la
bulle ; dans un groupe, le nom de qui parle, une fois par suite. Le fil n'a plus qu'une mise en
page, e-mail ou messagerie. `MessageBubble` reste au fil de l'échange avec Relvo (M43). Le fil
vide est une carte commune. Vérifié à l'écran contre `P-WhatsApp`, en groupe et à deux.

### 2026-12-18 — M42.7 : l'onglet Sujets

« Ajouter à un sujet » en première ligne ; chaque sujet est la ligne de toutes les pages
(`SubjectRow`, qui gagne une précision : « 2 messages de cette conversation ») ; un balayage
délie. Le geste est celui de la fiche d'un sujet (M40.8) : extrait dans `hooks/use-deliaison.ts`,
il n'est plus écrit deux fois. Le fil en choix : chaque message garde sa forme et reçoit une
case, la barre compte ce qui est coché. Écarts consignés : les trois feuilles d'après « Choisir
le sujet » ne sont pas redessinées (pas de planche) ; « Sans sujet » devient une phrase.
Vérifié à l'écran contre `P-Sujets` et `P-Choisir` ; le balayage lui-même n'a pas été rejoué au
doigt.

### 2026-12-18 — M42.8 : la conversation ignorée, et M42 construite

Ignorée, une conversation le dit en tête de son fil, dans une carte en verre
(`conversations/carte-ignoree.tsx`) : par qui, ce que cela veut dire, la raison quand Relvo en a
écrit une, ce qu'elle n'importe plus, sa nature en puce, et « Réactiver » — le geste de la liste
et du menu (`hooks/use-sourdine.ts`). L'en-tête ne redit plus rien, la zone de réponse est
absente. Les badges d'avis (`avis-badges.tsx`), que plus rien ne lisait, sont retirés ; le
cliquet de l'ancien rendu recule encore d'un fichier. Vérifié à l'écran contre `P-Ignoree` sur
la seule conversation ignorée de la démonstration (ignorée par le dirigeant, sans nature) ; le
cas « par Relvo, avec sa nature » est tenu par le rendu du composant en test. « Réactiver » n'a
pas été déclenché : c'est le geste déjà vérifié depuis la liste (M41.6).

M42 est construite sur la branche ; ses choix de construction sont dans l'épique, à valider.

### 2026-12-18 — M43.3 : l'historique des échanges, côté serveur

M42 est validée (« Tes choix me vont »). M43 commence par son historique, dont le portail a
besoin pour ses « Derniers échanges ». La question laissée par l'épique est tranchée à
l'ouverture : un échange reste tant que le compte existe, rien ne s'efface à la main (`ecarts`).
Une table (`relvo_exchanges`), un domaine qui garde l'échange tel qu'on le lui donne
(`domain/echanges.ts`), et l'application qui sait le lire : chaque tour s'enregistre à la fin du
flux, avec ce qui en est sorti — une ligne par geste, leur compte en une phrase
(`lib/echange-resultats.ts`). Un geste annulé se retient ; un échange relu est épuré de ce que
le nettoyage a effacé depuis, et récrit sans (`lib/echange-epuration.ts`). Le stockage sur
l'appareil part (IndexedDB, sa bibliothèque), le titre demandé au modèle aussi : l'intitulé, ce
sont les premiers mots du dirigeant, comme sur les planches. Invariants n° 23, 24 et 36 récrits.
La page de l'historique lit le serveur dans son rendu d'avant : M43.4 la redessine. Vérifié en
local par un vrai tour (une tâche créée, annulée depuis le fil, l'échange rouvert et relu dans
l'historique).

### 2026-12-18 — M43.1 : le portail unique

L'écran de l'échange est redessiné d'après `R-Nouveau`, `R-Calme` et `R-Fil` : plus de ciel, un
en-tête à trois gestes (fermer, l'historique, les instructions). « Relvo vous demande » remplace
le bloc violet d'avant — une ligne par échange de Relvo, une ligne vivante avec sa barre pour une
lecture qui tourne (`relvo-demande.tsx`, `demandesDuPortail`) — ; dès qu'on lui parle, elles se
replient en une seule sous l'en-tête, hors du fil. L'échange vide pose « Que puis-je faire pour
vous ? », des pilules de verre et les derniers échanges, lus du serveur (M43.3). Le fil : bulle
violette du dirigeant, Relvo à nu sous son étiquette ; les blocs d'action et la carte d'un message
restent pour M43.5. La saisie est neuve (`saisie-relvo.tsx`) et porte déjà la dictée — son voile
est M43.8. Les règles sont pures (`lib/relvo-portail.ts`). Vérifié en local : l'échange vide, la
ligne repliée puis dépliée, une suggestion posée dans le champ, un vrai tour qui liste trois
tâches.

### 2026-12-18 — M43.2 : un échange de Relvo, à part et nommé

La page d'un échange de Relvo suit `R-Echange`, `R-Echange-Fin` et `R-Lecture` : la flèche, son
nom, et dessous où il en est (`etatDeLEchange`). Les pièces d'un fil sont mises en commun avec le
portail (`relvo-chat/tour.tsx`). La question se pose dans un bloc violet cerné — des réponses en
lignes blanches, ou des cases et un bouton qui dit ce qu'il crée (`question-de-relvo.tsx`) ; « Je
vous l'écris » amène dans la saisie du bas, qui ne quitte plus l'écran. Ce que Relvo fait d'une
réponse est un bloc d'action, ce qu'il note une phrase ; après la dernière, il le dit et rend la
page d'où l'on vient, nommée. La lecture d'une boîte est une carte vivante neuve
(`lecture-vivante.tsx`), la même quand Relvo en parle dans le fil. L'ancien composer
(`recipient-composer.tsx`), `prise-en-main.tsx` et le formulaire à cocher d'avant sont supprimés ;
`EtapeFormulaire` et `CarteVivante` ne servent plus qu'aux écrans pas encore reconstruits. Vérifié
en local sur la prise en main ; la lecture, que la base locale n'a pas, par le rendu en test.

### 2026-12-18 — M43.4 : relire un échange

L'historique garde désormais **tout** échange : ceux du dirigeant (M43.3) et ceux de Relvo une
fois terminés, que le domaine regroupe sans rien persister de plus (`echangesTerminesDeRelvo`) —
une lecture finie dit ce qu'elle a compté, des questions répondues combien de réponses sont
notées. La page suit `R-Historique` : « Nouvel échange » en pointillé, puis des lignes de verre,
les mêmes que sous « Derniers échanges » du portail, qui mêle maintenant les deux. Un échange
relu est un écran poussé (`R-Relu`, `R-Relu-Lecture`) : son nom, quand et ce qui en est sorti
dessous, puis la carte « Ce qui en est sorti » avant le fil. Vérifié en local : l'historique, et
un échange relu après un vrai tour qui passe un sujet en urgent ; l'échange de Relvo terminé, que
la base locale n'a pas, par les tests du domaine et du rendu.

### 2026-12-18 — M43.5 : Relvo agit, Relvo retrouve un message

Le fil de l'échange quitte entièrement l'ancien rendu. Un geste de Relvo est un bloc violet
cerné (`R-Action`) dont la phrase est celle de l'échange relu, avec « Voir » et « Annuler » en
pilules ; les gestes qui se suivent se lisent d'abord, puis ce qu'ils ont touché, une fois. Ce
qu'il fait tient en une ligne sous un anneau, ses recherches en une ligne qui les compte, et un
message qu'il désigne est une carte de verre qui nomme ses pièces jointes (`R-Messages`) — le
domaine les lui donne (`getMessagesDesignes`). Les règles sont pures (`lib/echange-fil.ts`).
Vérifié en local sur deux vrais tours : un sujet remis en priorité normale, un message retrouvé.

### 2026-12-18 — M43.6 : le bouton du dock

Rien à redessiner : le disque du dock est celui de `R-Dock` depuis M35 — pastille rouge, ondes,
les deux à la fois. Ce que M43.6 ajoute est la tenue de la règle : la pastille et la ligne
repliée du portail comptent les mêmes échanges et le disent des mêmes mots (une seule fonction),
un test du domaine vérifie l'accord sur un cas mêlé, et le prochain parcours — M46 — n'y
comptera pas. Vérifié en local : la pastille de la prise en main, sur l'accueil.

### 2026-12-18 — M43.8 : la dictée, toute la page écoute

Le voile d'écoute prend le rendu de `R-Ecoute` : un violet profond recouvre la page, le micro au
trait dans un disque blanc entre deux anneaux qui respirent, « Je vous écoute », « Relâchez pour
envoyer ». Un seul écran pour la saisie de l'échange et pour le disque du dock ; les ondes, le
point de chute et la pilule noire de l'ancien voile sont retirés, CSS compris. Vérifié en local
avec un faux micro : maintenu, relâché, puis la phrase d'échec d'un son sans parole — depuis la
saisie et depuis le dock. M43.7 (les instructions) vient après : elle attend une réponse du
dirigeant sur ce que deviennent les instructions qui valent partout quand « Général » disparaît.

### 2026-12-18 — M43.7 : les instructions qui valent partout

Le dirigeant a tranché : **elles vivent hors de tout dossier**, et **celles de « Général »
restent** au passage d'un compte aux activités (`ecarts`). Le modèle suit : une instruction peut
n'avoir ni dossier ni activité — la base le vérifie, et ne l'accepte que pour une instruction —,
et un seul filtre du domaine dit ce qui vaut partout (sans domicile, ou de « Général » tant
qu'un compte a son arbre) : la page, la lecture, la fiche d'un sujet et la prise en main le
lisent. Le passage sort les instructions de « Général » avant de le supprimer ; le relevé les
compte sous « Ce qui vaut partout ». La page prend le rendu de `R-Instructions` : une phrase par
instruction, le crayon, une feuille à un seul champ où l'on désactive et où l'on supprime — le
composant servira tel quel à l'onglet Instructions d'une activité (M45.3). Relvo écrit une
instruction « partout » quand on le lui dit, et la retrouve dans sa Mémoire. Invariant n° 42
récrit. ⚠️ Une migration de plus sur la branche (`…_m43_instructions_partout`), additive.
**M43 est construite** : reste la validation du dirigeant.

### 2026-12-19 — M44.3 : la page Assistant

M43 est validée (« Tes choix me vont »). À l'ouverture de M44, le dirigeant a tranché la fiche
d'un contact : **comme la planche** — une ligne vers sa conversation, ses sujets en cours
(`ecarts`). La règle « purement informative », crue absente à l'enregistrement, est bien dans le
code : l'épique est corrigée.

Assistant prend le rendu de `M-Assistant` à une adresse à elle, `/assistant` : trois cartes en
verre, un réglage chacune — l'assistant, les notifications de ce téléphone, l'espace en
pourcentage —, et sous chaque nom la phrase de Relvo, qui suit l'état (coupé, iPhone sans
l'application, espace plein). Préférences et Usage ne sont plus des pages : leurs adresses y
mènent, et « Usage » quitte Paramètres. L'en-tête des écrans poussés, écrit pour l'échange,
passe dans `layout/` : les pages de Paramètres le partagent. Le lien vers le parcours
« Installer Relvo » attend M46. Vérifié en local : la page, à côté de la planche.

### 2026-12-19 — M44.4 : le Profil

Le Profil prend le rendu de `M-Profil` : un formulaire nu sur le fond — prénom et nom côte à
côte, l'e-mail, « Enregistrer » —, puis la ligne « Mot de passe », qui pousse l'écran de
`E-Changer` : l'actuel avec « Oublié ? », le nouveau, « 8 caractères au moins ». Cet écran est
aussi M48.4 : il est fait ici, la ligne ne pouvait pas ouvrir le vide. Deux pièces communes en
sortent : **le champ nommé** (`shared/champ`), que reprendront le formulaire d'un contact et
les écrans d'entrée, et **la ligne de réglages** (`parametres/ligne`). Vérifié en local : les
deux écrans, à côté de leurs planches.

### 2026-12-19 — M44.5 : l'annuaire

Contacts prend le rendu de `M-Contacts` : la recherche « Nom ou entreprise », deux onglets
soulignés avec leur compte, « Ajouter un contact » en première ligne, puis une carte en verre
par lettre. Une ligne dit le nom, l'entreprise et le rôle, et porte au bout un point à la
couleur de chaque activité que le contact sert — une lecture du domaine les donne d'une requête
(`listerAnnuaire`). Dès qu'on cherche, il reste ce qui est trouvé, compté, le passage marqué
dans le nom. « À compléter » reste sur la ligne d'une fiche que Relvo a créée et que personne
n'a vérifiée : les planches ne la dessinent pas, `04` la demande — à confirmer. L'ancien
annuaire sous le ciel et son cache sont retirés ; le plafond de l'ancien rendu descend d'un
fichier. Vérifié en local : la liste, une recherche qui trouve, une qui ne trouve rien.

### 2026-12-19 — M44.6 : les groupes de la messagerie

L'onglet Groupes prend le rendu de `M-Contacts-Groupes` : une phrase, puis une carte en verre,
la ligne d'un contact — le pictogramme d'un groupe, son nom, « Dernier message hier ». Un
groupe s'ouvre sur sa conversation, d'où la flèche ramène à l'onglet ; ignoré, il le dit. Le
point au bout de la ligne est l'activité des sujets que le groupe nourrit : le modèle ne donne
pas d'activité à un groupe (`listerGroupes`, dans le domaine). Vérifié en local : la liste, un
groupe ignoré ouvert et le retour.

### 2026-12-19 — M44.7 : la fiche d'un contact

La fiche prend le rendu de `M-Contact`, comme le dirigeant l'a tranché : sans ciel, qui c'est,
ce que Relvo en sait, puis sa conversation, ses coordonnées, ses sujets en cours et la note du
dirigeant. Une seule lecture dans le domaine (`ficheDuContact`) : la fiche, ses activités, les
conversations où il est seul en face du dirigeant, la coordonnée d'où est parti son dernier
message, ses sujets en cours. Aucun message ne s'y lit. Le crayon ouvre
`/contacts/[id]/modifier`, qui porte encore le formulaire d'avant : M44.8 le redessine.
Vérifié en local : deux fiches, la note écrite puis retirée, la conversation et un sujet
ouverts depuis la fiche et leur retour, le crayon.

### 2026-12-19 — M44.8 : modifier, créer, supprimer un contact

L'écran « Modifier le contact » et la feuille « Nouveau contact » prennent le rendu de leurs
planches, sur les mêmes champs (`contacts/contact-champs.tsx`, `lib/contact-saisie.ts`). Le
domaine accepte le rôle corrigé par le dirigeant (`updateContact`, `completeContact`,
`createContact`) ; les activités passent par `setContactActivities`, seulement s'il y a
touché. La feuille remplace aussi le dialogue qui enregistrait un inconnu depuis une
conversation. Partis : la page `/contacts/nouveau` (redirigée), l'ancienne fiche à ciel, ses
champs multiples, le dialogue de création. Vérifié en local : un rôle corrigé, une adresse
incomplète refusée, un contact ajouté avec son activité, puis supprimé après confirmation.

### 2026-12-19 — M44.9 : Rechercher n'est plus une page

La page `/recherche` et sa ligne dans Paramètres sont parties : chaque liste a sa recherche.
L'adresse redirige vers la page Sujets, qui cherchait déjà la même chose. Usage et Préférences
étaient parties avec M44.3. **Canaux reste** : ce qui la remplace est M45 (les messageries dans
chaque activité) ; l'item se ferme avec elle.

### 2026-12-19 — M44.1 : Paramètres compte, et alerte

La page prend la ligne de réglages commune (`parametres/ligne`) et dit, sous chaque nom, ce
que la page tient : « 3 boîtes e-mail · WhatsApp », « 20 contacts · 2 groupes ». Une boîte à
reconnecter passe devant, en ambre, derrière son pictogramme. Les chiffres sortent d'une
lecture du domaine (`chiffresDeParametres`), les phrases de `lib/parametres.ts`. Activités,
Bilan et Parcours prendront leur ligne avec leurs pages. Vérifié à l'écran : la page, ses
comptes ; l'alerte l'est par un test de rendu — le jeu de démonstration n'a pas de boîte en
erreur.

### 2026-12-19 — M45.1 : l'arborescence activités › dossiers

La page `/activites` s'ouvre depuis Paramètres, qui prend sa ligne « Activités » et compte les
activités du compte. Une bande par activité, à sa couleur, dit ses messageries et ses dossiers
et ouvre sa fiche (M45.3) ; son chevron replie ses dossiers, l'appareil le retient ; un dossier
ouvre la page Sujets filtrée sur lui. La lecture est dans le domaine (`arbreDesActivites` :
les activités, leurs boîtes reliées, WhatsApp, leurs dossiers et leurs sujets en cours), les
phrases dans `lib/construction.ts`. La ligne Messageries reste dans Paramètres jusqu'à ce que
l'onglet Messageries d'une activité remplace la page Canaux. Vérifié en local, sur trois
activités d'essai : l'arbre, le pli retenu, un dossier ouvert dans Sujets.

### 2026-12-19 — M45.3 : la fiche d'une activité

La fiche `/activites/[id]` s'ouvre depuis la bande d'une activité : un carré à sa couleur, son
nom, son métier, puis trois onglets — Messageries, Dossiers, Instructions — dont l'adresse
garde celui qu'on regarde. Une lecture du domaine (`ouvrirLActivite`) porte tout : les boîtes
qui servent l'activité, le WhatsApp du compte, ses dossiers, ses instructions. Une boîte dit
qu'elle est partagée, ou quand elle a reçu son dernier message. « Relier une boîte e-mail »
part chez Google et revient à la fiche ; la boîte sert l'activité d'où on l'a reliée
(`RetourConnexion` sait revenir à une activité). L'état d'une boîte se réconcilie avec son
fournisseur par un module commun (`server/boites.ts`), que la page Canaux lit aussi tant
qu'elle existe. Les instructions sont celles de M43.7, l'ajout après la liste. Vérifié en
local : les trois onglets sur trois activités, une boîte partagée, le départ vers Google et
la boîte préparée liée à son activité. Les feuilles d'une boîte et de WhatsApp sont M45.4 à
M45.6 ; le menu de la fiche vient avec M45.8.

### 2026-12-19 — M45.2 : une activité sans messagerie

Proposé par l'étude, construit tel quel. Une activité que ni boîte ni WhatsApp ne sert porte
« À relier » sur sa bande, dans l'arbre ; sa fiche ouvre l'onglet Messageries sur une carte
ambre — « Aucune messagerie », « Sans boîte ni WhatsApp, je ne peux rien ranger dans cette
activité. », et « Relier une boîte e-mail » en bouton plein. Rien n'est bloqué : ses dossiers
et ses instructions restent ouverts. Vérifié en local sur une activité sans messagerie.

### 2026-12-19 — M45.4 : une boîte

Toucher une boîte, sur la fiche d'une activité, ouvre sa feuille : son état (« Connectée »,
et quand elle a reçu son dernier message), « Elle sert à » avec ses activités nommées, et
« Retirer cette boîte ». « Modifier » montre un interrupteur par activité du compte ; le jeu
part en entier (`setChannelActivities`, déjà journalisé) et « Enregistrer » reste éteint tant
que rien n'a changé. Le retrait est celui de la page Canaux (`deleteChannelAction`), derrière
la feuille de confirmation en rouge. La règle proposée par l'étude — changer les activités
d'une boîte ne déplace pas ce qui est déjà rangé — est dans `04`. Vérifié en local : une boîte
branchée sur une seconde activité dit « sert aussi à… » dans la liste, puis débranchée ; le
retrait n'a pas été confirmé en local, où le stockage est celui de la production.

### 2026-12-19 — M45.5 : une boîte à reconnecter

Une boîte dont le fournisseur ne dit plus « connectée » passe devant tout le reste : sa ligne
dit « À reconnecter · plus rien depuis hier », le point d'exclamation cerclé à la place du
chevron ; sa feuille dit « Google ne me laisse plus lire cette boîte », depuis quand, et
« Reconnecter avec Google » rouvre le consentement sur la même adresse — le retour ramène à
la fiche de l'activité (`reconnectChannelAction` prend la page de retour, vérifiée). Une boîte
que l'agrégateur lit encore dit « Reconnecter », sans nommer Google : sa migration reste la
question de M45.10. Vérifié en local sur une boîte d'essai mise en panne par le domaine : la
ligne, la feuille, le départ vers Google sur la bonne adresse.

### 2026-12-19 — M45.6 : WhatsApp

La ligne de WhatsApp, sur la fiche d'une activité, porte l'interrupteur de cette activité ;
le reste de la ligne ouvre sa feuille — « Connecté », son numéro et son dernier message, « Il
sert à » et un interrupteur par activité, « Retirer WhatsApp ». Un interrupteur agit tout de
suite (`serveActivity`, déjà journalisé) et bouge sans attendre le serveur ; la ligne et la
feuille partagent le même état. Reconnecter et retirer sont les gestes d'une boîte, écrits une
fois (`useGestesDeBoite`). Sans WhatsApp relié — aucune planche ne le montre —, une ligne
« Relier WhatsApp » ouvre l'écran du code de l'agrégateur, et WhatsApp sert l'activité d'où
l'on part. Vérifié en local : branché puis débranché d'une activité, depuis la ligne et depuis
la feuille ; l'onglet recompte.

### 2026-12-19 — M45.7 : créer un dossier, le changer d'activité

« Ajouter un dossier » suit les dossiers, dans l'arbre et dans l'onglet Dossiers ; la feuille
« Nouveau dossier » prend un nom, une activité — celle d'où l'on vient déjà prise — et une
icône parmi douze, qui ont maintenant un nom pour un lecteur d'écran. Dès qu'il y a plusieurs
activités, une ligne de dossier porte une poignée et se glisse d'une activité à l'autre dans
l'arbre : les capteurs, la miniature et la consigne sont ceux du glisser de l'accueil,
généralisés d'un cran (`ConsigneDeGlisser`, `Miniature nue`). La poignée ouvre « Changer
d'activité », qui dit ce que le dossier emporte — le domaine compte maintenant tous les sujets
d'un dossier, pas seulement ceux en cours. Le même geste des deux côtés (`useDeplacement`), et
le bandeau annule. Sur la fiche, où rien ne se glisse, la ligne maintenue ouvre la feuille
(`use-appui-long`). Vérifié en local : un dossier créé, déplacé par la feuille, ramené en le
glissant. Renommer et supprimer un dossier n'ont pas de planche : noté dans l'épique.

### 2026-12-19 — M45.8 : supprimer une activité

Le bouton aux trois points de la fiche ouvre la feuille de toutes les fiches : Renommer, et
en rouge Supprimer l'activité — absent quand c'est la dernière. La suppression n'efface rien
(`deleteActivity`, M36.9) : la feuille dit ce que l'activité porte, compté par le domaine
(`contenuDeLActivite`, lu avec la fiche), demande quelle activité le reçoit, et le bouton
rouge reste éteint tant que rien n'est choisi ; ensuite on revient à l'arborescence. Les
gestes de dossier et d'activité font maintenant relire tout le compte : chaque ligne de sujet
porte son dossier et la couleur de son activité. Vérifié en local : une activité renommée, une
activité d'essai supprimée — ses dossiers et sa boîte ont rejoint l'autre. Changer la couleur
ou le métier n'a pas de planche : noté dans l'épique.

### 2026-12-19 — M44.9 : la page Canaux se retire

Les messageries vivent dans la fiche de chaque activité : la page Canaux et ses cinq boutons
sont supprimés, `/canaux` et `/parametres?tab=canaux` mènent à Activités, la ligne Messageries
quitte Paramètres. La ligne Activités dit « 3 activités · 6 boîtes e-mail · WhatsApp », et
porte l'alerte d'une boîte à reconnecter ; la bande de l'activité concernée dit « À
reconnecter » dans l'arborescence — la règle est écrite une fois dans le domaine
(`messagerieAReconnecter`). Ce que la page faisait en passant est dans la fiche d'une
activité : reprendre une lecture en panne, demander celle qui manque, se rafraîchir au retour
du fournisseur et pendant la lecture (`server/boites.ts`). Un retour de connexion dont on a
perdu l'origine dit son motif sur la page Activités. Le cliquet de l'ancien rendu descend de
49 à 45. M35.5 et M44.9 n'attendent plus rien. Vérifié en local : Paramètres en alerte, la
bande, les redirections, le motif d'un retour perdu.

### 2026-12-19 — M45.3 : « Voir » mène aux instructions de l'activité

Dans l'échange, une instruction posée pour une activité n'avait rien à ouvrir. Sa sortie garde
maintenant l'activité (`activityId`, optionnel : les échanges d'avant se relisent tels quels),
et « Voir » ouvre la fiche de l'activité à l'onglet Instructions.

### 2026-12-19 — M46.1 : le moteur d'un parcours

L'état d'un parcours vit sur le compte (`AccountParcours`, `domain/parcours.ts`) : proposé,
l'écran où l'on s'est arrêté avec ce qui a été saisi en route, fait. La trace des diapositives
(`welcome_seen_at`) y est reprise par la migration ; la colonne reste jusqu'à M49.8, parce que
l'application d'avant la lit pendant le déploiement. Côté écran : les règles pures
(`lib/parcours.ts` — où l'on reprend, la barre, ce que Relvo ouvre de lui-même, ce qui suit),
le cadre de tous les écrans (`parcours/ecran.tsx` : la croix ou la flèche, la barre, le nom,
un dessin ou une question, une action et au plus un second geste), l'état à l'écran
(`hooks/use-parcours.ts`) et la route `/parcours/<clé>`, hors du groupe (app), donc sans dock.
Sortir d'un parcours est une navigation complète (`PITFALLS.md` #60). Le registre est vide :
chaque parcours y entre avec son item. `05` §11.11 dit ce qu'est un parcours ; `02` dit son
état. Tenu par `parcours.test.ts` des deux côtés, sur un registre d'essai.

### 2026-12-19 — M46.3 : « Découvrir Relvo »

Six écrans dessinés à main levée remplacent les six diapositives. Les tracés sont repris des
planches par un extracteur — géométrie intacte, couleurs passées en tokens (sept teintes de
dessin de plus dans `01-tokens`) — et le logo se pose par-dessus depuis son composant. La
garde du cadre demande au moteur ce que Relvo ouvre de lui-même (`parcoursAOuvrir`) : à la
première connexion, ce parcours. `/bienvenue` y mène ; les diapositives, leur action, leur
ciel plein et l'étape-formulaire, qui n'avait plus d'autre emploi, sont retirés. Le cliquet de
l'ancien rendu descend de 45 à 43. Le dernier écran proposera « Créer une activité » dès que
ce parcours existera (M46.4). Vérifié en local : les six écrans contre leurs planches, la
reprise à l'écran atteint, la garde sur un compte qui ne l'a jamais ouvert, « Plus tard » qui
ramène à l'accueil sans y revenir.

### 2026-12-19 — M46.4 : « Créer une activité »

Six écrans : le nom, la couleur — montrée sur une tâche et un sujet —, le métier, la
messagerie, les dossiers, la fin. Les douze métiers et leurs dossiers types (M36.12) vivent
dans le domaine. La messagerie se note sans se relier : une table nouvelle,
`noted_inboxes`, et la boîte reliée plus tard sert les activités qui l'avaient notée — au
retour de Google comme à celui de l'agrégateur. L'activité se crée d'un geste, en entier, en
entrant sur le dernier écran (`fonderLActivite`) : elle, ses dossiers, ce qui est déjà relié,
ce qui est noté. Le script de prise en main perd ses trois premières questions — métier,
dossiers, première règle — et ne demande plus que la boîte ; les secteurs du compte se lisent
désormais du métier de ses activités. « Ajouter une activité », sur la page Activités, lance
le parcours (M45.9). Le champ et la grille d'icônes d'un dossier sont extraits de la feuille
« Nouveau dossier » et servent les deux. Vérifié en local, sur le compte de démonstration :
les six écrans contre leurs planches, la reprise, un nom déjà pris, une adresse mal écrite,
« Créer une autre activité », le retour sur la page Activités ; l'activité d'essai est retirée
par le domaine. Les choix de construction sont dans l'épique.

### 2026-12-19 — M46.5 : « Relier une boîte e-mail »

Sept écrans : ce que Relvo fera, les quatre captures de Google avec le geste désigné, les
activités servies, la lecture. Avant de partir chez Google, le compte garde la boîte préparée,
l'activité d'où l'on vient et la page de retour ; le relais ramène au parcours, qui reprend au
bon écran (`repriseDeLaBoite`) — l'écran « Il manque une case. » quand les deux autorisations
ne sont pas données, et la même carte pour tout autre échec. La boîte reliée demande ses
activités, puis le parcours montre la lecture : la carte vivante de l'échange et les premières
tâches relevées. Il se lance à la fin de « Créer une activité », pour l'adresse qu'elle a
notée, et depuis la fiche d'une activité, dont la feuille est retirée. Le script de prise en
main disparaît du domaine avec ses deux dernières questions ; une migration écarte celles qui
restaient ouvertes. Préparer une boîte et partir chez Google tient en une fonction
(`relierUneBoiteGmail`), que l'action d'avant et celle du parcours appellent. Vérifié en local,
sur le compte de démonstration : les écrans contre leurs planches, les deux écrans d'échec, la
boîte reliée et ses cases, la lecture, le retour vers la fiche. ⚠️ Le départ réel chez Google
et son retour ne se vérifient pas en local : à faire sur un téléphone avant la mise en
production. Les choix de construction sont dans l'épique ; M46.12 (refaire les captures)
reste ouvert.

### 2026-12-19 — M46.6 : la fin d'une lecture

Tranché en route par le dirigeant : l'annonce remplace la question de fin de lecture, et une
lecture sans rien à faire ne notifie pas (`ecarts`). La lecture finie, son échange montre un
écran et non un fil : « C'est lu. Voici ce que vous avez à faire. », trois chiffres, les
premières tâches, « Voir mes tâches » ; ou « Rien ne vous attend. », avec « Lire deux semaines
de plus » et « Relier une autre boîte ». Le bilan se lit du domaine (`domain/lecture-finie.ts`) :
les tâches que Relvo a relevées dans cette boîte et qui restent ouvertes — le parcours « Relier
une boîte e-mail » compte désormais les mêmes. L'annonce est une question sans réponse, posée à
la clôture seulement s'il y a des tâches, close quand l'écran s'affiche ; l'issue « lecture
étendue » d'une réponse disparaît, « deux semaines de plus » est un geste à lui. Vérifié en
local, sur le compte de démonstration : les deux écrans contre leurs planches, la ligne du
portail, le badge qui s'éteint à l'ouverture ; les lectures d'essai sont retirées. ⚠️ « Lire
deux semaines de plus » n'a pas été touché en local — il lancerait une vraie lecture chez le
fournisseur ; le domaine le tient par ses tests. Les choix de construction sont dans l'épique.

### 2026-12-19 — M46.7 : « Relier WhatsApp »

La documentation de l'agrégateur lue d'abord : sa page de connexion accepte `disabled_options`,
et retirer `qrcode_auth` laisse le code seul — c'est ce que la décision du dirigeant demandait.
Trois écrans : ce qui va se passer et ce qu'il faut savoir, où le code se saisit dans WhatsApp,
« WhatsApp est relié ». Le départ garde sur le compte l'activité et la page de retour ;
l'agrégateur ramène au parcours. WhatsApp sert l'activité d'où on le relie, sinon toutes.
Relier WhatsApp tient en une fonction (`relierWhatsApp`), et la fiche d'une activité lance le
parcours ; relié, il sort de la chaîne, et « Pendant que je lis : Relier WhatsApp » s'affiche
à la fin de « Relier une boîte e-mail ». Un test a attrapé une garde trop large sur les pages
de retour (`in` sur un objet acceptait `toString`) : corrigée. Vérifié en local, sur le compte
de démonstration : les trois écrans. ⚠️ Le départ chez l'agrégateur, la page au code seul et
le retour ne se vérifient pas en local — il faut un vrai numéro : à faire sur un téléphone
avant la mise en production. Les choix de construction sont dans l'épique.

### 2026-12-19 — M46.8 : « Installer Relvo »

Quatre écrans sur iPhone — l'icône sur l'écran d'accueil, Partager dans la barre de Safari,
« Sur l'écran d'accueil » dans la feuille de partage, puis « Me voilà sur votre écran
d'accueil. » et « Je vous préviens ? » ; deux ailleurs, où le téléphone installe d'un geste.
Ce qui n'était pas dessiné et qu'il a fallu construire : sur iPhone le parcours commence dans
Safari et ne peut finir que dans l'application installée, qui ne partage rien avec lui —
c'est le compte qui garde où l'on en est, et l'application rouvre le parcours une fois. Les
notifications se demandent là et plus dans l'échange : l'invitation et sa règle « reproposer »
sont retirées. La carte d'Assistant mène au parcours quand l'iPhone n'a pas l'application
(reliquat de M44.3). Une seule détection de « Relvo est installé », que la hauteur du cadre
lit aussi ; les petits nombres en lettres écrits une fois (`lib/nombres.ts`). Vérifié en
local, iPhone et Android émulés : les écrans contre les planches, la reprise depuis l'accueil
(une fois, pas deux), la carte d'Assistant. ⚠️ Rien de cela n'a tourné sur un vrai téléphone :
à essayer avant la mise en production. Les choix de construction sont dans l'épique.

### 2026-12-19 — M46.2 : où retrouver les parcours

Une liste, lue en trois endroits : la page Parcours derrière Paramètres (faits, à faire,
« Rejouer »), la ligne de Paramètres et sa pastille, la ligne du prochain parcours chez Relvo.
Un parcours est fait quand il a été joué ou quand le compte a déjà ce qu'il sert à faire —
une seule règle le dit, que la chaîne lit aussi (elle l'écrivait à part, trois fois). Dans un
échange, Relvo propose le parcours par un outil et le fil en fait une carte ; essayé au banc
(`eval:echange`, quatre cas dont les deux nouveaux, tous réussis) : la description de l'outil
suffit, la consigne commune n'a pas bougé et son budget non plus. Vérifié en local : la page
contre `B-Retrouver-Plus`, Paramètres contre `M-Menu`, le portail contre `B-Retrouver-Relvo`,
et la question « Comment je relie WhatsApp ? » posée à l'écran. Les choix de construction
sont dans l'épique.

### 2026-12-19 — M46.11 (et M38.11) : la chaîne, et l'accueil tant que rien n'est relié

La chaîne existait déjà pièce par pièce — chaque dernier écran propose le suivant, la ligne
chez Relvo et le compte de Paramètres gardent ce qui reste ; un test la tient maintenant d'un
bout à l'autre. Restait l'accueil d'un compte qui n'a rien relié : les cases à zéro et la
carte « Reliez votre première boîte », qui lance les deux parcours (planche `B-Plus-Tard`,
c'est aussi M38.11). Elle ne se montre que si rien n'est à faire : la page ne demande ce qui
est relié que dans ce cas. `B-Accueil-Lecture` ne demandait rien de neuf — l'accueil ne montre
pas la lecture, le disque du dock respire —, un test le tient. Vérifié en local sur un compte
vide, contre la planche.

### 2026-12-19 — M46.9 (et M37.7) : « Ce qui change »

Le parcours de la mise à jour, huit écrans, contre les planches `B-Change-*`. Il ne s'ouvre pas
à une date : le domaine dit quand un compte est passé aux activités (`passageDuCompte`,
l'instantané appliqué), et le moteur l'ouvre une fois à la connexion qui suit — avant tout autre
parcours ; un compte né avec les activités ne le voit pas, ni dans sa liste. L'écran 5 lit les
activités du compte telles qu'elles sont ; une boîte qui en sert plusieurs s'y vérifie, par le
geste de sa feuille. Deux dessins sont repris de « Découvrir Relvo », deux miniatures —
l'accueil, le Bilan — sont dessinées, avec des chiffres d'exemple. L'écran des repères nomme
les mots d'avant : le test du vocabulaire les admet là seulement. Essayé en local sur le compte
de démonstration, qui est passé : ouverture une fois, « Plus tard », la vérification d'une
boîte partagée sans rien changer, la fin, et « Rejouer » depuis la page Parcours. À trancher :
« Rien n'a été perdu. », alors que le passage relève ce qui ne passe pas.

### 2026-12-19 — M46.10 : toute mise à jour est un parcours

Rien à construire de plus que ce que M46.1 et M46.9 avaient posé : il restait à le prouver. Un
test ajoute au registre réel une mise à jour factice, datée, et la fait passer de bout en
bout — ouverte une fois aux comptes qui existaient, jamais aux autres, reprise où on l'a
quittée, listée, comptée dans Paramètres, proposée chez Relvo, rejouée, hors de la chaîne. Il
tient aussi que le moteur — le hook, le cadre d'un écran, la page, l'état du domaine — ne nomme
aucun parcours.

### 2026-12-19 — M47.1 : les définitions, et le relevé quotidien

Les sept définitions du Bilan sont tranchées et écrites (`04` §15). En les écrivant, un constat :
ni les tâches ni le journal ne tiennent six semaines — un sujet effacé emporte les deux. Le
dirigeant a tranché pour un relevé quotidien : une ligne par compte et par jour, des nombres
seuls, que le nettoyage n'efface pas. Les tâches et les sujets y sont tenus par la base, par
deux triggers ; ce que Relvo lit et prépare, par son geste ; l'étoile d'une semaine finie, par
le cron du matin, avant le nettoyage. La migration reprend l'existant. Les choix de
construction sont dans l'épique.

### 2026-12-19 — M47.2 : l'efficacité

La part de ce qui était à faire jusqu'à maintenant et qui est fait : les tâches cochées depuis
lundi, lues du relevé, sur elles-mêmes et ce qui reste ouvert — en retard, du jour, sans date.
Ce qui est daté plus tard se compte à part, et l'écran saura dire « demain » quand tout l'est.
Sans rien à faire ni rien de fait, il n'y a pas de chiffre. Sept tests, dont celui de l'épique :
à jour avec des tâches demain, cent pour cent.

### 2026-12-19 — M47.3 : la performance

Le rythme des sept derniers jours face à l'habitude des six semaines qui les précèdent, tous
les jours comptés, lus du relevé. Un compte de moins de six semaines se compare aux jours qu'il
a ; avant deux semaines de relevé, ou quand l'habitude est vide, la mesure ne dit rien — aucun
écart ne se calcule sur zéro. Six tests, dont un journal construit jour par jour.

### 2026-12-19 — M47.4 : l'élan

Six semaines de tâches faites, lues du relevé, celle en cours la dernière. Le trait de la
moyenne est celui des semaines finies que le compte a vécues : la semaine en cours, pas finie,
ne le tire pas vers le bas. L'étoile se lit du jugement gardé sur le dimanche ; la dernière
semaine finie, entre minuit et le cron du matin, se lit à l'instant par le même calcul. Une
semaine jamais jugée n'a pas d'étoile. Six tests.

### 2026-12-19 — M47.5 : la pression, et la réponse

Quatorze jours du relevé, un point par jour, pour les tâches puis pour les sujets : ce qui
arrive, ce qui est résolu, le solde. Le verdict se lit du solde rapporté à ce qui est arrivé,
par deux seuils — dix et quarante pour cent pour les tâches, trente et soixante-dix pour les
sujets, qui se terminent plus lentement. Les quatre verdicts sont atteints par les chiffres des
planches, dans les deux familles ; les bornes ont leur test. Six tests.

### 2026-12-19 — M47.6 : ce que Relvo a fait

La seconde famille de chiffres : les messages reçus que Relvo a lus, ceux qui ne demandaient
rien — sa lecture n'en a tiré aucune tâche —, les réponses qu'il a préparées. Depuis le premier
du mois, ou depuis toujours. Ils se lisent du relevé, pas du journal comme l'épique le
prévoyait : le journal part avec ce que le nettoyage efface, le relevé reste. Quatre tests, dont
un passage du nettoyage qui ne change rien.

### 2026-12-19 — M47.7 : l'écran du Bilan

L'écran existe à `/bilan`, poussé, avec le dock (Paramètres allumé) ; la redirection vers l'accueil est retirée. Il lit tout d'une lecture du domaine (`lireLeBilan`) et ne compte rien : deux indicateurs (l'anneau de l'efficacité, la jauge de la performance), l'élan en six barres avec sa moyenne et ses étoiles, les deux panneaux à faire glisser (tâches, sujets — deux courbes, le solde, le verdict), puis la zone de Relvo et son segment « Ce mois / Tout ». Mots et géométrie purs dans `lib/bilan.ts`, tenus par `apps/web/test/bilan.test.ts` (26 tests : l'aiguille et l'anneau aux points des planches, les hauteurs des barres, le tracé des courbes, les tons des verdicts, les cartes sans matière). Rendu en local dans quatre états — compte neuf, courant, à jour, dépassé — contre `M-Bilan`, `M-Bilan-AJour`, `M-Bilan-Largue`, `M-Bilan-Suite`. Suite web : 87 fichiers, 1277 tests verts ; types et eslint propres. Écarts consignés dans l'épique (titre plus grand, pression montrée dès qu'elle a de la matière, jauge bornée, phrases des cartes sans matière).

### 2026-12-19 — M47.8 : les accès au Bilan

Deux portes, un seul écran. Dans Paramètres, la ligne « Bilan » entre Contacts et Parcours, avec ses barres et « Cette semaine : 9 tâches faites » — le chiffre du Bilan (`efficaciteDeLaSemaine`). Sur l'accueil, sous les cases, la progression de la semaine (M38.10) : ce qui est fait, ce qui reste, une barre ; elle ouvre `/bilan?de=accueil`, dont la flèche ramène à l'accueil ; elle est servie du même cache que les trois listes (`cachedSemaine`) et ne se montre pas tant qu'aucune messagerie n'est reliée. L'invariant n° 43 la nomme. Le parcours « Ce qui change » : le rappel de son test est levé, et ses deux miniatures rendent désormais la ligne de l'accueil et les cartes du Bilan elles-mêmes (plus de tracé en double). Rendu en local contre `V-Jour`, `M-Menu`, `B-Change-1`, `B-Change-6`. Tests : `bilan.test.ts` (31), `parametres`, `parcours-liste`, `parcours-change` à jour.

### 2026-12-19 — M47.9 : le compte neuf

Le Bilan s'ouvre sur un compte sans historique. Une règle dit ce que chaque carte a de quoi montrer (`matiereDuBilan`) : l'efficacité attend la première tâche, la performance et l'élan deux semaines de relevé, la pression une messagerie reliée — ou quelque chose d'arrivé —, la zone de Relvo un premier message lu. Sans matière, une carte montre une phrase et aucun chiffre, pas même un zéro ; la pression mène au parcours « Relier une boîte e-mail ». Tenu par `bilan.test.ts` (32 tests). Rendu en local sur un compte vidé : conforme. Sur l'accueil d'un tel compte, la progression de la semaine ne se montre pas ; dans Paramètres, la ligne dit « Cette semaine : rien de fait encore ».

### 2026-12-20 — M48.1 : la connexion

Le tunnel prend le rendu de l'application : le fond à halos, ni ciel ni carte (`(auth)/layout.tsx`). Ses mots, ses adresses et ses refus sont purs (`lib/entree.ts`) ; un écran de formulaire est écrit une fois (`EcranDEntree`, `auth/ecran-d-entree.tsx` — le logo, le titre, une phrase, le pied), le bandeau d'un formulaire a trois tons (`FormBanner` : refusé, en attente, fait). La connexion : Google d'abord, à sa forme officielle — vérifiée à la source, les règles de marque de Google —, « ou », l'e-mail, le mot de passe et « Oublié ? ». Refusée, elle le dit dans le bandeau, garde l'adresse, vide le mot de passe et lui rend la main, et Google passe dessous (`placeDeGoogle`). Une action rend ce qui était écrit (`FormState.valeurs`, jamais le mot de passe) et pourquoi elle refuse (`code`). Rendu en local contre `E-Connexion` et `E-Connexion-Erreur`. Le cliquet de l'ancien rendu baisse d'un fichier. Quinze tests (`apps/web/test/entree.test.ts`).

### 2026-12-20 — M48.2 : l'inscription, et la demande notée

« Créer un compte » sur l'écran commun : Relvo s'y présente à la première personne, Google d'abord (« S’inscrire avec Google »), puis prénom et nom côte à côte, l'e-mail, le mot de passe et sa règle — huit caractères au moins. Une adresse déjà prise le dit dans le bandeau rouge, garde ce qui était écrit et cerne l'adresse. La demande partie, « Votre demande est notée. » : le second écran commun, celui d'une nouvelle (`EcranDeNouvelle` — une icône, un titre, une phrase centrés, la suite en bas), qui nomme l'adresse où l'e-mail arrivera. Cette adresse suit dans un témoin que seul le serveur lit, jamais dans l'adresse de la page. Se connecter avant que l'accès soit ouvert n'est pas une faute : le bandeau passe à l'ambre, l'adresse reste, Google se retire. Joué en local sur un compte d'essai, sans qu'aucun e-mail parte, contre `E-Inscription`, `E-Inscription-Existe`, `E-Attente` et `E-Connexion-Attente`. Trois tests de plus.

### 2026-12-20 — M48.3 : le mot de passe oublié

Cinq écrans, deux formulaires et trois nouvelles. « Mot de passe oublié » : la flèche ramène à la connexion, un champ, « Envoyer le lien ». Puis « Regardez vos e-mails. », qui dit « Si un compte existe pour <adresse>, un lien vient de partir. » — la même phrase que l'adresse ait un compte ou non, et l'action n'a qu'une réponse (`direDeLEnvoi`, tenu par un test). Le lien ouvre « Nouveau mot de passe », un champ et sa règle ; enregistré, « C’est changé. » et « Se connecter ». Un lien incomplet, expiré ou déjà utilisé montre « Ce lien ne marche plus. » (`auth/lien-perime.tsx`) : « Refaire une demande », ou retourner à la connexion. Un formulaire refusé repart de ce que le serveur lui rend (`cleDesValeurs`) : la valeur de départ d'un champ ne se change pas en cours de route. Joué en local d'un bout à l'autre — le lien lu dans le journal du serveur, aucun e-mail parti —, puis rejoué avec le même lien pour le voir refusé, contre `E-Oublie`, `E-Envoye`, `E-Nouveau`, `E-Change` et `E-Invalide`. Cinq tests de plus.

### 2026-12-20 — M48.5 : « E-mail vérifié »

L'écran que l'étude laissait à dessiner, tranché le jour même sur le modèle de « C’est changé. » : une coche dans son carré, « Votre e-mail est vérifié. », « Votre adresse est confirmée. », et « Continuer », qui mène à l'application. Un lien expiré ou déjà utilisé montre « Ce lien ne marche plus. », sans rien à refaire : il n'existe pas de geste pour redemander ce lien. C'était le dernier écran sur l'ancienne carte sous son ciel : elle est retirée (`auth/auth-card.tsx`), et un test tient qu'elle ne revient pas. Joué en local avec le lien du compte d'essai, puis rejoué pour le voir refusé. Deux tests de plus : vingt-cinq pour le tunnel.

### 2026-12-21 — M45.11 : le menu d'un dossier

Tranché le jour même, à l'ouverture de M37.8 : renommer un dossier, changer son icône, le supprimer n'avaient d'écran que sur l'ancienne fiche d'un dossier, qui part. Un dossier **maintenu** ouvre son menu, la feuille de toutes les fiches à son nom (`activites/menu-de-dossier.tsx`, règles dans `lib/construction.ts`) : « Modifier le dossier » — son nom et son icône, les pièces de « Nouveau dossier » —, « Changer d'activité » dès qu'il y en a une autre, « Supprimer le dossier » en rouge, qui dit ce que deviennent ses sujets (ils restent dans l'activité, sans dossier) et se confirme toujours. Le domaine savait déjà le faire (`updateFolderInActivity`, `deleteFolderInActivity`). Dans l'arborescence, où la ligne maintenue se glisse, le menu s'ouvre quand on la lâche sans avoir bougé (`useGlisser`) ; la souris a son clic droit (`useClicDroit`). Corrigé au passage : le doigt qui se lève après un maintien ne clique plus sur rien — la feuille ouverte sous lui se refermait. Essayé en local au doigt simulé et à la souris, sur un dossier d'essai créé, renommé, puis supprimé.

### 2026-12-21 — M45.12 : modifier une activité

Tranché le jour même : la couleur et le métier d'une activité ne se changeaient que par l'échange. Dans le menu de sa fiche, « Renommer » devient **« Modifier l'activité »** : une feuille, son nom dans un champ nommé (refusé si une autre activité le porte), sa couleur dans la palette — écrite une fois (`activites/choix-de-couleur.tsx`), serrée ici sur une ligne —, son métier avec les puces de l'écran du parcours (`EcranDuMetier`, sans recherche, « Ce n'est pas un métier » en puce). Il ne part que ce qui a changé (`activiteModifiee`, `modifierLActiviteAction` → `updateActivity`, journalisé) ; une couleur changée fait relire tout le compte. Une activité sans métier ne montre aucune puce prise. Essayé en local : le nom déjà pris, puis nom, couleur et métier changés d'un geste, et remis. Le parcours « Créer une activité » rend comme avant.

### 2026-12-21 — M37.8 : l'ancien arbre n'a plus d'écran

L'item disait « après le passage de tous les comptes », et le passage lit ce qu'il retire : le dirigeant a tranché un retrait en deux temps (`ecarts`). Le premier, ici : la fiche d'un dossier (`/memoire/[id]`, `/memoire/nouveau`) et ses composants, la page `/sujets/nouveau` qu'elle seule ouvrait, la feuille de l'arbre « Ranger dans… », les actions de l'arbre, la lecture en cache de la fiche, et quatre composants que plus rien ne tenait. Les anciennes adresses mènent à Activités (un sujet se crée par la feuille de la page Sujets). La fiche d'un sujet range dans son activité ; sans activité, la pastille dit où il est et n'ouvre rien. Dans l'échange, un dossier mène à ses sujets et une activité à sa fiche. Le dépôt d'une connaissance part avec l'onglet qui le portait (M36.13 : sans écran). **Rien de ce que le passage lit n'a bougé** : colonnes, domaine de l'arbre, chemins, lecture du courrier, outils de l'échange — c'est M37.10, après le passage de tous. L'ancien rendu recule de 42 à 31 fichiers, et plus aucun écran ne dessine une ligne en pointillé à la main.

### 2026-12-21 — M35.3, M35.5, M35.9 : le socle se ferme

Les trois items attendaient les écrans ; ils sont construits. **M35.3** : les dix pièces communes servent chacune un écran. Le carré d'une case, dessiné à la main dans deux lignes qui sont elles-mêmes la case, est écrit une fois (`CaseTemoin`) ; quatre écrans d'attente montraient encore l'ancien bandeau violet et sont redessinés avec des pièces communes (`layout/attente.tsx`) ; la carte vivante et le bloc de Relvo de l'ancien rendu, que plus rien ne rendait, partent avec cinq autres fichiers et six utilitaires — l'ancien rendu recule à 25 fichiers. **M35.5** : chaque page retirée par la refonte a sa redirection, et `anciennes-adresses.test.ts` suit chaque ancienne adresse jusqu'à une page qui existe. **M35.9** : `03-patterns.md` décrivait encore le ciel, la liste en carte unique et le balayage d'une fiche de dossier ; récrit sur ce qui est livré, avec `02-composants.md`, le brief, et l'invariant des acteurs (n° 2 périmé, n° 45). La bande sombre derrière la barre d'état d'un iPhone, qui tient l'heure lisible sur le fond clair, reste : le dirigeant l'a tranché le même jour, en validant ces choix (`ecarts`).

### 2026-12-21 — M50 enregistrée : la préproduction avant la production

La construction sur la branche est finie : il ne reste que ce qui attend une réponse (M45.10, M46.12), un geste du dirigeant (M49.7) ou la production elle-même (M49.8, M37.10). Le dirigeant ne pousse pas un chantier de cette taille sans l'avoir essayé ailleurs qu'en local : **Relvo se dote d'une préproduction** (M50), et l'analyse des comptes réels attend qu'elle existe. Sa contrainte : pas de second compte chez Google ni chez l'agrégateur — deux environnements seulement chez Vercel, au DNS, à la base, et un jour chez le fournisseur de paiement. L'épique est écrite autour d'elle : chaque environnement ignore ce qu'il ne connaît pas et porte ses propres clés. **La prochaine chose à faire est M50.1**, une lecture : vers quelle base irait aujourd'hui le push d'une branche.

### 2026-12-21 — la préproduction reportée, retour à l'analyse des comptes

Le même jour, après avoir pesé ce que la préproduction demande : les testeurs réclament la refonte, ils sont peu nombreux, **elle partira directement en production** et se corrigera à la volée. M50 reste enregistrée, reportée ; ce qui s'en est dit (l'univers de travail du dirigeant, `app.test.relvo.net`, pas de jeu de démonstration, un backoffice à son adresse) est gardé en pied de l'épique. On reprend l'analyse des comptes — et, en la reprenant, un constat : écrite sur le schéma de la refonte, elle ne lit pas la production tant que les migrations n'y sont pas.

### 2026-12-22 — l'analyse lit la production, la première carte est sortie

Trois lectures préparent le passage d'un compte — l'analyse, la simulation, le relevé des comptes — et aucune ne lisait la production : elles filtraient sur une colonne que seules les migrations de la refonte créent. Elles demandent maintenant à la base où elle en est (`baseDAvantLesActivites`), et rien d'autre ne les en séparait. Preuve faite sur une base locale au schéma de la branche principale, puis en production, en lecture seule, sur le compte du dirigeant : son dossier d'analyse et la simulation de sa carte sont sortis. Restent les comptes des testeurs, un accord à la fois.

### 2026-12-22 — la première carte refusée : une carte se construit par jugement

La carte du compte du dirigeant reprenait ses trois dossiers principaux et faisait de « Business » une activité. Refusée : aucune entreprise ne s'appelle ainsi, et l'adresse de la boîte reliée disait VCC Impact. La méthode change pour tous les comptes — c'est l'IA qui construit la carte, en session, d'après ce qui nomme des entreprises, avec les dossiers de chaque activité et la place de chaque sujet. Le dossier d'analyse est récrit pour cela (le domaine des boîtes, les enseignes de ceux qui écrivent, tous les sujets, les tâches sans sujet ; la règle pour mémoire). Une carte ainsi faite ne s'applique pas encore : c'est le prochain développement.

### 2026-12-22 — le déménagement a ses outils : une carte s'applique

Le dirigeant demande que le passage ait de quoi ranger pour de bon, et que les doutes se tranchent sans lui. Les ajustements d'un compte deviennent sa carte : des activités renommées ou nées de rien, leur métier, des dossiers créés, la place de chaque sujet et de chaque tâche sans sujet. La règle ne garde que ce que la carte ne dit pas ; le passage crée les dossiers et déplace les sujets dans sa transaction ; le relevé montre la carte dossier par dossier. Un contact que rien ne situait prend les activités de ses sujets. La carte du compte du dirigeant — trois activités, dix dossiers, quarante-six sujets, vingt-sept tâches — est simulée sur la production, en lecture seule : tout y est placé par la carte, rien par défaut.

### 2026-12-22 — chaque compte a sa carte

Sur l'accord du dirigeant, le relevé des comptes à passer est sorti de la production, en lecture seule : douze portent des sujets, cinq sont vides. Les douze ont leur carte, construite par jugement d'après le titre de leurs sujets et l'enseigne de ceux qui y écrivent — aucun message n'a été lu —, puis simulée : aucun sujet n'y est rangé par défaut. Une carte tient en un fichier par compte, hors du dépôt, et ne porte que des noms d'activités, des noms de dossiers et des identifiants. Trois constats de méthode. Un arbre que le dirigeant du compte a construit lui-même — un restaurant par dossier principal, les mêmes fonctions dessous — est déjà une carte : elle le suit, et ne place que ce qui n'était pas rangé. Des dossiers de fonction posés par défaut se fondent dans l'entreprise que nomment la boîte et ceux qui écrivent. Une activité « Personnel » ne naît que si le compte porte assez de sujets personnels pour la justifier ; sinon ils restent hors dossier dans l'entreprise. Les dossiers d'analyse des testeurs sont effacés. Les cinq comptes vides n'ont pas de carte : la règle leur donnerait une activité par défaut, à décider au passage.

### 2026-12-22 — un compte d'avant, vu après le déploiement

Répétition du déploiement sur une base locale jetable : le schéma de la branche principale, trois comptes créés par son code (la démonstration avec un arbre à trois niveaux, un compte sans dossier, un compte vide), puis les quinze migrations de la refonte par-dessus. Elles passent ; « Découvrir Relvo » est tenu pour fait, le relevé du Bilan reprend ce que la base tient. Les trois comptes s'ouvrent sur tous les écrans sans erreur ; créer un sujet, créer une tâche, la cocher, terminer un sujet tiennent ; la fiche d'un sujet dit le chemin de son ancien dossier. ⚠️ **Un trou** : un compte pas encore passé est invité à « Créer une activité » — chez Relvo, sur la page Activités, par la pastille de Paramètres. S'il le fait, rien ne casse à l'écran, mais ses sujets d'avant restent sans activité et **son passage est refusé** (`migrerLeCompte` : des activités et encore l'ancien arbre) : sa carte ne se joue plus. Tranché le jour même : la porte se ferme dans le code (entrée suivante).

### 2026-12-22 — la porte est fermée : un compte qui attend son passage ne crée pas d'activité

Sur la décision du dirigeant. Le compte porte une marque (`passage_pending`), posée par une migration de plus — additive — sur les comptes d'avant qui portent des sujets, des tâches ou des dossiers à eux, et levée par le passage. Tant qu'elle tient : le domaine refuse la création d'une activité ; « Créer une activité » sort de la liste des parcours, de la ligne de Relvo, de la pastille de Paramètres et de la suite des autres parcours ; son adresse mène à la page Activités, qui dit « Vos activités arrivent ». Rejoué à l'écran sur la base jetable : le compte d'avant lit la phrase et n'a plus d'invitation, le compte vide garde la sienne, et le passage joué rouvre tout — « Créer une activité » revient, fait, avec « Une autre ». Les suites passent. **Restait hors de cette porte** : un compte né après la poussée qui relie une boîte avant de créer sa première activité gardait des sujets sans activité — tranché dans la foulée (entrée suivante).

### 2026-12-22 — la première activité adopte

Sur la décision du dirigeant. La première activité qu'un compte crée prend ses sujets, leurs tâches et ses tâches sans sujet, dans la transaction de sa création — par le parcours comme par Relvo dans un échange ; les suivantes n'adoptent rien. Un sujet qui était dans un dossier de l'ancien arbre en sort. La règle est écrite une fois (`adopterCeQuiEstSansActivite`) et le filet du passage la lit. Les boîtes ne sont pas adoptées : celle qui ne sert aucune activité se montre déjà sur chaque fiche. Six tests d'intégration ; les suites passent. Aucune migration.

### 2026-12-22 — tous les comptes d'avant passent, sans exception

Précision du dirigeant : aucun compte n'échappe au déménagement, vide ou non. La marque se pose donc sur tous les comptes qui existent à l'arrivée des activités (la migration, pas encore poussée, est récrite), et le relevé des comptes à passer la lit — il retenait tout compte qui a un « Général », donc aussi chaque compte né après la refonte, qui n'a rien à déménager. Un compte vide passé sans carte reçoit « Mon activité » : sa carte lui donnera son nom au passage. Les suites passent.

### 2026-12-22 — les cases à cocher d'une question de Relvo sont retirées

Sur la décision du dirigeant. `QuestionACocher` et `motDeCreation` n'avaient plus d'emploi depuis que le parcours « Créer une activité » propose les dossiers d'un métier ; ils partent, avec leurs tests. Une question de Relvo n'a plus qu'une forme — des réponses complètes en lignes —, et `05` comme les patterns le disent ainsi. L'inventaire des cases dessinées à la main n'en compte plus qu'une, celle d'un message à ranger.

### 2026-12-22 — M45.10 : un dessin est proposé

À la demande du dirigeant. Sept écrans, composés à partir des planches de l'étude, sur un canevas hors du dépôt : la question de Relvo, la ligne et la feuille d'une boîte à relier avec Google, le parcours raccourci à six écrans, sa fin, et l'écran d'une autre adresse choisie chez Google. Le mécanisme existe déjà (M24.9) : il ne manque que ces écrans. Quatre points à trancher, listés dans l'épique M45 ; rien n'est construit avant.

### 2026-12-22 — M45.10 construit : une boîte se relie à nouveau par le parcours

Le dessin est validé par le dirigeant, pour les seules boîtes qu'il propose, et sans courriel : c'est Relvo qui demande, par sa question et la pastille de son bouton. Construit : la ligne violette de la boîte et le bloc de sa feuille (`aPasserAuRelais`, lu du domaine) ; le parcours « Relier une boîte e-mail » en six écrans pour une boîte que le compte a déjà (`parcours/relier-a-nouveau.tsx`, `lib/parcours-relais.ts`) — les captures de Google écrites une fois pour les deux passages (`EcranDeCapture`) ; le départ chez Google gardé par le domaine (`boiteAPasserAuRelais` : une boîte que personne n'a proposée ne part pas) ; « Ce n'est pas la bonne boîte. » au retour d'une autre adresse ; la boîte suivante proposée sur le dernier écran. La réponse à la question de Relvo ouvre le parcours : l'action qui partait droit chez Google et le retour vers l'échange sont retirés. La question dit ce qu'elle ouvre, et une question déjà posée le dit aussi — sa réponse se lit du domaine. Les sept planches entrent dans l'étude. Vérifié en local sur deux boîtes d'essai, sans partir chez Google : la fiche, la feuille, les cinq écrans, les deux échecs, « c'est fait » après une bascule jouée par le domaine, la boîte suivante, la question de Relvo. **Non vérifié** : l'aller-retour réel chez Google, qui s'essaiera sur un téléphone avec les autres parcours. Les écarts au dessin sont dans l'épique M45.

### 2026-12-22 — la question d'une boîte à relier ne s'écarte pas

Sur la décision du dirigeant. « Ne plus me le demander » est retiré de cette question, et le domaine refuse de l'écarter : elle reste ouverte, avec la pastille du bouton de Relvo, tant que la boîte n'est pas reliée. « Plus tard » reste.

### 2026-12-22 — un compte qui attend son passage, vérifié à l'écran

À la demande du dirigeant, avant la mise en production : en local, sur un compte d'avant (la marque posée, aucune activité, l'ancien arbre), un e-mail entré par le webhook de l'agrégateur est lu par Relvo — un sujet s'ouvre, rangé dans son dossier d'avant, avec sa tâche datée ; l'accueil, les Sujets, la fiche du sujet et la conversation le montrent ; Relvo répond à une lecture et crée une tâche. Deux défauts trouvés, corrigés. Quand on lui demande de créer une activité, Relvo recevait le refus dans la phrase écrite pour l'écran et annonçait tout de même un parcours qu'aucune carte ne montrait : le refus lui est dit pour lui, et il répond que les activités arrivent. Une réponse de Relvo s'enregistrait sans identifiant, et un échange repris confondait ses tours : le serveur la nomme (`PITFALLS.md` #91). Non vérifié : la même chose en production, et sur WhatsApp.

### 2026-12-22 — l'entrée dans Relvo, cas par cas : trois corrections

À la demande du dirigeant, les cas d'entrée ont été recoupés avec le code et avec un comptage de la production en lecture seule (des nombres par état, rien d'autre) : nouvel utilisateur, compte dont les boîtes sont déjà chez Google, compte qui a encore une boîte par l'agrégateur, compte ouvert jamais utilisé. Trois points corrigés avant la mise en production. **Un dossier proposé naît dans l'activité de ses sujets** : sur un compte qui a des activités, « Oui, créez-le » échouait et laissait un dossier hors de toute activité ; la proposition se compte maintenant par activité, la question la nomme quand il y en a plusieurs, et une question laissée ouverte avant le passage se répond après. **« Ce qui change » ne s'annonce qu'à qui connaissait Relvo avant son passage** (`passageAAnnoncer`) : un compte jamais entré voit « Découvrir Relvo », et rien d'autre. **Un compte qui attend son passage voit ses messageries sur la page Activités** et y reconnecte celle que Relvo ne peut plus lire — il n'a pas encore de fiche d'activité où le faire. Restent sans réponse, et dits au dirigeant : la question « relier avec Google » qui ne se retire pas pour une boîte qui ne serait pas chez Google, l'absence de chemin pour une boîte non Google, « Installer Relvo » qui reste à faire pour qui l'a déjà installé.

### 2026-12-22 — l'entrée dans Relvo : les trois angles morts qui restaient

À la demande du dirigeant. **Une boîte qui n'est pas chez Google ne reçoit plus la question du relais** : `boites:migrer` regarde où arrive son courrier avant de proposer et refuse sinon (`--quand-meme` passe outre) ; une proposition faite à tort se retire par le même script (`--retirer`, `retirerLaPropositionDeMigration`) — la question disparaît, la boîte reste lue par l'agrégateur, le journal le garde. Le dirigeant ne l'écarte toujours pas lui-même. **Le parcours « Relier une boîte e-mail » dit que Relvo ne lit que les boîtes Google** : « Ma boîte n'est pas chez Google », dès le premier écran, mène à un écran qui le dit, propose le parcours suivant et laisse celui-ci à faire. Aucun autre fournisseur n'est ouvert : la décision « l'e-mail, c'est Gmail » tient. **« Installer Relvo » est fait pour qui l'a déjà installé** : l'application ouverte depuis son icône le dit au compte, qui le retient ; la liste, la ligne chez Relvo et la suite des autres parcours le lisent de la même règle. Les notifications ne sont pas redemandées à ces comptes : rejouer le parcours y mène, et le réglage reste dans Assistant. Essayé en local : le refus, la proposition forcée et le retrait sur la base jetable ; les deux écrans dans le navigateur.

### 2026-12-23 — la refonte est en production

Vérifications faites sur la branche (types, lint, format, les trois suites, le build et sa ligne du proxy), un point de restauration pris chez l'hébergeur de la base (une branche de la base de production, nommée `avant-refonte-2026-12-23`, sans point de calcul), puis `refonte` fusionnée dans la branche principale en avance rapide et poussée. Le build a appliqué les seize migrations ; celle du relevé du Bilan, qui reprend l'existant, a pris cinq minutes. Déploiement prêt, CI verte. Le relevé des comptes à passer en compte dix-sept, comme attendu. **Le compte du dirigeant est passé le premier**, après sa resimulation — trois activités, dix dossiers créés, tout placé par sa carte sauf ce qui était arrivé depuis la veille (un sujet par son ancien dossier, deux tâches par défaut). Le relevé en compte seize. ⚠️ Le point de restauration ne vaut que pour les premières minutes : y revenir après un passage ou du courrier arrivé ferait perdre des données, et c'est une décision du dirigeant. **Restent à passer** : les seize autres comptes, un par un, chacun resimulé avec sa carte avant d'être joué ; cinq comptes vides n'ont pas encore de carte.

### 2026-12-23 — une boîte se nomme par son adresse entière

Premier retour de l'essai en production, devant « Ce qui change » : « vincent@ » ne dit pas de quelle boîte on parle. Tranché par le dirigeant — l'adresse s'écrit en entier, partout (`ecarts`). La règle était écrite une fois : `boiteCourte` devient `nomDeBoite` et rend l'adresse ; le champ `courte` devient `nom` partout où une boîte se dit ; le filtre des conversations n'a plus à départager deux boîtes au même début. Pour qu'une longue adresse tienne : le titre d'un parcours et la tête de la feuille d'une boîte passent à la ligne, le bouton d'un parcours, la ligne d'une conversation, la conversation d'un sujet et la ligne « De · À » se coupent d'une ellipse. L'exemple du parcours « Créer une activité » dit une adresse entière. Le dessin de « Découvrir Relvo » garde ses deux étiquettes. Les suites passent. **Non vérifié à l'écran** : aucun rendu local n'a été fait, c'est l'essai sur le téléphone du dirigeant qui le dira.

### 2026-12-23 — l'icône d'un dossier se lit de son titre

Deuxième retour de l'essai en production : sur un compte passé aux activités, tous les dossiers portent le dossier nu. Tranché par le dirigeant — l'icône se choisit d'après le titre (`ecarts`). La règle est pure, dans le domaine (`iconeDuNom`, `domain/icone-de-dossier.ts`, exposée au navigateur comme les autres modules purs du paquet) : des tours, des mots entiers, des débuts de mot, et le premier reconnu décide. Elle est posée par `creerLeDossierDans` — donc par la feuille, le parcours, Relvo et les dossiers qu'il propose —, par le passage (les dossiers que la carte crée, et ceux d'avant restés sans icône), et suit un renommage tant que l'icône est celle que l'ancien titre appelait (`iconeApresRenommage`). Le jeu passe de douze à quarante-deux icônes, sept par rangée, après un premier jet à vingt-quatre que le dirigeant a refusé (une balance sur « Administratif » : il y faut des papiers ; une roue dentée sur « Technique ») ; sur les titres des cartes des comptes à passer, un seul reste nu, et trente-cinq icônes différentes servent. Les feuilles « Nouveau dossier » (page Activités, parcours « Créer une activité ») montrent l'icône du titre pendant qu'on écrit. La réparation des dossiers nés avant : `donnerLeursIcones` dans le domaine, journalisée, passée par `pnpm --filter web dossiers:icones` — à lancer en production sur le compte déjà passé, sur décision du dirigeant ; les comptes qui passent ensuite n'en ont pas besoin. Non vérifié à l'écran.

### 2026-12-23 — le « + » en tête de page, et un échange vide qui l'est vraiment

Troisième et quatrième retours de l'essai en production, tranchés par le dirigeant (`ecarts`). **Ajouter** : la ligne « Ajouter … » en tête de liste disparaît des six pages — l'accueil, Sujets, Activités, Contacts, les instructions, l'historique — au profit d'un « + » en haut à droite de l'en-tête (`shared/bouton-ajouter.tsx`). L'en-tête reste rendu par le serveur ; le bouton mène à la page qui crée (Activités, l'historique) ou demande l'ajout, et c'est la liste affichée qui y répond (`useAjout`) — sur l'accueil, la tâche naît au jour regardé ou sans date selon la liste ouverte, et « En retard » comme la première ouverture répondent aussi. La miniature de l'accueil dans « Ce qui change » suit. L'ajout sous un onglet d'une fiche reste une ligne : à trancher. **L'échange vide** : plus de phrases à toucher ni de derniers échanges — `PortailAccueil` n'est plus que la question, la page ne charge plus ni sujet en cours ni historique, `mesureDuPortail` et `suggestionsGenerales` sont retirées ; le champ de saisie prend un filet ; « Relvo vous demande » devient « Notification de Relvo », accordé (`titreDesNotifications`). **Vérifié à l'écran**, en local, dans un navigateur sans tête au format du téléphone : les six pages et leur « + », la feuille qui s'ouvre sur l'accueil et les instructions, l'écran de Relvo, et la grille des quarante-deux icônes dans « Nouveau dossier ». La même passe a montré que la page Sujets servait un instant ses lignes d'avant le correctif des adresses : c'est le cache des listes, qui se rafraîchit à la visite suivante.



### 2026-12-23 — les dix-sept comptes sont passés aux activités

Un par un, sur l'accord du dirigeant pour chacun : resimulé en lecture seule avec sa carte, le relevé rendu avec ce qu'il avait d'inattendu, puis passé (`activites:migrer`). Après celui du dirigeant, les onze autres comptes qui avaient une carte ; puis les cinq comptes vides, avec une petite carte écrite d'après leur simulation — une activité au nom de l'entreprise et les dossiers de son métier quand l'adresse la nomme, « Mon activité » sinon. `activites:a-passer` rend zéro. Ce que les cartes, écrites la veille, ne plaçaient pas — le courrier arrivé depuis — est parti par défaut dans la première activité du compte, sans dossier. La base locale de répétition est supprimée.

### 2026-12-23 — une liste vide de l'accueil se voit

Cinquième retour de l'essai en production, tranché par le dirigeant (`ecarts`) : un jour sans tâche, l'accueil montrait une carte d'une ligne, « Rien de prévu aujourd'hui. », et laissait le reste de la page vide sans le dire. `ListeVide` prend une troisième forme, `ample` : sans carte, le pictogramme de la case en grand, gris clair, ses phrases en gris, et un titre qui peut se taire (`muet`, gardé pour le lecteur d'écran). Les trois listes de l'accueil la prennent, sous le pictogramme de leur case (`PICTOS_DES_CASES`) ; la journée vide ne garde que le renvoi vers « À faire ». Rendu vérifié en local, à la taille d'un téléphone, pour la journée vide ; « À faire » et « En retard » vides ne l'ont pas été, le jeu de démonstration n'en a pas.

### 2026-12-23 — une tâche se balaie, et deux icônes de Paramètres

Sixième et septième retours de l'essai en production, tranchés par le dirigeant (`ecarts`). **La tâche** : toucher sa case la terminait et ouvrait sa feuille du même coup. La case de la ligne devient un témoin ; la ligne se balaie comme un sujet — à droite « Terminer » (ou « À faire »), à gauche « Supprimer », le bandeau annule, la suppression comprise (`restoreTaskAction`, sur `restoreTask` du domaine). `SwipeRow` laisse désormais ses clics à la ligne qu'elle porte : le doigt n'est retenu qu'une fois le glissé parti, et le clic qui suit un glissé est avalé — le badge du sujet et « Répondre › » gardent leur lien. Sur l'accueil, une tâche tenue pour être glissée sur un jour ne se balaie pas (`gele`). Dans la feuille, la case se coche toujours, et une tâche faite garde « Ouvrir le message ». **Paramètres** : une boutique pour Activités, un robot pour Assistant. Essayé en local au doigt simulé, à la taille d'un téléphone : toucher la case ouvre la feuille sans terminer ; balayer à droite termine et le bandeau annule ; balayer à gauche supprime et le bandeau rend la tâche ; un petit glissé n'ouvre rien ; « Répondre › » ouvre la conversation ; le maintien prend la tâche sans la balayer ; dans la feuille, cocher garde un bouton vers le message. Pas essayé sur iPhone.

### 2026-12-23 — le bandeau d'un geste se lit, sous la barre d'état

Huitième retour de l'essai en production : sur l'iPhone, « Tâche terminée » et son « Annuler » se posaient derrière l'heure, dans le flou de la barre d'état. Le bandeau était à 16 px du haut de l'écran, sans la zone de l'heure ; il se pose maintenant dessous (`ui/sonner.tsx`, `PITFALLS.md` #92). Le défaut datait d'avant le balayage des tâches : celui-ci l'a rendu visible, en faisant du bandeau le seul endroit où un geste s'annule. Pas vérifiable hors de l'application installée : à juger sur l'iPhone.

### 2026-12-23 — la feuille « Filtrer » des sujets, allégée

Neuvième retour de l'essai en production : la feuille des filtres de la page Sujets était « beaucoup trop chargée ». Elle ne propose plus de contacts d'avance — le champ « Chercher un contact » suffit, et le contact posé se montre seul, pour se retirer ; sur « Toutes », elle ne parle plus de dossier — le titre et la phrase qui expliquait pourquoi sont partis ; dans une activité, chaque dossier porte son icône, à la couleur de l'activité (`feed/filtres-de-sujets.tsx`). Un test de rendu tient les trois (`filtres-de-sujets-rendu.test.ts`). Vu en local, à la taille d'un téléphone : sur « Toutes », Contact et État seulement ; en cherchant, le contact trouvé ; dans une activité, six dossiers avec leur icône, « Tous » et « Sans dossier » sans. Pas essayé sur iPhone.

### 2026-12-23 — les parcours se naviguent au doigt

Dixième retour de l'essai en production, sur les parcours. Le cadre commun (`parcours/ecran.tsx`) écoute le doigt : glisser vers la gauche tire l'écran suivant, vers la droite ramène celui d'avant ; toucher la moitié droite avance, la gauche recule, sauf sur un écran à réglages ; les flèches du clavier font de même. Les boutons qui ne faisaient que passer à l'écran suivant sont partis des sept parcours — il reste ceux qui agissent —, et une ligne « Glissez pour continuer » les remplace. La croix ne quitte plus que les parcours déjà joués (`dejaJoue`, la règle de la page Parcours) : la première fois, un parcours se parcourt, et seuls les départs hors de Relvo gardent « Plus tard ». Un parcours rejoué repart de son premier écran (`ouvertureDuParcours`) — « Installer Relvo » allait droit à sa fin dans l'application installée, et un parcours quitté en route y reprenait. Un piège trouvé en route : `touch-action` ne traverse pas une zone qui défile (`PITFALLS.md` #93). Essayé en local au doigt simulé, à la taille d'un téléphone : glisser dans les deux sens, toucher des deux côtés, un glissé trop court, le dernier écran qui ne se glisse pas, le nom d'une activité qui retient l'écran tant qu'il est vide, les départs chez Google et WhatsApp qui attendent leur bouton, « Installer Relvo » rejoué puis quitté au troisième écran et rouvert au premier, un parcours jamais joué sans croix. Pas essayé : sur iPhone ; un premier passage complet d'un compte neuf ; l'aller-retour chez Google, où la reprise doit continuer.

### 2026-12-24 — les parcours repris un à un : « Découvrir Relvo », « Créer une activité »

À la demande du dirigeant, qui reprend chaque parcours après leur passage au doigt (`ecarts`, « Un parcours de formulaires se valide »). **« Découvrir Relvo »** : le dessin du deuxième écran perd ses légendes et gagne, sous le titre du carton, une barre à main levée — « 6 tâches sur 9 » — ; la seconde instruction du quatrième devient « Transmettre automatiquement les notes de frais au comptable. », sur deux lignes, le crayon remonté sur le coin de la fiche (`parcours/dessins/decouvrir.ts`, qui dit ce qui s'écarte des planches). **« Créer une activité »** est un parcours de formulaires : le cadre commun a une forme pour cela (`formulaire`, `parcours/ecran.tsx`) — rien n'y répond au doigt de côté, un bouton valide chaque écran, une flèche en tête ramène à celui d'avant, la croix passe à droite. Son nom : un exemple sous le champ, plus de noms d'un toucher. Sa couleur : seize teintes, celles des autres activités pâlies sous un cadenas (`couleursPrises`, `activites/choix-de-couleur.tsx` — la feuille « Modifier l'activité » suit) ; le passage d'un compte garde ses huit (`COULEURS_DU_PASSAGE`). Son métier : plusieurs mots, proposés ou ajoutés, six au plus (`ChoixDuMetier`, `lib/parcours-activite.ts`) ; l'activité les porte séparés d'une virgule et chacun compte pour le socle (`motsDuMetier`, `secteursDuCompte`) ; un métier écrit avant se relit sans rien perdre (`metierRelu`). Ses messageries : le titre et la phrase du dirigeant, plus de « Plus tard », et ce que le compte a déjà relié — boîtes et WhatsApp — se branche d'un interrupteur au lieu d'un numéro barré. Le dernier écran : le bouton dit la suite (`gesteDeLaFin`), la carte et « Passer à la suite » sont partis. Vu en local, à la taille d'un téléphone, sur le compte de démonstration : les deux dessins dans le parcours ; « Créer une activité » joué jusqu'au bout — nom, couleur avec trois teintes retenues, deux métiers et un mot ajouté par la recherche, une boîte reliée branchée et une adresse notée, cinq dossiers proposés des deux métiers, « Relier atelier@lumen.fr » sur le dernier écran — ; la feuille « Modifier l'activité » avec ses seize teintes et ses puces. Vu aussi sur un compte neuf, qui n'était jamais passé par là : pas de croix, « Continuer » éteint tant que le nom manque, la flèche qui ramène à l'écran d'avant, « Ce n'est pas un métier » qui avance, un numéro WhatsApp qui se note. Pas essayé : sur iPhone. **Non fait** : plusieurs WhatsApp par compte — une règle du compte, pas un écran (`ecarts`, propositions). Il reste, sur le compte de démonstration local, l'activité d'essai « Atelier Lumen ».

### 2026-12-24 — « Relier une boîte e-mail » repris, et une lecture Gmail qui ne finissait pas

Suite de la reprise des parcours (`ecarts`, « Relier une boîte e-mail » revu). **Le premier écran** dit trois étapes, une vignette à main levée chacune (`LesTroisEtapes`, `parcours/boite-ecrans.tsx`) ; **un écran de plus** annonce les captures, avec le dessin d'un tutoriel (`tutoriel` : huit écrans, sept étapes) ; **l'avertissement de Google** dit « c'est normal », et pourquoi. Les dessins neufs sortent d'un outil qui dessine à la manière des planches, d'une graine fixe (`scripts/dessins/main-levee.mjs`, décrits dans `scripts/dessins/boite.mjs`, rendus dans `parcours/dessins/boite.ts`). **Le dernier écran** (`parcours/boite-lecture.tsx`) : le disque de Relvo respire tant qu'il lit (`.lecture-respire`, le souffle de l'écoute en plus lent), la carte vivante, les sujets ouverts à la place des tâches, et — la lecture finie — les dossiers qu'elle suggère, chacun créé d'un toucher (`dossiersSuggeres`, `prendreLeDossierSuggere` dans le domaine ; `listFolderProposals` prend un seuil et une date). **Le dirigeant n'avait rien vu bouger en un quart d'heure** : l'import d'une boîte du relais attendait dix minutes une synchronisation qui n'existe que chez l'agrégateur (`PITFALLS.md` #94) — il se ferme maintenant à la première passe (`historiqueImmediat`), et l'écran veille sur la lecture (`veillerSurLesLectures`, après la réponse). Vu en local, à la taille d'un téléphone : les trois étapes, le tutoriel, l'avertissement ; et une lecture simulée par le domaine, que l'écran a suivie SEUL — « Ça commence », puis « 12 fils lus sur 38 » avec deux sujets, puis « J'ai lu… » avec trois sujets et deux dossiers proposés, dont un créé d'un toucher (« Créé », son sujet rangé). Pas essayé : une vraie boîte Gmail de bout en bout — c'est en production que la clôture rapide se verra — ; sur iPhone. Pas regardé : ce qui est arrivé à la lecture du dirigeant ce matin-là, en base de production. Il reste, sur le compte de démonstration local, des sujets et deux dossiers d'essai.

### 2026-12-24 — la lecture du dirigeant, regardée en base : elle tournait en rond

Avec son accord, la ligne de lecture de sa boîte a été lue en production, par le rôle en lecture seule : demandée à 10 h 22, quatre tranches en une minute, puis plus rien — encore « en cours » trois quarts d'heure plus tard, 71 messages importés, 106 « triés ». Tout était lu dès la première tranche. **La ligne ne pouvait pas se fermer** : les 22 conversations qu'elle comptait encore à lire étaient toutes déjà lues — la lecture en cinq questions marque ce qu'elle lit par `lectureUntil`, et le rattrapage comptait son reste d'après l'avis de tri, que les conversations creuses et les notices sans sujet ne reçoivent pas (`PITFALLS.md` #95). Depuis la bascule sur la lecture en cinq questions, une lecture ne se fermait donc qu'au coupe-circuit des tranches. Corrigé dans le domaine (`candidatsDuRattrapage`, `catchup.ts` : à lire = pas encore lu), tenu par `catchup.test.ts`. **Et la chaîne s'était rompue** après la quatrième tranche — l'appel qui lance la suivante n'est pas parti, sans qu'on sache pourquoi — : il se réessaie une fois (`executerTranche`), et l'écran de la lecture relance désormais une ligne en panne. Sa ligne se fermera à la prochaine tranche — depuis la fiche de l'activité, ou au passage de la mi-journée. Pas regardé : les lectures des autres comptes, que le même défaut a dû laisser finir au coupe-circuit.

### 2026-12-24 — supprimer une activité efface tout ce qu'elle porte

Sur la décision du dirigeant (`ecarts`, « Supprimer une activité efface tout ce qu'elle porte »), qui renverse M36.9. Dans le domaine (`domain/activity-suppression.ts`) : `supprimerLActivite` retire d'abord les messageries qui ne servent qu'elle (`deleteChannel`, chacune dans sa transaction ; l'annonce de fin de lecture de ces boîtes part avec elles), puis efface d'un seul geste les conversations qui ne tiennent qu'à elle, ses sujets et leurs tâches, ses tâches sans sujet, ses instructions, ses dossiers, ses contacts exclusifs, les questions de dossier qu'elle attendait, et l'activité ; le rang des autres se resserre ; journalisé avec le compte de ce qui est effacé. `contenuDeLActivite` compte la même chose avant, pour la feuille. L'ancien geste reste sous son vrai nom, `verserLActivite`, pour l'annulation d'une activité créée par Relvo. Côté application : l'action déconnecte les messageries retirées chez leur fournisseur et ne rend que le nom — leurs données de connexion ne sortent pas du serveur — ; la feuille dit ce qui est effacé, compté, les messageries qui partent et le rappel de déplacer avant ce qu'on veut garder ; plus d'activité d'arrivée ; le menu propose « Supprimer » même à la dernière activité. Tenu par `activite-suppression.test.ts` (une messagerie exclusive retirée avec ses conversations sans sujet ; une messagerie partagée gardée, où seule part la conversation qui ne tient qu'à l'activité ; un contact partagé gardé ; la dernière activité) et `construction.test.ts`. Vu en local : la feuille sur une activité d'essai — « 7 dossiers », « 9 sujets » —, la suppression, le retour à l'arborescence, les deux messageries partagées restées reliées. Pas essayé : la suppression d'une activité qui a une vraie messagerie exclusive — la déconnexion chez Google et chez l'agrégateur est celle de « Retirer cette boîte », non rejouée ici — ; sur iPhone.

### 2026-12-24 — une adresse se valide là où on l'écrit

Retour du dirigeant sur l'écran des messageries de « Créer une activité » : la ligne « Ajouter une adresse », sous le champ et éteinte tant qu'il est vide, ne se reliait pas au champ — on valide au clavier, ou l'on cherche un bouton au bout du champ. Elle est partie : un « + » violet apparaît au bout du champ dès qu'on y a écrit (`parcours/activite-ecrans.tsx`), la touche du clavier ajoute comme avant, et « Continuer » note toujours ce qui est écrit. Tenu par `parcours-activite.test.ts`. Vu en local à la taille d'un téléphone ; pas essayé sur iPhone.

### 2026-12-24 — la fin d'une lecture : ce que Relvo a compris, ce qu'il propose, et des notifications qui s'en vont

Retours du dirigeant après avoir rejoué les deux parcours en production (`ecarts`, « La fin d'une lecture pose les bases de l'activité »). **Une analyse de fin de lecture** : juste avant de clore une lecture, un appel au modèle (`pipeline/analyse-de-lecture.ts`, sollicitation `analyse-de-lecture`, consigne et sortie dans `ia/analyse/consignes.ts`) lit l'activité telle qu'elle est et ce que la lecture a trouvé (`matiereDeLAnalyse`), et rend un constat et des propositions — dossiers à ajouter ou à retirer, mots à ajouter ou à retirer à son métier. Le domaine les passe au crible et les garde sur la ligne de la lecture (`garderLAnalyse`, colonne `analyse`, migration `20261224180000_m46_analyse_de_lecture` — additive) ; ce qu'on en montre se relit du compte (`propositionsDeLecture`) ; chaque proposition se prend d'un geste (`appliquerLaProposition`, `appliquerLaPropositionAction`). **Un même composant sur les deux écrans** (`relvo-chat/propositions-de-lecture.tsx`, mots dans `lib/propositions-de-lecture.ts`) : le dernier du parcours « Relier une boîte e-mail » et l'annonce de la fin d'une lecture, qui montre désormais aussi les sujets ouverts (`server/lecture-donnee.ts`, lu une fois pour les deux). **Les notifications** : une lecture finie ne reste affichée que tant que son annonce n'a pas été vue (`lecturesAnnoncees`, `server/echanges-relvo.ts`) — le délai de deux heures est parti — ; l'annonce se pose dès qu'il y a une tâche, un sujet ou une proposition (`poserFinDeLecture`) ; rouverte depuis l'historique, une lecture finie montre le même écran. Tenu par `analyse-de-lecture.test.ts` (domaine), `propositions-de-lecture.test.ts`, `fin-de-lecture.test.ts`, `lecture-finie.test.ts`. Essayé en local, contre le vrai modèle, sur le compte de démonstration : un constat juste, un dossier « Maintenance » et le mot « Restauration rapide » proposés, moins d'un dixième de centime ; l'annonce vue à la taille d'un téléphone, un mot pris d'un toucher ; le portail de Relvo sans la lecture finie. Pas essayé : une vraie lecture de bout en bout avec son analyse — elle se verra en production, à la prochaine boîte reliée — ; sur iPhone. Sans banc d'essai pour la consigne.

### 2026-12-24 — un dossier qu'on crée se remplit

Retour du dirigeant après avoir créé en production les dossiers que l'analyse proposait : les sujets n'y entraient pas (`ecarts`, « Un dossier qu'on crée se remplit »). L'analyse ne disait pas quels sujets allaient dans un dossier à ajouter. **Le modèle les désigne** : la matière numérote les sujets (`matiereEnClair`), la sortie porte leurs numéros par dossier (`SortieAnalyse`, `sujetsDesignes`, `ia/analyse/consignes.ts`), le domaine ne garde que des sujets en cours de l'activité, une fois chacun, avec le dossier où chacun était (`garderLAnalyse`, `analyse-forme.ts` — une analyse gardée avant se relit, ses dossiers naissent vides). **La proposition dit combien y entreront, la prendre les y range** (`propositionsDeLecture`, `appliquerLaProposition` — qui reçoit la lecture —, `sujetsARanger` : un sujet rangé depuis par le dirigeant ne bouge pas) ; l'écran dit ensuite combien y sont rangés (`sujetsDeLaProposition`, `relvo-chat/propositions-de-lecture.tsx`). Sans migration. Tenu par `analyse-de-lecture.test.ts` (domaine) et `propositions-de-lecture.test.ts`. Essayé en local contre le vrai modèle, sur le compte de démonstration : quatre sujets d'entretien sortis de leur dossier, « Maintenance » proposé, les quatre désignés, puis rangés à la création. Pas essayé : à l'écran, ni sur une vraie lecture, ni sur iPhone.

### 2026-12-25 — retirer une messagerie aboutit, et se voit

Le dirigeant a retiré son WhatsApp en production : une demi-minute, puis une page d'erreur, et rien de retiré (`ecarts`, « Retirer une messagerie n'aboutissait pas »). Au journal : `P2028`, vingt-sept secondes pour une transaction de cinq. **Les index des cascades** (`PITFALLS.md` #96) : toute colonne qui pointe une conversation, un message, une pièce, un sujet, une tâche, une action ou un contact a le sien — migrations `20261225090000_m46_index_des_cascades` et `20261225090100_m46_index_des_cascades_contacts`, additives, vingt et un index ; `index-des-cascades.test.ts` lit le catalogue de la base. **Le retrait a une minute** (`RETRAIT_D_UNE_MESSAGERIE`, `domain/channels.ts`). **Un geste en cours se voit** : la feuille de confirmation fait tourner son bouton et prend deux mots de plus (`enCoursMot`, `attente`, `shared/feuille-de-confirmation.tsx`) — « Retrait en cours… » pour une boîte et pour WhatsApp, « Suppression en cours… » pour une activité (`ATTENTE_D_UN_RETRAIT`, `suppressionDeLActivite`). **Un échec se dit** : `deleteChannelAction` et `supprimerLActiviteAction` rendent l'échec au lieu de le lancer, et l'écran attrape une réponse qui ne revient pas (`ECHEC_DU_RETRAIT`, `ECHEC_DE_LA_SUPPRESSION`). Tenu par `index-des-cascades.test.ts` (domaine) et `construction.test.ts`. Mesuré en local, sur une messagerie fabriquée de trente mille messages : cinquante-quatre secondes avant, moins d'une après. Pas essayé : en production, ni à l'écran sur iPhone.

### 2026-12-25 — « Relier WhatsApp » constate lui-même que c'est relié

Le dirigeant a relié à nouveau son WhatsApp en production, par le code (`ecarts`, « La page du code dit « échec » alors que WhatsApp est relié »). Le code accepté, la page de l'agrégateur a affiché « Connection failed, Network Error » et n'a ramené nulle part ; le parcours, lui, attendait toujours. **Le compte fait foi** (`PITFALLS.md` #97) : dès qu'on est parti chercher le code — ou revenu en échec —, l'écran se relit toutes les trois secondes et passe de lui-même à « WhatsApp est relié » (`parti`, `attendu`, `parcours/relier-whatsapp.tsx`) ; rouvert, un parcours arrêté sur l'écran du départ s'ouvre sur son dernier écran dès que le compte est relié (`repriseDeWhatsApp`) ; l'écran d'échec ne tient pas devant un compte relié. **L'écran du départ dit de revenir** : « Le code saisi, fermez la page du code et revenez ici, même si elle affiche une erreur : c’est moi qui vous dis quand c’est relié. » (`MOTS_DE_WHATSAPP.code.retour`), montré tant qu'il reste à relier. Tenu par `parcours-whatsapp.test.ts`. Vu en local, à la taille d'un téléphone : l'écran du départ et sa phrase. Pas essayé : le passage de lui-même à « WhatsApp est relié », qui demande un vrai appairage — ni en local, ni sur iPhone.

### 2026-12-25 — « Relier WhatsApp » copié sur le parcours de la boîte e-mail

À la demande du dirigeant, sur ses captures (`ecarts`, « Relier WhatsApp est copié sur le parcours de la boîte e-mail »). Sept écrans au lieu de trois (`ECRANS_DE_WHATSAPP`, `lib/parcours-whatsapp.ts` ; « 6 étapes », `lib/parcours.ts`) : **ses trois étapes, dessinées** (`LesEtapesDeWhatsApp`, `parcours/whatsapp-ecrans.tsx` ; `parcours/dessins/whatsapp.ts`, sorti de `scripts/dessins/whatsapp.mjs`), l'avertissement dessous ; **l'annonce** (`tutoriel`, le dessin de la boîte) ; **quatre captures** (`CAPTURES_DE_WHATSAPP`, `public/parcours/whatsapp-1.png` à `-4.png`, 660 × 953 comme celles de Google) — des montages de ses écrans, le geste désigné, deux par capture sur les trois premières ; la dernière part chercher le code (`DEPART_DE_WHATSAPP`, le rang que `partirPourWhatsAppAction` garde et d'où `repriseDeWhatsApp` reprend) ; puis « WhatsApp est relié ». La liste des trois gestes et sa phrase de retour sont parties : la quatrième capture dit de revenir. Un échec propose aussi « Revoir les captures ». **Une capture s'affiche d'une seule façon** (`parcours/capture.tsx`), pour Google et pour WhatsApp. **Corrigé en passant** : sur un écran court, une capture — de Google aussi — débordait sur son titre (`parcours/ecran.tsx`). Tenu par `parcours-whatsapp.test.ts` et `parcours-liste.test.ts`. Vu en local, à la taille d'un iPhone et d'un petit iPhone, sur un compte déjà relié : les sept écrans. Pas essayé : sur iPhone ; l'écran du départ avec son bouton, qui demande un compte sans WhatsApp ; un appairage réel de bout en bout.

### 2026-12-27 — l'ancien arbre quitte le code (M37.10, M49.8, première livraison)

Tous les comptes sont passés : l'arbre des dossiers et le passage n'ont plus de lecteur (`ecarts`, « L'ancien arbre quitte le code, puis la base »). **Le domaine** : `domain/folders.ts` ne garde que la présentation d'un rangement (`presentationDe`, activité seule) et les dossiers que le courrier propose ; créer, déplacer, supprimer un dossier à père, résoudre un chemin, « Général » sont partis ; une instruction s'écrit pour une activité ou partout (`createNoteSchema` sans dossier) ; un sujet ne se range que dans le dossier d'une activité ; `migration-instantane`, `migration-regle`, `migration-passage`, `migration-analyse` et `passage-attendu` sont supprimés, `passageDuCompte` vit dans `domain/parcours.ts`. **La lecture et le contexte** : le compte se décrit par ses activités, ou dit qu'il n'a encore aucun dossier (`lecture/compte.ts`, `contexte/couches.ts`) ; l'échéance de situation, que rien n'écrivait, quitte la fiche d'un sujet. **L'échange** (`ia/echange/outils.ts`) : un seul monde — sans activité, les outils de dossier disent qu'il en faut une et renvoient au parcours (`SANS_ACTIVITE`), une instruction dictée vaut partout. **L'application** : un compte naît sans dossier (`server/account.ts`) ; la page Activités, les parcours et le cron du matin ne connaissent plus le compte « qui attend son passage » ; les scripts `activites:*` sont retirés. **Le schéma** garde les colonnes, ignorées du client (`@ignore`) : la dérive que vérifie l'intégration continue reste vide. **Les tests** : une mise en place commune (`rangementDEssai`, `test/gestes.ts`) donne à un compte d'essai son activité et ses dossiers ; `generalDAvant` pose le reste d'avant, pour tenir que plus rien ne le lit comme un dossier. Le jeu de démonstration naît avec une activité et six dossiers ; les jeux d'essai de la lecture et de l'échange suivent. **Vu en local**, sur le jeu de démonstration recréé et sur un compte sans activité qui garde son « Général » : Activités, Sujets, la fiche d'un sujet, les instructions, les parcours. **Non fait** : aucun banc d'essai rejoué contre le modèle ; les consignes de l'IA écrivent encore le rangement par chemin. **Reste** : la migration de retrait, une fois cette version en service.

### 2026-12-27 — l'ancien arbre quitte la base (M37.10, M49.8, seconde livraison)

La migration `20261227120000_m37_retrait_de_l_ancien_arbre`, à jouer une fois la première livraison en service. **Ce qu'elle déplace d'abord** : les instructions d'un dossier sans activité passent « partout », ses sujets redeviennent « sans dossier ». **Ce qu'elle retire** : le trigger et les deux vérifications de l'arbre, la clé du père, les dossiers sans activité — le « Général » des comptes nés avant —, puis `folders.parent_id`, `color`, `description`, `is_default` ; `contacts.default_folder_id`, `channels.folder_ids`, `accounts.passage_pending` et `welcome_seen_at` ; le vecteur plein texte des sujets, son déclencheur, son index, et `situation_where`, `situation_next_step`, `situation_deadline`, `situation_updated_at`. `folders.activity_id` devient obligatoire. **Sa garde** : une connaissance déposée dans un dossier sans activité ne peut ni valoir partout ni être effacée sans perdre son fichier — la migration s'arrête alors avant d'avoir rien touché. **Le code** perd ses tolérances de transition (`loadFolderTree`, `INSTRUCTIONS_PARTOUT`, la garde d'un dossier sans activité). **Répétée en local** sur une copie de la base de développement : quatorze « Général », deux instructions qu'ils portaient et un dossier de l'arbre avec un sujet — après elle, six dossiers, tous d'une activité, les deux instructions valent partout, le sujet est sans dossier, aucune connaissance, aucun sujet, aucune question n'a disparu, et la dérive est vide ; la garde, essayée, arrête tout. **En production le même jour** : la première livraison poussée et servie, la base comptée en lecture seule — dix-sept comptes, cent quarante-six dossiers, tous d'une activité, aucun « Général », aucune instruction, aucun sujet, aucune question à déplacer —, puis la seconde ; après elle, plus aucune des colonnes retirées, les cent quarante-six dossiers toujours là.

### 2026-12-27 — les consignes de l'IA ne parlent plus de dossiers dans des dossiers

À la demande du dirigeant, après le retrait de l'ancien arbre. **Le socle** (`ia/produit/socle.ts`) : « le mot du dirigeant » dit des sujets rangés par activité, puis dans les dossiers de l'activité, et qu'un dossier ne contient jamais d'autre dossier ; la règle de retenue range par le nom exact d'un dossier de l'activité, plus par un chemin. **Les consignes de la lecture** (`ia/lecture/consignes.ts`) : ce qu'on donne au modèle est l'activité et ses dossiers ; `dossier` est le nom exact d'un de ces dossiers ; les instructions sont celles d'une activité. Le budget du socle n'a pas bougé : la phrase a été resserrée pour y tenir. **Mesuré avant et après**, sur le jeu de démonstration recréé entre les deux passes (`ecarts`, « L'ancien arbre quitte le code, puis la base ») : lecture 17 puis 18 sur 19, échange 27 puis 29 sur 30, activités 8 puis 9 sur 9 — pas de recul ; une passe de chaque côté ne dit rien de plus. C'est aussi la première fois que ces bancs tournent sur un jeu de démonstration né avec une activité.

