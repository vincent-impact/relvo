# M46 — Les parcours

**Objectif** — que Relvo explique, demande et annonce par des parcours. **Dépendances** : M43,
M45 ; M46.9 après M37. **Débloque** la mise en service.

**Pourquoi.** Les utilisateurs sont peu familiers des SaaS ; les deux pas de Google où l'on se
perd doivent être montrés ; toute mise à jour doit s'annoncer. Décisions : `ecarts`, « Les
parcours, un nouveau type d'interaction », « Le parcours « Créer une activité » », « Le parcours
« Relier une boîte e-mail » montre les écrans de Google », « Toute mise à jour se présente comme
un parcours », « Les illustrations à main levée ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §6.
Planches : `B-*` ; les quatre captures de Google sont dans `etudes/refonte/captures-google/`.

**Ce qui ne change pas.** Rien ne part sans l'accord du dirigeant. La première lecture d'une
boîte porte sur les deux dernières semaines, par tranches, et continue Relvo fermé (M7.19,
M24.4). La permission de notifier se demande sur un geste. Une trace « vu » vit dans le domaine,
jamais dans le stockage du navigateur.

**Ce qu'elle reprend.**

- **M13.2**, livrée : la prise en main scriptée dans l'échange (`SCRIPT_PRISE_EN_MAIN`,
  `domain/questions.ts` — métier, dossiers, première règle, la boîte en dernier) → M46.4 et
  M46.5 ; `05` §11.11 se récrit avec M46.1.
- **M19.9**, livrée : les six diapositives de `/bienvenue` (`welcome_seen_at`) → M46.3.
- **M13.6**, jamais construite, dont la source — le journal client et le pied `Client:` — a été
  retirée le 2026-12-15 : elle trouve ici sa redéfinition. Ce qui a changé se dit par un
  parcours écrit à la main (M46.9), et tout parcours de mise à jour se propose une fois à
  chaque compte (M46.10).
- La carte vivante de la lecture et l'échange `lecture:<id>` (M10.16) restent : la fin d'une
  lecture s'annonce comme un échange (M46.6).

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M46.1  | **Le moteur d'un parcours** : plein écran, sans dock, une idée par écran, une action en bas, la barre d'avancement, quitter et reprendre ; le dernier écran propose le suivant. État par compte : à faire, fait. `05` §11.11 réécrit | Un parcours quitté reprend où il en était | 🟡 sur la branche — l'état par compte (`AccountParcours`, `domain/parcours.ts`), les règles (`lib/parcours.ts`), le cadre d'un écran (`parcours/ecran.tsx`), l'état à l'écran (`hooks/use-parcours.ts`), la route `/parcours/<clé>` hors dock ; `welcome_seen_at` est reprise, sa colonne part avec M49.8 |
| M46.2  | **Où les retrouver** : Paramètres › Parcours (faits, à faire, « Rejouer ») ; chez Relvo, une ligne pour le prochain ; dans un échange, Relvo propose le parcours | `B-Retrouver-Plus`, `B-Retrouver-Relvo`, `B-Retrouver-Echange` | 🟡 sur la branche [proposé, construit tel quel] — la page `/parcours` (`parcours/liste.tsx`, règles dans `lib/parcours-liste.ts`), la ligne de Paramètres et sa pastille, la ligne du prochain parcours chez Relvo, l'outil `propose_parcours` et sa carte dans le fil. Voir « Écarts de construction » |
| M46.3  | **Découvrir Relvo**, six écrans, illustrations à main levée (SVG repris des planches). Remplace les six diapositives de `/bienvenue` | `B-Decouvrir-1` à `-6` | 🟡 sur la branche — six écrans (`parcours/decouvrir.tsx`, mots dans `lib/parcours-decouvrir.ts`), les dessins repris des planches (`parcours/dessins/`), la garde de première connexion (`parcoursAOuvrir`) ; `/bienvenue`, ses diapositives et `markWelcomeSeen` sont retirés, l'adresse mène au parcours. Voir « Écarts de construction » |
| M46.4  | **Créer une activité** : nom, couleur avec aperçu, métier, messagerie notée sans la relier, dossiers modifiables (ajouter, retirer, changer l'icône), fin à deux choix ; se rejoue pour chaque activité. Remplace le script de prise en main | `B-Activite-*` (dix planches) | 🟡 sur la branche — six écrans (`parcours/creer-une-activite.tsx`, `parcours/activite-ecrans.tsx`, règles dans `lib/parcours-activite.ts`) ; l'activité se crée d'un geste, en entier (`fonderLActivite`, `domain/activity-creation.ts`) ; les douze métiers et leurs dossiers types (`domain/metiers.ts`) ; la messagerie notée (`NotedInbox`, `domain/messageries-notees.ts`), honorée au retour de Google et de l'agrégateur ; le script de prise en main ne demande plus que la boîte, qui passe à M46.5. Voir « Écarts de construction » |
| M46.5  | **Relier une boîte e-mail** : ce que Relvo fera ; les quatre captures de Google avec le geste désigné ; l'écran « Il manque une case » ; les activités servies ; la lecture, qui continue Relvo fermé | `B-Email-*` ; au retour de Google sans les deux autorisations, l'écran d'échec s'affiche | 🟡 sur la branche — sept écrans (`parcours/relier-une-boite.tsx`, `parcours/boite-ecrans.tsx`, `parcours/boite-lecture.tsx`, règles dans `lib/parcours-boite.ts`) ; le départ chez Google garde sa trace sur le compte (`partirChezGoogleAction`) et le relais ramène au parcours ; l'écran d'échec ; les activités servies ; la lecture et les premières tâches (`server/parcours-boite.ts`) ; il se lance depuis la fin de « Créer une activité » et depuis la fiche d'une activité ; le script de prise en main est retiré. Voir « Écarts de construction » |
| M46.6  | **La fin d'une lecture** s'annonce comme un échange : ce qu'il y a à faire, ou rien | `B-Email-Fin`, `B-Email-Vide` | 🟡 sur la branche — **tranché le 2026-12-19** : l'annonce remplace la question de fin de lecture, et une lecture sans rien à faire ne notifie pas (`ecarts`, « La fin d'une lecture s'annonce ») ; l'écran `relvo-chat/fin-de-lecture.tsx`, règles dans `lib/fin-de-lecture.ts`, bilan dans `domain/lecture-finie.ts` (`bilanDeLecture`, `tachesRelevees`, `lireDeuxSemainesDePlus`) ; l'annonce (`poserFinDeLecture`, `voirLAnnonceDeLecture`). Voir « Écarts de construction » |
| M46.7  | **Relier WhatsApp par un code à saisir** (code d'association par numéro chez l'agrégateur) ; trois captures de WhatsApp à faire | `B-WhatsApp-*` | 🟡 sur la branche — trois écrans (`parcours/relier-whatsapp.tsx`, `parcours/whatsapp-ecrans.tsx`, règles dans `lib/parcours-whatsapp.ts`) ; le départ garde sa trace (`partirPourWhatsAppAction`) et l'agrégateur ramène au parcours ; la page de l'agrégateur n'offre que le code (`disabled_options: ["qrcode_auth"]`, lu dans sa documentation) ; la fiche d'une activité lance le parcours. Voir « Écarts de construction » — **tranché le 2026-12-19** : la page de l'agrégateur, réglée sur le code seul (`ecarts`, « WhatsApp se relie par un code, sur la page de l'agrégateur ») ; le numéro et le code ne s'affichent pas dans Relvo, les trois captures ne sont plus à faire — **repris le 2026-12-25** : copié sur « Relier une boîte e-mail », sept écrans — trois étapes dessinées, l'annonce, quatre captures montées depuis les écrans du dirigeant, puis « WhatsApp est relié » (`ecarts`, « Relier WhatsApp est copié sur le parcours de la boîte e-mail ») ; le numéro et le code restent sur la page de l'agrégateur |
| M46.8  | **Installer Relvo** : iPhone, trois gestes dans Safari ; Android, un écran ; les notifications se demandent à la fin | `B-Installer-*` || 🟡 sur la branche — `parcours/installer-relvo.tsx`, dessins dans `parcours/installer-ecrans.tsx`, règles dans `lib/parcours-installer.ts` ; l'application installée rouvre le parcours pour le finir (`parcours/reprise-installee.tsx`) ; la carte des notifications d'Assistant y mène (M44.3). Voir « Écarts de construction » |
| M46.9  | **« Ce qui change »**, huit étapes, à la première connexion d'un compte migré ; ses activités et ses boîtes partagées viennent de M37 | `B-Change-*` ; s'ouvre une seule fois, se rejoue depuis Paramètres | 🟡 sur la branche — `parcours/ce-qui-change.tsx`, écrans dans `parcours/change-ecrans.tsx`, règles dans `lib/parcours-change.ts` ; il s'ouvre au passage du compte (`AU_PASSAGE`, `passageDuCompte`) et lit ses vraies activités (M37.7) ; tenu par `parcours-change.test.ts`. Voir « Écarts de construction » |
| M46.10 | **Toute mise à jour est un parcours** : de quoi en écrire un nouveau sans toucher au moteur, et le proposer une fois à chaque compte | Un parcours de mise à jour factice passe le test | 🟡 sur la branche — une mise à jour est une entrée du registre qui porte `depuis`, ses écrans, une ligne dans la table de la route ; `parcours.test.ts` en fait passer une factice de bout en bout (ouverte une fois, reprise, listée, proposée chez Relvo, rejouée) et tient que le moteur ne nomme aucun parcours. Voir « Écarts de construction » |
| M46.11 | **Les parcours restent proposés** tant qu'ils ne sont pas tous joués ; la chaîne Découvrir › Créer une activité › Relier › Installer | `B-Plus-Tard`, `B-Accueil-Lecture` | 🟡 sur la branche [proposé, construit tel quel] — la chaîne se lit du registre, chaque dernier écran propose le suivant, ce qui reste se retrouve chez Relvo et dans Paramètres (M46.2), et l'accueil sans messagerie porte la carte « Reliez votre première boîte » (`home/premiere-boite.tsx`, M38.11) ; tenu par `parcours-chaine.test.ts`. Voir « Écarts de construction » |
| M46.12 | **Les captures à refaire ou à vérifier** : si Google masque le lien derrière « Paramètres avancés » ; l'adresse floutée ; les captures WhatsApp | Chaque capture montre l'écran réel du jour | ⬜ **[ouvert]** |

**À trancher avant de construire.**

- **M46.12**, la septième des sept décisions : une capture de plus si Google masque « Accéder à
  Relvo (non sécurisée) » derrière « Paramètres avancés » ; l'adresse floutée ; les trois
  captures de WhatsApp, à faire.

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Les captures de Google.** L'adresse et la photo du compte sont floutées sur `google-3.png` ;
  l'adresse du développeur de l'application se lit en clair dans le texte de l'avertissement,
  sur `google-2.png` et `google-4.png` ; `google-1.png` montre l'ancien logo (l'éclat à quatre
  branches, M49.7). **Tranché par le dirigeant le 2026-12-17** : elles entrent au dépôt en
  l'état. Les refaire après le changement de logo dans la console reste dans M46.12.
- **L'avertissement « Google n'a pas validé cette appli »** disparaîtra avec la vérification
  (M24.7) : le parcours se raccourcit alors d'un écran, et le moteur doit le permettre sans
  refonte (M46.10 en donne le moyen).
- **Le code d'association WhatsApp, chez l'agrégateur.** Vérifié dans sa documentation avant
  de construire M46.7 : la connexion hébergée (`POST /api/v1/hosted/accounts/link`) accepte
  `disabled_options`, dont `qrcode_auth` et `pairing_code_auth`, « supported for WhatsApp
  only » — retirer le premier laisse le code seul. `allow_methods`, que l'étude nommait,
  n'existe pas ; `pairing_phone_number` est le champ de la connexion directe, que la décision
  du dirigeant écarte (le champ de la réponse qui porte le code n'est pas documenté).
- **La première connexion d'un compte neuf** ouvre aujourd'hui `/bienvenue` puis le script ;
  avec M46.3 et M46.4, `welcome_seen_at` cède la place à l'état des parcours : migration et
  `02` dans le même commit.

**Écarts de construction** (branche `refonte`) :

- **Le dessin 5 dit « Réponse préparée »**, pas « Mon brouillon » (M46.3) : la planche a été
  dessinée avant que le mot soit tranché (`ecarts`, « réponse préparée »). C'est le seul mot
  changé dans un tracé repris.
- **« Plus tard », sur le dernier écran de « Découvrir Relvo »**, le tient pour fait (M46.3) :
  les six écrans ont été vus, seul le parcours suivant est remis. Sur le premier écran, il le
  laisse à faire.
- **La colonne `welcome_seen_at` reste en base** jusqu'à M49.8 (M46.1) : la retirer dans la même
  livraison casserait l'application d'avant pendant le déploiement. L'épique demandait
  « migration et `02` dans le même commit » : la migration reprend la trace, `02` ne décrit
  plus la colonne, et sa suppression est notée dans M49.8.
- **La messagerie notée est une table** (M46.4, `noted_inboxes`), pas un champ du brouillon : la
  note doit survivre au parcours pour servir l'activité le jour où la boîte est reliée. Reliée,
  la boîte sert l'activité et la note s'efface. WhatsApp, unique sur un compte, honore toute
  note de numéro, quel que soit le numéro écrit.
- **L'activité se crée en entrant sur le dernier écran** (M46.4), pas avant : rien n'existe tant
  que le parcours n'est pas allé au bout. Créée, cet écran n'a plus de flèche de retour et sa
  croix termine — on ne revient pas modifier un brouillon déjà devenu une activité.
- **Les icônes des dossiers types sont choisies à la construction** (M46.4) : la décision du
  2026-12-19 porte sur les noms. Elles viennent du jeu d'icônes des dossiers, tenu par un test.
- **Les secteurs du compte se lisent du métier des activités** (M46.4, `secteursDuCompte`) :
  Restauration charge le socle de la restauration, Bâtiment le sien. La question du métier
  ayant quitté le script, un compte neuf n'aurait sinon plus aucun socle. `Account.sectors`
  reste lue pour les comptes d'avant ; plus rien ne l'écrit, `setSectors` est retirée.
- **La question « une première règle » disparaît sans équivalent dans le parcours** (M46.4) :
  les planches `B-Activite-*` ne la portent pas. Une instruction s'écrit dans la fiche de
  l'activité, ou chez Relvo.
- **Les questions du script encore ouvertes** — métier, dossiers, première règle — sont
  écartées par la migration (M46.4) : elles n'auraient plus de réponse possible à l'écran.
- **Les cases à cocher d'une question de Relvo n'avaient plus d'emploi** (M46.4) :
  `QuestionACocher` et `motDeCreation` servaient la question des dossiers types, que le
  parcours « Créer une activité » a reprise. **Retirés le 2026-12-22, sur décision du
  dirigeant** : une question de Relvo n'a plus qu'une forme, des réponses complètes en lignes.
  La planche `R-Echange` les montre encore ; elle ne fait plus foi sur ce point.
- **Une adresse notée se reprend en la touchant** (M46.4) : elle revient dans le champ. Pas de
  croix sur la ligne, pour garder le rendu de `B-Activite-4`. WhatsApp déjà relié se retire de
  l'activité d'un toucher sur sa ligne.
- **L'ordre des dossiers proposés ne survit pas à la création** (M46.4) : les dossiers d'une
  activité se listent par nom, partout, depuis M45.
- **Le numéro WhatsApp déjà relié s'affiche tel que la base le tient** (M46.4, « +33600000000 ») :
  l'application n'a aucune mise en forme de numéro.
- **Le parcours garde sur le compte, avant de partir chez Google**, la boîte préparée, l'activité
  d'où l'on vient et la page où revenir (M46.5) : c'est ce qui permet de reprendre au bon écran
  au retour (`/parcours/boite?connected=1`, ou `?erreur=<motif>`).
- **Les autres échecs s'affichent sur le même écran que la case manquante** (M46.5) — refus,
  délai dépassé, boîte déjà reliée… — sous le titre « Ce n'est pas fait. », avec la phrase que
  les autres pages disent déjà : la planche ne dessine que la case manquante.
- **L'adresse notée ne préremplit pas la page de Google** (M46.5) : une adresse professionnelle
  qui n'est pas un compte Google y afficherait une erreur. Elle nomme seulement la suite, à la
  fin de « Créer une activité ».
- **La carte de la lecture est celle de l'échange** (M46.5, `LectureVivante`) : son chiffre du
  milieu compte les messages, là où `B-Email-7` écrit « tâches relevées » — une lecture ne
  compte pas ses tâches, et un écran n'affiche pas un chiffre qui n'existe pas.
- **« Vos premières tâches »** sont les trois premières que Relvo a relevées depuis la demande
  de lecture, en lignes de tâche ordinaires (M46.5).
- **Sur l'écran des activités, « Continuer » est éteint sans case cochée** (M46.5) ; cet écran
  et celui de la lecture n'ont pas de flèche de retour — la boîte est reliée —, et la croix de
  la lecture termine le parcours. Un compte sans activité passe du retour de Google à la
  lecture.
- **La feuille « Relier une boîte e-mail » de la fiche d'une activité est retirée** (M46.5) : le
  geste lance le parcours, qui y ramène.
- **Les deux dernières questions du script sont retirées** (M46.5) — « la boîte à lire », « une
  autre boîte ? » —, et celles qui restaient ouvertes sont écartées par la migration. « Une
  autre boîte ? » est devenu « Relier une autre boîte », à la fin d'une lecture (M46.6).
- **Les captures de Google sont servies telles qu'au dépôt** (M46.5), depuis `public/parcours/` :
  l'adresse du développeur se lit sur deux d'entre elles, l'ancien logo sur une, et un fichier
  de `public/` se lit sans session. Les refaire est M46.12, ouvert.
- **« Pendant que je lis : Relier WhatsApp »** s'affiche depuis M46.7, tant que WhatsApp n'est
  pas relié ; sinon le dernier écran propose le parcours suivant, ou « Aller à l'accueil ».
- **Le parcours WhatsApp a sept écrans depuis le 2026-12-25** (M46.7) : ce qui suit décrit ses
  trois écrans d'avant. Les captures existent désormais — quatre montages, dans
  `public/parcours/` — ; les refaire quand WhatsApp ou la page de l'agrégateur changent reste
  dans M46.12.
- **Le parcours WhatsApp avait trois écrans, pas ceux des planches** (M46.7) : la décision du
  dirigeant retire de Relvo la saisie du numéro et l'affichage du code (`B-WhatsApp-1`,
  `B-WhatsApp-2`). Restent : ce qui va se passer, avec l'avertissement de `B-WhatsApp-1` ; où
  le code se saisit, les trois gestes de `B-WhatsApp-2` en lignes numérotées, sans capture ;
  « WhatsApp est relié », comme `B-WhatsApp-3`. Sa taille reste « 2 étapes ».
- **WhatsApp relié sans venir d'une activité sert toutes les activités** (M46.7) : aucune
  planche ne demande lesquelles, `B-WhatsApp-3` dit « Je range chacune dans la bonne
  activité », et chaque fiche a son interrupteur. Depuis la fiche d'une activité, il ne sert
  qu'elle, comme avant ; celles qui l'avaient noté s'y ajoutent au retour.
- **Le retour connecté affiche « WhatsApp est relié » sans attendre la confirmation de
  l'agrégateur** (M46.7), qui arrive par un autre chemin quelques secondes après : l'écran se
  rafraîchit jusque-là. L'agrégateur ne ramène « connecté » qu'après un code accepté.
- **Un retour en échec dit une phrase à lui** (M46.7) — le code n'a pas été saisi à temps, ou
  la page a été fermée — et le bouton redonne un code ; la phrase des autres pages parle
  d'une boîte.
- **Rejoué alors que WhatsApp est relié, le parcours se relit sans repartir chez
  l'agrégateur** (M46.7) : le second écran dit « Continuer ».
- **Reconnecter WhatsApp garde la page de l'agrégateur telle qu'elle était** (M46.7), QR code
  compris : la documentation ne dit pas que `disabled_options` vaut pour une reconnexion, et
  un refus casserait le geste. À vérifier sur un vrai numéro.
- **« Relier WhatsApp », sur la fiche d'une activité, lance le parcours** (M46.7) : l'action
  qui partait directement chez l'agrégateur est retirée.
- **Sur iPhone, « Installer Relvo » se finit dans l'application installée** (M46.8) — les
  planches enchaînent `B-Installer-3` et `B-Installer-4` comme si l'écran restait le même ;
  or l'application installée ne partage rien avec Safari, et Safari ne peut pas demander les
  notifications. Deux choses qui ne sont pas dessinées : dans Safari, après le troisième
  geste, le dernier écran dit « Ouvrez-moi depuis ma nouvelle icône. » et ne termine rien ;
  ouverte, l'application rouvre le parcours d'elle-même, une fois, sur `B-Installer-4` — dès
  que le parcours a été commencé, même sans « C'est fait ».
- **L'invitation aux notifications de l'échange est retirée** (M46.8) : la spécification les
  fait demander à la fin de ce parcours. Elles ne se redemandent nulle part ; « Non merci »
  renvoie au réglage d'Assistant. La règle « reproposer après quelques jours » part avec elle.
- **Hors iPhone, deux écrans** (M46.8) : la présentation de `B-Installer-Android`, dont le
  bouton « Installer » déclenche l'offre du navigateur, puis `B-Installer-4`. La barre compte
  les écrans de l'appareil. Quand le navigateur n'offre pas d'installer d'un geste, la
  présentation dit où c'est dans son menu et le bouton devient « C'est fait ». L'ordinateur
  suit la même voie.
- **« Les cinq parcours sont faits. Vous les retrouvez dans Paramètres. »** (M46.8) ne
  s'affiche que si toute la chaîne est jouée, ce que les faits du compte disent compris ; le
  nombre sort du registre. La phrase devient vraie avec M46.2.
- **Non vérifié sur un vrai téléphone** (M46.8) : les trois gestes — les planches dessinent
  la barre de Safari avec Partager au centre, ce que les versions récentes d'iOS rangent
  parfois derrière un menu —, un autre navigateur que Safari sur iPhone, l'offre d'installer
  d'Android, la reprise dans l'application. À essayer avant la mise en production.
- **Un parcours est « fait » aussi quand le compte a déjà ce qu'il sert à faire** (M46.2) —
  une activité, une boîte reliée, WhatsApp : la planche le suggère (« Fait · 3 activités »,
  « Fait · contact@ »), et un compte d'avant les parcours n'a rien à rejouer. Avec plusieurs
  boîtes, la ligne dit « Fait · 4 boîtes ». « Installer Relvo » ne se sait fait que joué.
- **« Rejouer » une boîte, c'est en relier une de plus** (M46.2) ; « Rejouer » WhatsApp déjà
  relié relit le parcours sans repartir chez l'agrégateur.
- **Un parcours commencé puis quitté reste « À faire »** (M46.2) : la planche n'a pas d'état
  intermédiaire. Il reprend où il en était.
- **La ligne du prochain parcours, chez Relvo, ne se replie pas avec les demandes** (M46.2) :
  elle ne se montre que dans l'échange vide ; dès qu'on parle à Relvo, elle disparaît.
- **Dans un échange, la carte porte « Commencer », ou le mot de la page quand c'est déjà
  fait** (M46.2) — « Rejouer », « Une autre » —, et Relvo le dit. Il la propose par un outil
  (`propose_parcours`) dont la description suffit : rien n'a été ajouté à la consigne commune
  de l'échange, que tous les comptes paient. Deux cas au banc d'essai (E31, E32), rejoués.
- **Paramètres compte les parcours à faire en pastille violette** (M46.2), comme la planche
  `M-Menu` ; ce n'est pas une alerte, la phrase reste grise.
- **Une mise à jour s'annonce à une date, ou au passage du compte** (M46.10) : `depuis` porte
  un jour — elle s'ouvre aux comptes créés avant — ou `AU_PASSAGE`, pour celle de M46.9. C'est
  le seul cas que le moteur ait dû apprendre ; une mise à jour datée ne le touche pas.
- **La garde de l'application connaît « Installer Relvo »** (M46.8, la reprise dans
  l'application installée) : c'est le seul parcours qu'un fichier hors de ses écrans nomme.
- **« Ce qui change » s'ouvre au passage du compte, pas à une date** (M46.9) : les comptes
  passent un par un, et le parcours montre ce que le passage a fait. Il passe **avant**
  « Découvrir Relvo » pour un compte qui n'aurait vu ni l'un ni l'autre. Un compte resté dans
  l'arbre ne le voit pas tant qu'il n'est pas passé.
- **« Rien n'a été perdu. »** (M46.9, écran 1) est la phrase de la planche, gardée telle
  quelle ; le passage, lui, relève ce qui ne passe pas (`04`, « Ce qui ne passe pas » : ce
  qu'on avait déposé dans « Général », la description d'un dossier qui disparaît). **Tranché
  par le dirigeant le 2026-12-19** : la phrase reste.
- **Deux écrans dessinent ce qui n'est pas encore construit** (M46.9) : la miniature de
  l'accueil porte la progression de la semaine (M38.10), et l'écran 6 annonce le Bilan
  « dans Paramètres › Bilan » (M47). **Les deux sont construits (M47.8)** : le rappel de
  `parcours-change.test.ts` est levé, et les deux miniatures rendent ce que l'application
  montre — la ligne de l'accueil, les cartes du Bilan — sur des chiffres d'exemple.
- **Les miniatures sont des dessins** (M46.9) : l'accueil porte le prénom du compte et la
  semaine du jour, le Bilan ses six dernières semaines ; leurs chiffres sont d'exemple.
- **Les lignes des activités ne se touchent pas** (M46.9, écran 5) : la planche en fait des
  boutons sans dire ce qu'ils ouvrent ; « Corriger dans Activités » y mène, et le parcours
  reprend où on l'a laissé.
- **Une boîte partagée a sa ligne, et ne se répète pas sous ses activités** (M46.9), comme la
  planche ; WhatsApp se dit sur la ligne de chaque activité qu'il sert. Plusieurs boîtes
  partagées se vérifient l'une après l'autre, sans revenir à la liste ; l'écran d'une boîte
  dit ce que ses cases valent (« sert deux activités », « sert une activité »), et ne
  s'enregistre que si quelque chose a changé.
- **« Voir mes tâches » mène à l'accueil**, d'où qu'on ait ouvert le parcours (M46.9) ;
  « Revoir la présentation » ouvre « Découvrir Relvo ».
- **L'écran des repères nomme les mots d'avant** (M46.9) — « Canaux », « Préférences »,
  « Valider, fermer un sujet » : `vocabulaire.test.ts` les admet là, et là seulement.
- **La carte « Reliez votre première boîte » ne se montre que si rien n'est à faire** (M46.11,
  M38.11) : aucune messagerie reliée ET aucune tâche. Un compte sans boîte qui a posé une
  tâche à la main garde ses listes ; ce qui reste à relier se propose chez Relvo et dans
  Paramètres. WhatsApp relié suffit à la retirer : des messages arrivent.
- **« Relier les messageries notées » tient en deux parcours** (M46.11) : la boîte e-mail puis
  WhatsApp, chacun proposé à la fin du précédent ; une adresse notée par une activité nomme
  la suite (« Relier contact@… », M46.4).
- **Rien ne rouvre un parcours remis à plus tard** (M46.11), sauf « Installer Relvo » dans
  l'application installée (M46.8) : il reste proposé, jamais imposé.
- **« Ce qu'il y a à faire » se compte en tâches** (M46.6) : celles que Relvo a relevées dans
  cette boîte depuis que la lecture a été demandée, et qui restent ouvertes. Une lecture qui a
  ouvert des sujets sans laisser de tâche est donc « sans rien à faire » — avant, c'est un
  sujet ouvert qui déclenchait la question.
- **L'annonce est une `RelvoQuestion` sans réponse à donner** (M46.6, invariant 36) : elle
  porte le badge et la notification, et se clôt quand l'écran s'affiche — par un effet, pas au
  rendu du serveur, qu'une adresse préchargée déclencherait. Une annonce d'avant, avec ses
  quatre réponses, s'ouvre sur le même écran et se clôt de même.
- **« Il en manque » et « Il y en a trop » disparaissent** avec la question (M46.6) : ce que
  Relvo doit ouvrir ou laisser s'écrit dans les instructions.
- **L'écran d'annonce vit autant que l'échange de la lecture** (M46.6) : tant que l'annonce
  n'est pas vue, puis deux heures après la fin de la lecture ; ensuite la lecture est dans
  l'historique, et se relit comme avant (M43.4, `R-Relu-Lecture`). Une lecture sans rien à
  faire n'a donc son écran que deux heures.
- **« Lire deux semaines de plus » ne s'offre pas toujours** (M46.6) : il faut qu'il reste au
  moins une semaine de courrier importable devant la fenêtre lue — un message de plus de trente
  jours ne s'importe plus — et qu'aucune lecture plus récente n'existe sur la boîte. En
  pratique : une fois par boîte, dans les jours qui suivent sa première lecture.
- **Le troisième chiffre dit « ignorées »** (M46.6), comme la carte de lecture : ce sont des
  conversations qu'il compte, là où `B-Email-Fin` écrit « ignorés ».
- **« Relier une autre boîte »** lance le parcours pour une boîte neuve et ramène à la page
  d'où l'on venait (M46.6) ; « Voir mes tâches » et « Aller à l'accueil » mènent à l'accueil,
  qui est la page des tâches.
- **La période lue se dit d'après la lecture** (M46.6) : « les deux dernières semaines », ou
  « les quatre dernières semaines » après une lecture étendue.
