# M39 — Sujets, l'espace de travail

**Objectif** — une seule liste où l'on traite tout, filtrée vite. **Dépendances** : M36, M38.
**Débloque** M40.

**Pourquoi.** La vue Dossiers fait doublon avec les Activités, et trois niveaux retirent à la
page sa capacité opérationnelle. Décisions : `ecarts`, « Sujets : En cours, Terminés,
Corbeille », « Sujets pour travailler, Activités pour construire ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.3.
Planches : `S-*`, `W-*`.

**Ce qui ne change pas.** Tous les sujets sont chargés. « Nouveau » est borné à sept jours et
« a bougé » se dérive des tâches (`domain/queries.ts`, `aBouge`). Un sujet créé par le dirigeant
n'est ni nouveau ni allumé. Le nettoyage efface, jamais un geste (`04` §11) — sauf le geste que
M39.7 ajoute, voir « Écarts ».

**Ce qu'elle remplace.** M28, livrée : la page à deux vues et son interrupteur (M28.1), la vue
Dossiers en cartes et sa pastille de ce qui a bougé, l'ajout en fin de branche (M28.2), le
glisser d'un sujet dans un dossier (M28.3). Le rangement d'un sujet passe par sa fiche (M40.7) ;
la construction des dossiers par M45.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M39.1  | **Une seule vue, la liste** ; la vue Dossiers et l'interrupteur disparaissent | `/fil?vue=` n'existe plus | 🟡 sur la branche — l'arbre, son glisser-déposer, l'ajout en fin de branche et l'interrupteur sont retirés ; `/dossiers` et `/memoire` retombent sur Sujets |
| M39.2  | **Les pastilles d'activité** en tête ; la liste et les compteurs suivent ; masquées avec une seule activité | `W-Liste-Activite`, `W-Seule` | 🟡 sur la branche — `PastillesDActivite`, les règles dans `lib/sujets.ts` ; vérifié à l'écran sur un compte à trois activités, puis à une seule ; voir « Écarts » |
| M39.3  | **Trois cases En cours · Terminés · Corbeille**, des totaux | Les compteurs suivent l'activité et les filtres | 🟡 sur la branche — les cases de l'accueil deviennent une forme commune (`shared/cases.tsx`), la page Sujets passe au nouveau rendu : titre, cases, pastilles au défilement, « Ajouter un sujet » en première ligne ; l'activité et les filtres les feront suivre avec M39.2 et M39.5 |
| M39.4  | **La ligne d'un sujet** : tranche à la couleur de l'activité avec l'icône du dossier ; états à droite (Urgent, Nouveau, En attente, À terminer ?) ; barre des tâches et date d'ouverture ; plus de compteur de messages | `S-Formes` | 🟡 sur la branche — `SubjectRow` récrite en verre, la même partout (page Sujets, fiche d'un dossier, recherche, échange) ; ses règles dans `lib/sujet-ligne.ts` ; le domaine donne à un sujet sa boîte et la date où la corbeille l'effacera (`effacementDuSujet`, la borne du nettoyage) ; le balayage accepte une ligne en verre |
| M39.5  | **La recherche « Contact, sujet ou dossier »** et les **filtres** (contact, dossier, état) ; le filtre Dossier seulement quand une activité est choisie ; un dossier trouvé vient avec son activité | `W-Filtres*`, `W-Recherche*`, `W-Contact`, `W-Dossier` | 🟡 sur la branche — la recherche et le bouton de filtres sous les cases (`shared/recherche`, qui trouve là son premier écran), les propositions pendant la frappe (`feed/suggestions-de-sujets.tsx`), la feuille « Filtrer » (`feed/filtres-de-sujets.tsx`), les filtres posés, le compte ; règles dans `lib/sujets.ts` ; le fil des sujets porte les dossiers de chaque activité et les contacts de chaque ligne |
| M39.6  | **Les gestes sur En cours** : à droite terminer, à gauche corbeille, annulables ; confirmation s'il reste des tâches, qui dit combien | `S-Geste-*` | 🟡 sur la branche — fond violet « Terminer », fond rouge « Corbeille », en colonne ; le bandeau nomme le sujet et annule ; la confirmation est une feuille du bas (`shared/feuille-de-confirmation.tsx`), la ligne reste ouverte derrière elle ; `04 §7` et `§9` récrits au vocabulaire En cours · Terminé · Corbeille. ⚠️ Un point attend le dirigeant — voir « Écarts » |
| M39.7  | **Terminés** : remettre en cours ; supprimer pour de bon, toujours confirmé | `S-Termines*` | 🟡 sur la branche — « Remettre » sur fond violet, le bandeau annule (le sujet retourne d'où il vient) ; « Supprimer » sur fond rouge, toujours confirmé par une feuille qui dit que le geste ne s'annule pas, la ligne retenue ouverte derrière elle ; le balayage commun montre son geste en colonne sous une ligne en verre |
| M39.8  | **La corbeille à trente jours** : la ligne dit les jours restants ; l'effacement suit les règles de conservation (`04` §11, `domain/nettoyage.ts`) | La simulation du nettoyage et l'écran disent la même chose | 🟡 sur la branche — la phrase « Un sujet reste trente jours ici, puis il est effacé. » en tête de la corbeille (`S-Corbeille`), « effacé dans N j » sur chaque ligne, la date sur la fiche : tout descend de la borne du nettoyage (`effacementDuSujet`, `lib/nettoyage.ts`), et `corbeille.test.ts` tient l'accord ; rien ne se promet si `NETTOYAGE_ACTIF` tombe |
| M39.9  | **Créer un sujet** : intitulé, activité, puis dossier de cette activité, interlocuteur, urgence | `S-Creer-Sujet*` | 🟡 sur la branche — « Ajouter un sujet » ouvre la feuille « Nouveau sujet » : l'intitulé, puis les puces activité · dossier de cette activité · interlocuteur · urgence ; chaque puce déplie son choix sous la rangée ; la fiche du sujet s'ouvre à la création (`feed/nouveau-sujet.tsx`, `lib/sujet-nouveau.ts`) |
| M39.10 | **Les états vides** : aucun sujet, aucun terminé, corbeille vide | `S-Liste-Vide`, `S-Termines-Vide`, `S-Corbeille-Vide` | 🟡 sur la branche — une carte en verre centrée sous le pictogramme de la case : « Aucun sujet en cours. », « Aucun sujet terminé. », « La corbeille est vide. », chacune avec sa seconde phrase (`listeVide`, `shared/liste-vide.tsx`) |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **« Supprimer pour de bon » est un geste qui efface**, là où le dépôt pose « le nettoyage
  efface, jamais un geste » (`04` §11, `CLAUDE.md`). La planche `S-Termines*` dira si le geste
  efface aussitôt ou envoie à la corbeille pour trente jours ; dans le premier cas, la règle de
  `04` §11 se récrit avec M39.7 — **à confirmer au moment de construire**.
  **Levé à la construction (M39.7), par constat** : la planche efface aussitôt, après
  confirmation — et c'est ce que le dépôt fait déjà depuis que les sujets terminés se balaient
  (`deleteSubject`). `04` le dit en deux endroits : §9, « la seule destruction définitive, et la
  seule à toujours demander une confirmation » ; §11, « Aucun geste *courant* ne détruit de
  données sur le coup » et « Supprimer un sujet ne supprime pas ses conversations ». Rien ne
  se récrit : M39.7 ne change que la forme du geste et de sa confirmation.
- **Les états « En attente » et « À terminer ? »** n'ont pas de définition dans l'étude au-delà
  de leur couleur. « À terminer ? » se rattache à M40.4 (tout est fait, Relvo propose de
  terminer) ; « En attente » est à lire sur `S-Formes` et à rapprocher de ce que le domaine
  dérive déjà.

**Écarts de construction** — validés par le dirigeant le 2026-12-18 (`ecarts`, « Sujets, l'espace de travail : les choix de construction sont validés ») :

- **« A bougé » n'a plus d'écran** (M39.1) : il ne se montrait que dans l'arbre — le titre en
  gras, la pastille violette du dossier. La liste ne le montre pas, et `S-Formes` ne lui donne
  aucune forme. Le domaine le dérive toujours (`aBouge`) ; à retirer, ou à lui rendre une
  place, sur décision du dirigeant.
- **Entre M39.1 et M45, rien ne montre tous les dossiers d'un compte** : la fiche d'un dossier
  reste, on y arrive par un sujet. La page Activités (M45) reprend la construction.
- **L'adresse garde ce qu'on regarde** (M39.2) : `?activite=` et `?statut=`, écrits sans
  recharger la page. L'étude ne le dit pas ; sans cela, revenir d'une fiche ramènerait à
  « Toutes ».
- **Les pastilles d'activité sortent de l'écran avec le titre** quand la page défile (M39.2) :
  `S-Liste-Defile` ne montre que les trois pastilles d'état collées.
- **La corbeille et la proposition d'ignorer la conversation** (M39.6) — **validé par le
  dirigeant le 2026-12-18** : ce qui est construit reste. Le
  dépôt dit (`04 §9`) : quand un sujet part à la corbeille en portant encore une conversation
  active, le bandeau propose « Ignorer le fil ». L'étude dit : tout balayage s'annule par le
  bandeau, et `S-Geste-Jete` montre « Annuler ». Le bandeau n'a qu'un bouton. **Construit en
  attendant** : sans conversation active, le bandeau annule (la planche) ; avec, il propose
  toujours d'ignorer (le dépôt) — le sujet se remet alors en cours depuis la Corbeille.
- **La confirmation de la corbeille** (M39.6) reprend celle de `S-Geste-Confirmer` : « Mettre
  « … » à la corbeille ? », la même phrase, « Mettre à la corbeille », « Garder en cours ». La
  planche ne montre que « Terminer ».
- **« Annuler » après « Remettre » redate le sujet** (M39.7) : il retourne d'où il vient, mais
  terminé — ou jeté — à l'instant ; à la corbeille, ses trente jours repartent. Le domaine ne
  garde pas la date d'avant.
- **Les gestes de la corbeille sont ceux des terminés** (M39.7) : remettre en cours, supprimer
  pour de bon. L'étude ne les dessine pas ; c'est ce que le dépôt faisait.
- **L'activité proposée à la création** (M39.9) : celle qu'on regarde, à défaut la première du
  compte — la planche la montre pré-choisie sans dire d'après quoi. Avec une seule activité, sa
  puce ne se montre pas ; une activité sans dossier ne montre pas la puce « Dossier ».
- **Les choix que la planche ne dessine pas** (M39.9) — l'activité, l'interlocuteur, une puce
  remplie, « Urgent » enfoncé — sont dérivés du choix du dossier, seul dessiné : la même carte
  à boutons radio ; les contacts s'y cherchent, « Sans interlocuteur » en tête ; « Urgent » passe
  au rouge. **Un seul interlocuteur** se pose à la création, comme la spécification le dit.
- **À la création, la fiche du sujet s'ouvre** (M39.9) : c'est ce que le dépôt faisait ; la
  planche ne dit pas où l'on arrive.
- **`/sujets/nouveau` survit jusqu'à M45** (M39.9) : la page Sujets n'y mène plus, mais « Ajouter
  un sujet ici », sur la fiche d'un dossier, y mène encore — cette fiche se refait avec M45.
  Un compte qui n'a pas d'activité ouvre, depuis la page Sujets, un sujet sans dossier.
- **Deux formes d'état vide** (M39.10) : les planches de l'accueil (`V-*-Vide`) posent deux
  phrases à gauche, celles de la page Sujets (`S-*-Vide`) les centrent sous un pictogramme. Les
  deux sont construites telles que dessinées, sur le même composant — **à dire au dirigeant** :
  une seule forme serait plus simple.
- **Sans boîte reliée, « Aucun sujet en cours. » mène à en relier une** (M39.10) : la planche
  ne dessine pas ce cas ; le dépôt y menait déjà, par la voix de Relvo — qui quitte cette page.
- **Le pictogramme d'un état vide est celui de sa case**, plein comme elle (M39.10) : la
  planche le dessine au trait.
- **Deux étiquettes d'état au plus sur une ligne** (M39.4), dans l'ordre Urgent · À terminer ? ·
  En attente · Nouveau : `S-Formes` en montre deux au plus et ne dit pas ce qui se passe à
  trois.
- **« À terminer ? » suit la proposition de Relvo, la barre verte suit les tâches** (M39.4) : la
  planche les montre ensemble (« toutes les tâches sont faites »), mais Relvo peut proposer de
  terminer un sujet dont une tâche reste ouverte — l'étiquette paraît alors sans la barre verte.
- **La boîte d'un sujet est celle de sa conversation la plus récente** (M39.4), en court :
  « rh@ », « WhatsApp ». Un sujet créé à la main n'en a pas ; sans contact non plus, la ligne
  n'écrit rien sous l'intitulé.
- **« depuis aujourd'hui »** (M39.4) : la planche écrit « depuis ce matin » ; un sujet ouvert
  l'après-midi dit « depuis aujourd'hui ». L'année s'écrit quand ce n'est plus la même.
- **Les icônes de dossier restent celles du registre, pleines** (M39.4), comme sur la ligne
  d'une tâche (M38.1) ; la planche les dessine au trait.
- **Les compteurs des cases ne suivent pas les filtres** (M39.5), seulement l'activité —
  **validé par le dirigeant le 2026-12-18** : c'est
  ce que montrent `W-Contact` et `W-Dossier` (vingt en cours, « 2 sujets » au-dessus de la
  liste) et ce que disent les spécifications (§4.3). Le « fait quand » de M39.3, dans le
  backlog de l'étude, dit « l'activité et les filtres ». La planche est suivie ; à confirmer
  par le dirigeant — basculer tient en une ligne.
- **Un filtre se pose aussitôt** (M39.5) : la liste suit derrière la feuille, « Afficher N
  sujets » la ferme. La planche ne dit pas si les choix attendent le bouton.
- **Les contacts proposés sont ceux des sujets regardés** (M39.5), les plus présents d'abord —
  six dans la feuille, les autres par son champ de recherche. Un contact sans sujet ne se
  propose pas : il ne trouverait rien.
- **La recherche propose à partir de deux lettres, trois par genre** (M39.5) ; toucher un
  sujet proposé ouvre sa fiche. Sous les propositions, la liste est toujours restreinte à ce
  qu'on tape — `W-Recherche-Dossier` ne montre que les propositions.
- **« Ajouter un sujet » se retire quand la liste est restreinte** (M39.5), comme sur
  `W-Contact` et `W-Recherche`.
- **Les filtres et ce qu'on tape tiennent dans l'adresse** (M39.5) : la page Activités (M45)
  y mènera par `?activite=…&dossier=…`.
- **Un compte qui n'a pas encore d'activités n'a pas de filtre Dossier** (M39.5) : la feuille
  n'en parle pas autrement que sur « Toutes ».
- **Le dernier jour de la corbeille dit « effacé demain »** (M39.4) : c'est le passage du matin
  suivant qui emporte le sujet. La planche ne montre que « effacé dans 3 j ».

