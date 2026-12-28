# M52 — Le backoffice : les services, l'usage, le compte

**Objectif** — que l'administrateur voie en un écran si Relvo tourne et s'il sert, puis
comprenne chaque service et chaque compte **par un graphique**, pas par des lignes de chiffres.
**Dépendances** : M21 (le backoffice qu'elle redessine), M25.1 (la mesure du stockage), M47 (le
relevé quotidien et les cartes du Bilan), M51.13 (la veille du serveur WhatsApp).
**Débloque** : rien — un outil dédié au backoffice viendra plus tard, hors de l'application.

**Pourquoi.** Demande du dirigeant (`ecarts`, « Le backoffice passe devant : l'état des serveurs
et des utilisateurs », contenu tranché le 2026-12-28). Le backoffice de M21 a été écrit pour
l'alpha, puis une carte et une page s'y sont ajoutées sans dessin d'ensemble. Il n'est pas au
rendu de l'application, et la fiche d'un compte — journal, questions ouvertes, rattrapages,
silencieux, sollicitations — ne se lit pas.

**L'étude** : [`backlog/etudes/backoffice/`](../etudes/backoffice/README.md) — les sept planches
qui ont servi à trancher, et d'où vient chaque chiffre.

**Ce qui ne change pas.** La zone `/admin` reste dans `(shell)`, hors de `(app)`, gardée deux
fois. **Le backoffice lit les fonctions du produit et n'a aucun compteur à lui.** **Un bouton y
est un choix à faire**, jamais une tâche technique. Il reste dans le cadre du téléphone. Les
gestes sur un compte (ouvrir l'accès, couper l'assistant, marquer « test », supprimer) et leur
journalisation ne changent pas.

**Ce qu'elle renverse.**

- **Une page d'accueil en liste** → **cinq widgets** : l'usage, puis quatre services —
  l'inférence, le stockage, le serveur, le serveur WhatsApp. La liste des comptes quitte
  l'accueil pour la page Usage.
- **La fiche d'un compte** perd le journal, les questions ouvertes, les rattrapages, les
  silencieux, le détail par sollicitation et les corrections (M31.13). Elle dit comment le
  dirigeant se sert de Relvo, avec les cartes de son Bilan. Le détail de l'inférence reste lu par
  `ia:journal`.
- **Le rendu d'avant la refonte** (le ciel, les cartes blanches) → le verre.

**Où elle en est.** Les neuf items sont **construits et en production** depuis le 2026-12-28.
Les ajustements de la construction par rapport aux planches sont validés par le dirigeant
(`ecarts`, même entrée). **À l'écran, l'inférence s'appelle « IA »** — son mot, tranché le même
jour : ce fichier garde « inférence », le mot du code.

## Les items

### M52.1 — Le rendu : le verre, et des graphiques purs

Le cadre du backoffice passe au fond à halos, ses en-têtes perdent le ciel, ses cartes sont en
verre. Les graphiques sont du SVG rendu par le serveur ; **leur géométrie et leurs mots sont
purs** (`lib/backoffice.ts`), tenus par des tests unitaires : des barres avec le trait de leur
moyenne, deux courbes à la même échelle, une surface, un anneau, une bande partagée et sa
légende en montants, des rangs à barre, des pastilles d'état, un semainier.

**Un état se dit en un mot et une couleur** : vert quand tout va, ambre quand quelque chose
attend, rouge quand quelque chose est cassé. La rareté est le signal : rien ne s'allume sans
raison.

### M52.2 — L'accueil en cinq widgets

Une demande à ouvrir passe devant. Puis **Usage** (les comptes actifs de la semaine sur ceux
qui sont ouverts, leurs quatorze jours en barres, les messages lus, les tâches faites, les
sujets terminés), et quatre services, deux par deux : **Inférence** (le mois contre le plafond
de la clé), **Stockage** (le poids contre le repère), **Serveur** (depuis quand le dernier
message est arrivé, vingt-quatre heures en barres), **WhatsApp** (les messageries reliées sur
celles qu'il sert, une pastille chacune). Chaque widget ouvre sa page. Un service lu chez un
fournisseur s'affiche à son rythme, sans retenir les autres.

### M52.3 — L'usage : l'activité, ce qu'il faut regarder, les comptes et leur charge

Trois chiffres de la semaine, les comptes actifs jour par jour, les tâches arrivées et faites
de tous les comptes en deux courbes. **« À regarder »** rassemble ce qui demande l'attention —
messageries à reconnecter, lecture du courrier arrêtée, compte ouvert sans messagerie — et
n'apparaît que s'il y a quelque chose. Les demandes à ouvrir, avec leur bouton. Puis **les
comptes** : chacun dit quand il a agi pour la dernière fois, son état s'il y a lieu, ses
quatorze jours en petit, et **sa charge** — ses sujets en cours et son inférence du mois, chacun
sur une barre lue face au compte le plus chargé. La liste se trie par dernière activité, par
sujets ou par coût (`?tri=`). Les comptes test sont à part, et hors des totaux.

### M52.4 — La fiche d'un compte

Sa présence sur trente jours (un carré par jour), son **efficacité** et sa **performance** —
les cartes du Bilan, lues de `lireLeBilan` —, ce que Relvo a fait pour lui ce mois, ses
messageries et leur état, **sa charge** (sujets en cours, inférence du mois, part de son
espace). Les gestes passent dans le menu aux trois points ; supprimer se confirme toujours.

### M52.5 — L'inférence

Le mois contre le plafond et **où il finira** au rythme des sept derniers jours ; le coût de
chaque jour avec le trait de la moyenne ; **où part l'argent**, en euros, par ce que Relvo fait
(lire le courrier, échanger, préparer les réponses, lire les groupes, la dictée) ; les comptes
qui coûtent le plus ; les appels en échec sur sept jours. Le montant est celui que Relvo compte
à chaque appel, pas la facture du fournisseur.

### M52.6 — Le stockage

Le poids contre le repère ; **ce qui pèse** par type ; chaque compte **contre son espace** ; le
ménage — ce que le nettoyage de demain retirera, ce qui attend d'être effacé, ce qui n'a pas de
propriétaire. La page d'avant (M25.1) est redessinée, ses lectures restent.

### M52.7 — Le serveur

L'application, la base et les crons, chacun son état. **Ce qui arrive** : les messages reçus
heure par heure sur deux jours, e-mail et WhatsApp empilés — un trou en pleine journée est une
réception en panne. Les échecs jour par jour sur quatorze jours. Le poids de la base et la
version en service.

### M52.8 — Le serveur WhatsApp

Répond-il, sa version, une pastille par messagerie, celles qui sont à reconnecter ou bloquées
**nommées par leur compte**. Ce qu'il reçoit jour par jour. **Le passage** : combien de WhatsApp
et de boîtes l'agrégateur sert encore, et combien de jours il reste — la carte disparaît avec le
dernier (M51.17).

### M52.9 — Ce que les crons notent

Trois graphiques demandent une mesure que rien ne garde : **le poids du stockage jour après
jour**, **chaque passage des deux crons**, **si le serveur WhatsApp a répondu**. Chaque cron
écrit une ligne à la fin de son passage (`CronRun`) : quand, combien de temps, ce qui s'est
interrompu, le poids stocké, la réponse du serveur. Le backoffice la lit ; il ne compte toujours
rien lui-même. Viennent alors la courbe du stockage (M52.6), le semainier des crons (M52.7) et
celui du serveur WhatsApp (M52.8). **Une migration.**

## Hors périmètre

- **La facture réelle du fournisseur d'inférence** : elle demanderait une clé d'administration
  chez lui.
- **Un widget pour l'agrégateur ou pour Google** : le passage est une carte de la page WhatsApp
  jusqu'à l'arrêt ; une boîte à reconnecter remonte dans « À regarder ».
- **Un écran large** : l'outil dédié viendra plus tard.
