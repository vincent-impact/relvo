# M50 — La préproduction

**Objectif** — donner à Relvo un second environnement, à son adresse, où tout ce qui part en
production est d'abord essayé : les écrans sur un vrai téléphone, les migrations sur une vraie
base, les allers-retours chez les fournisseurs. **Dépendances** : aucune.

> ⏸ **Reportée** (`ecarts`, « La préproduction attend, la refonte part en production »). Les
> testeurs demandent la refonte, ils sont peu nombreux : elle part directement en production,
> corrigée à la volée. La préproduction se fera quand leur nombre ne le permettra plus — et au
> plus tard avant de brancher un fournisseur de paiement. Rien n'a été provisionné. Ce qui suit
> reste la définition de l'épique ; **à sa reprise, lire d'abord « Ce qui a été discuté depuis
> l'enregistrement »**, en pied : plusieurs items en sortent changés.

**Pourquoi.** La refonte (M35 à M48) est construite sur une branche jamais poussée, vérifiée en
local et par ses tests. Le local ne montre ni le passage des données, ni ce qui vient de
l'extérieur — le retour de Google, les webhooks, les notifications —, ni le téléphone ; et il
n'est pas isolé : il lit le stockage de production. Surtout, le build applique les migrations à
chaque déploiement, previews comprises (`PITFALLS.md` #24) : tant qu'une branche n'a pas sa
propre base, la pousser peut migrer la production. Enfin, un fournisseur de paiement ne se
branche pas sans un environnement d'essai : celui-ci l'attendra.

**Le principe, tranché par le dirigeant** (`ecarts`, « Une préproduction, un seul compte par
fournisseur ») : **deux environnements là où cela ne coûte ni compte ni réglage en double** —
le serveur, le DNS, la base, et un jour le paiement. **Chez Google et chez l'agrégateur, un
seul compte, un seul projet** : la préproduction s'y ajoute comme une adresse de retour et un
abonnement de plus, jamais comme un second compte. L'isolation est donc tenue **par
l'application**, de deux façons :

- **chaque environnement ignore ce qu'il ne connaît pas** — un webhook qui parle d'une boîte ou
  d'un compte inconnus répond « rien à faire » ; c'est déjà le cas, et un test le tiendra ;
- **chaque environnement a ses propres clés** — chiffrement des jetons, notifications, session,
  crons. Ce qu'une copie de la production emporterait est alors inerte de lui-même : une boîte
  Gmail copiée ne se déchiffre pas, un abonnement aux notifications copié ne répond pas.

**Ce qui ne change pas.** Toute ressource est au nom de l'organisation, jamais sur un compte
personnel. Aucune écriture en production sans l'accord du dirigeant. Les données d'un testeur
gardent leurs règles où qu'elles soient copiées : accord à chaque passe, agrégats seuls. La
production reste `main` → `app.relvo.net` ; rien de ce qui suit ne la touche avant M50.13.

**Qui fait quoi.** Les gestes dans les consoles — Vercel, Neon, le DNS, Google, l'agrégateur —
sont ceux du dirigeant : l'environnement de production ne se lit pas depuis le dépôt. Chaque
item qui en demande un livre **la liste exacte des gestes et de quoi vérifier qu'ils ont pris**.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M50.1  | **L'état des lieux, avant tout push.** Vers quelle base irait aujourd'hui le déploiement d'une branche : ce que l'environnement Preview de Vercel porte comme adresse de base, et comment Neon y est relié. Lecture seule | On sait, et c'est écrit, où irait un push de branche ; Preview ne porte pas l'adresse de la base de production | ⬜ |
| M50.2  | **L'environnement chez Vercel.** Un environnement nommé `preproduction` — l'offre en inclut un par projet —, qui suit une branche `preproduction` et répond à `preprod.relvo.net`. **[proposé]** le nom de la branche et l'adresse | Pousser `preproduction` déploie à cette adresse et nulle part ailleurs ; pousser `main` ne la touche pas | ⬜ |
| M50.3  | **Sa base.** Une branche Neon à elle, persistante. Le build y applique les migrations : c'est là que chacune s'éprouve avant la production | Le déploiement de la préproduction migre sa base et pas l'autre — vérifié par l'état des migrations des deux | ⬜ |
| M50.4  | **Son stockage.** **[ouvert]** — le stockage n'est pas dans la liste des fournisseurs où deux environnements sont acceptés. Un second bucket dans le même compte Cloudflare (ni compte ni clé en plus : un nom de bucket), ou une préproduction sans pièces. ⚠️ Jamais le bucket de production : le nettoyage est armé, il y effacerait de vrais fichiers | Aucun geste fait en préproduction ne peut écrire ni effacer dans le bucket de production | ⬜ **[ouvert]** |
| M50.5  | **Ses clés à elle.** La session, le chiffrement des jetons, les notifications, les crons, le secret des webhooks, une clé d'inférence plafonnée bas (du même projet), l'adresse publique et les hôtes. `.env.example` dit, variable par variable, ce qui **doit** différer d'un environnement à l'autre et ce qui se partage | La liste est écrite ; aucune des clés qui doivent différer n'est commune aux deux environnements | ⬜ |
| M50.6  | **L'application sait où elle tourne** — une fonction, une seule (`VERCEL_TARGET_ENV`) : production, préproduction, local. Elle sert à trois choses : **un garde au démarrage**, qui refuse de servir une préproduction réglée sur l'adresse ou le bucket de la production ; **une marque à l'écran**, pour qu'on ne les confonde jamais — une étiquette « Préproduction », un autre nom à l'installation sur le téléphone, et aucune indexation ; **les e-mails**, qui n'y partent qu'aux administrateurs | Testé ; une préproduction mal réglée ne démarre pas ; l'écran dit où l'on est | ⬜ |
| M50.7  | **Google, le même projet.** L'adresse de retour de la préproduction ajoutée au client existant — pour entrer avec Google et pour relier une boîte ; un second abonnement sur le même sujet de notifications, vers le webhook de la préproduction. **Une boîte n'est reliée qu'à un environnement** : reliée aux deux, elle serait lue deux fois. ⚠️ À vérifier d'abord : ce qu'une adresse de retour de plus change à la vérification de l'application par Google (M24.7) | Une boîte reliée depuis la préproduction y reçoit son courrier ; la production n'en voit rien, et inversement | ⬜ |
| M50.8  | **L'agrégateur, le même compte.** Les webhooks de la préproduction enregistrés à côté de ceux de la production (`scripts/unipile-webhook.mjs`, qui apprend à viser un environnement). ⚠️ Un compte relié depuis la préproduction est un compte de plus chez l'agrégateur, compté comme les autres : WhatsApp ne s'y relie que le temps d'un essai, puis se retire. ⚠️ À vérifier : ce que fait l'agrégateur d'un même numéro relié deux fois | Un message reçu sur un compte relié en préproduction y entre, et la production l'ignore | ⬜ |
| M50.9  | **Des données pour essayer : le jeu de démonstration.** Il n'existe qu'en local ; il devient jouable en préproduction, et reste refusé en production. **[proposé]** | La préproduction s'ouvre sur le compte de démonstration ; la commande refuse la base de production | ⬜ |
| M50.10 | **Une copie des données réelles, neutralisée.** **[ouvert]** — c'est elle qui permet de répéter les migrations et le passage des comptes avant de les faire pour de vrai, et elle contient le courrier des testeurs. Si elle se fait : un script la neutralise avant tout usage — il détache les comptes de l'agrégateur (la clé est partagée : sans cela, la préproduction pourrait écrire ou supprimer au nom d'un testeur), vide les abonnements aux notifications, la file de suppression du stockage et les lectures en cours — et dit ce qu'il a fait | Après le script, aucun geste en préproduction n'atteint un testeur ni son compte chez un fournisseur — tenu par un test sur un jeu qui imite une copie | ⬜ **[ouvert]** |
| M50.11 | **Les crons.** Ceux de la plateforme ne tournent qu'en production : en préproduction, le passage du matin et celui de la mi-journée se lancent à la main, avec sa clé | La commande est écrite ; lancée, elle ne touche que la préproduction | ⬜ |
| M50.12 | **Le chemin d'une livraison, écrit.** Local, puis préproduction, puis production : ce qui se vérifie à chaque étape, et le geste qui fait passer de l'une à l'autre. `CLAUDE.md` (« Déploiement »), `PITFALLS.md` #24, la Definition of Done | Un item ne se dit plus livré sans être passé par la préproduction ; les trois documents décrivent ce qui existe | ⬜ |
| M50.13 | **La répétition générale de la refonte** — ⚠️ sans objet si la refonte est en production quand l'épique reprend : l'item devient alors la répétition de la livraison du moment. La branche `refonte` en préproduction : les essais sur téléphone qui attendent (l'installation et les notifications, l'appui long sur un dossier, l'aller-retour chez Google, WhatsApp par code, « Lire deux semaines de plus »), les migrations jouées sur sa base ; puis, si M50.10 se fait, l'analyse et le passage des comptes répétés sur la copie | Le dirigeant a fait ces essais et dit ce qu'il en garde ; la mise en production se décide là | ⬜ |

**Ce qu'elle prépare, hors de son périmètre.** Le jour où un fournisseur de paiement se branche,
ses clés d'essai se posent en préproduction et ses clés réelles en production : c'est le seul
fournisseur, avec le serveur, le DNS et la base, pour lequel deux environnements sont prévus.

**Écarts relevés à l'enregistrement** (2026-12-21) :

- **Ce que la documentation de la plateforme dit, relevé le jour de l'enregistrement** — à
  relire au moment de construire, elle change sans prévenir (`PITFALLS.md`, pièges de
  plateforme) : un environnement nommé a sa branche suivie, son domaine et ses variables ;
  l'application y lit son nom dans `VERCEL_TARGET_ENV` ; les crons déclarés dans `vercel.json`
  ne tournent qu'en production. Elle ne dit pas si le build d'un environnement nommé est celui
  de la production : à constater au premier déploiement (M50.3).
- **Il n'y a plus de branche `staging`** : ni sur le poste, ni sur le dépôt distant. Le projet
  en a eu l'usage à ses débuts — une branche déployée en preview sur sa propre branche de
  base ; il peut en rester une trace chez Vercel ou chez Neon. C'est M50.1 qui le dira : on
  ne construit pas sur ce qu'on suppose.
- **Les deux webhooks ignorent déjà un compte inconnu** — celui de l'agrégateur comme celui de
  Gmail répondent sans rien faire. C'est ce qui rend possible un seul compte par fournisseur ;
  aucun test ne le tient encore comme une règle (M50.7, M50.8).
- **Aucune protection de la plateforme devant la préproduction** — **[proposé]** : elle
  arrêterait aussi les webhooks de Google et de l'agrégateur. L'application garde sa propre
  porte : on n'y entre qu'avec un compte, et une inscription attend qu'un administrateur
  l'ouvre. Avec une copie des données réelles (M50.10), les comptes des testeurs y existeraient
  avec leur mot de passe : à peser dans la même décision.
- **Le stockage et la copie des données réelles restent à trancher** (M50.4, M50.10) : ils ne
  bloquent ni l'environnement, ni sa base, ni les essais sur le jeu de démonstration.

**Ce qui a été discuté depuis l'enregistrement** (2026-12-21) — des orientations du dirigeant,
à reprendre et à confirmer quand l'épique repartira ; rien n'en est construit :

- **La préproduction devient l'univers de travail du dirigeant.** Ses boîtes et son WhatsApp
  quittent la production pour elle : chaque boîte ne vit ainsi que dans un environnement.
  **Aucun jeu de démonstration** (M50.9 tombe). Ce que cela change : **les crons doivent y
  tourner** (M50.11 s'inverse — l'abonnement d'une boîte Gmail se renouvelle par le cron du
  matin, sans lui le courrier cesse d'arriver ; ceux de `vercel.json` ne tournent qu'en
  production), **le stockage y est obligatoire** (M50.4 : de vraies pièces y vivront) et la clé
  d'inférence y couvre un usage réel.
- **Avant de supprimer ses données en production** : la préproduction marche ; son compte y est
  copié et le passage aux activités y est répété s'il reste à faire — c'est le seul compte réel
  qui se copie sans l'accord d'un testeur ; un compte administrateur reste en production, avec
  une boîte d'essai pour témoin de chaque livraison.
- **Les essais de prise en main** : des comptes neufs, par l'inscription. Une adresse
  `nom+suffixe@…` suffit pour s'inscrire, pas pour relier une boîte — pour Google c'est la boîte
  principale, et une boîte n'appartient qu'à un compte de Relvo. Relier demande une vraie
  seconde adresse.
- **Les adresses** : `app.test.relvo.net` pour l'application, `test.relvo.net` pour le site, et
  plus tard `backoffice.test.relvo.net` — le pendant de `app.relvo.net` et de
  `backoffice.relvo.net` (M50.2 : elles remplacent l'adresse proposée).
- **Le backoffice à sa propre adresse** est une autre épique, à enregistrer le moment venu.
  D'abord un hôte de plus du même déployable, comme le site ; une application séparée seulement
  si un besoin le demande. Si la session se partage un jour entre deux hôtes, son témoin ne se
  pose pas sur tout le domaine : il vaudrait aussi pour l'environnement d'essai.
- **Le retrait d'une boîte révoque l'autorisation chez Google** (`server/gmail/fournisseur.ts`),
  et les deux environnements partagent le même client : une boîte connue des deux, retirée de
  l'un, serait très probablement coupée de l'autre. C'est la raison de la règle « une boîte,
  un environnement » (M50.7) ; à vérifier chez Google avant de s'y fier dans un sens ou l'autre.
