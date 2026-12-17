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
| M37.1 | **L'instantané** de l'organisation d'un compte : arbre des dossiers (nom, couleur, père, instructions, connaissances), boîtes, rattachement de chaque sujet et de chaque contact. Gardé, relisible | L'instantané suffit à rejouer le rangement ; il est pris avant toute écriture | ⬜ |
| M37.2 | **La règle de rangement**, pure, dans le domaine : dossier principal → activité (couleur gardée) ; sous-dossier → dossier ; niveaux plus profonds remontés ; instructions du dossier principal → activité ; boîte → activité de ses sujets, **partagée** si ses sujets sont dans deux dossiers principaux ; sujet sans dossier → activité de sa boîte ; contact → activité de son dossier par défaut ou de sa boîte | Tests sur des arbres types : un dossier par magasin avec sous-dossiers ; sept boîtes et sept dossiers ; un seul dossier ; aucun dossier | ⬜ [proposé] |
| M37.3 | **La simulation** : `activites:simuler <e-mail>` n'écrit rien et sort, en agrégats, les activités prévues, leurs boîtes, les dossiers, ce qui reste sans destination. `--production` par le rôle en lecture seule | Les dix rapports sont relus par le dirigeant avant toute exécution | ⬜ |
| M37.4 | **Les cas sans destination**, tranchés puis codés : dossier principal qui n'est pas une entreprise ; sujet sans dossier venu d'un WhatsApp partagé ; dossier « Général » ; seuil d'une boîte partagée | Chaque cas a une règle écrite et un test | ⬜ **[ouvert]** |
| M37.5 | **Le passage, par compte, à la première ouverture** : un à la fois, une transaction par étape, journalisé, repris en cas d'échec, sans retour ; l'utilisateur ne voit jamais l'état intermédiaire | Un compte migré deux fois donne le même résultat ; un échec laisse le compte utilisable | ⬜ — voir « Écarts » |
| M37.6 | **Le filet** : le cron du matin migre les comptes qui ne se sont pas ouverts | Aucun compte ne reste dans l'ancien modèle après le passage | ⬜ |
| M37.7 | **Le parcours « Ce qui change » s'ouvre** à la première connexion d'un compte migré (construit en M46.9) et reçoit de la migration ses activités et ses boîtes à vérifier | Le parcours montre les vraies activités du compte | ⬜ |
| M37.8 | **Le retrait de l'ancien arbre** : colonnes, chemins « Clients › Franchises », glisser d'un dossier dans un autre, vue Dossiers. Après le passage de tous les comptes | Le dépôt ne connaît plus de dossier à père | ⬜ |

**À trancher avant de construire.**

- **M37.4**, la deuxième des sept décisions : un dossier principal qui n'est pas une entreprise
  (« Personnel », « Fournisseurs ») devient-il quand même une activité, à corriger à la main ?
  Où va un sujet sans dossier venu d'un WhatsApp qui sert plusieurs activités ? Que devient le
  dossier « Général » (invariant n° 17 : racine de l'arbre, non supprimable, jamais de sujet) ?
  À partir de quelle part de sujets une boîte est-elle dite partagée ?
- **M36.13** — **tranché le 2026-12-17** : les instructions et les connaissances d'un
  sous-dossier rejoignent l'activité de ce sous-dossier. De même : un dossier principal dont
  la couleur n'est pas dans la palette prend **la plus proche**.

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Les deux modèles que l'étude cite ont quitté le dépôt.** `basculerSiBesoin` et
  `reprise:simuler` ont été retirés le 2026-12-15 (`ecarts`, « La bascule est retirée ») ; ils se
  lisent dans l'historique et sur la branche `ancien-systeme`. `nettoyage:simuler` reste le
  modèle vivant d'une simulation qui lit les mêmes filtres que le passage réel.
- **Un message qui arrive avant l'ouverture.** La bascule de décembre passait à trois
  occasions — un message qui arrive, l'ouverture de l'application, les deux crons. M37.5 et
  M37.6 n'en prévoient que deux. Dans quelle activité se range ce qu'un compte pas encore migré
  reçoit entre la mise en production et sa première ouverture ? **À trancher avec M37.4.**
- **« Compte par compte » ne contredit pas « tout le monde bascule »** (`ecarts`, « Tout le
  monde bascule à la mise en production », 2026-12-03) : il n'y a pas deux systèmes côte à côte,
  chaque compte passe de lui-même à la même mise en production. Les deux crons sont pris
  (Hobby en tolère deux) : le filet de M37.6 s'ajoute au cron du matin, il n'en crée pas.
- **La simulation sur les comptes des testeurs** suit la règle du dépôt : accord du dirigeant à
  chaque passe, agrégats seuls.
