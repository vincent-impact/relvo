# M35 — Le socle de la refonte

**Objectif** — que toute page puisse être construite avec le rendu et les composants de la
refonte. **Dépendances** : aucune. **Débloque** tout le reste du bloc M36–M48. Première épique
de la branche `refonte`.

**Pourquoi.** Mot d'ordre : concis. De l'ancien rendu, seul le violet de Relvo est gardé.
Décisions : `ecarts`, « La refonte : le cap », « Le rendu « Verre » », « Le dock retrouve ses
libellés », « Le logo », « Le menu devient une page ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §1, §3, §8.
Planches : toutes ; pour les composants, `V-Tache-Formes`, `R-Dock`, `G-D1`, `G-D1-Accueil`.

**Ce qui ne change pas.** Téléphone en portrait seulement (`manifest.ts`, `LandscapeGuard`) ; la
PWA ; les deux layouts racine ; le registre de composants avant toute écriture ; aucune valeur
de couleur ou de durée en dur hors des tokens (le test posé par M19.5) ; la dictée au maintien
du bouton central (M22.8).

**Ce qu'elle remplace.** Le rendu de M19 (direction, tokens, composants signature, `DESIGN.md`)
et la navigation de M18 (dock M18.1, menu latéral M18.2, header M18.3, routes M18.10). Le
langage de mouvement de M19.8 et les transitions de vue de M28.4 restent tels quels : la refonte
ne dessine aucune animation.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M35.1 | **L'étude au dépôt.** `backlog/etudes/refonte/` porte les spécifications, le backlog, les décisions, l'inventaire des planches et les maquettes ; `ecarts-et-propositions.md` porte les décisions datées. **Livré** à l'enregistrement | L'étude est lisible depuis le dépôt ; `CLAUDE.md` y renvoie | ✅ |
| M35.2 | **Les tokens du modèle « Verre ».** Manrope ; violet `#4A3FB5`, encre `#1B1A24`, secondaire `#4D4F60`, rouge `#B3261E` ; fond à trois halos sur `#F4F2FA` ; verre (blanc à 55 %, liseré, flou). `DESIGN.md` et `conception/design-system/` (brief, tokens) réécrits | Les tokens sont la seule source des couleurs ; le contraste du texte tient 4,5:1 | ✅ sur la branche `refonte` (2026-12-17) |
| M35.3 | **Les composants communs**, par le registre : carte en verre, feuille du bas, bandeau sombre « Annuler », case carrée, onglets soulignés, bouton principal unique, ligne « Ajouter … », barre de recherche et bouton de filtres, pastille de filtre posé, interrupteur. `02-composants.md` mis à jour | Chaque composant existe une fois, testé, et sert au moins un écran | ✅ sur la branche — les dix pièces existent, sont testées, et chacune sert un écran ; le carré d'une case et l'attente d'un écran sont écrits une fois, voir « Écarts » |
| M35.4 | **Le dock à cinq places** : Accueil · Sujets · Relvo · Conversations · Paramètres ; icônes fines, libellés entiers à 10,5 px, colonnes en miroir 63 · 78 · 64 · 78 · 63 ; pastille rouge et ondes sur le bouton central ; la dictée au maintien gardée | Les libellés ne se touchent pas à la taille de texte par défaut ; comportement défini en grands caractères (repli « Conv. », « Params. ») | ✅ sur la branche — voir « Écarts » |
| M35.5 | **Le retrait du menu latéral, du burger et de l'onglet Calendrier.** Redirections : `/calendrier` vers l'accueil ; `/canaux`, `/usage`, `/preferences`, `/recherche` vers leurs nouvelles adresses | Aucune ancienne adresse ne mène à une page vide | ✅ sur la branche — le menu et le burger sont retirés, Paramètres est une page ; chaque page retirée a sa redirection, et un test suit chaque ancienne adresse jusqu'à une page qui existe (`anciennes-adresses.test.ts`), voir « Écarts » |
| M35.6 | **Le logo retenu** partout : dock, en-têtes, parcours, page d'entrée, icônes de l'application (manifeste, écran d'accueil), favicon | Plus aucun « R » tapé au clavier ni ancien logo dans l'application | ✅ sur la branche — voir « Écarts » |
| M35.7 | **Le vocabulaire.** En cours / Terminé / Corbeille ; Terminer ; Activité, Dossier ; Messageries ; Paramètres ; Assistant ; réponse préparée ; conversation ignorée. Invariants n° 7 et 35 réécrits (anciens marqués périmés, numéros neufs) | Une recherche des anciens mots dans l'interface ne trouve rien | ✅ sur la branche — voir « Écarts » |
| M35.8 | **Le fond à motifs** par onglet (fiche d'un sujet, page d'une conversation) | Le motif suit l'onglet ouvert et s'efface en haut de page | ✅ |
| M35.9 | **Les patterns de disposition** réécrits (`03-patterns.md`) : en-tête, liste, feuille, balayage annulable, défilement avec cases réduites | Le document décrit ce qui est livré, au présent | ✅ sur la branche — l'en-tête, la liste, le balayage et le défilement sont récrits sur ce qui est livré ; `02-composants.md`, le brief et l'invariant des acteurs le sont avec eux, voir « Écarts » |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Le vocabulaire a un domicile que l'étude ne cite pas.** `conception/01-principes.md` §13
  interdit aujourd'hui « Corbeille » et « Supprimer » (« Fermer / Fermées / Remettre ») et pose
  « des dossiers dans des dossiers ». M35.7 récrit ce paragraphe avec les invariants ; §11 et
  §12 sont à relire du même geste.
- **L'invariant n° 7 se contredit déjà** : il dit qu'un sujet fermé n'est « jamais purgé »,
  alors que `04` §11 l'efface trente jours après. Sa réécriture règle les deux.
- **Les mots du code ne suivent pas ceux de l'écran** (règle posée par M27 : « un nom de code
  n'est pas un mot du client ») : `open` / `validated` / `closed` se lisent En cours / Terminé /
  Corbeille, sans migration. Lecture retenue à l'enregistrement, à défaut d'indication de l'étude.
- **Retirer le menu retire l'entrée du backoffice** (M21.1). Tranché par le dirigeant le
  2026-12-17 (M44.2) : elle se pose dans Paramètres, à la fin, comme elle l'était dans le menu.
- **Le rendu bascule d'un coup, les écrans un par un** (M35.2). La police, le fond à halos et
  les rôles du registre valent dès maintenant pour tout l'écran ; le ciel, les couleurs de
  domaine et d'acteur, le noir du dock restent lisibles sous une marque « ancien rendu » dans
  `globals.css`, pour les écrans pas encore refaits. Le test compte les fichiers qui les lisent
  (quatre-vingt-dix au départ) : chaque item qui refait un écran abaisse ce plafond, et la
  refonte n'est finie qu'à zéro. Entre-temps un ancien écran se lit en Manrope sur le nouveau
  fond — c'est l'état de la branche, pas un état à livrer.
- **Trois valeurs des planches ne tiennent pas 4,5:1 en texte**, et ne sont donc des tokens que
  pour un trait : le gris des bords de champ (`--contour`, que les planches emploient aussi pour
  le texte d'exemple d'un champ), le gris des jours hors du mois (`--contour-doux`), et les
  trois couleurs d'activité. Le texte d'exemple prend `--indication`, qui tient ; à vérifier
  champ par champ en construisant M35.3.
- **Les couleurs d'acteur disparaissent des planches** : dans un fil, la bulle du dirigeant est
  en violet plein et celle d'un tiers en verre — ni bleu ni ambre. Le brief (§4, « Trois
  acteurs, un code couleur ») et l'invariant n° 2 se récrivent avec M42, qui construit le fil.
- **Le brief n'est récrit qu'à moitié** : sa direction (§5) est « Verre » ; ses contraintes
  sémantiques (§6 : statuts, domaines) et ses pièces signature (§7) suivent les items qui les
  construisent — M35.3, M35.7, M36.
- **Le fichier compagnon de `DESIGN.md`** (`apps/web/.impeccable/design.json`) décrivait neuf
  composants de l'ancien rendu : retiré avec M35.2, à régénérer quand M35.3 aura livré les
  composants communs.
- **Les pièces communes sont posées sur les écrans d'aujourd'hui** (M35.3) : la case carrée sur
  toutes les tâches, le verre sous toutes les listes, la feuille du bas sous « Ranger dans… » et
  « Ajouter dans… », le bandeau à la place de tous les toasts, l'interrupteur, les onglets
  soulignés de la fiche d'un sujet et de la page d'une conversation, « Ajouter une tâche » et
  « Ajouter une conversation » en ligne pointillée, la barre de `/recherche`. Posés sur l'ancien
  ciel, les onglets gardent une carte en verre sous eux : elle part avec le ciel.
- **Ce que M35.3 n'a pas touché, à dessein.** La feuille d'une tâche reste un dialogue centré
  jusqu'à M38, qui la redessine en feuille du bas. Le sélecteur « Semaine / Mois » des planches
  (un segment rempli de violet) n'est pas dans la liste de l'item : il arrive avec M38. Deux
  cases, un interrupteur et dix lignes en pointillé sont encore dessinés à la main dans des
  écrans pas reconstruits : le test les compte, le compte ne monte pas.
- **Les icônes changent de famille, et l'étude ne le dit pas.** Les planches sont dessinées au
  trait fin partout ; l'application rend des pictogrammes pleins (`shared/picto.tsx`, règle de
  M19 tenue par un test). L'étude ne le pose que pour le dock (M35.4), et M35.4 n'a changé que
  lui : ses quatre icônes sont au trait, `picto.tsx` reste plein. Lecture proposée : la planche
  fait foi, les pictogrammes passent au trait d'un seul geste dans `picto.tsx` — **à confirmer
  par le dirigeant**, c'est une règle de M19 qu'il a verrouillée.
- **Ce que M35.4 laisse en suspens.** « Paramètres » mène à `/parametres`, qui redirige
  aujourd'hui vers le Profil : la page arrive avec M44.1, et l'onglet reste ouvert sur les
  pages qu'elle remplacera (Profil, Préférences, Canaux, Usage, Contacts, Recherche). Le
  Calendrier n'a plus d'onglet : jusqu'à M35.5 et M38, il ne s'atteint que par son adresse.
  L'invariant n° 35 nomme encore l'ancien ordre : M35.7 le récrit. Le disque porte encore les
  étoiles : le logo retenu est M35.6. La bande sombre de la barre d'état (`themeColor`) reste
  tant que les en-têtes portent l'ancien ciel.
- **« Réponse préparée », pas « brouillon »** — tranché par le dirigeant le 2026-12-17. La
  planche de la zone de réponse (`P-Brouillon`) écrit « Brouillon de Relvo » ; les
  spécifications (§1) et le Bilan disent « réponse préparée », et c'est ce mot qui vaut. Écrit
  partout où l'utilisateur lit — la zone de réponse, l'échange, l'accueil, le journal, les
  diapositives, la page de confidentialité —, dit par Relvo, et tenu par le test du
  vocabulaire. Le code et `02` à `05` gardent `brouillon`, le nom de l'objet.
- **Le menu est retiré, les redirections attendent** (M35.5). L'item demande deux choses qui ne
  peuvent pas partir ensemble : retirer le menu, et rediriger `/calendrier`, `/canaux`,
  `/usage`, `/preferences`, `/recherche` « vers leurs nouvelles adresses » — que l'étude ne
  nomme pas, et que construisent M38.6 (le calendrier sous « Aujourd'hui »), M37 (les boîtes
  dans Activités), M44.3 (Assistant, qui reprend l'espace) et M44.9. Rediriger avant, c'est
  retirer la page des tâches et celle des boîtes sans rien à leur place. **Fait** : le menu
  latéral et le burger n'existent plus ; `/parametres` est la page du dock (planche `M-Menu`,
  c'est le socle de M44.1) et porte **ce que portait le menu** — Messageries, Contacts,
  Assistant, Usage, Rechercher, et le Backoffice en dernier pour les administrateurs (M44.2) ;
  chaque page s'y ouvre en écran poussé. Le Calendrier s'atteint depuis l'accueil. **Reste** :
  chaque redirection part avec la page qui la remplace, et la ligne correspondante quitte
  Paramètres du même geste — Messageries devient Activités, Usage et Rechercher disparaissent,
  Bilan et Parcours arrivent. **La dernière est partie avec M45** : `/canaux` mène à Activités,
  et plus aucune ancienne adresse ne mène à une page vide.
- **Une redirection permanente reste dans le navigateur qui l'a suivie.** `/parametres`
  renvoyait à `/profil` en permanent depuis M18 : un navigateur qui a ouvert cette adresse
  avant la refonte peut encore sauter au Profil, jusqu'à ce que son cache l'oublie. Les
  testeurs n'ont jamais eu de lien vers elle ; à surveiller à la recette.
- **Les lignes de Paramètres ne portent pas de chiffre** (M35.5). La planche écrit « 128
  contacts · 6 groupes », « 1 boîte à reconnecter », une pastille sur Parcours : ce sont les
  comptes et l'alerte de M44.1. D'ici là chaque ligne dit ce que sa page tient, en mots.
- **`03-patterns.md` est récrit sur ce qui est livré, et il lui manque ce qui ne l'est pas**
  (M35.9). L'item nomme cinq patterns ; son critère demande le présent. Écrits : le cadre (le
  fond, l'en-tête, le dock), la liste, la feuille du bas, le balayage et le bandeau qui annule,
  le défilement — tels qu'ils sont dans l'application, vérifiés contre le code. Corrigé au
  passage, parce que c'était faux : les paliers d'écran (un rail et deux volets qui n'existent
  pas), la dernière diapositive de la première connexion. **Pas écrits** : l'en-tête des
  planches — il arrive avec M38, M40 et M42, et le document décrit donc encore le ciel — et le
  **défilement à cases réduites**, que livrent M38.8 et M40.9. Chacun de ces items récrit son
  paragraphe en livrant ; M35.9 se ferme avec le dernier.
- **Le fond à motifs se mesure à l'écran, pas à la zone de défilement** (M35.8). Les planches
  (`F-Taches`, `F-Conversations`, `F-Documents`, `P-*`) posent le dessin sur l'écran entier ;
  la page d'une conversation tient encore un en-tête fixe au-dessus de sa zone de défilement.
  Le motif se cale donc sur le bas de l'écran, à sa hauteur : son fondu est celui des planches
  sur les deux écrans, et l'ancien ciel, opaque, couvre le haut tant que les en-têtes ne sont
  pas refaits (M39, M41). Sur la page d'une conversation, l'onglet Sujets a son motif — le
  tiroir de l'onglet Sujets du dock —, que les planches de la fiche ne montrent pas.
- **Ce que M35.7 a fait, et ce qu'il a laissé.** Fait : En cours / Terminé / Corbeille,
  Terminer, Mettre à la corbeille, Remettre en cours ; Messageries (la page `/canaux` et tous
  ses messages) ; Assistant (la page `/preferences`) ; conversation ignorée ; les mots que le
  journal, les erreurs du domaine et Relvo lui-même emploient ; les invariants n° 7 et 35,
  périmés, récrits sous les n° 39 et 40 ; `01` §11 et §13. Laissé : **« Activité »** — le mot
  n'a pas d'ancien mot à chercher, il arrive avec son modèle et ses écrans (M36) ; les
  **adresses** (`/canaux`, `/preferences`) — elles changent avec M35.5 et M44 ; `02` à `05`,
  où les états gardent leur nom de modèle (`ouvert`, `validé`, `fermé`), ce que `01` §13 dit.
- **La consigne commune de Relvo a changé d'une phrase** (les mots de l'état d'un sujet), dans
  le budget de jetons existant — la messagerie n'y est pas entrée, faute de place : Relvo
  nomme déjà « WhatsApp » ou « l'e-mail ». Les douze cas écrits de la lecture repassent
  (12 sur 12) ; l'échange n'a pas été réévalué sur le jeu de démonstration.
- **La politique de confidentialité et le site** disent les mêmes engagements avec les
  nouveaux mots (« mettez à la corbeille », « terminé », « la page Messageries ») : à relire
  par le dirigeant, ce sont des textes publics.
- **Le logo, là où les planches ne le montrent pas.** Les planches posent toujours le logo
  dans un disque violet, de 20 à 72 px. Deux cas n'y sont pas, et M35.6 les a tranchés au plus
  près : **sous 20 px** (une puce « Lu », le mot « Relvo » d'une ligne, la pastille d'un
  acteur), c'est l'étoile seule qui signe ; **sur un fond violet** (la connexion, les
  diapositives, le site, tant qu'ils portent l'ancien ciel), c'est la version claire de la
  planche — disque blanc, logo violet. Les icônes de l'application sont la tuile de la
  planche ; s'y ajoutent une version à fond perdu pour Android et une silhouette pour la
  pastille des notifications, que la planche ne dessine pas. À revoir d'un coup d'œil par le
  dirigeant sur son téléphone : l'icône d'une application déjà installée ne change qu'à sa
  réinstallation sur iOS.
- **M49.7 peut partir** : le logo à déposer dans la console de Google est
  `apps/web/public/relvo-logo.svg` (ou `relvo-icon-512.png`) — le geste reste celui du
  dirigeant.
- **Le repli des libellés se déclenche aussi sur un téléphone étroit**, pas seulement en grands
  caractères. À 390 px de large les quatre noms tiennent en entier, à six pixels l'un de
  l'autre ; à 375 px (iPhone SE, mini), « Conversations » et « Paramètres » se frôleraient à
  trois pixels : ils se replient. La règle est une réserve de quatre pixels dans la colonne.
- **L'installateur du registre ajoute une dépendance parasite** (`cn`, un paquet sans rapport)
  et importe `cn` depuis elle : retirée à la main, l'import remis sur `@/lib/utils`. À refaire à
  chaque `shadcn add`.
- **L'invariant n° 2** (badges Moi / Relvo / Externe) et la règle « ce qui brille, c'est Relvo »
  (M18, M19) ne sont pas cités par l'étude : à vérifier sur les planches en construisant M35.3.
- **La clôture des trois items ouverts** (M35.3, M35.5, M35.9) — ce que la relecture a trouvé,
  les écrans une fois construits :
  - **Quatre écrans d'attente dessinaient encore l'ancien en-tête** : la fiche d'un sujet, le
    portail de Relvo, son historique et ses instructions montraient un bandeau violet le temps
    que la page réponde. Ils ont la silhouette et la matière de l'écran qui arrive, avec des
    pièces écrites une fois (`layout/attente.tsx`).
  - **Le carré d'une case était dessiné trois fois.** Deux lignes sont elles-mêmes la case — un
    message à ranger, une réponse à Relvo ; elles posent le témoin de la case commune
    (`CaseTemoin`, `ui/checkbox`).
  - **Ce que plus rien ne tenait est retiré** : la carte vivante et le bloc de Relvo de
    l'ancien rendu — leurs mots et leur type sont dans `lib/carte-vivante.ts` —, les onglets à
    chiffre cerclé, la bulle d'acteur, deux primitives du registre sans écran, et les
    utilitaires de la bande de domaine, du cerclage et du libellé en capitales. Le compte des
    fichiers qui lisent l'ancien rendu descend à vingt-cinq.
  - **Ce qui lit encore l'ancien rendu** : le backoffice — son en-tête en dégradé, ses listes en
    carte —, et dans l'application les dialogues où l'on choisit un sujet depuis une
    conversation et l'aperçu d'une pièce, pour quelques gris. Aucune planche ne les redessine.
  - **Le design system parlait encore de l'ancienne direction**, au-delà des patterns : les
    quatre matières, la bande de domaine, les chiffres condensés, l'arbre indenté
    (`02-composants.md`) ; les couleurs d'acteur, les statuts, les dossiers emboîtés, les
    pièces signature (le brief). Récrits sur ce qui est livré.
  - **L'invariant n° 2 est périmé, le n° 45 le remplace** : Moi, Relvo, Externe restent trois
    voix, que la matière sépare — plus une couleur par acteur. C'était annoncé avec M42 et
    n'avait pas été fait.
  - **La bande sombre de la barre d'état reste**, et c'est maintenant un choix : installée sur
    un iPhone, l'application occupe tout l'écran et le téléphone écrit l'heure en blanc ; sans
    bande, elle serait illisible sur le fond clair. La rendre claire demande de changer de
    style de barre d'état, ce qui déplace tout le cadre de l'application sur iOS : **à décider
    par le dirigeant, et à essayer sur son téléphone**.
  - **Le fichier compagnon de `DESIGN.md` n'est pas régénéré** : c'est une sortie de l'outil de
    design, que rien dans l'application ne lit ; il se régénère à sa prochaine session. Le
    brief de surface de la page Dossiers, qui visait des fichiers disparus, est retiré.
