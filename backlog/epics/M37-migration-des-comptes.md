# M37 — La migration des comptes

**Objectif** — que chaque compte existant arrive dans le nouveau modèle sans rien perdre, rangé
au plus près de ce que l'utilisateur avait construit. **Dépendances** : M36. **Débloque** la
mise en production de la refonte.

**Pourquoi.** Une dizaine d'utilisateurs, plusieurs entreprises chacun, des comptes à plus de
six cents sujets : ni rangement à la main, ni devinette silencieuse. Décisions : `ecarts`, « La
migration des comptes existants », « La refonte se livre en une fois ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §9.

**Ce qui ne change pas.** Les boîtes restent reliées : personne ne repasse par Google. Aucun
message n'est relu ni effacé. Aucun appel au modèle n'est nécessaire. Jamais de SQL à la main :
le passage est une méthode du domaine, journalisée.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M37.1 | **L'instantané** de l'organisation d'un compte : arbre des dossiers (nom, couleur, père, instructions, connaissances), boîtes, rattachement de chaque sujet et de chaque contact. Gardé, relisible | L'instantané suffit à rejouer le rangement ; il est pris avant toute écriture | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage — la table, la lecture, la garde ; le passage qui le prend avant d'écrire est M37.5 |
| M37.2 | **La règle de rangement**, pure, dans le domaine : dossier principal → activité (couleur gardée) ; sous-dossier → dossier ; niveaux plus profonds remontés ; instructions du dossier principal → activité ; boîte → activité de ses sujets, **partagée** si ses sujets sont dans deux dossiers principaux ; sujet sans dossier → activité de sa boîte ; contact → activité de son dossier par défaut ou de sa boîte | Tests sur des arbres types : un dossier par magasin avec sous-dossiers ; sept boîtes et sept dossiers ; un seul dossier ; aucun dossier | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage [proposé] — la règle, pure, et ses tests sur les quatre arbres ; voir « Écarts » |
| M37.3 | **La simulation** : `activites:simuler <e-mail>` n'écrit rien et sort, en agrégats, les activités prévues, leurs boîtes, les dossiers, ce qui reste sans destination. `--production` par le rôle en lecture seule | Les dix rapports sont relus par le dirigeant avant toute exécution | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage — `activites:simuler`, avec `--ajustements` ; essayée sur le jeu de démonstration local. **Les rapports des comptes réels restent à sortir et à relire** : chaque passe en production demande l'accord du dirigeant |
| M37.4 | **Les cas sans destination**, tranchés puis codés : dossier principal qui n'est pas une entreprise ; sujet sans dossier venu d'un WhatsApp partagé ; dossier « Général » ; seuil d'une boîte partagée | Chaque cas a une règle écrite et un test | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage — **tranché le 2026-12-17** : au cas par cas, par des **ajustements** donnés au passage de chaque compte (un dossier principal entre dans une activité, une boîte ne sert que telles activités, une activité change de nom) ; « Général » disparaît avec ses instructions ; une boîte est partagée dès deux activités, sans seuil. Chaque cas a son test |
| M37.5 | **Le passage, par compte, à la première ouverture** : un à la fois, une transaction par étape, journalisé, repris en cas d'échec, sans retour ; l'utilisateur ne voit jamais l'état intermédiaire | Un compte migré deux fois donne le même résultat ; un échec laisse le compte utilisable | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage — **redéfini le 2026-12-17** : le passage s'exécute compte par compte, **par script** (`activites:migrer`), avec les ajustements que le dirigeant a décidés sur la simulation ; plus rien ne migre à l'ouverture. Une transaction, idempotent, journalisé ; essayé sur le jeu de démonstration local. **Aucun compte réel n'est passé.** Voir « Écarts » |
| M37.6 | **Le filet** : le cron du matin migre les comptes qui ne se sont pas ouverts | Aucun compte ne reste dans l'ancien modèle après le passage | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage — **redéfini le 2026-12-17** : le filet ne migre personne, il **relève** les comptes qui restent à passer (`comptesAPasser`) : le cron du matin les compte, `activites:a-passer` les liste. Voir « Écarts » |
| M37.7 | **Le parcours « Ce qui change » s'ouvre** à la première connexion d'un compte migré (construit en M46.9) et reçoit de la migration ses activités et ses boîtes à vérifier | Le parcours montre les vraies activités du compte | ✅ en production — construit avec M46.9 : `passageDuCompte` date le passage (l'instantané appliqué), le parcours s'ouvre une fois à la connexion qui suit et lit les activités du compte telles qu'elles sont (`arbreDesActivites`) ; une boîte est « à vérifier » quand elle sert plus d'une activité. Essayé en local sur le compte de démonstration, passé par `activites:migrer` |
| M37.8 | **Le retrait de l'ancien arbre, premier temps : ses écrans et ses gestes** — la fiche d'un dossier, les sous-dossiers, ranger un dossier dans un autre, la vue Dossiers. Avec la refonte, sur la branche | Aucun écran n'ouvre, ne construit ni ne modifie l'arbre des dossiers ; ce que le passage lit est intact | ✅ en production — **redéfini le 2026-12-21** : le retrait se fait en deux temps (`ecarts`). La fiche d'un dossier et ses composants, la feuille de l'arbre, leurs actions et leurs liens sont partis ; voir « Écarts » |
| M37.9 | **L'analyse d'un compte avant son passage** : `activites:analyser <e-mail>` sort le dossier d'analyse — l'arbre et ce que chaque dossier porte, ce que le dirigeant y a écrit, les boîtes et où vont leurs sujets, ce que la règle ferait — d'où l'IA propose, dans la session de travail, la **carte** de l'organisation du compte en activités. La carte validée devient le fichier d'ajustements | Chaque compte a sa carte, validée par le dirigeant, avant d'être passé | ✅ fait — son code a quitté le dépôt avec M37.10 ; tel qu'écrit avant le passage — **demandé par le dirigeant le 2026-12-17**. La commande est construite et essayée sur le jeu de démonstration ; **aucun compte réel n'est analysé**. Les ajustements s'étendront selon ce que les cartes demandent |
| M37.10 | **Le retrait de l'ancien arbre, second temps : ses colonnes et le code du passage** — le père d'un dossier, sa couleur et sa description, le dossier habituel d'un contact, les dossiers qu'une boîte citait, « Général », les chemins « Clients › Franchises » ; l'analyse, la simulation et le passage eux-mêmes. Une migration à part, **après le passage de tous les comptes** : dans la même livraison que la refonte, plus aucun compte ne pourrait être passé | Le dépôt ne connaît plus de dossier à père | ✅ — en deux livraisons (2026-12-27, `ecarts`, « L'ancien arbre quitte le code, puis la base ») : le code d'abord, puis la migration `m37_retrait_de_l_ancien_arbre`, qui retire les colonnes, leurs contraintes et le « Général » des comptes nés avant. Un dossier a toujours une activité, et la base le tient |

**À trancher avant de construire.**

- **M37.4** — **tranché le 2026-12-17** (`ecarts`, « La migration se fait compte par compte, au
  cas par cas ») : un dossier principal qui n'est pas une entreprise devient une activité ou
  entre dans une activité, au cas par cas ; « Général » disparaît, ses instructions avec lui ;
  une boîte est partagée dès qu'elle est reliée à deux activités, et l'on rassemble au cas par
  cas ; tout migre au plus vite après la mise en production. Un sujet sans dossier venu d'une
  boîte partagée suit la règle de rangement de M36.6.
- **M36.13** — **tranché le 2026-12-17** : les instructions et les connaissances d'un
  sous-dossier rejoignent l'activité de ce sous-dossier. De même : un dossier principal dont
  la couleur n'est pas dans la palette prend **la plus proche**.

**Écarts relevés à la construction** :

- **Le second temps du retrait se livre en deux fois** (M37.10, 2026-12-27, `ecarts`,
  « L'ancien arbre quitte le code, puis la base ») : le code d'abord, la migration ensuite —
  la version en service nomme les colonnes dans chaque lecture d'un dossier. Entre les deux,
  le schéma les garde, ignorées du client. Ce qui n'était pas prévu : un compte né avec les
  activités recevait encore « Général », et l'échange lui laissait créer des dossiers dans
  l'arbre tant qu'il n'avait pas d'activité ; la migration retire donc aussi ces restes.
  Les consignes de l'IA, qui écrivaient encore le rangement par chemin, ont suivi le même jour,
  bancs d'essai joués avant et après. **Ce que l'item ne couvre pas** : la palette des dossiers
  d'avant dans le rendu (`lib/folders.ts`).

- **Ce que le premier temps du retrait emporte, et ce qu'il laisse** (M37.8). **Parti** : la
  fiche d'un dossier (`/memoire/[id]`, `/memoire/nouveau`) et ses douze composants, la page
  `/sujets/nouveau` qu'elle seule ouvrait, la feuille « Ranger dans… » de l'arbre, les actions
  de l'arbre (créer, renommer, déplacer, supprimer un dossier à père), la lecture en cache de
  la fiche, et quatre composants que plus rien ne tenait ; les anciennes adresses mènent à
  Activités. **Resté, pour le second temps (M37.10)** : les colonnes et le domaine de l'arbre
  (`domain/folders.ts`), que l'analyse, la simulation et le passage lisent, et que le jeu de
  démonstration construit ; **les chemins « Clients › Franchises »** sur la ligne et la fiche
  d'un sujet d'un compte pas encore passé, et sa palette — ils sortent de la projection commune
  aux deux mondes ; **la lecture du courrier**, qui range encore dans l'arbre d'un tel compte ;
  **les outils de l'échange**, par lesquels Relvo liste, crée et déplace encore un dossier de
  l'arbre à la demande, et le jeu d'évaluation écrit pour lui.
- **Un compte pas encore passé n'a plus de geste sur ses dossiers** (M37.8) : sur la fiche d'un
  sujet, la pastille dit où il est rangé et n'ouvre rien ; sans dossier, rien n'invite à le
  ranger. Dans l'échange, « Voir » ne mène plus à un dossier de l'arbre, ni à une instruction
  qu'il porte. Ce chemin n'a pas pu être rendu en local : tous les comptes locaux sont passés.
- **Les connaissances déposées n'ont plus d'écran** (M37.8, M36.13) : leur onglet vivait sur la
  fiche d'un dossier. Le dépôt et son action partent avec lui ; les documents restent en base,
  portés par leur activité, et la route qui signe un dépôt reste (M4). M11 les reprendra.
- **Dans l'échange, un dossier mène à ses sujets et une activité à sa fiche** (M37.8) : leurs
  lignes menaient à la fiche d'un dossier, ou nulle part.

- **L'analyse par l'IA n'était pas prévue** (M37.9) — ni par l'étude, ni par ce qui était
  construit : la simulation rendait des agrégats, et le dirigeant en tirait seul les
  ajustements. Le dossier d'analyse porte ce que le relevé taisait : les descriptions, le texte
  des instructions, la répartition des sujets de chaque boîte par dossier principal, et, sur
  accord, les titres des sujets. Il s'écrit hors du dépôt.
- **L'analyse ne lisait pas la production d'avant la refonte** (M37.9, relevé le 2026-12-22
  en la lançant pour la première fois) : écrites sur le schéma des activités, les trois
  lectures — analyser, simuler, relever les comptes — filtraient sur `folders.activity_id`, que
  la production n'a pas tant que rien n'est poussé. Elles demandent maintenant à la base où
  elle en est ; rien d'autre de ce qu'elles lisent n'a changé de forme. Éprouvé sur une base
  locale montée au schéma de la branche principale, puis sur la production, en lecture seule.
- **Un compte qui attend son passage ne crée pas d'activité** (M37.5, 2026-12-22, `ecarts`,
  « Un compte qui attend son passage ne crée pas d'activité ») : la répétition du déploiement
  a montré qu'un compte d'avant était invité à « Créer une activité », et qu'après l'avoir
  fait son passage était refusé. Une colonne de plus sur le compte (`passage_pending`), posée
  par sa migration sur les comptes d'avant qui portent de la matière, levée par
  `migrerLeCompte` ; le domaine refuse la création, le parcours ne se propose ni ne s'ouvre,
  la page Activités dit « Vos activités arrivent ». **La colonne part avec M37.10.** **Tous
  les comptes d'avant la reçoivent, vides compris** (précisé le même jour), et **le relevé de
  M37.6 la lit** : un compte né avec les activités, qui a lui aussi son « Général », n'y
  figure plus. Un compte vide passé sans carte reçoit l'activité par défaut de la règle.
- **La première carte a été refusée, et la méthode avec elle** (M37.9, 2026-12-22, `ecarts`,
  « La carte d'un compte se construit par jugement ») : elle sortait de la règle. Le dossier
  d'analyse est récrit pour le jugement — en tête ce qui nomme des entreprises (le domaine des
  boîtes, les enseignes de ceux qui écrivent), puis **tous** les sujets, chacun avec sa boîte,
  qui y écrit et de quoi le désigner, puis les tâches sans sujet ; ce que la règle ferait
  n'est plus donné qu'à la fin, pour mémoire. `--titres` lit donc aussi l'enseigne des
  interlocuteurs — jamais leur nom.
- **Une carte s'applique** (M37.9, M37.4, M37.5 — 2026-12-22, sur demande du dirigeant :
  « équiper ce déménagement de tous les outils nécessaires ») : les ajustements d'un compte
  disent maintenant ses activités — renommées, nées de rien, avec leur métier —, **créent des
  dossiers** et **placent chaque sujet et chaque tâche sans sujet**. La règle garde ce que la
  carte ne dit pas ; le passage crée les dossiers et y fait entrer les sujets dans la même
  transaction ; le relevé dit la carte dossier par dossier. Ce qui ne se dit toujours pas :
  l'icône ne se vérifie pas contre le jeu de l'application, et une instruction ne se déplace
  pas d'une activité à l'autre — à ajouter si une carte le demande.
- **Les doutes se tranchent sans le dirigeant** (M37.9, 2026-12-22) : il ne peut pas décider
  pour le compte d'un autre. L'ordre des preuves est écrit (`04`, « Un doute se tranche ») ; le
  compte rendu d'une carte nomme ce qui a été tranché ainsi.
- **Un contact que rien ne situait sert les activités de ses sujets** (M37.4) — **[proposé]**,
  ajouté en construisant la carte : sur le premier compte analysé, la règle laissait presque
  tous les contacts sans activité, parce qu'ils écrivent sur des boîtes partagées.

- **Une seule transaction, pas une par étape** (M37.5). L'item prévoyait une transaction par
  étape et une reprise en cas d'échec. Un sujet ou une tâche sans activité est impossible dès
  que le compte a une activité (M36.3, M36.4) : tout doit passer ensemble. Un échec ne laisse
  donc rien derrière lui, et il n'y a rien à reprendre.
- **L'instantané est pris dans la transaction du passage** (M37.5) : il n'existe que si le
  passage aboutit, et il est exactement l'état qui a été rangé. La simulation n'en garde pas.
- **Ce qui suit un dossier** (M37.5) : le dossier habituel d'un contact et les dossiers qu'une
  boîte citait suivent le dossier qui reste ; ceux d'un dossier devenu activité se vident.
- **Les écrans d'aujourd'hui tiennent pour un compte passé** (M37.5) — vérifié sur le jeu de
  démonstration local : toutes les pages répondent, un sujet se lit « Activité › Dossier » à la
  couleur de l'activité. **« Mes instructions » s'affiche vide** : la page lisait « Général ».
  Ce qu'elle devient est à trancher avec M42. Les gestes de l'ancien arbre (glisser un dossier
  dans un autre, créer un dossier) n'ont pas été essayés sur un compte passé.

- **Le relevé de la simulation nomme des dossiers et des boîtes** (M37.3) — les noms des
  dossiers du compte, l'identifiant de ses boîtes, et des comptes : c'est ce qu'il faut lire
  pour décider d'un ajustement. Il ne nomme ni sujet ni contact, et ne lit aucun message.
- **Ce qui ne passe pas est compté** (M37.3) : les instructions et les fichiers de « Général »,
  la description d'un dossier qui disparaît, les questions de Relvo qui tenaient à lui. Un
  **fichier** déposé dans « Général » part avec lui, fichier compris ; l'instantané ne garde que
  le texte des instructions.

- **Ce que la règle décide et que l'étude ne disait pas** (M37.2). L'ordre des activités : celle
  qui porte le plus de sujets d'abord — c'est elle qui reçoit ce que rien ne range (M36.6).
  Deux dossiers principaux de la même couleur : le second prend la plus proche **encore
  libre**. Un dossier sans couleur prend celle que son nom montrait à l'écran, sinon le neutre.
  Une boîte sans sujet rangé sert les dossiers que le dirigeant lui avait donnés. Un compte
  sans aucun dossier principal reçoit une activité « Mon activité », à nommer par ajustement.
  Le métier d'une activité reste vide : rien ne le dit.
- **Un sujet sans dossier qu'aucune preuve ne range va par défaut** (M37.2, M37.4) : là où sa
  boîte a le plus de sujets, sinon dans la première activité. Le relevé les compte, pour que
  le dirigeant juge avant le passage.
- **« Rassembler » se dit de deux façons** (M37.4) : faire entrer un dossier principal entier
  dans une autre activité, ou dire qu'une boîte ne sert qu'une activité. Déplacer seulement
  les quelques sujets d'une boîte d'une activité dans une autre n'est pas un ajustement : cela
  se fait après le passage, sujet par sujet.

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Les deux modèles que l'étude cite ont quitté le dépôt.** `basculerSiBesoin` et
  `reprise:simuler` ont été retirés le 2026-12-15 (`ecarts`, « La bascule est retirée ») ; ils se
  lisent dans l'historique et sur la branche `ancien-systeme`. `nettoyage:simuler` reste le
  modèle vivant d'une simulation qui lit les mêmes filtres que le passage réel.
- **Un message qui arrive avant l'ouverture.** La bascule de décembre passait à trois
  occasions — un message qui arrive, l'ouverture de l'application, les deux crons. M37.5 et
  M37.6 n'en prévoient que deux. Dans quelle activité se range ce qu'un compte pas encore migré
  reçoit entre la mise en production et sa première ouverture ? **Tranché le 2026-12-17** :
  tout migre au plus vite, par script ; un compte pas encore passé reste dans l'ancien arbre,
  et ce qui se perdrait entre-temps se perd.
- **« Compte par compte » ne contredit pas « tout le monde bascule »** (`ecarts`, « Tout le
  monde bascule à la mise en production », 2026-12-03) : il n'y a pas deux systèmes côte à côte,
  chaque compte passe de lui-même à la même mise en production. Les deux crons sont pris
  (Hobby en tolère deux) : le filet de M37.6 s'ajoute au cron du matin, il n'en crée pas.
- **La simulation sur les comptes des testeurs** suit la règle du dépôt : accord du dirigeant à
  chaque passe, agrégats seuls.
