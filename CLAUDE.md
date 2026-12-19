# CLAUDE.md

> **Base : `SCAFFOLD.md` génération `2026.08.28` — rétroporté le 2026-09-07.** Relvo précède le
> kit : ce dépôt en est la matière première, pas le produit. La mention « rétroporté » dit que
> l'alignement a été fait après coup, pas qu'il a été généré.

> **Ce fichier est une carte, pas un entrepôt.** Il dit **où sont les choses**, **ce qu'il ne
> faut jamais faire**, et **où on en est**. Il ne recopie rien : ni invariants, ni hiérarchie de
> sources, ni pièges. À lire en premier, à chaque session.

## Projet

Relvo transforme le flux désordonné de messages reçus par un dirigeant — e-mails, messagerie —
en **sujets structurés** (« sujet » dans le code, la conception et pour l'utilisateur — un sujet se range dans un **dossier**), avec tâches, journal de bord et aide à la décision.

**Public** : dirigeants des secteurs **food** et **bâtiment**. Peu familiers des SaaS
bureautiques, à l'aise avec les assistants conversationnels.

**Posture produit** : « **l'UI sert à accéder à l'info, Relvo sert à agir** ». C'est le réflexe
d'arbitrage de tout le produit.

**Propriété des comptes** : dépôt, équipe de déploiement, base, stockage et agrégateur au nom de
l'organisation propriétaire du projet. ⚠️ Ne jamais provisionner une ressource du projet sur un
compte personnel, **même « en attendant »** — c'est exactement ce qui ne se défait plus.

## Documentation

**À lire avant de créer ou de modifier quoi que ce soit.**

| Fichier | Ce qu'il porte |
|---|---|
| [`conception/00-sources.md`](conception/00-sources.md) | **La hiérarchie des sources.** Qui a raison quand deux documents se contredisent. **À lire en premier.** |
| [`conception/01-principes.md`](conception/01-principes.md) | Le *pourquoi* : problème, public, posture — **et le domicile unique des invariants produit** |
| [`conception/02-modele-donnees.md`](conception/02-modele-donnees.md) | Le **persisté** : entités, champs, relations, contraintes |
| [`conception/03-cas-usage.md`](conception/03-cas-usage.md) | Le **vécu** de l'utilisateur. Il raconte, il ne tranche pas |
| [`conception/04-design-domaine.md`](conception/04-design-domaine.md) + [`uml.mermaid`](conception/uml.mermaid) | Le **comportement** : agrégats, cycles de vie, règles métier, **périmètre V1** |
| [`conception/05-ia.md`](conception/05-ia.md) | Ce que Relvo fait, et surtout ce qu'il **ne fait pas** |
| [`conception/design-system/`](conception/design-system/) | Tokens, règles de composition, patterns de disposition |
| [`backlog/product-backlog.md`](backlog/product-backlog.md) | L'**ordre**. La définition de chaque item vit dans `backlog/epics/` |
| [`backlog/definition-of-done.md`](backlog/definition-of-done.md) | Les conditions de clôture d'un item. Non négociables |
| [`backlog/ecarts-et-propositions.md`](backlog/ecarts-et-propositions.md) | **L'historique des décisions** — le seul endroit du dépôt où il est à sa place |
| [`backlog/etudes/`](backlog/etudes/) | Les **études** : un modèle conçu avant d'être construit, avec ses schémas. Elles ne font pas foi — ce qui est livré passe dans `conception/` |

### La règle d'écriture de `conception/` — non négociable

Ces fichiers décrivent **l'état actuel du projet, jamais son histoire**.

- **Une erreur se corrige, elle ne se surcharge pas.** On récrit la phrase juste et on supprime
  l'ancienne — jamais un avertissement daté trois lignes plus bas.
- **Aucun concept mort**, **aucune date**, **aucun chiffre**.
- **Classer par sujet, jamais par provenance.**
- **De l'intention, pas de l'inventaire** : un document de conception porte le *pourquoi* et
  **pointe** vers l'inventaire. Quand un inventaire doit rester écrit, il est tenu par un
  **test**, jamais par la vigilance.

### Où on en est

Voir le **dernier fichier de [`backlog/sprints/`](backlog/sprints/)** — par date de création,
pas par ordre alphabétique. Lire son démarrage à froid en premier.

**Une refonte est en cours de construction** (M35 à M49) : son étude, qui est aussi sa feuille
de route, est [`backlog/etudes/refonte/README.md`](backlog/etudes/refonte/README.md). ⚠️ Tant
qu'elle n'est pas livrée, ce fichier et `conception/` décrivent **l'application d'aujourd'hui** ;
ses planches (`maquettes/`) font foi sur le rendu et ne se buildent pas.

## Architecture

**Déployable unique** : `apps/web`, une application Next.js fullstack — interface, API, auth,
échange avec Relvo, et **webhooks d'ingestion**. E-mail et messagerie arrivent par webhooks
serverless ; il n'y a **aucun processus permanent** à héberger.

**Les frontières, à tenir :**

- `conception/` ne contient **aucun code exécutable** ; `apps/` **aucune documentation produit**.
- **Toute logique métier réutilisable passe par un paquet** : le domaine et l'accès aux données
  d'un côté, le stockage de l'autre. **Jamais de duplication.** Les fournisseurs de courrier
  vivent dans l'application, leur unique consommateur, **derrière une seule frontière** :
  `server/courrier/` déclare le contrat (lire le récent, une pièce jointe, envoyer, l'état,
  supprimer) et choisit l'implémentation d'après `ChannelConfig.provider` ; `server/unipile/`
  (l'agrégateur : WhatsApp, et les boîtes e-mail reliées avant le relais) et `server/gmail/`
  (le relais, M24 — **toute nouvelle boîte e-mail passe par lui**)
  l'implémentent. Tout ce qui suit la réception — `recevoirCourrier`, `rangerCourrier` — est
  le même code pour les deux ; un webhook de fournisseur ne fait que traduire sa matière en
  `CourrierEntrant`.
- **Ignorer, c'est ne plus importer** (M25.9) : une conversation ignorée ne reçoit plus rien —
  ni texte, ni pièce, e-mail ou messagerie, ignorée par le dirigeant ou par Relvo. La règle vit
  dans le domaine (`domain/reception.ts`, `recevoir…`) : **tout ce qui reçoit un message d'un
  fournisseur appelle `recevoir…`, jamais `ingest…`** — tenu par `reception-garde.test.ts`.
- **Un e-mail se range par personne ou par fil** (M30, M31.10) : avec une personne, la
  conversation est son adresse, tous objets confondus, toutes boîtes du compte ; à plusieurs,
  c'est le fil, et le fil décide (`domain/identite-email.ts`, `rangerEmail`). Un message entre
  **sans sujet** : la lecture en cinq questions le range — un **groupe de messagerie** comme
  le reste (M34), à son rythme : à la fin de la salve sur une mention ou quand il porte un sujet
  en cours ou une tâche ouverte, sinon le matin et à la mi-journée (`pipeline/lecture-groupe.ts`) ;
  Relvo y **désigne** les messages qui rejoignent le sujet, et chaque tâche suit son message.
  Plus rien n'entre d'office dans un sujet. Il n'y a qu'un modèle : celui
  d'avant, et le passage de l'un à l'autre, vivent sur la branche `ancien-systeme`.
- **Le nettoyage efface, jamais un geste** (`04 §11`) : ce qu'aucun sujet ne porte expire à
  trente jours, un sujet fermé s'efface trente jours après, une conversation e-mail vidée
  disparaît, un fil de messagerie reste ; une tâche ouverte retient son message, et une tâche
  sans date jamais faite se retire à deux mois (M30.6). Les règles vivent dans `domain/nettoyage.ts` — le
  passage réel et sa simulation lisent **les mêmes filtres** —, le cron du matin les passe
  (`server/nettoyage.ts`), et **un message de plus de trente jours ne s'importe plus**
  (`recevoir…`). ⚠️ **Armé** : `NETTOYAGE_ACTIF` (`lib/nettoyage.ts`) est vrai ; le
  remettre à faux ramène le cron à la simulation et retire ce que l'écran en promet. ⚠️ Un test qui passe par `recevoir…` date ses
  messages **relativement à maintenant** (`PITFALLS.md` #81).
- **Décider avant de télécharger** (M25.3, `04 §11`) : une pièce de **messagerie** n'est
  stockée que si un sujet porte son message (un vocal, toujours) ; sinon c'est une
  **référence** — la ligne existe, le fichier reste chez l'agrégateur — ou une **trace**
  (autocollant, GIF). La règle est pure (`lib/medias.ts`), l'état d'une pièce se lit du domaine
  (`etatDePiece`, `domain/attachments.ts`), et `server/medias.ts` fait les trois gestes :
  recevoir, **compléter à l'ouverture**, compléter ce qu'un sujet prend (après la lecture, après
  un rattachement, et aux deux crons). ⚠️ Toute route de pièce (`/download`, `/apercu`,
  `/contenu`) **complète** une référence : rien ne les appelle sans que le dirigeant ait
  touché la pièce — le fil montre la vignette (`PITFALLS.md` #82). ⚠️ `storage_key` est
  **nullable** : une requête qui compte du poids ou des clés filtre sur ce qui est stocké.
- **Un fichier reçu entre par un seul dépôt** (M25.8, M25.7, `04 §11`) :
  `deposerUnePiece` (`server/depot.ts`) — e-mail comme messagerie. Il **dédoublonne** : un
  contenu que le compte a déjà (même empreinte MD5, même poids — `domain/deduplication.ts`)
  n'est pas posé une seconde fois, la pièce **partage** la clé de l'autre. ⚠️ Une clé d'objet
  n'appartient donc plus à une seule pièce : **jamais** de `storage.delete` sur la clé d'une
  pièce — on supprime la LIGNE, la file épargne ce qui est encore tenu (`PITFALLS.md` #83). Ce
  qui s'est croisé à l'entrée est rapproché par le cron du matin (`dedoublonnerLeCompte`,
  d'après les empreintes en base) — **aucun geste au backoffice**. Le **quota** d'un
  compte (`STOCKAGE_QUOTA_COMPTE_GO`, `espaceDuCompte`) : au quota, rien ne se stocke plus de
  lui-même ; ce qu'on ouvre, oui.
- **Aucun accès direct au stockage** : tout passe par le paquet dédié, jamais par un client
  instancié à la main — c'est ce qui garde le fournisseur remplaçable et ce qui évite de recréer
  un client sans les deux réglages obligatoires (`PITFALLS.md` #8). **Une pièce s'ouvre dans
  Relvo** (recette R18) : `AttachmentViewer` choisit le geste au type, et ce que l'application
  lit elle-même — l'aperçu d'un classeur, les octets d'un fichier à partager — passe par
  `server/pieces.ts` (routes `/apercu` et `/contenu`), jamais par une lecture du stockage
  depuis le navigateur, que le bucket refuse (`PITFALLS.md` #77). Le lecteur de classeurs vit
  dans `@relvo/storage/classeur`, **serveur seulement**.
- **Deux layouts racine, par groupes de routes** : `app/(shell)/` porte la coquille de
  l'application (PWA, verrous de viewport, garde anti-rebond, session) ; `app/(public)/` porte ce
  qui se lit **hors** de l'application (le **site** `relvo.net` et ses pages légales) et n'hérite d'aucune de ces contraintes.
  Il n'y a **pas** de layout à la racine de `app/` — une page publique se crée dans `(public)`,
  jamais ailleurs (`PITFALLS.md` #48).
- **La zone d'administration `/admin` vit dans `(shell)`, hors du groupe `(app)`** : pas de dock,
  pas de menu. Gardée **deux fois** — par le proxy (rôle lu dans le jeton ; le callback `session`
  vit donc dans `auth.config.ts`, `PITFALLS.md` #64) et par `requireAdmin()` (rôle relu en base).
  Le rôle se donne **par script** (`admin:role`), jamais par la base. Le backoffice **lit les mêmes
  fonctions que le produit** et n'a aucun compteur à lui. ⚠️ **Un bouton du backoffice est un
  choix à faire**, jamais une tâche technique : ce qui ne se décide pas est un script s'il
  passe une fois, un cron s'il revient.
- **Un test qui touche la base vit dans les tests d'intégration**, jamais ailleurs. Les tests
  unitaires sont colocalisés. La ligne de partage n'est pas la taille du test mais **sa
  dépendance**.

**Dérogations d'arborescence accordées :**

| Dérogation | Date | Motif |
|---|---|---|
| `packages/` conservé après la disparition du second déployable | 2026-09-07 | La couche domaine et ses tests d'intégration y sont installés ; les déplacer coûterait plus que la frontière ne rapporte. À revoir si un second déployable réapparaît. |

## Arborescence

```
relvo/
├── PITFALLS.md               # le registre — RESTE, n'est jamais recopié
├── CLAUDE.md · README.md
├── conception/               # tout le matériau amont — aucun code
│   ├── 00-sources.md · 01-principes.md · 02-modele-donnees.md
│   ├── 03-cas-usage.md · 04-design-domaine.md · 05-ia.md · uml.mermaid
│   ├── design-system/ · sources/
├── backlog/                  # product-backlog · epics/ · definition-of-done
│   └── ecarts-et-propositions.md · sprints/ · etudes/
├── apps/web/                 # SEUL déployable
│   └── src/{app,components,hooks,lib,server,types}
│       └── app/{(shell),(public)}  # deux layouts racine — voir Architecture
└── packages/{db,storage}
```

### Routes → écrans

> ⚠️ **Cette table décrit la cible** tranchée le 2026-09-20 (`ecarts`, « La disposition
> générale »), livrée par l'épique **M18**. **En place** : le dock, la page Paramètres, le header, l'accueil
> des tâches (M38.5) et son calendrier (M38.6), les Dossiers, l'Assistant (M44.3), les redirections, le badge du bouton
> Relvo et la `RelvoQuestion` élargie (M10), la notification push — un abonnement par appareil
> sur la page Assistant, le brief du matin, les questions nées hors écran et chaque sujet né de la lecture à
> réception (M12.7, M12.9, M12.10). ⚠️ Le **Bilan** est retiré tant qu'il n'est pas relié au
> journal : un écran n'affiche pas de chiffre de démonstration.

| Route | Écran | Nav |
|---|---|---|
| `/` | **Accueil** — la page des **tâches** (M38.5) : la date, « Bonjour Prénom », puis trois cases chiffrées qui ouvrent chacune sa liste, une seule à la fois — Aujourd'hui (**le calendrier n'existe qu'ici**, M38.6 : une semaine à faire glisser, ou un mois dont l'adresse garde le mois regardé — `?m=AAAA-MM` —, et dessous les tâches du jour choisi ; quand la page défile, la semaine reste collée et le mois se replie en semaine, sa poignée le rouvre — `home/calendrier-du-jour.tsx`) · À faire (sans date) · En retard ; « Ajouter une tâche » en première ligne ; chaque case compte ce que sa liste montre (`lib/accueil.ts`) ; rien d'autre ne s'y montre — une lecture qui tourne non plus, c'est le disque du dock qui respire ; **tant que rien n'est relié et que rien n'est à faire** (M38.11, M46.11, `premiereOuverture`), les cases restent, à zéro, et la carte « Reliez votre première boîte » tient la place des listes : elle lance les parcours de la boîte e-mail et de WhatsApp (`home/premiere-boite.tsx`) | onglet |
| `/fil` | **Sujets** — **une seule vue, la liste** (M39.1) : on y travaille, on n'y construit rien. Le titre, les **pastilles d'activité** — « Toutes », puis une par activité : la liste et les compteurs suivent celle qu'on choisit ; masquées avec une seule activité (M39.2) —, puis **trois cases chiffrées** qui ouvrent chacune sa liste, une seule à la fois — En cours · Terminés · Corbeille (M39.3, `lib/sujets.ts`), réduites en pastilles collées quand la page défile ; sous les cases, **la recherche « Contact, sujet ou dossier » et les filtres** (M39.5 : contact, dossier — seulement dans une activité —, état ; un filtre posé se retire d'un toucher ; les compteurs ne suivent que l'activité) ; l'adresse garde ce qu'on regarde (`?activite=`, `?statut=`, `?dossier=`, `?contact=`, `?etat=`, `?q=`) ; « Ajouter un sujet » en première ligne de ce qui est en cours : il ouvre la feuille **« Nouveau sujet »** (M39.9, `feed/nouveau-sujet.tsx`, règles dans `lib/sujet-nouveau.ts`) — l'intitulé, puis des puces : son activité, un dossier de cette activité, un interlocuteur, l'urgence ; **un sujet est une ligne en verre** (M39.4, `shared/subject-row.tsx`, règles dans `lib/sujet-ligne.ts`) : la tranche à la couleur de son activité avec l'icône de son dossier, son contact et sa boîte, ses états à droite, la barre de ses tâches et depuis quand — la même ligne partout où un sujet se liste ; un sujet se termine ou part à la corbeille d'un **balayage** (M39.6) — le bandeau annule, et une feuille confirme seulement s'il reste des tâches, en disant combien ; terminé ou à la corbeille, il se remet en cours du même geste, ou se supprime pour de bon, toujours confirmé (M39.7) ; **la corbeille dit son délai** (M39.8) — en tête de sa liste, sur chaque ligne, dans le bandeau du geste —, des phrases qui descendent de la borne du nettoyage (`lib/nettoyage.ts`, tenu par `corbeille.test.ts`) ; une liste vide dit son état et le geste qui la remplit, sous le pictogramme de sa case (M39.10, `listeVide`) ; **tous** les sujets sont chargés | onglet |
| `/conversations` · `/conversations/[id]` | **Conversations** — **seule surface d'affichage et de réponse** d'un fil. **Une seule liste** (M41.1) : toutes les conversations sauf les ignorées, sous un titre sans ciel et une ligne qui les compte ; la recherche et le bouton des filtres restent en haut quand la page défile ; « Afficher », dans la feuille des filtres, restreint à ce qui est **à traiter** (une tâche ouverte tient à la conversation) ou montre les **ignorées** — les seuls endroits où elles se voient ; **la recherche « Contact, sujet ou dossier »** (M41.3) propose ce qu'elle reconnaît — la même carte que sur la page Sujets, `shared/suggestions-de-recherche.tsx` — et un choix devient un filtre (`?q=`, `?contact=`, `?nourrit=`, `?dossier=`) ; c'est la base qui cherche, sans casse ni accent (`matiereDeRecherche`, `domain/conversations.ts`) ; **des filtres** (M41.4, `conversations/filtres-de-conversations.tsx`, règles dans `lib/conversations.ts`) croisent ce qu'on affiche, la boîte par où elle est arrivée (M41.5 : une adresse reliée, ou la messagerie), la nature et la présence d'un sujet en cours — une feuille « Filtrer », ce qui est posé en pastilles (`?filtre=a-traiter|ignorees`, `?boite=`, `?nature=`, `?sujet=`) ; **une conversation est une ligne en verre** (M41.2, `conversations/ligne-de-conversation.tsx`, règles dans `lib/conversation-row.ts`) : à qui l'on parle, par quelle boîte, le dernier message, puis la tâche qui attend et les sujets qu'elle nourrit, en puces à la couleur de leur activité ; elle **s'ignore d'un balayage** (M41.6) — une feuille ne confirme que si un sujet s'en nourrit, en le nommant (`coutDIgnorer`), et le bandeau annule —, se **classe** de l'autre, et, parmi les ignorées, se **réactive** ; une liste vide dit son état (M41.7, `listeVide`) — rien à traiter, aucune ne correspond, et sans boîte reliée elle mène à en relier une. **La page d'une conversation** (M32, redessinée par M42) : **son en-tête, sans ciel** (M42.1, `conversations/page-entete.tsx`, règles dans `lib/conversation-page.ts`) dit à qui l'on parle, par quelle boîte c'est arrivé (« Reçu sur contact@ »), la nature posée par Relvo et un mot de Relvo — le rang n'y est plus ; défilée, la page en garde une bande collée avec les onglets (`layout/fiche-defilante.tsx`, le même écran que la fiche d'un sujet) ; puis **trois onglets soulignés, à parts égales** (M42.2, `ongletsDeConversation`) — Fil · Tâches (toutes, faites comprises ; l'onglet dit combien le sont et peut les masquer) · **Sujets, où l'on range** (M42.7 : « Ajouter à un sujet » fait cocher les messages dans le fil ; un sujet y est la ligne de toutes les pages, et se délie d'un balayage — le bandeau annule ; c'est le geste de la fiche d'un sujet, écrit une fois, `hooks/use-deliaison.ts`, `domain/affectation.ts`) ; dans le fil, une étiquette nomme le sujet et un trait à sa couleur longe ses messages ; **une tâche y est un seul bloc, toujours violet** (M42.3, `conversations/tache-du-fil.tsx`) — sa case, son intitulé, sa date en un mot, ses décisions à prendre en pilules (le seul endroit où elles se montrent), « Rédiger la réponse », éteint tant qu'une décision manque ; un e-mail est une carte en verre qui dit son objet, se replie en une ligne et se déplie ; un message de messagerie est une bulle — en verre ce qu'on reçoit, en violet plein ce qu'on a écrit, et dans un groupe elle nomme qui parle (M42.6) ; **la zone de réponse** (M42.4, `conversations/zone-de-reponse.tsx`) est collée en bas du fil — c'est là, jamais dans le fil, qu'arrive la **réponse préparée** par Relvo, cernée de violet, et elle ne part jamais seule ; pour un e-mail elle dit toujours **« De … · À … »** (M42.5, `conversations/de-a.tsx`) : la ligne ouvre la feuille où l'on choisit la boîte qui écrit, à qui, et l'objet (un objet en cours, ou un nouveau) ; dans un fil à plusieurs, un segment « Répondre à tous · À X seulement » ; elle est absente des onglets Tâches et Sujets, et d'une conversation ignorée, qui le dit en tête de son fil (M42.8, `conversations/carte-ignoree.tsx`) — par qui, pourquoi, et « Réactiver » ; **son menu** (M42.9, `conversations/page-menu.tsx`, `gestesDuMenu`) — le bouton aux trois points, la feuille de la fiche d'un sujet (`shared/feuille-de-menu.tsx`) : Voir la fiche du contact (ou l'enregistrer, ou les participants d'un groupe) · Ajouter à un sujet · Ignorer la conversation — le geste de la liste, écrit une fois (`hooks/use-sourdine.ts`) | onglet |
| `/relvo` · `/relvo/historique` · `/relvo/instructions` | **Échange avec Relvo**, plein écran — **les instructions qui valent partout** s'y écrivent, à côté de l'historique (M28, M43.7 : `/relvo/instructions` — elles n'ont ni dossier ni activité, `listerInstructionsPartout` dans le domaine lit aussi celles de « Général » tant qu'un compte a son arbre ; une phrase par instruction, qu'on modifie, désactive ou supprime dans une feuille — `shared/instructions.tsx`, règles dans `lib/instructions.ts`) ; **un portail unique, sans onglets** (M43.1, `relvo-chat/relvo-chat-shell.tsx`, règles dans `lib/relvo-portail.ts`) : un en-tête sans ciel — fermer, l'historique, les instructions — ; en tête de l'échange vide, **« Relvo vous demande »**, une ligne par échange de Relvo qui attend et une ligne vivante pour ce qu'il fait (`relvo-chat/relvo-demande.tsx`), jamais une question dépliée — dès qu'on lui parle, elles se replient en une seule sous l'en-tête, hors du fil ; puis « Que puis-je faire pour vous ? », des phrases à toucher et les derniers échanges ; le dirigeant y parle en bulle violette, Relvo à nu ; **ce que Relvo a fait** (M43.5, `relvo-chat/relvo-fil.tsx`, règles dans `lib/echange-fil.ts`) est un bloc violet cerné — la coche, la phrase du geste (`gesteDeLaSortie`, la même qu'en tête d'un échange relu), « Voir » et « Annuler » en pilules, « Annuler » seulement tant qu'il sert —, ce qu'il fait une ligne sous un anneau, ses recherches une ligne qui les compte, et un message qu'il désigne une carte de verre (`relvo-chat/message-retrouve.tsx`) ; la saisie (`relvo-chat/saisie-relvo.tsx`) : le disque est le micro tant que le champ est vide ; **l'historique est tenu côté serveur** (M43.3, `domain/echanges.ts`, `server/echanges.ts`) : chaque tour s'enregistre, avec ce qui en est sorti (`lib/echange-resultats.ts`) ; un échange se retrouve d'un appareil à l'autre, reste tant que le compte existe, et ne garde pas la copie de ce que le nettoyage a effacé (`lib/echange-epuration.ts`) ; **l'historique** (M43.4, `/relvo/historique`) fond les échanges du dirigeant et ceux de Relvo une fois terminés (`echangesTerminesDeRelvo` dans le domaine, `historiqueDeRelvo`, `historiqueFondu`), « Nouvel échange » en première ligne ; **relu** (`?reprendre=<id>`, ou l'adresse d'un échange de Relvo terminé), un échange est un écran poussé qui montre d'abord « Ce qui en est sorti » (`relvo-chat/ce-qui-en-est-sorti.tsx`), puis son fil ; **la prise en main** n'a plus de script (M46.4, M46.5) : l'activité, son métier et ses dossiers se construisent dans le parcours « Créer une activité », la boîte se confie dans « Relier une boîte e-mail » ; l'échange garde la carte vivante de la lecture du courrier et les sujets du moment ; **dictée** par le disque du composer (M22) — maintenir pour parler, relâcher envoie la transcription — et par le **disque du dock** (M22.8) : maintenir, relâcher ouvre un nouvel échange sur la dictée envoyée ; pendant le maintien **toute la page écoute** (M43.8, `shared/voile-ecoute.tsx`, mots dans `lib/dictee-regles.ts` : un violet profond par-dessus tout, le micro dans un disque blanc, « Je vous écoute » — le même écran depuis la saisie et depuis le dock) et le téléphone vibre (`lib/haptique.ts`, au mieux de l'appareil) | **bouton central du dock** |
| `/relvo/echanges/[cle]` | **Un échange de Relvo** (05 §11.12) — une chose qu'il a à dire, à part, nommée par son origine : `prise-en-main` (le script), `lecture:<id>` (carte vivante, sujets du moment — et, la lecture finie, **l'annonce** de ce qu'il y a à faire : M46.6, `relvo-chat/fin-de-lecture.tsx`, règles dans `lib/fin-de-lecture.ts`, bilan lu du domaine — `bilanDeLecture`, `domain/lecture-finie.ts` ; l'annonce est une `RelvoQuestion` sans réponse à donner, posée à la clôture seulement s'il y a des tâches (`poserFinDeLecture`), et **l'afficher la clôt** — un effet de l'écran, jamais le rendu du serveur ; sans rien à faire, l'écran propose « Lire deux semaines de plus » et « Relier une autre boîte »), `sujet:<id>` (question née de l'ouverture du sujet, puce du sujet), `dossiers` (proposés par le courrier), `boite:<canal>` (migration), `ignorees` (le relevé hebdomadaire de ce que Relvo a ignoré, M25.11), `question:<id>` ; **nommé en tête, avec où il en est** (M43.2, `relvo-chat/echange-relvo.tsx`, règles dans `lib/echange-relvo.ts`) — « Question 2 sur 2 », « En cours », « Terminé » ; le fil des réponses passées, la question en cours en formulaire dans son bloc violet (`relvo-chat/question-de-relvo.tsx` : des réponses en lignes, ou des cases et un bouton qui dit ce qu'il crée), ce que Relvo en a fait, puis son terme — « C'était ma dernière question », et la page d'où l'on vient ; une lecture y est une carte vivante (`relvo-chat/lecture-vivante.tsx`) ; la saisie est toujours là : une réponse libre tant qu'une question l'attend, sinon un échange à soi qui s'ouvre. Regroupement pur dans `domain/echanges-relvo.ts`, matière assemblée par `server/echanges-relvo.ts` ; la notification et l'accueil y mènent | hors-nav |
| `/parcours` · `/parcours/[cle]` | **Les parcours** — la page **Parcours**, poussée depuis Paramètres, avec le dock (M46.2, `(app)/parcours`, `parcours/liste.tsx`, règles dans `lib/parcours-liste.ts`, matière dans `server/parcours.ts`) : où l'on en est, puis une ligne par parcours — à faire, elle l'ouvre ; fait, elle le dit avec ce qu'il a laissé et un bouton le rejoue (« Rejouer », « Une autre ») ; **un parcours est fait quand il a été joué ou quand le compte a déjà ce qu'il sert à faire** (`dejaFaitsDuCompte`, la seule règle qui le dise) ; la même liste donne la ligne de Paramètres, **la ligne du prochain parcours chez Relvo** (`prochainParcours`, sous « Relvo vous demande », hors pastille) et **la carte que Relvo pose dans un échange** quand on lui demande comment faire (outil `propose_parcours`, `relvo-chat/parcours-propose.tsx`). **Un parcours** (M46, `05` §11.11) — ce par quoi Relvo explique, demande et annonce : plein écran, sans dock, une idée par écran, une action en bas (`parcours/ecran.tsx`, règles dans `lib/parcours.ts`) ; la croix quitte, la flèche recule, la barre dit où l'on en est, le dernier écran propose le suivant ; **son état vit sur le compte** (`AccountParcours`, `domain/parcours.ts` : proposé, où l'on s'est arrêté, fait) — un parcours quitté reprend où il en était (`hooks/use-parcours.ts`) ; Relvo n'en ouvre un de lui-même qu'une fois (`parcoursAOuvrir`, la garde de `(app)/layout`) ; **« Découvrir Relvo »** (M46.3, `parcours/decouvrir.tsx`, mots dans `lib/parcours-decouvrir.ts`) s'ouvre à la première connexion : six écrans dessinés à main levée (`parcours/dessins/`, tracés repris des planches) ; **« Créer une activité »** (M46.4, `parcours/creer-une-activite.tsx`, écrans dans `parcours/activite-ecrans.tsx`, règles dans `lib/parcours-activite.ts`) : son nom, sa couleur montrée sur une tâche et un sujet, son métier, sa messagerie — **notée, pas reliée** (`NotedInbox`, `domain/messageries-notees.ts` : ce qui est déjà relié la sert aussitôt, le reste la servira dès qu'il sera relié — `honorerLesNotes`, appelé aux deux retours de connexion) —, ses dossiers, ceux de son métier (`domain/metiers.ts`), retouchables ; l'activité se crée d'un geste, en entier, en entrant sur le dernier écran (`fonderLActivite`, `domain/activity-creation.ts`), et celui-ci n'a plus de retour — une adresse notée y propose la suite, « Relier <adresse> » ; **« Relier une boîte e-mail »** (M46.5, `parcours/relier-une-boite.tsx`, écrans dans `parcours/boite-ecrans.tsx` et `parcours/boite-lecture.tsx`, règles dans `lib/parcours-boite.ts`) : ce que Relvo fera, puis les quatre écrans de Google en vraies captures (`public/parcours/`), le geste désigné sur chacune, et le dernier part chez Google (`partirChezGoogleAction` — **le compte garde avant de partir** la boîte préparée, l'activité et la page de retour ; le relais ramène au parcours, retour `"parcours"` de `server/courrier/retour.ts`) ; sans les deux autorisations, l'écran d'où l'on est parti dit « Il manque une case. » et se réessaie (`echecDeLaBoite`) ; reliée, la boîte demande **les activités qu'elle sert** (`servirLesActivitesAction`, le geste de la feuille d'une boîte), puis Relvo lit — la carte vivante de l'échange et ses premières tâches (`server/parcours-boite.ts`) ; où l'on reprend se décide en un endroit (`repriseDeLaBoite`) ; ⚠️ une boîte se prépare et part chez Google par une seule fonction, `relierUneBoiteGmail` (`server/gmail/relier.ts`) — un module ordinaire, parce qu'un fichier d'actions n'exporte que des actions ; **« Relier WhatsApp »** (M46.7, `parcours/relier-whatsapp.tsx`, écrans dans `parcours/whatsapp-ecrans.tsx`, règles dans `lib/parcours-whatsapp.ts`) : **par un code à saisir, jamais un QR code** — ce qui va se passer, puis où le code se saisit dans WhatsApp, et le second écran part sur **la page de l'agrégateur réglée sur le code seul** (`partirPourWhatsAppAction`, `relierWhatsApp` dans `server/unipile/relier.ts`, `METHODES_WHATSAPP_RETIREES` dans `server/unipile/client.ts` ; retour `"parcours-whatsapp"`) ; le numéro et le code ne passent pas par Relvo ; WhatsApp sert l'activité d'où on le relie, sinon toutes ; relié, il sort de la chaîne ; **« Installer Relvo »** (M46.8, `parcours/installer-relvo.tsx`, dessins dans `parcours/installer-ecrans.tsx`, règles dans `lib/parcours-installer.ts`) : sur iPhone, les trois gestes de Safari, un par écran ; ailleurs un écran, et le téléphone installe d'un geste — l'offre du navigateur s'écoute dès la coquille (`layout/ecoute-installation.tsx`, `lib/installation.ts`, qui dit aussi si Relvo est installé) ; **les notifications se demandent sur son dernier écran, et nulle part ailleurs** (`parcours/installer-prevenir.tsx`, la mécanique de l'Assistant — `lib/push-appareil.ts`) ; sur iPhone il **se finit dans l'application installée**, qui le rouvre d'elle-même une fois (`parcours/reprise-installee.tsx`, `aFinirDansLApplication`, la trace dans ce que le parcours garde sur le compte) — dans Safari, le dernier écran dit d'ouvrir Relvo depuis son icône et ne termine rien ; **« Ce qui change »** (M46.9, M37.7, `parcours/ce-qui-change.tsx`, écrans dans `parcours/change-ecrans.tsx`, règles dans `lib/parcours-change.ts`) : la mise à jour qui suit **le passage d'un compte aux activités** — elle s'ouvre une fois, à sa première connexion d'après (`AU_PASSAGE`, `concerne`, `passageDuCompte` dans le domaine — `compteAuxParcours`, `server/parcours.ts`), et un compte né avec les activités ne la voit pas ; huit écrans : ce qui a changé, le principe qui reste, l'activité, puis **ses activités à lui** (`arbreDesActivites`) et chaque **boîte partagée, qui se vérifie** sur un écran à elle (`servirLesActivitesAction` ; les boîtes vues se gardent sur le compte), le Bilan, les repères qui ont bougé — le seul endroit où un mot d'avant se lit, tenu par `vocabulaire.test.ts` —, les corrections livrées ; ⚠️ les secteurs d'un compte se lisent du métier de ses activités (`secteursDuCompte`) : plus rien ne les déclare ; ⚠️ écrire un parcours = une entrée dans `PARCOURS`, ses écrans, une ligne dans `parcours/[cle]/ecrans.tsx` — le moteur ne se touche pas | hors-nav |
| `/memoire/[id]` · `/memoire/nouveau` | **La fiche d'un dossier** (« dossier », « sujet », « connaissance » pour l'utilisateur, `Folder` dans le code) — il n'y a pas de page de liste des dossiers, ni de vue qui les montre tous (M39.1). Un dossier s'ouvre sur sa **description** (Relvo s'en sert pour ranger ; invite en pointillé si elle manque) puis **quatre onglets à icône** Dossiers (son arbre en une carte : le **triangle à gauche** replie une branche, état retenu sur l'appareil, **la ligne entre** ; créer dedans) · Sujets (les siens et ceux de ses fils, s'ouvre là) · Instructions · Connaissances (déposer un PDF, une image, un texte : il part du navigateur vers le stockage, s'inscrit **à lire** ; la lecture par Relvo est M11), **un ajout en première ligne de chacun** ; le crayon renomme, **range dans** un autre père (la feuille « Ranger dans… », le même arbre) et supprime (le contenu remonte chez le père). **Ranger un sujet** : glisser sa ligne à droite dans un dossier, ou taper son dossier dans le ciel de sa fiche — la même feuille, un toast annule. La couleur d'une ligne, d'une tâche, du Calendrier est celle du **premier niveau** ; Relvo range et parle en **chemins** (« Clients › Franchises ») et l'échange liste, crée, déplace un dossier et range un sujet à la demande | hors-nav |
| `/parametres` | **Paramètres** (M35.5) — la cinquième place du dock, à la place du menu latéral : le compte en tête, qui ouvre le Profil ; une ligne par page — Activités, Contacts, Parcours, Assistant, et **Backoffice en dernier pour les administrateurs** (`lib/parametres.ts`, la ligne est `parametres/ligne.tsx`) ; **sous son nom, une ligne compte ce que sa page tient** (M44.1 : sous Activités, les activités et leurs messageries — « 3 activités · 6 boîtes e-mail · WhatsApp » —, sous Contacts, les contacts et les groupes — `chiffresDeParametres` dans le domaine, aucun chiffre qui n'en sorte ; sous Parcours, ce qui reste à faire, en pastille violette, ou « Tous faits » — M46.2) et **dit quand elle demande l'attention** : une boîte à reconnecter passe devant sur la ligne Activités, en ambre ; « Se déconnecter » en pied. Chaque page qu'elle ouvre est un écran poussé : sa flèche y ramène | onglet |
| `/activites` · `/activites/[id]` | **Activités** — l'espace de construction (M45) : Sujets est l'endroit où l'on travaille, ici on construit et on relie. **L'arborescence activités › dossiers** (M45.1, `activites/arbre.tsx`, règles dans `lib/construction.ts`, lue d'une lecture du domaine — `arbreDesActivites`) : « Ajouter une activité » en première ligne, qui lance le parcours « Créer une activité » et y ramène (M45.9 — il n'y a pas de feuille pour cela) ; une bande par activité, teintée à sa couleur, qui dit ses messageries et ses dossiers (« 4 boîtes · WhatsApp · 3 dossiers ») et ouvre sa fiche ; son chevron replie ses dossiers, l'appareil le retient ; **sans boîte ni WhatsApp, elle porte « À relier »** (M45.2, `sansMessagerie`) et sa fiche le dit dans une carte ambre, avec le geste — rien n'est bloqué ; **une de ses messageries à reconnecter, elle porte « À reconnecter »** (`etiquetteDeLActivite` ; la règle est celle de l'alerte de Paramètres, `messagerieAReconnecter` dans le domaine) ; dessous, ses dossiers en lignes de verre — la tranche à la couleur de l'activité, l'icône du dossier, ses sujets en cours ; **toucher un dossier ouvre la page Sujets filtrée sur lui** ; sans cases chiffrées ni recherche ; **on y construit** (M45.7, `activites/dossiers.tsx`) : « Ajouter un dossier » ouvre la feuille « Nouveau dossier » — son nom, son activité, son icône, pas de couleur —, et dès qu'il y a plusieurs activités un dossier **se glisse de l'une à l'autre** (les capteurs de l'accueil, `home/glisser`) ou passe par sa poignée et la feuille « Changer d'activité » ; ses sujets le suivent, le bandeau annule (`useDeplacement`). **La fiche d'une activité** (M45.3, `activites/fiche.tsx`, lue d'une lecture du domaine — `ouvrirLActivite`) : un carré à sa couleur, son nom, son métier, puis **trois onglets soulignés** avec leur compte (`ongletsDeLActivite`, `?onglet=`) — **Messageries** (`activites/messageries.tsx` : une ligne par boîte e-mail qui la sert — « sert aussi à… » quand elle est partagée, sinon son dernier message —, WhatsApp, montré sur chaque fiche, et « Relier une boîte e-mail », qui **lance le parcours** du même nom (M46.5, `relierUneBoiteDepuis`) : il sait de quelle activité on part, la coche au retour de Google, et sa croix ramène à la fiche ; l'état d'une boîte est celui que son fournisseur dit — `server/boites.ts`, `PITFALLS.md` #53 ; c'est la fiche qui, après la réponse, reprend une lecture du courrier en panne et demande celle qui manque (`veillerSurLesLectures`), et qui se rafraîchit au retour du fournisseur puis tant que Relvo lit une de ses boîtes ; **une boîte s'ouvre en feuille** (M45.4, `activites/feuille-de-boite.tsx`) : son état, « Elle sert à » et « Modifier » — un interrupteur par activité, le jeu part en entier (`servirLesActivitesAction`) et ce qui est déjà rangé ne bouge pas —, « Retirer cette boîte », qui efface et se confirme ; **une boîte à reconnecter** (M45.5, `aReconnecter`) le dit dans la liste — « À reconnecter · plus rien depuis hier » — et sa feuille la rouvre chez son fournisseur, « Reconnecter avec Google » pour le relais (`reconnecterUneBoiteAction`, le retour ramène à la fiche) ; **WhatsApp porte un interrupteur par activité** (M45.6, `activites/feuille-whatsapp.tsx`) — sur sa ligne celui de l'activité qu'on regarde, dans sa feuille tous ; il agit tout de suite (`brancherWhatsAppAction`), et « Relier WhatsApp » tient sa place tant qu'il n'est pas relié, et lance son parcours — M46.7, `relierWhatsAppDepuis`) · **Dossiers** (`activites/dossiers-de-fiche.tsx` : la ligne de l'arbre, « Ajouter un dossier » à la suite ; maintenue, une ligne ouvre « Changer d'activité » — `hooks/use-appui-long.ts`) · **Instructions** (`shared/instructions.tsx`, celles de l'activité ; celles qui valent partout sont chez Relvo) ; l'ajout de chaque onglet suit sa liste ; **son menu** (M45.8, `activites/menu-d-activite.tsx`, `gestesDeLActivite`) — le bouton aux trois points : Renommer · Supprimer l'activité, qui **n'efface rien** : la feuille dit ce qu'elle porte et demande quelle activité le reçoit (`suppressionDeLActivite`, `deleteActivity` dans le domaine) ; la dernière activité d'un compte ne se supprime pas | Paramètres |
| `/contacts` · `/contacts/[id]` · `/contacts/[id]/modifier` | **Contacts** — **l'annuaire** (M44.5, `contacts/annuaire.tsx`, règles dans `lib/contacts.ts`, lu d'une lecture du domaine — `listerAnnuaire`) : la recherche « Nom ou entreprise », deux onglets soulignés Contacts · Groupes avec leur compte, « Ajouter un contact » en première ligne — il ouvre la feuille **« Nouveau contact »** (M44.8, `contacts/nouveau-contact.tsx` : prénom et nom, entreprise, activité, une adresse, un numéro ; la même feuille enregistre un inconnu depuis une conversation, ce qu'on sait de lui déjà écrit) —, puis une carte en verre par lettre ; une ligne dit le nom, l'entreprise et le rôle, « À compléter » tant qu'une fiche créée par Relvo n'est pas vérifiée, et un point à la couleur de chaque activité que le contact sert ; dès qu'on cherche, il reste ce qui est trouvé, compté, le passage marqué dans le nom ; **l'onglet Groupes** (M44.6, `contacts/contacts-groups.tsx`, `listerGroupes`) liste les groupes de la messagerie, la même ligne : un groupe **s'ouvre sur sa conversation** (`?tab=groupes` y ramène), dit quand il a parlé pour la dernière fois, porte un point par activité dont il nourrit un sujet, et « Ignoré » à leur place quand il l'est ; **la fiche d'un contact** (M44.7, `contacts/fiche-contact.tsx`, règles dans `lib/contact-fiche.ts`, lue d'une lecture du domaine — `ficheDuContact`) **mène à ce qu'on a échangé, elle ne le montre pas** : sans ciel, la flèche et le crayon, qui c'est — rôle, activités, « À compléter » en puces —, ce que Relvo en sait, puis **sa conversation** (une ligne qui l'ouvre, par quelle boîte), **ses coordonnées** (celle d'où il écrit le dit), **ses sujets en cours** (la ligne de toutes les pages) et **la note du dirigeant** (`contacts/fiche-note.tsx`) ; aucun message ne s'y lit, on n'y répond pas, et de la conversation comme d'un sujet la flèche y ramène ; le crayon pousse **« Modifier le contact »** (M44.8, `contacts/modifier-le-contact.tsx`, champs dans `contacts/contact-champs.tsx`, règles dans `lib/contact-saisie.ts`) : ses champs nommés, son rôle et ses activités en puces, plusieurs adresses et numéros, « Enregistrer » — une fiche créée par Relvo en sort vérifiée —, et dessous, en rouge, « Supprimer le contact », le seul endroit où il se supprime, toujours confirmé ; le rôle et les activités ne partent que si le dirigeant y a touché, et sa correction l'emporte ensuite sur Relvo | Paramètres |
| `/profil` · `/profil/mot-de-passe` | **Profil** (M44.4) — s'ouvre par le compte, en tête de Paramètres : prénom, nom, e-mail, des champs nommés (`shared/champ.tsx`) ; la ligne « Mot de passe » pousse l'écran où on le change — l'actuel avec « Oublié ? », le nouveau ; un compte entré par Google en définit un | Paramètres |
| `/assistant` | **Assistant** (M44.3) — trois cartes en verre, un réglage chacune (`parametres/carte.tsx`, mots dans `lib/assistant.ts`) : l'assistant (coupé, les messages arrivent quand même) ; les notifications de ce téléphone, un abonnement par appareil — quand le téléphone ne peut pas s'abonner, la carte dit pourquoi et quoi faire, et sur un iPhone sans l'application elle mène au parcours « Installer Relvo » (M46.8, `parcours/lien-de-parcours.tsx`) ; l'**espace**, la part du quota de stockage (M25.7), en %, jamais en octets ni en euros | Paramètres |
| `/sujets/[id]` · `/sujets/nouveau` | Fiche d'un sujet (`/sujets/nouveau` ne sert plus qu'à « Ajouter un sujet ici », depuis la fiche d'un dossier : la page Sujets ouvre une feuille, M39.9) — **son en-tête, sans ciel** (M40.1, `subject/fiche-entete.tsx`, règles dans `lib/sujet-fiche.ts`) : où il est rangé — un appui le change : la feuille « Ranger dans… » (M40.7, `subject/ranger-le-sujet.tsx`) ne montre que les dossiers de **son** activité, et « Passer dans une autre activité » y mène à ceux d'une autre —, son intitulé, ses interlocuteurs et leurs boîtes, « Urgent » qui s'enfonce, ses états, depuis quand ; **terminé ou à la corbeille, elle le dit en tête** et permet de le remettre en cours (M40.5, `subject/fiche-fin.tsx`) — c'est là qu'elle porte les jours qu'il reste avant l'effacement ; **un seul texte** (M40.2, `subject/fiche-texte.tsx`, règle `texteDuSujet` dans le domaine) — celui de Relvo, ou celui que l'utilisateur écrit à la place ; la lecture n'écrit que `summary` et ne touche jamais `description` ; **trois onglets soulignés** (M40.3, `ongletsDeFiche`) — Tâches · Conversations · Documents, chacun avec son compte, le mot accordé ; il n'y a pas d'onglet Journal ; **défilée, la fiche garde une bande en haut** (M40.9, `subject/subject-body.tsx`) — le retour, l'intitulé, le menu, et les onglets collés ; les tâches disent leur contact, les conversations et les documents sont des lignes en verre, une conversation dit sa boîte et **se retire du sujet d'un balayage** (M40.8) — ses messages en sortent, rien n'est effacé, le bandeau annule ; **Relvo y propose** (M40.4, `subject/fiche-propose.tsx`) — une phrase, un bouton plein, un lien : de **terminer** quand tout est fait (`proposeDeTerminer` : sa proposition tient et plus aucune tâche n'est ouverte), à la suite de son texte ; un **sujet proche** (M32.13), dans sa carte : « Fusionner », ou « Ce n'est pas lié » ; **son menu** (M40.6, `subject/fiche-menu.tsx`, `gestesDuMenu`) — le bouton aux trois points : Renommer · Fusionner avec un autre sujet (`domain/fusion.ts`, un toast annule) · Terminer le sujet · Mettre à la corbeille ; terminer et jeter sont les gestes du balayage de la liste, écrits une fois (`hooks/use-fin-de-sujet.ts`) | hors-nav |
| `/admin` · `/admin/comptes/[id]` · `/admin/stockage` | **Backoffice** (M21) — rôle `admin` seulement : les comptes, les demandes à ouvrir, les gestes (assistant, test, suppression), les **corrections** d'un compte sur trente jours (M31.13 : rattachements déliés, sujets fusionnés, conversations réactivées — de quoi régler la lecture), le **stockage** (M25.1 : le poids du bucket contre son repère, ce qui tient les pièces, par type, par canal, par compte, et ce qu'un effacement aurait laissé — le bucket se liste par `@relvo/storage`, gardé un quart d'heure ; les doublons qui resteraient s'y comptent, rien ne s'y lance) | dernière entrée de Paramètres, pour les administrateurs ; retour à l'app par le pictogramme maison |
| `/(auth)/*` | Tunnel d'authentification — l'inscription est libre, **l'accès s'ouvre quand un administrateur valide la demande** (`/inscription/attente`) | — |
| `relvo.net` · `/confidentialite` · `/conditions` | **Le site** (M24.10) — un autre **hôte** du même déployable : la présentation (`(public)/site`, réécrite depuis `/` sur cet hôte), la politique de confidentialité et les conditions, à l'adresse déclarée à Google. Sur `app.relvo.net`, ces chemins renvoient au site ; sur `relvo.net`, tout autre chemin renvoie à l'application (`lib/hotes.ts`, `next.config.ts`) | hors-nav, sans session |

**Navigation** : barre d'onglets basse, fixe, en verre, **cinq places** (`lib/dock.ts`) : Accueil · Sujets ·
**Relvo** (bouton central, disque violet ; pastille rouge = le nombre d'échanges de Relvo qui attendent une réponse ; des ondes tant qu'il lit le courrier) ·
Conversations · Paramètres — des noms écrits en entier, qui se replient ensemble en « Conv. » et « Params. » quand ils ne tiennent plus. Il n'y a **ni menu latéral ni burger** : ce qu'on ouvre moins d'une fois par jour est une ligne de la page **Paramètres**. Le calendrier n'a ni onglet ni page : il vit sur l'accueil. La flèche retour est
réservée aux écrans poussés (fiches, création, pages ouvertes depuis Paramètres) : elle fait **repartir l'écran vers la droite**, et une fiche ouverte depuis la page Sujets **entre de la droite** (`layout/ecran-transition.tsx`, les transitions de vue — `experimental.viewTransition`). Les boutons de page se posent **à droite**.

⚠️ **`/messages`, `/calendrier`, `/planning`, `/dossiers`, `/memoire`, `/preferences`, `/usage`, `/canaux`, `/contacts/nouveau`, `/recherche` et `/bienvenue` sont redirigées** (M18, M28, M38.6, M39.1, M44.3, M44.8, M44.9, M46.3) — vers
Conversations, l'accueil, Sujets, l'Assistant, Activités, l'annuaire et le parcours « Découvrir Relvo » ; il n'y a plus de page de recherche, chaque liste a la sienne (`/recherche` mène à celle des Sujets) ; il n'y a plus de page des messageries : elles se relient et se règlent dans la fiche de chaque activité ; `/parametres?tab=…` retombe sur la page
nommée ; `/bilan` retombe sur l'accueil (`next.config.ts`).

## Invariants produit

> **Domicile : [`conception/01-principes.md`](conception/01-principes.md) §14.** Ils ne sont
> **pas recopiés ici**, volontairement : une copie diverge. **Les lire avant tout arbitrage de
> périmètre ou de modèle.** Aucun code ne doit les contredire.
>
> ⚠️ **Leur numérotation est citée dans le code en une vingtaine d'endroits.** Un numéro n'est
> jamais réattribué.

## Conventions

- **TypeScript partout.** Les énumérés découlent du schéma.
- **Server Components par défaut**, directive client ciblée.
- **Validation aux frontières**, identifiants opaques.
- **Doc et code dans le même commit** — nécessaire, **pas suffisant** : voir `PITFALLS.md` #20 et
  la [Definition of Done](backlog/definition-of-done.md).
- **🔒 Réflexe registre de composants — le seul piège recopié ici, parce qu'il se déclenche à
  chaque session et AVANT toute écriture de composant.** Dès qu'un composant graphique doit être
  envisagé, la première action est **toujours** d'interroger le registre :
  1. **Chercher** dans le registre.
  2. **Trouvé** → l'installer, puis l'adapter au thème. Ne pas le réécrire.
  3. **Partiellement couvert** → **composer** à partir des primitives existantes.
  4. **Absent** (dernier recours) → sur mesure, avec les conventions du registre.

  Créer une primitive à la main alors qu'un équivalent existe est une **erreur de process**, pas
  un choix esthétique.

## Pièges

> **Domicile : [`PITFALLS.md`](PITFALLS.md).** Chaque entrée a coûté une session de débogage
> réelle. Les lire **avant** de dérouler un chantier qui les touche, pas après.

## Commandes

```bash
pnpm dev             # app web
pnpm typecheck       # types
pnpm lint            # eslint
pnpm test            # tests d'intégration
pnpm build           # ⚠️ « ƒ Proxy (Middleware) » DOIT apparaître (#5b)
pnpm db:start        # Postgres local
pnpm db:migrate      # nouvelle migration
pnpm db:generate     # ⚠️ après TOUTE migration (#33)
pnpm db:seed         # jeu de démonstration — LOCAL seulement : il n'existe pas en production ; c'est sur lui que tourne `eval:echange`
pnpm --filter web ia:journal   # le compteur de l'inférence relu : coût, cache, silencieux
curl -H "Authorization: Bearer $CRON_SECRET" <app>/api/cron/matin   # le cron du matin à la main : les semaines finies jugées pour le Bilan (M47, avant le nettoyage), le nettoyage (réel — `NETTOYAGE_ACTIF`), le filet de la déduplication (M25.8), drainage, brief, abonnements Gmail, le lundi le relevé de ce que Relvo a ignoré (M25.11), la première lecture des groupes du jour (M29.5) — la seconde part du cron de la mi-journée, `/api/cron/catch-up` —, et le compte des comptes qui restent à passer aux activités (M37.6)
pnpm --filter web push:essai <e-mail>   # pose une question de test et la pousse (M12.9)
pnpm --filter web admin:role <e-mail> admin|ceo   # donne ou retire le rôle admin, journalisé (M21.1) — effectif à la prochaine connexion
pnpm --filter web boites:migrer <e-mail> [adresse]   # propose à un compte de passer une boîte de l'agrégateur au relais Gmail (M24.9) — question poussée, rien ne bascule avant son retour de Google
pnpm --filter web pj:rattraper <e-mail> [--filtre kiloutou] [--tout] [--simuler]   # relit chez l'agrégateur les e-mails reçus sans pièce jointe et stocke celles qu'il porte
pnpm --filter web activites:analyser <e-mail> --sortie <fichier.md> [--titres] [--production]   # sort le DOSSIER D'ANALYSE d'un compte (M37.9), d'où se propose la carte de son organisation en activités AVANT tout passage : l'arbre et ce que chaque dossier porte, ce que le dirigeant y a écrit, les boîtes et où vont leurs sujets, ce que la règle ferait ; n'écrit rien en base ; le fichier s'écrit HORS du dépôt et ne s'imprime pas ; `--titres` ajoute les titres des sujets, qui viennent du courrier — sur le compte d'un testeur, chaque passe demande l'accord du dirigeant, et `--titres` un accord qui le dit. La carte validée devient le fichier d'ajustements des deux commandes du dessous
pnpm --filter web activites:simuler <e-mail> [--ajustements <fichier.json>] [--production]   # SIMULE le passage d'un compte aux activités (M37.3, `04` « Le passage d'un compte aux activités ») : les activités prévues, leurs dossiers, la part des sujets de chaque boîte par activité, ce qui se range par défaut, ce qui vaut partout et reste (les instructions de « Général »), ce qui ne passe pas ; n'écrit jamais rien ; nomme des dossiers et des boîtes, jamais un sujet ni un contact ; `--ajustements` porte ce que le dirigeant décide pour ce compte (un dossier principal entre dans une activité, une boîte ne sert que telles activités, un nom) ; `--production` lit par le rôle en lecture seule — sur le compte d'un testeur, chaque passe demande l'accord du dirigeant
pnpm --filter web activites:migrer <e-mail> [--ajustements <fichier.json>]   # PASSE un compte aux activités (M37.5), après sa simulation et avec les ajustements décidés sur elle : une transaction, l'instantané gardé, journalisé, sans retour ; relancé, il ne range rien de nouveau. Rien ne migre de lui-même. ⚠️ En production : `DATABASE_URL` pointée sur elle le temps du geste, et seulement sur décision du dirigeant
pnpm --filter web activites:a-passer [--production]   # le relevé des comptes qui ont encore l'arbre de leurs dossiers (M37.6) ; ne migre personne — le cron du matin compte les mêmes
pnpm --filter web nettoyage:simuler [<e-mail>]   # SIMULE le nettoyage (04 §11) : ce que le passage du matin retirerait — messages sans sujet de plus de trente jours, leurs pièces, conversations e-mail vidées, sujets fermés, tâches sans date de plus de deux mois ; n'écrit jamais rien. Le passage réel est le cron du matin, armé par `NETTOYAGE_ACTIF` (`apps/web/src/lib/nettoyage.ts`)
curl -H "Authorization: Bearer $CRON_SECRET" <app>/api/cron/drain-file-deletions   # vide la file de suppression du stockage sans attendre le matin (quatre minutes de drainage, PITFALLS #80)
curl -X POST -H "Authorization: Bearer $CRON_SECRET" <app>/api/groupes/lecture   # lit tout de suite les groupes WhatsApp qui ont parlé depuis leur dernière lecture (M29.5), sans attendre l'un des deux crons — par passes enchaînées, au tarif différé
pnpm --filter web eval:lecture --cas [palette,rib]   # le banc d'essai de la lecture en cinq questions (M31.1) : rejoue les cas écrits contre le modèle — ceux de la lecture, puis ceux d'une boîte partagée, dont il dit la part rangée dans la bonne activité (M36.6) ; aucune base, aucune donnée de testeur
pnpm --filter web eval:lecture [--compte <e-mail>] [--jours N] [--jusqua AAAA-MM-JJ|<instant ISO>] [--limite N] [--plafond <euros>] [--detail <fichier>] [--production]   # REJOUE N jours de courrier avec la lecture, sans rien écrire en base, et n'imprime que des agrégats ; sept jours au plus, refusé au-delà ; --production lit par le rôle en lecture seule ; --detail (hors dépôt) seulement sur le compte d'un administrateur — sur les comptes des testeurs, chaque passe demande l'accord du dirigeant ; ⚠️ deux versions de la lecture se comparent sur PLUSIEURS passes de la même fenêtre (`--jusqua <instant ISO>`), jamais sur une seule (`PITFALLS.md` #86)
pnpm --filter web eval:lecture --groupes [--compte <e-mail>] [--jours N] [--jusqua …] [--plafond <euros>] [--detail <fichier>] [--production]   # REJOUE les groupes WhatsApp, et eux seuls, avec la lecture (M34.2) — quand chacun se lirait (mention, salve d'un groupe qui porte un sujet en cours ou une tâche ouverte, matin et mi-journée), ce que Relvo désigne, le garde-fou, le silence ; mêmes gardes que la commande du dessus : sept jours au plus, agrégats seuls, accord du dirigeant pour chaque passe sur les comptes des testeurs. c'est la lecture qui tourne à la réception (M34.4)
pnpm --filter web contacts:rendre-noms <e-mail>|--tous [--simuler] [--detail]   # rend leur nom aux fiches contact que Relvo avait rebaptisées (PITFALLS #88), d'après le journal, journalisé ; --simuler compte sans écrire ; sans --detail, des comptes seuls et aucun nom
pnpm --filter web contacts:fondre <e-mail>|--tous [--simuler] [--detail]   # fond les fiches contact en double (PITFALLS #89) : même numéro ou même adresse ET des noms qui ne se contredisent pas ; la fiche vérifiée reste, le journal garde la ligne des autres ; --simuler compte sans écrire ; sans --detail, des comptes seuls et aucun nom
pnpm --filter web wa:reparer <e-mail> [--simuler]   # fond les conversations WhatsApp fantômes d'un compte dans le fil (PITFALLS #75), journalisé
curl -X POST -H "Authorization: Bearer $CRON_SECRET" -H 'content-type: application/json' -d '{"catchupId":"…"}' <app>/api/rattrapage/tranche   # relance une tranche de lecture du courrier (M7.19) ; le cron de la mi-journée (/api/cron/catch-up) n'est qu'un filet
```

Déploiement : pousser sur la branche de production. **Un seul déployable, deux hôtes** :
`app.relvo.net` (l'application, les webhooks) et `relvo.net` (le site) ; `relvo-app.vercel.app`
redirige. Un changement d'adresse = `AUTH_URL`, `VAPID_SUBJECT`, `UNIPILE_PUBLIC_URL` et les
webhooks de l'agrégateur réenregistrés (`scripts/unipile-webhook.mjs`).
