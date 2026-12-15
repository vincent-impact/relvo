# Chantier « Conversations, sujets et tâches » — M30 à M33, 1ᵉʳ décembre 2026

## Démarrage à froid — à lire en premier

> ▶ **En production depuis le 2026-12-04.** Les quatre épiques sont poussées, les migrations
> passées, le compte de démonstration supprimé ; tous les comptes ont basculé, et **la bascule
> a quitté le dépôt le 2026-12-15** — le passage, `reprise:simuler`, `reprise:basculer` et
> l'ancien rangement des e-mails (`ecarts`, « La bascule est retirée »). Le dirigeant essaie sur son compte et rend ses
> retouches : la première vague est plus bas, « Vingt-quatrième tranche », la feuille d'une tâche
> redessinée dans « Vingt-cinquième tranche ». **Les paragraphes qui
> suivent racontent la construction, tranche par tranche : là où ils disent « pas encore
> poussé », c'est l'état du jour où ils ont été écrits.**
>
> ▶ **Le socle sans risque est construit (2026-12-02), pas encore poussé** : M30.3 en partie
> (l'actualité et la nature tenue sont posées sur la conversation, à côté de l'avis de tri),
> M30.4 (la tâche porte sa conversation) et M31.1 (le banc d'essai de la lecture en commande,
> `pnpm --filter web eval:lecture`). **Aucun comportement visible ne change** : rien n'écrit
> encore l'actualité, et la lecture n'est branchée dans aucun pipeline. Détail plus bas, « La
> première tranche » et « La deuxième tranche ». ⚠️ **Rien n'est poussé** : pousser publie les
> quatre épiques sur la page de suivi et joue la migration en production — sur le mot du
> dirigeant seulement.
>
> **La palette est tranchée** (`ecarts`, « Le banc d'essai de la lecture… ») : c'est un sujet —
> une seule tâche suffit quand la chose est urgente et lourde de conséquences. Les consignes se
> règlent dans M31.6 ; d'ici là `eval:lecture --cas` signale le cas, et c'est voulu.
>
> **L'identité par personne est posée, éteinte** (troisième tranche, plus bas) : M30.1 et M30.2
> rangent pour un compte basculé seulement, et aucun ne l'est ; la reprise M30.7 se simule
> (`pnpm --filter web reprise:simuler <e-mail>`), elle ne s'exécute pas. ⚠️ **Deux points à
> trancher avant toute bascule** (`ecarts`, « L'identité par personne, posée éteinte ») :
> l'agrégateur ne donne pas d'identifiant de fil, et les alias du dirigeant passent pour des
> tiers.
>
> **L'appel de la lecture est construit, non branché** (quatrième tranche, plus bas) : M31.2 —
> `lireMessages`, la partie fixe en tête, les messages délimités et à l'heure française, la
> tâche dans la forme du produit. Le banc d'essai passe par lui.
>
> **Ce qui ne coûte aucun appel est construit, non branché** (cinquième tranche, plus bas) :
> M31.3 — `avantLecture`. **Le banc est rebranché sur la règle livrée** : il part du plan de la
> reprise et range par la fonction de la réception. ⚠️ Ses chiffres ont changé : deux tiers à
> trois quarts des messages restent sans sujet, et presque tous les e-mails à plusieurs
> (`ecarts`, « Ce qui ne coûte aucun appel… »). Les chiffres de l'étude valaient pour une autre
> identité.
>
> **La liaison est construite, non branchée** (sixième tranche, plus bas) : M31.5 — les
> candidats larges repartent tant que l'actualité de la conversation n'a pas de sujet, un
> candidat arrive avec son résumé et les objets de ses e-mails, même contact et mêmes
> participants sont deux indices, et le banc dit le rappel contre la production. ⚠️ **Le seuil
> du lien fort n'est pas réglé** : une trentaine d'e-mails à plusieurs suivent un seul jugement,
> que le modèle rend tantôt fort, tantôt faible — le dirigeant relit les lectures de sa semaine
> avant tout réglage (`ecarts`, « La liaison : des candidats qui repartent… »).
>
> **La continuité est construite, non branchée** (septième tranche, plus bas) : M31.4 — un
> sujet précédent se reprend aussi depuis une actualité sans sujet, « forte » exige un lien
> cité, le fil déjà rangé est tenu par le cœur de la lecture. Effet mesuré : petit.
>
> **Le dirigeant a délégué la suite** (2026-12-02) : M30 à M33 se développent sans plan à
> valider, il n'est interrompu que sur un point bloquant — pousser, lire le compte d'un testeur,
> écrire sur des données réelles, lire le contenu de son courrier. Les décisions de détail se
> consignent dans `ecarts`.
>
> **L'ouverture est construite, non branchée, et la lecture a été relue** (huitième tranche,
> plus bas) : M31.6. Sur le compte d'un testeur que le dirigeant a nommé, là où la lecture
> s'écarte de la production, c'est elle qui a raison. Une salve de notices d'appel ne coûte
> plus d'appel : un quart des événements de ce compte.
>
> **L'action et la résolution sont relues et réglées** (neuvième tranche, plus bas) : M31.7,
> M31.8.
>
> **La lecture sait écrire, non branchée** (dixième tranche, plus bas) : M31.9 —
> `appliquerLecture` écrit une décision en base, avec le chemin et la preuve de chaque
> rattachement. Une migration locale de plus, qui ne fait qu'ajouter. Personne ne l'appelle.
>
> **La lecture est branchée, éteinte** (onzième tranche, plus bas) : pour un compte basculé,
> le tri et la relecture passent la main à `lireConversation`, et la réception ne range plus
> par l'écoute. Aucun compte n'est basculé : rien ne change pour personne. ⚠️ Le pipeline n'a
> jamais tourné de bout en bout — il tournera pour la première fois sur le compte du dirigeant.
>
> **Plus de second appel à l'ouverture d'un sujet** (douzième tranche, plus bas) : M31.12 — la
> lecture rend et écrit ce que la structuration et la relecture écrivaient. Mesuré : mêmes
> décisions, 15 % plus chère qu'avant, toujours un tiers sous la production.
>
> **La reprise s'écrit et se défait, non exécutée** (treizième tranche, plus bas) : M30.7 —
> `reprise:basculer` regroupe les conversations e-mail d'un compte puis le bascule,
> `reprise:defaire` le ramène au modèle d'avant d'après le journal. Répétée sur une copie locale
> du squelette du compte du dirigeant : rien de perdu, annulation exacte.
>
> **Les écrans sont construits** (tranches quatorze à vingt-deux, plus bas) : M30.5 et M30.6,
> M33 en entier (les tâches et le calendrier), M32 en entier (la liste, la page d'une
> conversation, le fil, la réponse par e-mail, les sujets proches et la fusion), M31.13. Rien
> n'est poussé : le dirigeant a tranché de tout construire d'abord. Ce qui reste ne se construit
> pas ici — voir « Ce qui reste, et qui ne se construit pas ici ».
>
> **Tout le monde bascule à la mise en production** (vingt-troisième tranche, plus bas) : le
> dirigeant a tranché — pas de bascule compte par compte, pas deux systèmes côte à côte. Un
> compte d'avant bascule de lui-même, à son premier message, à sa première ouverture ou au cron ;
> un compte naît basculé. `reprise:defaire` est retirée : l'état d'avant vit sur la branche
> `ancien-systeme`.
>
> **La suite** : pousser, **sur le mot du dirigeant** — ce qui publie les quatre épiques, joue
> les migrations en production et bascule tous les comptes. Puis vérifier, en lecture seule, que
> plus aucun compte n'a `bascule_at` nulle ni d'entrée `compte_bascule_echec`, et retirer
> l'ancien chemin. ⚠️ Deux versions de la lecture se comparent sur **plusieurs** passes de la
> même fenêtre, jamais sur une (`PITFALLS.md` #86).
>
> **À trancher** : garder ou non, à la réception, le message auquel un message répond — sans
> quoi le fait « réponse à un message précis » ne peut pas être donné à la lecture ; et le seuil
> du lien fort, une fois les lectures relues.

Le 2026-12-01, une session de conception avec le dirigeant a refondu le modèle conversation /
sujet / tâche, sur le retour unanime des testeurs de la bêta : Relvo mélange dans un même sujet
des conversations sans rapport.

**Où sont les choses.**

- **Le modèle et ses schémas** : [`etudes/conversations-et-sujets/`](../etudes/conversations-et-sujets/README.md).
  Le `README.md` porte le modèle en clair avec ses schémas ; `schemas/modele.html` est l'image
  unique à ouvrir dans un navigateur, maquettes d'écrans comprises ; `schemas/existant-…html`
  montre le chemin d'un message **avant** la refonte.
- **Le quoi construire** : `epics/M30` (la conversation par personne), `M31` (la lecture en cinq
  questions), `M32` (la page d'une conversation), `M33` (les tâches et le calendrier).
- **Le pourquoi** : `ecarts`, six entrées du 2026-12-01, de « Une conversation, c'est une
  personne sur un canal » à « La bascule ne relit pas le passé », et celle du 2026-12-02, « La
  nature est posée par Relvo seul ».
- `conception/` décrit **ce qui est livré** : chaque tranche y écrit ce qu'elle change, dans le
  même commit. L'identité des conversations, le tri et la relecture y sont toujours ceux
  d'avant la refonte.

**Ce qui est tranché, à ne pas rouvrir.**

- Une conversation, c'est une personne sur un canal ; par e-mail à plusieurs, c'est le fil, et
  **le fil décide**.
- Un message se range seul, jamais une conversation entière ; il appartient à un seul sujet, ou
  à aucun.
- Cinq questions en une lecture : continuité, liaison, ouverture, action, résolution. L'ouverture
  est séparée de l'action et se pose dès le premier message. Dans le doute, pas de sujet.
- Une tâche suit son message et peut vivre sans sujet. Rien ne s'affiche pour dire « sans
  sujet ».
- On affecte à un seul endroit : l'onglet Sujets de la conversation.
- La liste se lit en À traiter, À classer, Ignorées ; le calendrier en Aujourd'hui, À faire, En
  retard.
- La mémoire courte vit sur la conversation, **jamais sur la fiche du contact**.
- L'éclatement d'un sujet de production en plusieurs sujets est voulu.
- Le jour où un compte bascule, **le passé n'est pas relu** : les sujets existants restent tels
  quels. La reprise (M30.7) reste le point le plus risqué — elle touche les données réelles des
  testeurs — et se simule avant de s'exécuter.
- Deux sujets proches se fusionnent d'un geste du dirigeant, jamais de Relvo (M32.13, M32.14).
- Le brouillon de réponse s'écrit à la demande.
- **Plus de second appel à l'ouverture d'un sujet** (M31.12, tranché le 2026-12-02) : ce que la
  structuration écrivait se répartit dans les cinq questions et la mémoire. Le banc d'essai
  vérifie que la lecture n'y perd pas.
- **La nature d'une conversation est posée par Relvo seul** (2026-12-02) : le dirigeant ne la
  règle pas. On y reviendra si le besoin s'en fait sentir.
- **Annuler la suppression d'une tâche lui rend son état exact** (2026-12-02).
- **Le sujet reste** (2026-12-02) : le dirigeant a envisagé un modèle à deux notions, dossier
  et tâche, puis l'a écarté — le sujet est le liant entre plusieurs messages et plusieurs
  tâches. La décomposition est gardée en réserve dans `ecarts`, « Le sujet reste ».

**Ce qui reste ouvert.**

- **Les groupes WhatsApp dans ce modèle (M31.11)** : à dessiner après que la lecture a tourné
  sur les conversations en tête-à-tête. D'ici là ils restent lus comme aujourd'hui.

## L'ordre proposé — à confirmer par le dirigeant

Les quatre épiques se suivent, mais une tâche sans sujet doit avoir une place à l'écran avant
que la lecture n'en crée chez un testeur. D'où cet ordre :

1. **Le socle sans risque** — M30.3 (l'actualité et la nature tenue, en plus de l'existant),
   M30.4 (la tâche porte sa conversation), M31.1 (le banc d'essai en commande). Tout s'ajoute,
   rien ne change de comportement.
2. **L'identité, éteinte** — M30.1 et M30.2 posées derrière la bascule du compte, la reprise
   M30.7 simulée. Rien ne s'exécute : basculer l'identité sans la lecture ferait entrer tous
   les e-mails d'une personne dans le sujet qui écoute sa conversation.
3. **La lecture** — M31.2 à M31.9. Puis **la bascule du seul compte du dirigeant**, identité et
   lecture ensemble, reprise comprise. Le tri et la relecture continuent pour tous les autres.
4. **Les écrans qui montrent ce que la lecture pose** — M33.2 à M33.4 (À faire), M32.8 et M32.9
   (les onglets Tâches et Sujets), M30.5 (délier et attacher) et M30.6 (le nettoyage).
5. **Le reste des écrans** — M32 et M33.
6. **La bascule des testeurs** — la reprise compte par compte, puis M31.10, et le retrait de
   l'ancien pipeline.

## La première tranche — M30.3 en partie, M30.4 (2026-12-02)

**Ce qui est construit.**

- **La fiche de la conversation** (`domain/fiche-conversation.ts`) : l'actualité — titre, résumé,
  sujet, date — s'écrit par `ecrireActualite`, qui tient les bornes ; la nature tenue par
  `tenirNature`. **Personne n'appelle encore `ecrireActualite`.** La nature tenue, elle, vit
  déjà : la migration l'a posée depuis le dernier avis de tri, et `recordTriageVerdict` la tient
  à jour.
- **La tâche porte sa conversation** : `createTask` la déduit du message ; la migration a relié
  les tâches existantes ; `wa:reparer` fait suivre les tâches quand il fond une conversation
  fantôme.
- **Annuler une suppression de tâche** : `deleteTask` garde l'instantané complet dans le
  journal, `restoreTask` le relit ; l'échange annule par là.

**Ce qui n'a pas bougé, exprès.** Aucune lecture : `resolveSourceConversations` déduit toujours
la conversation d'une tâche par son message (M33 le rebranchera sur la colonne). L'avis de tri,
la confiance, la raison, la série. La feuille d'une tâche.

**À faire en poussant.** La migration relie les tâches de production à leur conversation : compter
avant et après, en lecture seule — aucune tâche avec message ne doit rester sans conversation.

**Ce que la tranche a trouvé, pour la suite** (`ecarts`, « La nature est posée par Relvo
seul… ») : la feuille laisse toute tâche changer de sujet (M33) ; `Action.subject_id` est
obligatoire, donc répondre depuis une tâche sans sujet n'a nulle part où s'écrire (M32, M33) ;
le nettoyage peut effacer une conversation e-mail vidée dont une tâche dépend encore (M30.6) ;
le journal d'un sujet part avec lui, instantané des tâches supprimées compris.

## La deuxième tranche — M31.1, le banc d'essai (2026-12-02)

**Ce qui est construit.**

- **La commande** `pnpm --filter web eval:lecture` (`apps/web/scripts/evaluation/lire.ts` et
  `lecture/`) : `--cas` rejoue les six cas écrits contre le modèle ; sinon elle rejoue N jours
  d'un compte ou de tous, en mémoire, et imprime un rapport d'agrégats. Sept jours au plus, le
  détail réservé au compte d'un administrateur, aucune écriture — tout cela tenu par des tests
  (`apps/web/test/banc-lecture.test.ts`).
- **Le cœur de la lecture** (`apps/web/src/server/ia/lecture/`), pur, appelé par le seul banc :
  c'est le point de départ de M31.2 à M31.9, pas leur livraison. Les consignes sont celles de la
  passe 4, mot pour mot.

**Ce que le banc simule lui-même**, faute de l'avoir en base : l'identité des conversations du
nouveau modèle et leur actualité de départ (`lecture/etat.ts`). À M30.1 et M30.7, cette moitié
se lira en base. La nature de départ est celle du dernier avis de tri : quand la migration de
M30 sera en production, lire la nature tenue.

**Vérifié.** Les six cas : cinq justes, la palette en échec stable — le cas a raison, M31.6 règle les consignes. Une passe sur la base
locale. Une passe de sept jours sur le seul compte du dirigeant, en production, lecture seule :
128 appels, 0,067 €, dans les ordres de grandeur de la passe 4 (`ecarts`). ⚠️ **Aucune passe
n'a été lancée sur les comptes des testeurs** : celle des neuf comptes attend un accord.

## La troisième tranche — M30.1, M30.2, la simulation de M30.7 (2026-12-02)

**Ce qui est construit.**

- **La règle** (`domain/identite-email.ts`, pure) : `rangerEmail` — la personne, le fil, le fil
  décide. `resolveConversation`, la garde de réception et l'ouverture d'une conversation depuis
  un sujet passent par elle pour un compte basculé (`cadreEmail`, `designerConversation`) ; les
  autres gardent leur chemin, à la requête près.
- **La bascule** : `Account.bascule_at`, nulle pour tous. **Aucune méthode ne la pose encore** —
  elle arrive avec le passage réel de la reprise.
- **Le message garde ses destinataires** (`recipients_raw`), pour tous les comptes.
- **Supprimer une boîte** n'emporte plus les messages d'une autre boîte rangés dans la même
  conversation (`deleteChannel`).
- **La reprise, calculée** (`domain/reprise.ts`, pure) et **simulée**
  (`scripts/reprise/simuler.ts`) : elle range chaque e-mail existant, du plus ancien au plus
  récent, par la règle de la réception.

**Ce qui n'a pas bougé, exprès.** L'écoute d'un sujet sur sa conversation et le rattachement
« dans l'ensemble » : pour un compte basculé ils capteraient trop — c'est la lecture qui les
remplace (M31.10), d'où la bascule commune. Le banc d'essai calcule encore son identité à lui
(`lecture/etat.ts`) : à rebrancher sur `planifierReprise` avant de s'en servir pour régler la
lecture, sinon il ne mesure pas ce qui tournera. La simulation charge ses données elle-même,
par sélections explicites, pour tourner sur une production qui n'a pas les colonnes de M30 ; le
passage réel lira le même plan.

**Vérifié.** Les tests de la règle et de la reprise (`identite-email.test.ts`,
`reprise.test.ts`). La simulation sur la base locale, et sur le seul compte du dirigeant en
production, lecture seule : 280 conversations e-mail → 136 (`ecarts`). ⚠️ **Aucun compte de
testeur n'a été lu.**

## La quatrième tranche — M31.2, une lecture, un appel (2026-12-02)

**Ce qui est construit.**

- **L'appel** (`server/ia/lecture/appel.ts`, `lireMessages`) : le tier de l'extraction, le
  raisonnement minimal, la clé de cache du compte, le tarif différé pour le rattrapage, la
  taille de la partie fixe rendue avec la mesure. Il n'écrit rien : l'appelant consignera et
  appliquera.
- **La partie fixe** : les consignes (`consignes.ts`), puis le compte (`compte.ts`,
  `blocCompteLecture`) — le dirigeant, ses boîtes, son secteur, ses dossiers par leur chemin.
  Le domaine la charge par `getLectureAccount` ; le banc la charge lui-même et l'écrit par la
  même fonction. Budgets tenus par un test (`BUDGET_LECTURE`).
- **La partie variable** (`contexte.ts`) : les sections de l'étude, dans leur ordre, sur les
  briques du pipeline — messages délimités et nettoyés, pièces jointes nommées, heure française.
- **Le schéma** : la tâche porte son type, sa date, son heure, sa fin, sa raison et ses
  décisions (`TacheLecture`).
- **Le banc** : `--jusqua` prend aussi un instant, pour rejouer la fenêtre exacte d'une passe.

**Ce qui n'a pas bougé, exprès.** Le texte des cinq questions : la palette reste en échec
(M31.6). Les socles de secteur ne sont pas donnés à la lecture (M31.6). Les champs de M31.12
— étiquettes, question de Relvo, urgence, état du sujet, fiche du contact — ne sont pas dans le
schéma. Le frontmatter de M31 reste « a-faire » : une seule épique publique peut être en cours,
et c'est M30. `05-ia.md` ne dit rien de la lecture : rien ne tourne.

**Vérifié.** Les tests du cadre (`ia-lecture.test.ts`, `banc-lecture.test.ts`,
`packages/db/test/lecture.test.ts`). Les six cas : cinq justes. Sept jours du seul compte du
dirigeant, en production, lecture seule : 0,072 € pour 128 appels, 81 % de l'entrée relue en
cache (`ecarts`, « Une lecture, un appel… »). ⚠️ **Aucun compte de testeur n'a été lu.**

**Ce que la tranche laisse à M31.7.** Dans le nouveau cadre, la lecture crée presque toujours
une seule tâche par e-mail ou par salve — 22 à 25 sur la semaine, contre 28 à 33 avant. À juger
sur des décisions relues.

## La cinquième tranche — M31.3, ce qui ne coûte aucun appel (2026-12-02)

**Ce qui est construit.**

- **`avantLecture`** (`server/ia/lecture/sans-appel.ts`, pure) : conversation ignorée, filtre de
  bruit, message creux, sinon lecture — avec la largeur des candidats de la liaison. Et
  `serieFaitIgnorer` : la série de « rien à faire » qui fait taire une conversation avec une
  personne, jamais un fil à plusieurs ni une conversation suivie.
- **Le message creux** : par e-mail aussi, nettoyé de ses citations et de sa signature ; jamais
  quand la conversation porte une tâche ouverte.
- **Le banc rebranché** (`scripts/evaluation/lecture/etat.ts`) : l'état de départ est le plan de
  la reprise (`planifierReprise`, importé par `@relvo/db/reprise`), chaque e-mail de la fenêtre
  est rangé par `rangerEmail` ; le fait « même fil » vaut dans toute la boîte pour un
  identifiant de fil, dans la conversation pour un objet.

**Ce qui n'a pas bougé, exprès.** Le texte des cinq questions. La règle de la reprise.
L'application d'une décision reste dans le banc (M31.9).

**Vérifié.** La table de cas (`ia-lecture.test.ts`) et les tests de l'état de départ
(`banc-lecture.test.ts`). Deux passes de sept jours sur le seul compte du dirigeant, en
production, lecture seule : 0,070 € chacune. ⚠️ **Aucun compte de testeur n'a été lu.**

**Ce que la tranche a trouvé** (`ecarts`) : le fait « réponse à un message précis » ne peut pas
être donné avec ce que la base garde ; et sur l'identité livrée, les e-mails à plusieurs restent
presque tous sans sujet, la liaison n'ayant qu'une chance par fil.

## La sixième tranche — M31.5, la liaison (2026-12-02)

**Ce qui est construit.**

- **Les candidats** (`server/ia/lecture/candidats.ts`, pure) : le même contact est la personne
  avec qui l'on parle — l'expéditeur, dans un fil à plusieurs — ; un autre participant du fil
  est un indice à part, « mêmes participants », moins lourd, qui ne part qu'avec les candidats
  larges. Chaque candidat rend les objets de ses e-mails à montrer, deux au plus.
- **Quand les candidats larges partent** (`avantLecture`) : pour un nouveau fil, et tant que
  l'actualité de la conversation n'a pas de sujet.
- **Ce que le modèle voit d'un candidat** (`contexteLecture`) : son résumé entier, les objets de
  ses e-mails, puis les indices.
- **La décision** (`deciderLecture`) dit pourquoi un lien dit fort ne rattache pas.
- **Les sujets où la liaison cherche** se lisent du domaine : `listLectureSubjects`
  (`packages/db/src/domain/lecture.ts`) — adresses et contacts des conversations qui portent
  chaque sujet ouvert ou validé, objets de ses e-mails, dernière date. Non branchée ; le banc
  garde ses sélections explicites.
- **Le banc** : la section « Liaison · le rappel, contre la production » du rapport, et le
  détail d'une passe dit ce que la production avait fait de chaque lecture.
- **Deux cas écrits de plus** : les tarifs (même contact, lien nul) et les livraisons de
  décembre (même société, lien faible, sujet « proche de »). Huit cas.

**Ce qui n'a pas bougé, exprès.** Le texte de la question 2, celui de l'étude : il se règle une
fois les lectures relues par le dirigeant. Aucune migration : « proche de » n'a pas de colonne,
elle vient avec M31.9.

**Vérifié.** Les tables de cas (`ia-lecture.test.ts`), une passe au faux modèle où les candidats
repartent pour le même fil (`banc-lecture.test.ts`), la lecture du domaine sur la base de test
(`packages/db/test/lecture.test.ts`). Les huit cas contre le modèle, six fois : le fil du
transporteur toujours juste ; les tarifs cinq fois, les livraisons quatre — le modèle hésite
entre lien faible et lien nul ; la palette une fois (M31.6) ; le RIB cinq fois, sans que rien
n'ait changé pour lui. Trois passes de sept jours sur le seul compte du dirigeant, en production, en
lecture seule : 0,075 €, 0,072 € et 0,072 €. ⚠️ **Aucun compte de testeur n'a été lu.**

**Ce que la tranche a trouvé** (`ecarts`) : les candidats sont montrés (41 à 49 lectures contre
26) et la liaison rattache plus (3 à 6 entrées contre 1 ou 2), mais les passes s'écartent
encore — une trentaine d'e-mails à plusieurs suivent le jugement porté sur le premier, fort une
passe sur trois. Sur WhatsApp, l'écart avec la production est une affaire de continuité (M31.4).

## La septième tranche — M31.4, la continuité (2026-12-02)

**Ce qui est construit.**

- **La décision** (`deciderLecture`) : « forte » ne vaut que sur un lien cité ; un sujet
  précédent se reprend que la continuité soit faible ou que l'actualité n'ait pas de sujet, et
  il emporte alors les messages de cette actualité.
- **La question 1** (`consignes.ts`) : la phrase des sujets précédents, dite en deux cas.
- **Le fil déjà rangé** : `partirDuFil` (`contexte.ts`), sortie du banc.
- **Un sujet précédent** est montré avec son résumé entier et la date où il a bougé.
- **La conversation se lit du domaine** : `getLectureConversation`
  (`packages/db/src/domain/lecture.ts`) — actualité, sujet de l'actualité, sujets précédents.
  Non branchée.
- **Le banc** : le rapport dit ce qu'il advient d'un sujet précédent ; quatre cas écrits de
  plus, douze en tout.

**Vérifié.** Les tables de cas, une passe au faux modèle où le sujet précédent se reprend
depuis une actualité sans sujet, la lecture du domaine sur la base de test. Trois passes de
sept jours sur le seul compte du dirigeant, puis une de contrôle : 0,074 €, 0,071 €, 0,071 €
et 0,076 €. ⚠️ **Aucun compte de testeur n'a été lu.**

**Ce que la tranche a trouvé** (`ecarts`) : le trou est fermé, l'effet est petit — le jugement
du modèle décide, et rien dans les agrégats ne dit s'il a raison. La formulation d'une question
pèse autant que la règle.

## La huitième tranche — M31.6, l'ouverture, et la relecture des décisions (2026-12-02)

**Ce qui est construit.**

- **La question 3** : l'urgence, quatrième critère, regardé avant les autres ; les instructions
  du dirigeant priment quand elles parlent de ce qui mérite d'être suivi.
- **La partie fixe** porte les instructions écrites pour tout le compte (`blocCompteLecture`,
  `getLectureAccount`), bornées ; le budget de la partie fixe est relevé d'autant.
- **Rien à lire** (`avantLecture`, `estNotice`) : une salve de notices d'appel ou de messages
  vides ne coûte aucun appel, même avec une tâche ouverte.
- **Faible ou nul** : le même interlocuteur seul ne fait pas un lien.

**Vérifié.** Les tables de cas. Les douze cas contre le modèle, trois fois : onze ou douze
justes, la palette toujours. Trois jours du compte du testeur nommé, deux fois, et sept jours
du compte du dirigeant, en production et en lecture seule. Le détail lu a été effacé.

**Ce que la tranche a trouvé** (`ecarts`) : la lecture a raison là où elle s'écarte de la
production ; elle coûte 0,143 € là où la production en dépensait 0,241 €.

## La neuvième tranche — M31.7 et M31.8, l'action et la résolution (2026-12-03)

**Ce qui est construit.** La question 4 dit ce qui n'est pas une tâche du dirigeant ; la
décision écarte une tâche déjà ouverte ou rendue deux fois (`titreNorme`) ; le détail d'une
passe du banc porte les tâches ouvertes montrées. La question 5 n'a pas bougé.

**Vérifié.** Les tables de cas ; les douze cas contre le modèle, deux fois (douze et onze
justes) ; trois jours du compte du testeur nommé, deux fois, en lecture seule — 64 tâches
deviennent 44, les vingt écartées relues une à une.

## La dixième tranche — M31.9, la lecture écrit et garde la preuve (2026-12-03)

**Ce qui est construit.**

- **L'écriture** (`packages/db/src/domain/lecture-ecriture.ts`, `appliquerLecture`) : une
  décision de la lecture s'écrit par les primitives du domaine — sujet ouvert ou rejoint,
  messages rangés un à un, tâches créées, cochées, retirées, sujet rouvert ou proposé à la
  validation, nature tenue, série de « rien à faire », actualité. Une entrée de journal par
  lecture (`lecture_appliquee`).
- **La preuve** : `Message.rattachement_chemin` et `rattachement_preuve`. Un trigger
  (`messages_rattachement`) les efface dès que le sujet du message change sans eux.
- **« Proche de »** (`Subject.proche_de_id`) et **le début de l'actualité**
  (`Conversation.actualite_since`).
- **De la décision à l'écriture** (`apps/web/src/server/ia/lecture/ecriture.ts`), pur : les
  tâches passent par la retenue du pipeline (dates, décisions, plafond).
- **La règle de l'actualité** (`actualiteApresLecture`, `domain/fiche-conversation.ts`), pure,
  suivie par le domaine et par le banc d'essai.

**Ce qui n'a pas bougé, exprès.** Aucun pipeline n'appelle l'écriture. La réception range
toujours par l'écoute, pour tous les comptes.

**À faire en poussant.** La migration `20261203090000_m31_ecriture_de_la_lecture` ajoute trois
colonnes, un énuméré et un trigger ; elle ne touche aucune ligne.

**Ce que la tranche laisse au branchement** (`ecarts`, « La lecture écrit, et garde la
preuve ») : la réception d'un compte basculé ne doit plus ranger par l'écoute ; compléter les
pièces d'un message rattaché ; ne pas appliquer deux fois une lecture qu'un fournisseur rejoue ;
ce qu'un envoi coche et l'attente qu'un message reçu lève.

**Vérifié.** Vingt tests d'intégration de l'écriture, la table de la règle de l'actualité, six
tests de la mise en forme ; les douze cas contre le modèle (onze justes, comme d'une passe à
l'autre). Aucune passe sur un compte réel : la tranche ne change pas ce que la lecture décide.

## La onzième tranche — le branchement de la lecture, éteint (2026-12-03)

**Ce qui est construit.**

- **La lecture en production** (`apps/web/src/server/ia/pipeline/lecture.ts`,
  `lireConversation`) : gardes (compte basculé, assistant, inférence), l'événement, l'attente
  de la salve sur la messagerie, ce qui ne coûte aucun appel, l'appel consigné, la décision,
  l'écriture, puis les pièces, la notification et la série. Un échec laisse les messages sans
  sujet, journalisé (`lecture_echouee`).
- **L'événement à lire** (`getLectureEvenement`, `domain/lecture.ts`) : l'e-mail déclencheur, ou
  la salve depuis la dernière lecture ; les tâches ouvertes ; le fil de l'e-mail — nouveau ou
  non, et le sujet où sont ses messages précédents.
- **L'assemblage** (`assemblerLecture`, `server/ia/lecture/assemblage.ts`), pur : des
  projections du domaine à l'appel.
- **Le raccord** : `trierConversation`, `relireSujet` et `relireApresSalve` passent la main à la
  lecture pour un compte basculé, hors groupe ; un envoi sans sujet se lit aussi
  (`recevoirCourrier`). Les points d'appel n'ont pas bougé.
- **La réception** : pour un compte basculé, `createMessage` ne range plus par l'écoute, sauf
  dans un groupe.
- **Un message déjà rangé ne bouge pas** (`appliquerLecture`) : une réponse envoyée depuis un
  sujet garde ce sujet, ses tâches y vont.

**Ce qui n'a pas bougé, exprès.** Tout, pour un compte qui n'est pas basculé — à une requête
près, qui lit la bascule. Les groupes de messagerie, même sur un compte basculé.

**À faire en poussant.** La migration `20261203120000_m31_lecture_jusqua` ajoute une colonne.

**Vérifié.** Les tests d'intégration de l'événement et de la réception d'un compte basculé ;
l'assemblage, sur des projections écrites à la main ; toutes les suites. ⚠️ **Non vérifié** :
`lireConversation` de bout en bout — comme le tri et la relecture, le pipeline n'a pas de test
qui joigne la base et le modèle.

## La douzième tranche — M31.12, plus de second appel (2026-12-03)

**Ce qui est construit.**

- **La sortie de la lecture** porte en plus : à l'ouverture, les étiquettes, le dossier proposé
  et la question de Relvo ; à l'action, l'urgence ; à la résolution, l'état du sujet — en cours,
  en attente d'un tiers nommé, réglé — à la place de « sujet réglé » ; à la mémoire, le contact.
- **Le domaine les écrit** (`appliquerLecture`) : étiquettes du registre seulement, dossier
  proposé seulement sans dossier, priorité, « En attente » posé ou levé, résumé qui tient lieu
  de « où on en est », fiche du contact née avec le sujet et complétée tant qu'elle n'est pas
  vérifiée.
- **Sans modèle** : la prochaine étape et l'échéance se lisent des tâches ouvertes
  (`etapeDesTaches`) sur la fiche d'un sujet que la lecture a écrit.
- **La partie fixe** porte le registre d'étiquettes et les instructions des dossiers, bornés
  (`getLectureAccount`, `blocCompteLecture`) ; ses budgets passent à 3 500 et 2 900 jetons.

**Ce qui n'a pas bougé, exprès.** Rien pour un compte qui n'est pas basculé, à une exception
près, invisible : la fiche d'un sujet sans prochaine étape écrite la lit de ses tâches.

**Vérifié.** Les tables de cas ; les douze cas contre le modèle (douze justes) ; deux passes de
la fenêtre de référence sur le compte du dirigeant, et une de trois jours sur le compte du
testeur nommé, sans détail, en production et en lecture seule. Chiffres : `ecarts`, « Plus de
second appel ».

## La treizième tranche — M30.7, la reprise s'écrit et se défait (2026-12-03)

**Ce qui est construit.**

- **Le chargeur** (`chargerReprise`, `domain/reprise-passage.ts`) : la simulation et le passage
  réel lisent par lui. Le plan (`planifierReprise`) sait partir de conversations déjà reprises,
  et dit la destination principale de chaque conversation d'avant.
- **Le passage** (`executerReprise`) : une transaction par conversation regroupée — elle naît
  ou elle est rejointe, ses messages y passent, leurs tâches les suivent, ses liens aux sujets
  sont posés, les conversations d'avant vidées sont effacées, le journal garde de quoi défaire
  (`reprise_conversation`).
- **La bascule** (`basculerLeCompte`) : le passage, puis `Account.basculeAt`, puis ce qui est
  arrivé entre-temps, puis l'actualité de départ des conversations de messagerie en
  tête-à-tête. C'est la seule méthode qui pose la bascule.
- **L'annulation** (`defaireLaBascule`) : le compte quitte le modèle, chaque conversation
  d'avant renaît de sa ligne gardée au journal, ce qui est arrivé depuis se range par la règle
  d'avant. Retirée de `main` à la vingt-troisième tranche ; elle vit sur la branche
  `ancien-systeme`.
- **Trois commandes** : `reprise:simuler` (branchée sur le chargeur), `reprise:basculer` et
  `reprise:defaire` — simulation sans `--executer`.

**Ce qui n'a pas bougé, exprès.** Aucune migration. Aucun compte basculé : rien ne change pour
personne. La règle de la reprise.

**Vérifié.** `reprise-passage.test.ts` : le regroupement, l'ignorance, le fil, l'e-mail arrivé
pendant le passage, la relance, l'actualité de la messagerie, l'annulation colonne pour
colonne, le courrier arrivé depuis, le rejeu. La simulation sur le compte du dirigeant en
production, en lecture seule ; et la répétition de la bascule et de son annulation sur une
copie locale de son squelette, effacée ensuite. Chiffres et décisions : `ecarts`, « La reprise
s'écrit, et se défait ».

**Ce qui reste hors d'atteinte d'un test.** Le passage n'a jamais tourné contre la base de
production, ni la lecture de bout en bout : les deux tourneront pour la première fois sur le
compte du dirigeant.

## La quatorzième tranche — M30.6, le nettoyage connaît les tâches (2026-12-03)

**Ce qui est construit.** Deux règles de plus dans `domain/nettoyage.ts`, lues par le passage
réel comme par sa simulation : un message qui porte une tâche ouverte n'expire pas ; une tâche
sans date jamais faite se retire deux mois après sa création — statut « supprimée », une entrée
de journal par tâche —, et son message expire alors au même passage. Une conversation e-mail à
laquelle tient une tâche ouverte ne disparaît pas. Le bilan du passage compte les tâches
retirées.

**Ce qui change dès le déploiement, pour tous les comptes** : le cron du matin retirera les
tâches sans date de plus de deux mois. Mesuré le 2026-12-01 : quatre tâches en tout.

**Vérifié.** `nettoyage.test.ts`, trois cas de plus.

## La quinzième tranche — M30.5, délier et attacher déplacent des messages (2026-12-03)

**Ce qui est construit.** `domain/affectation.ts` : `delierConversation` (les messages d'une
conversation sortent d'un sujet, pièces et tâches avec eux ; un sujet ne naît que si
l'actualité portait le sujet quitté ou si une tâche est ouverte, dans le dossier de l'ancien),
`annulerDeliaison` (le toast), `attacherMessages` (des messages choisis entrent dans un sujet
existant ou neuf). Une colonne de plus, `Conversation.sujets_delies` : la lecture ne montre plus
ces sujets à la conversation (`assemblerLecture`) et le domaine refuse d'y ranger
(`appliquerLecture`). Une migration locale de plus, qui ne fait qu'ajouter.

**Ce qui change pour tous les comptes** : « Détacher » un fil e-mail, sur l'écran d'aujourd'hui,
passe par délier — les tâches suivent désormais leurs messages, et un sujet peut naître de ce
qui sort vivant.

**Décisions de détail** (par délégation). « A une actualité » se lit : l'actualité de la
conversation portait le sujet quitté. Le sujet né de délier est posé par Relvo, titré par
l'actualité, sinon par la tâche ouverte la plus récente. Seules les tâches nées des messages
déplacés suivent ; une tâche posée à la main reste dans son sujet. Sur la messagerie, le lien
posé par attacher est fermé d'emblée : il n'ouvre pas d'écoute.

**Vérifié.** `affectation.test.ts`, neuf cas ; un cas de plus sur l'assemblage de la lecture.

## La seizième tranche — M33, les tâches et le calendrier (2026-12-03)

**Ce qui est construit.** Les cinq items.

- **Le Calendrier** : trois indicateurs — aujourd'hui, à faire, en retard. « Rendez-vous »
  disparaît. « À faire » liste toutes les tâches ouvertes sans date (`getUntriagedTasks`).
- **La feuille d'une tâche** (`task-sheet.tsx`) : le titre, la date et l'heure se modifient et
  s'enregistrent aussitôt ; le reste se lit. Une tâche posée à la main garde le choix de son
  sujet.
- **Une tâche sans sujet** se situe par sa conversation, sur la ligne et dans la feuille
  (`enrichTasks` rend le nom et le canal de la conversation).
- **Le brief** : « en attente de vous » et les compteurs du matin comptent ce qui attend sans
  sujet, une fois par conversation active.

**Ce qui vaut pour tous les comptes dès le déploiement** : ces écrans ne dépendent pas de la
bascule.

**Ce qui attend M32.7.** Une tâche de réponse sans sujet n'a pas encore de bouton « Répondre » :
le brouillon se rédige aujourd'hui depuis la fiche d'un sujet.

**Vérifié.** Les tests du brief ; les écrans rendus en local sur le compte de démonstration
(liste « À faire », feuille avec et sans sujet, tâche posée à la main, accueil).

## La dix-septième tranche — M32.1 et M32.2, la liste des conversations (2026-12-03)

**Ce qui est construit.** La liste par rang — à traiter, à classer, ignorées —, en totaux
(`getConversationRangs`) ; le sélecteur fin, canal et nature, deux puces qui ouvrent le choix
du téléphone ; un badge de couleur par sujet en cours sur la ligne ; les participants d'un fil
à plusieurs à la place de l'aperçu.

**Ce qui est retiré.** Les pastilles « depuis votre dernier passage » et leurs deux fonctions.
⚠️ Leurs deux colonnes (`accounts.followed_seen_at`, `ignored_seen_at`) restent en base : les
retirer dans le déploiement qui retire leur lecture couperait les lectures du compte le temps de
la bascule de version. **À retirer dans un déploiement suivant.**

**Ce qui reste de l'ancien vocabulaire.** Le compteur « sans sujet » de la page Sujets, la
suggestion de l'accueil et l'état des conversations dans l'échange lisent encore les filtres
d'avant ; leurs liens mènent à « à classer ».

**Vérifié.** `conversations.test.ts` (les trois rangs) ; la liste rendue en local.

## La dix-huitième tranche — M32.3 à M32.5, M32.8 à M32.10, la page d'une conversation (2026-12-03)

**Ce qui est construit.**

- **La fiche** (`getConversationFiche`, `domain/conversation-fiche.ts`) : le rang déduit, la
  nature, l'actualité, l'interlocuteur, les sujets que les messages portent avec leurs comptes,
  ce qui n'a pas de sujet, les tâches.
- **L'écran** (`conversation-detail.tsx`, récrit) : l'en-tête, la zone de lecture sur le ciel,
  trois onglets (`onglets-conversation.tsx`), le composer toujours là.
- **L'onglet Sujets** : « Délier » avec son toast, « Attacher des messages » qui passe le fil en
  sélection de plusieurs messages.
- **L'envoi sans sujet** : le sujet devient facultatif dans `sendEmailReply` et
  `sendWhatsAppReply` ; après l'envoi, la lecture de la conversation remplace la relecture du
  sujet quand il n'y en a pas.

**Ce qui est retiré de cet écran.** L'avis de tri en tête du fil — sa confiance et sa raison —,
les sujets « suivis dans », le choix d'un message d'ancrage, « Arrêter l'écoute ».

**Décision de détail** (par délégation). D'où part une réponse : depuis une tâche, avec le
sujet de la tâche ; sinon sans sujet pour un compte basculé, et avec le sujet qui écoute encore
le fil pour les autres.

**Vérifié.** `affectation.test.ts` (la fiche) ; l'écran rendu en local sur quatre conversations
de démonstration.

## La dix-neuvième tranche — M32.6 et M32.7, le fil (2026-12-03)

**Ce qui est construit.** Le fil récrit (`conversation-thread.tsx`) : étiquettes de sujet,
objet au-dessus de chaque e-mail d'une personne, e-mails repliés sauf le dernier et les non lus,
« à … seulement » dans un fil à plusieurs, tâche sous son message avec sa date en un mot,
décision et « Rédiger la réponse » sous la tâche. Le brouillon se rédige pour une tâche sans
sujet (`loadConversationSheet`, `resolveReplyTargets`, `getDraftProjection`) ; une migration
locale de plus rend facultatif le sujet d'une action (`actions.subject_id`).

**Le compte de démonstration local est basculé** (`reprise:basculer … --executer` sur la base
locale) : c'est la première exécution du passage par sa commande. Une retouche en est sortie :
la conversation où il n'y a que le dirigeant ne reçoit la fiche d'aucun contact.

**Vérifié.** Les suites ; le fil rendu en local sur une conversation e-mail regroupée et une
conversation WhatsApp.

## La vingtième tranche — M32.11 et M32.12, répondre par e-mail (2026-12-03)

**Ce qui est construit.** Avec une personne : « Répondre », puis « Dans quel objet ? » — les
objets en cours (`getConversationFiche`), « Autres… », « + Nouvel objet ». Dans un fil à
plusieurs : « Répondre à tous » ou « Répondre à » celui qui a écrit en dernier.
`sendEmailReply` reprend l'intitulé et le fil de l'objet choisi.

**Corrigé au passage.** Pour un compte basculé, répondre depuis la conversation d'une personne
aurait envoyé « Re: » suivi du nom de la personne : le titre de la conversation n'est plus un
objet. La réponse part désormais dans un objet choisi.

**Vérifié.** `affectation.test.ts` ; les deux écrans rendus en local.

## La vingt et unième tranche — M32.13 et M32.14, sujets proches et fusion (2026-12-03)

**Ce qui est construit.** `domain/fusion.ts` : `fusionnerSujets`, `annulerFusion`,
`ecarterProche`, `getProcheDe`. Sur la fiche d'un sujet : la carte « Proche de » et ses deux
gestes, et le bouton « Fusionner avec… » dans le ciel.

**Ce que la fusion ne garde pas.** La preuve du rattachement des messages qui changent de
sujet : la base l'efface dès que le sujet d'un message change.

**Vérifié.** `fusion.test.ts`, quatre cas — dont l'annulation, colonne pour colonne ; la carte
rendue en local.

**M32 est construite en entier.**

## La vingt-deuxième tranche — M31.13, les corrections se comptent (2026-12-03)

**Ce qui est construit.** `getAccountCorrections` : sur trente jours, au journal, les
rattachements déliés, les sujets fusionnés (une fusion annulée ne compte pas), les
conversations réactivées, les « proche de » écartés — chacun rapporté à ce que Relvo a fait. La
fiche d'un compte, au backoffice, les montre. M30.3 est close : le rang, le retrait de la
confiance et de la raison de la page, les sujets précédents étaient livrés par les tranches
d'avant.

**Vérifié.** `fusion.test.ts`.

## Vingt-troisième tranche — tout le monde bascule à la mise en production

Le dirigeant a tranché le 2026-12-03 : tous les testeurs passent au nouveau modèle à la même
mise en production, d'eux-mêmes, et l'ancien ne reste pas à côté (`ecarts`, « Tout le monde
bascule à la mise en production »).

- **Le passage automatique** (`basculerSiBesoin`, `domain/reprise-passage.ts`) : la bascule
  d'un compte, sous un verrou tenu par le compte (`Account.bascule_started_at`, une migration
  qui ne fait qu'ajouter) — jamais deux passages à la fois, un passage interrompu ne retient pas
  le compte, un échec laisse `compte_bascule_echec` au journal. `listComptesABasculer` dit ce
  qui reste, y compris un compte basculé où une conversation d'avant serait restée.
- **Trois occasions** (`server/bascule.ts`) : la lecture, le tri et la relecture s'en assurent
  avant de lire un message — et relisent la conversation du message, que le passage a pu
  changer — ; la coquille de l'application à l'ouverture, qui n'attend que quelques secondes ;
  les deux crons, en filet.
- **Un compte naît basculé** (`createAccount`).
- **Retiré de `main`** : `defaireLaBascule`, `reprise:defaire`, leurs tests. La branche
  `ancien-systeme` garde l'état d'avant cette tranche.
- **Répété en local** : le compte de démonstration, remis dans le modèle d'avant, a basculé à
  l'ouverture de l'application — vingt-deux conversations d'avant, sept après, une seconde.
- **Mesuré en production, en lecture seule, sans nom** : quinze comptes, le plus gros porte
  moins de mille conversations e-mail — très en dessous des bornes du passage.

**Le compte de démonstration quitte la production**, tranché le même jour (`ecarts`, « Le
compte de démonstration quitte la production ») : le déploiement le supprime au lieu de le
recréer, le Profil n'a plus son bouton de réinitialisation, le backoffice plus son refus. Le
jeu reste local (`pnpm db:seed`). ⚠️ Ne pas pousser la branche `ancien-systeme` vers une base
partagée avec la production : son build recréerait ce compte. `demo:retirer` a quitté le
build le 2026-12-15, une fois passé.

## Vingt-quatrième tranche — les premières retouches après la mise en production (2026-12-04)

Le dirigeant a essayé la production sur son compte et rendu treize retouches (`ecarts`, « La
première recette en production »). Aucune migration.

- **La liste** : un troisième critère au sélecteur fin, le sujet — avec ou sans sujet EN COURS,
  la règle des badges de la ligne (`selonSujet`, `domain/conversations.ts`, `?sujet=`) ; il borne
  la liste et les trois totaux. Chaque puce porte son pictogramme.
- **La page d'une conversation** : les onglets ont un pictogramme, des mots plus grands et une
  carte portée plus haut (`SegTabs`, mode `fort`) ; le corps est blanc sous les onglets — la
  queue du ciel n'y reprend plus, la bande blanche qui la coupait a disparu ; le composer
  n'existe que dans l'onglet Fil.
- **Le composer ne recouvre plus le fil** : la place qu'il réserve se mesurait sans ses marges
  intérieures — la barre « Répondre » y porte la réserve du bas de l'écran. Elle se mesure
  maintenant sur sa boîte entière.
- **Le fil** : une ligne de couleur longe à gauche les messages d'un même sujet, de la pastille
  de son étiquette à son dernier message ; un sujet qui reprend plus bas dit « suite ». Un
  e-mail déplié se replie par son en-tête. La mention des trente jours ne se lit plus que dans
  un fil vide.
- **Les tâches** : le sujet d'une tâche est précédé de la pastille de son dossier, partout où
  une tâche se lit — la couleur choisie pour le dossier suit enfin la tâche (`folderColor`).
- **L'onglet Sujets** : l'ajout est en tête, dans le dessin commun — « + Ajouter à un sujet ».
- **La feuille d'une tâche** : elle sortait de l'écran dès qu'un texte ne revenait pas à la
  ligne — la colonne d'un dialogue s'élargissait à son contenu. Corrigé dans le dialogue
  lui-même (`ui/dialog.tsx`), donc pour toutes les feuilles.

**Rendu avant d'être montré** : la liste et ses puces, le fil e-mail et WhatsApp, les trois
onglets, la feuille d'une tâche au titre et au sujet longs — sur le jeu local.

## Vingt-cinquième tranche — la feuille d'une tâche, redessinée (2026-12-04)

Le dirigeant jugeait la feuille plate et verbeuse. Trois dessins lui ont été proposés sur un
canevas ; il a retenu le premier (`ecarts`, « La feuille d'une tâche, redessinée »). Aucune
migration, aucune donnée nouvelle : `components/subject/task-sheet.tsx` seul.

- **L'en-tête est un ciel** : la pastille du sujet (elle ouvre le sujet ; pour une tâche posée à
  la main, elle ouvre le choix du sujet), le crayon et la croix en disques, puis la case et le
  titre en grand. Les trois étoiles du signe n'y sont pas — elles tombaient entre deux mots.
- **La date et l'heure sont deux tuiles** : vides, un pictogramme et un « + », rien à lire ;
  posées, le mot du jour (« Aujourd'hui », « Demain », le jour de la semaine, ou « En retard »
  en rouge) et la valeur en gros. Sans date, la tuile de l'heure attend, estompée.
- **Plus aucun libellé** : « Sujet », « Conversation », « Relvo » ont disparu. Ce que Relvo dit
  est dans son bloc (`RelvoBlock`) ; la conversation est une ligne à pictogramme qui ouvre le
  message d'origine — elle remplace « Conversation », et « Voir le message ».
- **« Supprimer »** garde son mot, avec la corbeille.

**Rendu avant d'être montré** : sans date, en retard avec heure, posée à la main avec et sans
sujet, le choix du sujet ouvert, le titre en édition — sur le jeu local. ⚠️ Pas vu sur un vrai
iPhone : les deux tuiles recouvrent un champ natif de date et d'heure, comme les puces d'avant.

## Ce qui reste, et qui ne se construit pas ici

- **La mise en production est faite** (2026-12-04). Reste à constater que tous les comptes ont
  basculé, sans échec : c'est ce qui ferme M30.1, M30.2, M30.7 et M31.10.
- **Le retrait de l'ancien chemin** (fin de M31.10) : dès que la production montre tous les
  comptes basculés. Avec lui, les colonnes que plus rien ne lit (`accounts.followed_seen_at`, `ignored_seen_at`, l'avis
  de tri) et l'ancien vocabulaire (« sans sujet », « suivies ») du compteur de la page Sujets,
  de la suggestion de l'accueil et de l'échange.
- **Les groupes WhatsApp dans ce modèle** (M31.11) : à dessiner après que la lecture a tourné.
- **Le fait « réponse à un message précis »** (reste de M31.3) : la base ne garde pas le message
  auquel un message répond — à trancher.
- **Les états publiés des épiques** : M31, M32 et M33 sont construites mais restent « à faire »
  dans leur en-tête, une seule épique publique pouvant être « en cours ». À régler au moment de
  pousser, avec le dirigeant : c'est ce que la page de suivi du client affichera.

## Ce que le code porte aujourd'hui, et que la refonte touche

- **L'identité d'une conversation e-mail** : `packages/db/src/domain/conversations.ts`, la clé
  `email:<objet>:<destinataires>`.
- **L'avis de tri sur la conversation** (`triageVerdict`, `triageNature`, `triageConfidence`,
  `triageReason`, `noiseStreak`) : `domain/triage.ts`, `recordTriageVerdict`. C'est le dernier
  avis, figé dès qu'un sujet porte la conversation.
- **La décision de tri** : `apps/web/src/server/ia/pipeline/decision.ts`, `deciderTri` — « le
  rattachement prime ». Le tri est dans `pipeline/tri.ts`, la relecture dans
  `pipeline/relecture.ts` et `domain/relecture.ts` (`applyRelecture`, qui crée les tâches).
- **Délier** : `domain/affectation.ts`, `delierConversation` — retire la liaison ; les
  messages sortent du sujet, pièces et tâches avec eux.
- **Les tâches** : `Task` porte `subjectId`, `messageId` et, depuis la première tranche,
  `conversationId`. Toutes celles que Relvo crée portent leur message.
- **Le calendrier** : `server/cached.ts` (`cachedAgendaTasks`, `cachedTaskFeed`) ne lit que les
  tâches datées ; `components/calendrier/task-kpi-tabs.tsx` porte les trois indicateurs.
- **Les écrans** : `components/conversations/` (`conversation-list`, `conversation-detail`,
  `avis-badges`), `lib/conversation-row.ts`, `components/subject/task-modal.tsx`. Le composer
  n'apparaît aujourd'hui que si un sujet porte la conversation.

## La simulation

Le script de la dernière passe est dans `etudes/conversations-et-sujets/simulation/` : il a été
le point de départ de M31.1, et n'est pas maintenu. **L'outil, c'est désormais le banc d'essai**
(`pnpm --filter web eval:lecture`).

⚠️ **Elle lit la production.** Accès en lecture seule, requêtes bornées, agrégats seuls hors du
compte du dirigeant, données extraites effacées après chaque passe. Le dirigeant a autorisé sept
jours de données, pas davantage.

**Ce qu'elle n'a pas tranché** : la justesse. Le dirigeant a relu 44 décisions prises sur son
propre compte et les a jugées bonnes dans l'ensemble ; il attend l'usage pour un retour chiffré.
