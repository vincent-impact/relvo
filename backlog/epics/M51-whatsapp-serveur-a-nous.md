# M51 — WhatsApp sur un serveur à nous

**Objectif** — que WhatsApp se relie, se lise et s'écrive par un serveur **WAHA** que
l'organisation héberge, à la place de l'agrégateur ; et que la messagerie ait enfin **sa
frontière de fournisseur**, comme le courrier a la sienne. **Dépendances** : aucune ; le
parcours « Relier WhatsApp » (M46.7) est repris par M51.11. **Débloque** : se passer de
l'agrégateur pour la messagerie, et un parcours de liaison tenu de bout en bout par Relvo.

**Pourquoi.** Décision du dirigeant (`ecarts`, « WhatsApp quittera l'agrégateur pour un serveur
à nous », reprise le 2026-12-26 : « nous allons nous consacrer à la mise en place de la solution
WAHA »). Trois raisons tiennent :

- **Le parcours de liaison ne nous appartient pas.** Le numéro se donne et le code se lit sur la
  page de l'agrégateur : en anglais, et elle affiche « Connection failed » après un code accepté
  (`PITFALLS.md` #97). Relvo ne peut que montrer des captures de cette page et constater après
  coup. Avec un serveur à nous, le numéro se saisit et le code s'affiche **dans Relvo**.
- **Le coût est par compte** chez l'agrégateur ; il devient celui d'une machine.
- **L'historique arrive à l'appairage** : la lecture des dernières semaines, que WhatsApp n'a
  pas aujourd'hui, devient possible.

⚠️ **La panne du 2026-12-25 n'est pas une raison.** Le code d'appairage a été refusé plusieurs
heures, puis est repassé sans que rien ait changé ; le site de WhatsApp le refusait aussi. Un
serveur à nous n'y aurait rien changé (`ecarts`, même entrée, « Ce qu'on a su le même jour »).

**L'étude** : [`backlog/etudes/whatsapp-serveur-a-nous/`](../etudes/whatsapp-serveur-a-nous/README.md)
— le compte rendu de l'essai, les schémas, les exemples rendus anonymes, et pour chaque choix ce
que l'essai a montré et ce qui a été tranché.

**Ce qui ne change pas.** Rien ne part sans l'accord du dirigeant. **Le code d'appairage reste
la voie normale** : Relvo et WhatsApp sont sur le même téléphone, un QR code ne s'y scanne pas.
Un seul WhatsApp par compte. Tout ce qui reçoit un message appelle `recevoir…`, jamais
`ingest…`. Les règles des pièces — décider avant de télécharger, un seul dépôt, le quota — et
celles du nettoyage : **un message de plus de trente jours ne s'importe pas**. Toute ressource
est au nom de l'organisation. Aucune écriture en base hors du domaine. **Le risque lié aux
conditions d'utilisation de WhatsApp est le même** : c'est la même méthode non officielle que
celle de l'agrégateur.

**Les deux fournisseurs tournent côte à côte jusqu'au bout.** L'agrégateur n'est débranché
pour personne tant que ce serveur n'a pas fait ses preuves : les comptes reliés y restent, et
continuent d'être lus et d'écrire comme aujourd'hui. Le serveur s'essaie d'abord en local, puis
en production avec le seul compte du dirigeant (M51.14). **Ensuite seulement** les testeurs sont
invités, un par un, à relier à nouveau leur WhatsApp (M51.15) — rien ne bascule sans leur geste —,
et l'agrégateur n'est retiré pour la messagerie qu'une fois le dernier passé (M51.17).

**Ce qu'elle renverse.**

- **« Aucun processus permanent à héberger »** (`CLAUDE.md`, « Architecture » ; `ecarts`, « Un
  agrégateur managé pour l'e-mail et la messagerie ») : ce serveur en est un. `CLAUDE.md` et
  `README.md` le diront quand il existera (M51.3).
- **« Le numéro et le code ne passent pas par Relvo »** (`ecarts`, « WhatsApp se relie par un
  code, sur la page de l'agrégateur ») : ils y passeront. Le numéro est déjà une donnée du
  compte — l'identifiant de sa messagerie.

**Qui fait quoi.** Les gestes chez l'hébergeur, dans le DNS et dans Vercel sont ceux du
dirigeant. Chaque item qui en demande un livre **la liste exacte des gestes et de quoi vérifier
qu'ils ont pris**. Les essais d'appairage se font avec son téléphone, **un à la fois** : des
tentatives répétées font bloquer le numéro par WhatsApp.

## Ce qui est établi avant de construire

### WAHA, lu dans sa documentation le 2026-12-26

- **Un serveur existant**, livré en image Docker (`devlikeapro/waha`) : une API HTTP et des
  webhooks. Version du jour : **2026.11.1**. Gratuit, sans clé de licence ni limite de sessions
  depuis la 2026.6.1.
- **Son moteur « GOWS »** parle à WhatsApp sans navigateur, par la bibliothèque whatsmeow ; sa
  documentation le dit recommandé. **L'image dépend de la machine** :
  `devlikeapro/waha:gows-<version>` sur x86, `devlikeapro/waha:gows-arm-<version>` sur arm64 —
  la seconde n'est pas dans la documentation, elle est au registre. Écartés avec lui : une
  bibliothèque en direct (Baileys, whatsmeow — le service permanent serait à écrire), Evolution
  API (activation auprès d'un serveur de licence), l'API officielle de Meta (pas de groupes, et
  l'application Business).
- **Relier** : `POST /api/sessions` crée une session ; `POST /api/{session}/auth/request-code`
  avec le numéro rend le code ; le QR code existe aussi. L'état d'une session arrive par
  l'événement `session.status` : `STARTING`, `SCAN_QR_CODE`, `WORKING`, `FAILED`, `STOPPED`,
  `PASSKEY_REQUIRED`, `PASSKEY_CONFIRMATION_REQUIRED`.
- **Recevoir** : des webhooks par session, signés (`X-Webhook-Hmac`, SHA-512 sur le corps brut),
  rejoués selon une règle réglable. Événements utiles : `message.any` (tout message, dont ce que
  le dirigeant écrit depuis son téléphone — `message` n'en porte qu'une partie, et les écouter
  tous les deux double chaque message reçu), `session.status`, `group.v2.*`.
- **Écrire** : `POST /api/sendText`, dans un fil existant. Sa documentation recommande de ne
  jamais ouvrir une conversation, et de marquer « lu » puis « écrit » avant d'envoyer.
- **Les identifiants** : un message direct arrive le plus souvent d'un identifiant masqué
  (`…@lid`), pas d'un numéro (`…@c.us`) ; `GET /api/{session}/lids/{lid}` rend le numéro quand
  il est connu. Un groupe est `…@g.us`.
- **Les pièces** : téléchargées à la réception ou à la demande, gardées 180 secondes par défaut
  sur son disque (`WHATSAPP_FILES_LIFETIME`), servies derrière la clé de l'API ; un stockage S3
  est possible.
- **L'historique** : GOWS synchronise par défaut **tout l'historique disponible, parfois des
  années**. Des réglages demandent à WhatsApp de le borner (`WAHA_GOWS_DEVICE_HISTORY_SYNC_*`) ;
  la documentation les dit expérimentaux, et **l'essai ne les a pas vus tenus**.
- **La sécurité** : une clé d'API (`WAHA_API_KEY`, stockable hachée), un tableau de bord et une
  documentation interactive à couper en production, jamais exposé nu sur Internet.
- **La taille** : au moins 2 CPU et 4 Go ; dix sessions GOWS demandent environ 0,5 CPU et 1 Go,
  cent 3 à 5 CPU et 5 Go.
- **La santé** : `GET /ping`, `GET /health` ; une session refusée pour de bon passe à `FAILED`
  avec son motif (`LoggedOut`, `TemporaryBan`, `ClientOutdated`…). Pendant un blocage
  temporaire, on ne relie pas à nouveau : on attend.

### Ce que l'essai a montré, le 2026-12-26

Le détail, les mesures et les exemples sont dans l'étude. **L'essai est positif.**

- **Relié par code, du premier coup**, en vingt-six secondes, sans demande de clé d'accès.
  L'appareil s'affiche « Firefox (Ubuntu) » dans WhatsApp. Le QR code n'a pas été essayé.
- **Tout ce que Relvo lit de l'agrégateur arrive aussi de ce serveur**, signé : message direct,
  groupe, mention, réponse citée, image, vocal, document, message écrit depuis le téléphone,
  réaction. **La description d'une pièce arrive avec le message.**
- **Le numéro de qui écrit est dans le message**, à côté de son identifiant masqué.
- **Un envoi part, et son écho se reconnaît** à son identifiant.
- **Le serveur arrêté puis relancé, la session revient seule.**
- **L'historique ne se borne pas** : trois jours demandés, 4 930 messages reçus, jusqu'à 2021.
  Il n'arrive pas par webhook ; il se lit par l'API.
- **Une pièce se rouvre trois semaines**, presque jamais après un mois.
- **L'identifiant de fil que la base garde est celui de l'agrégateur**, pas celui de WhatsApp ;
  l'agrégateur rend la correspondance, vérifiée sur les 63 groupes connus des deux côtés.

### Les risques connus

- **Le serveur est payé d'avance**, pour douze ou vingt-quatre mois, alors que ce que WhatsApp
  fait d'une session venue d'un centre de données n'est pas mesuré : d'où la commande au
  dernier moment (choix n° 11).

- **Un compte protégé par une clé d'accès ne se relie pas depuis un téléphone.** WhatsApp
  déploie par vagues une vérification par clé d'accès à la liaison d'un appareil. WAHA la gère
  (`PASSKEY_REQUIRED`), mais la signature se fait sur l'origine de WhatsApp, **par une extension
  de navigateur, sur ordinateur**. Le compte du dirigeant ne l'a pas demandée à
  l'essai ; WhatsApp la déploie par vagues, et le parcours doit savoir le dire.
- **Les comptes WhatsApp Business sur Android** : un refus à la liaison (« erreur 516 ») est
  signalé depuis novembre 2026 dans les deux bibliothèques, sans correctif lu au 2026-12-21.
- **Le code d'appairage est moins sûr que le QR code** — la documentation de WAHA le dit, et
  qu'il échoue sans doute si l'appareil porte un nom à lui. Un QR code en secours, sur un autre
  écran, reste à prévoir (`ecarts`, « Le QR code de WhatsApp sur un autre écran, par un lien »).
- **L'adresse du serveur.** WhatsApp pourrait se méfier d'une adresse de centre de données ;
  rien de mesuré ne le dit. WAHA sait passer par un proxy, par session. À regarder sur le vrai
  serveur, avec un seul compte, avant d'y inviter quiconque (M51.14).
- **Les sessions valent un accès complet aux comptes, et le serveur garde leurs messages en
  clair** — des années, puisque l'historique ne se borne pas : son disque et ses sauvegardes se
  traitent comme la base de production.
- **Un webhook perdu ne revient pas** : le serveur réessaie quelques fois, puis abandonne.
- **La maintenance devient la nôtre** : chaque changement de WhatsApp demande une montée de
  version, à la main.

### Ce que le code dit, lu le 2026-12-26

**WhatsApp ne passe pas par la frontière des fournisseurs.** `server/courrier/` est un contrat
d'**e-mail** (`FournisseurCourrier` : lire le récent, une pièce jointe, envoyer). De WhatsApp il
ne sert que l'état du compte, sa suppression et la page de retour. Tout le reste appelle
l'agrégateur **en direct** :

| Où                                              | Ce qui y parle à l'agrégateur                                |
| ----------------------------------------------- | ------------------------------------------------------------ |
| `app/api/webhooks/unipile/route.ts`             | toute la réception de la messagerie                          |
| `server/medias.ts`                              | la description et la lecture des pièces                      |
| `server/annuaire-messagerie.ts`                 | les participants, le message cité                            |
| `server/retour-conversation.ts`                 | la relecture d'un fil                                        |
| `server/ia/pipeline/lecture-groupe.ts`          | les membres d'un groupe                                      |
| `server/actions/whatsapp.ts`, `server/envoi.ts` | l'envoi, par un adaptateur câblé (`unipileWhatsAppSender`)   |
| `server/unipile/relier.ts`, `actions/channels.ts` | relier, reconnecter                                        |
| `server/ia/lecture/creux.ts`                    | le texte des avis que l'agrégateur écrit à la place d'un message |

Ce que la base garde de lui : `ChannelConfig.externalAccountId` (c'est par lui que le webhook
trouve le compte), `Message.externalId` (l'idempotence, et l'écho de nos envois),
`Conversation.externalThreadId` et la clé `wa-group:<fil>`, `Attachment.externalId`,
`MessagingIdentity.internalId`. Une conversation directe a pour clé `wa-direct:<numéro>`, le
numéro tel que l'agrégateur le donne. `ChannelConfig.provider` ne connaît que `unipile` et
`gmail`, et une contrainte de la base le tient.

**Le précédent à suivre** : le passage d'une boîte de l'agrégateur au relais Gmail (M24.9,
`domain/migration-gmail.ts`). Il se **propose** par une question de Relvo, garde le canal et ses
conversations, note d'où il vient (`migreDe`), et **ne relit rien** — les identifiants des
messages changent de fournisseur, une relecture importerait tout en double.

## Les items

**Première tranche — décider.** Faite le 2026-12-26 ; le dirigeant a lancé la deuxième le même
jour (« lance la deuxième tranche »).

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M51.1  | **L'essai en local.** WAHA dans Docker sur le poste, moteur GOWS, version figée. Relier le numéro du dirigeant **par code, une fois** ; puis par QR code. Relever l'état de la session à chaque pas — dont une demande de clé d'accès. Enregistrer ce que WAHA envoie : message direct, groupe, mention, réponse à un message, image, document, vocal, message écrit depuis le téléphone, réaction ; ce qu'il rend d'un identifiant masqué ; ce que l'historique apporte, borné. Envoyer un message. Rouvrir une pièce plusieurs heures après. ⚠️ Les messages du dirigeant arrivent dans ce conteneur : il est détruit à la fin, et seuls des exemples **rendus anonymes** entrent au dépôt | Un compte rendu écrit, avec les exemples ; le dirigeant dit **oui ou non** | ✅ fait le 2026-12-26, **positif** — le compte rendu et quinze exemples anonymes sont dans l'étude ; le QR code n'a pas été essayé ; le dirigeant a tranché sur ce compte rendu |
| M51.2  | **L'étude**, dans `backlog/etudes/` : la frontière de la messagerie, le serveur, la sécurité, les pièces, les identifiants et la continuité des conversations, la surveillance, le passage des comptes — avec ses schémas, et **la liste des choix à trancher** ci-dessous, chacun avec ce que l'essai en a montré | Le dirigeant a tranché chaque choix ; les items qui suivent sont ajustés | ✅ écrite le 2026-12-26 ; les onze choix sont tranchés le même jour, les items ajustés d'après eux |
| M51.3  | **Le serveur.** Chez Hostinger (choix n° 11), **commandé juste avant M51.14** — la deuxième tranche se construit contre un WAHA local, comme l'essai ; à vérifier à la commande : un centre de données en France ou dans l'Union, une adresse à la machine seule, les conditions du remboursement ; la machine au nom de l'organisation (gestes du dirigeant) ; un dossier `infra/whatsapp/` au dépôt : Docker Compose, WAHA à version figée — **l'image de l'architecture de la machine**, par son étiquette et son empreinte —, un proxy pour le HTTPS, le pare-feu fermé à tout sauf lui, le tableau de bord et la documentation coupés **et leurs identifiants posés** (sinon le serveur en tire au hasard et les écrit à son journal), la clé d'API hachée, aucune pièce téléchargée d'office, les webhooks posés pour toutes les sessions par l'environnement, un journal gardé peu de temps, le disque des sessions — **qui porte aussi les messages** —, sa sauvegarde chiffrée, la procédure écrite. **Aucun secret au dépôt.** `CLAUDE.md` et `README.md` disent qu'il existe un processus permanent | Le serveur répond à `/ping` à son adresse, et refuse tout le reste sans la clé ; un redémarrage ne perd aucune session ; une sauvegarde a été restaurée une fois, et la session restaurée lit encore | 🟡 **en service le 2026-12-26, vide — la sauvegarde est reportée** — `infra/whatsapp/` : `compose.yml` (WAHA et son proxy Caddy, figés par étiquette et empreinte ; aucun port publié pour le serveur, le 443 seul pour le proxy), `Caddyfile` (le certificat par le port 443 seul ; ne passent que `/ping` et l'API ; les réglages et l'arrêt du serveur sont refusés même avec la clé), `installer.sh` (paquets, Docker, pare-feu, SSH par clé, correctifs automatiques, minuteur), `regler.sh` (les secrets tirés au hasard, jamais affichés ; la clé en clair ne reste pas sur la machine), `sauvegarder.sh` et `restaurer.sh`, `deployer.sh`, et la procédure (`README.md`). **Choisi en l'écrivant** : la formule à deux processeurs et 8 Go (KVM 2) ; l'adresse `whatsapp.relvo.net` ; la sauvegarde chiffrée par une clé publique — la machine ne sait pas déchiffrer —, déposée dans un bucket à part du stockage de l'organisation, gardée quatorze jours ; le journal borné en taille, et aucune requête écrite par le proxy. **Vérifié sur un poste**, avec ces fichiers : ce que le proxy laisse passer et refuse ; un redémarrage complet rend ses sessions ; une sauvegarde prise pendant que le serveur tourne est cohérente, chiffrée et purge les anciennes ; une session supprimée revient par la restauration. **Mis en service le même jour** : la machine commandée par le dirigeant chez Hostinger (deux processeurs, 8 Go, France, Ubuntu 24.04, douze mois), `whatsapp.relvo.net` posé chez le gestionnaire du domaine ; `installer.sh` est passé du premier coup ; **vérifié de l'extérieur** : `/ping` répond, l'API refuse sans la clé, le tableau de bord, la documentation et le reste n'existent pas, les réglages et l'arrêt du serveur sont refusés même avec la clé, le certificat est obtenu par le seul port 443, le pare-feu ne laisse entrer que SSH et HTTPS, SSH est par clé seulement ; les trois réglages sont posés dans l'application de production sans s'afficher, la clé des webhooks vérifiée par un message signé, la clé d'API par le backoffice (« Répond · version 2026.11.1 »), et la clé en clair effacée de la machine. **La sauvegarde chaque nuit est reportée par le dirigeant** (il revient sur le choix n° 3) : elle ne protège que la liaison des téléphones — rien de Relvo —, son utilité n'est pas prouvée tant qu'une session restaurée n'a pas été vue relire, et c'est une copie de plus des messages ; la sauvegarde hebdomadaire de l'hébergeur reste. Son minuteur est coupé, sa paire de clés est créée et rangée. **À trancher avant M51.16**, après avoir essayé pendant M51.14 si une session restaurée lit encore |

**Deuxième tranche — construire dans Relvo**, contre le WAHA local. Les comptes existants ne
bougent pas.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M51.4  | **La frontière de la messagerie.** Un contrat à elle (`server/messagerie/`), choisi d'après `ChannelConfig.provider` : relier, l'état, écrire dans un fil, décrire et lire une pièce, nommer un fil, lister ses participants, relire un fil, dire le message cité, retirer le compte. Chaque fournisseur **traduit sa matière en une forme commune**, et ce qui suit la réception est écrit une fois (`recevoirMessagerie`), comme pour le courrier. **L'agrégateur passe derrière, sans rien changer à ce qu'il fait.** `CLAUDE.md` dit la frontière telle qu'elle est | Plus aucun fichier hors de `server/unipile/` et de la frontière n'importe l'agrégateur pour la messagerie — tenu par un test ; les tests existants passent sans retouche de comportement | ✅ fait le 2026-12-26 — `server/messagerie/` : le contrat, le choix du fournisseur, `recevoirMessagerie`, le port d'envoi, la liaison ; l'agrégateur derrière (`server/unipile/messagerie.ts`) ; le port d'envoi du domaine dit le fournisseur et le compte, comme pour l'e-mail ; l'inventaire tenu par `messagerie-frontiere.test.ts`. **Reste à M51.5** : l'état d'un compte et son retrait se demandent encore par le contrat du courrier |
| M51.5  | **Le fournisseur `waha`.** La valeur entre dans le domaine et dans la contrainte de la base (migration, `conception/02`) ; l'état d'un compte et son retrait se demandent à la frontière de ce que le canal porte, plus au seul contrat du courrier ; un client HTTP à lui, sans bibliothèque tierce, **chaque appel sous une limite de temps** ; retirer une messagerie déconnecte sa session **puis la supprime** — déconnectée seulement, elle se remet à attendre une liaison ; ses réglages (`.env.example`) ; une session par messagerie, **nommée d'après le canal** — ce nom revient dans chaque webhook, et c'est lui que garde `ChannelConfig.externalAccountId` | Une messagerie préparée chez `waha` a sa session ; la retirer la supprime | ✅ fait le 2026-12-26 — la valeur `waha` (domaine, migration, `conception/02`) ; `server/waha/` : le client, la session d'un canal, la table des états ; `server/comptes.ts` choisit la frontière pour l'état et le retrait ; les réglages `WAHA_URL`, `WAHA_API_KEY`, `WHATSAPP_FOURNISSEUR` ; `infra/whatsapp/compose.local.yml` pour développer contre lui. Vérifié contre un WAHA local vide : la session d'un canal se crée à l'arrêt, se lit, se retire. La session ne devient le compte du canal (`externalAccountId`) qu'une fois reliée — un canal préparé reste « jamais relié » |
| M51.6  | **La réception.** Un webhook à lui, qui **vérifie la signature** avant tout ; il n'écoute que `message.any`, traduit, et confie à `recevoirMessagerie` — rien d'autre ne change après. Ce qui n'est pas une conversation (statuts, diffusions, chaînes) ne s'importe pas ; une réaction, un accusé, **la version haute définition d'une photo déjà reçue** non plus. La traduction est un module pur, tenu par les exemples de l'étude. La garde de la réception (`reception-garde.test.ts`) le connaît | Les exemples de M51.1 entrent comme ceux de l'agrégateur : même conversation, même salve, même lecture ; un message rejoué n'entre qu'une fois ; un envoi de Relvo qui revient n'entre pas deux fois | ✅ fait le 2026-12-26 — `/api/webhooks/waha` (signature d'abord, `message.any` et `session.status` seuls, le canal par le nom de la session), `server/waha/map.ts` (pure, tenue par les quinze exemples : le fil d'une personne par son numéro, un message par son identifiant WhatsApp, la réaction, l'accusé et la photo haute définition laissés), `reponseDuWebhook` écrit une fois pour les deux fournisseurs ; la session reliée finalise un canal préparé. Vérifié contre un WAHA local : ses webhooks signés passent notre contrôle, seuls les deux événements arrivent. **Vérifié le 2026-12-26** sur le numéro du dirigeant, relié à un serveur local. Sept messages, deux conversations, dix webhooks acceptés : la conversation d'une personne sous sa clé par numéro, le groupe avec son nom, la mention et la réponse citée reconnues, la session reliée finalisant le canal. |
| M51.7  | **Qui parle.** Un identifiant masqué devient un numéro avant de ranger — il est dans le message, sinon le serveur le rend — : la clé d'une conversation directe reste `wa-direct:<numéro>`, écrit comme aujourd'hui, et **son fil se nomme par le numéro**, jamais par l'identifiant masqué. L'annuaire des identités, nourri du compte lui-même dès la liaison ; les mentions ; « c'est le dirigeant » ; la réponse à l'un de ses messages ; le nom et les membres d'un groupe | Un interlocuteur déjà connu retombe dans sa conversation ; une mention du dirigeant dans un groupe est vue | ✅ fait le 2026-12-26 — le numéro vient du message, sinon du serveur (`numeroDuMasque`), sinon le message entre sous l'identifiant masqué ; le fil d'une personne se nomme par son numéro ; le compte relié se note « c'est moi » à la liaison et dans la liste d'un groupe ; le nom d'un groupe et ses membres se demandent au serveur ; la réponse citée est dans le message. **Vérifié le 2026-12-26** sur le numéro du dirigeant, relié à un serveur local. Le nom du groupe et ses membres lus chez le serveur, le dirigeant reconnu. |
| M51.8  | **Les pièces.** « Décider avant de télécharger » avec ce serveur : il ne télécharge rien de lui-même ; **le message dit déjà le type, le poids, le nom, la vignette, si c'est un vocal** — plus de second appel pour décider ; le fichier se demande, se prend dans les trois minutes où le serveur le garde, et passe par le dépôt unique. Un vocal est toujours stocké. ⚠️ Une pièce se rouvre trois semaines environ : au-delà elle se dit indisponible, et l'appel ne fait pas attendre l'écran une minute | Une image reçue reste une référence et s'ouvre plus tard ; ce qui ne se retrouve plus se dit indisponible, sans faire attendre | ✅ fait le 2026-12-26 — la pièce est décrite par le message (`piecesDuMessageWaha`) ; à la demande, le serveur la télécharge et l'application la prend aussitôt, à l'adresse où elle joint le serveur ; sous une limite de temps ; ce que WhatsApp ne sert plus se dit introuvable. **Vérifié le 2026-12-26** sur le numéro du dirigeant, relié à un serveur local. L'image et le PDF, entrés en référence, se rouvrent par l'identifiant WhatsApp de leur message seul. |
| M51.9  | **L'envoi**, dans un fil existant, et son écho reconnu à son identifiant. **Ni « lu » ni « en train d'écrire »** (choix n° 7). Un échec qui vient de la session marque la messagerie à reconnecter | Une réponse part, apparaît une fois, et arrive sur le téléphone | ✅ fait le 2026-12-26 — le texte seul, dans le fil ; l'identifiant rendu est celui de WhatsApp, celui que porte l'écho ; un refus dû à la session marque la messagerie à reconnecter. **Vérifié le 2026-12-26** sur le numéro du dirigeant, relié à un serveur local. Le message est parti par le numéro (`<numéro>@c.us`), et son écho n'a pas doublé. |
| M51.10 | **L'état d'une messagerie.** Ce que la session dit devient ce que la fiche montre : reliée, à reconnecter, bloquée pour un temps — et alors on dit d'attendre, on ne relie pas à nouveau —, et **le service interrompu**, qui n'est pas « à reconnecter » : le dirigeant n'y peut rien. La table est dans l'étude | Une session déconnectée depuis le téléphone passe « À reconnecter » ; un blocage temporaire dit sa durée | ✅ fait le 2026-12-26 — les mots validés par le dirigeant : « Bloqué par WhatsApp · jusqu'à demain 14 h », en ambre, et « Service interrompu », en gris ; aucun des deux n'offre de geste. Le domaine garde le blocage et son échéance (`noterBlocageDeMessagerie`, `messagerieBloquee`), et ne compte plus une messagerie bloquée comme « à reconnecter » ; le webhook le note d'après le motif du serveur ; à l'échéance, les crons relancent la session ; le service interrompu se lit de `/ping`. **Rendu et vu en local** pour les deux états. La déconnexion depuis le téléphone est vue en vrai ; **un blocage ne l'est pas** — sa forme vient de la documentation du serveur |
| M51.11 | **« Relier WhatsApp » sans page tierce.** Le numéro se saisit dans Relvo, le code s'y affiche et s'y copie, et l'écran passe de lui-même à « WhatsApp est relié ». Les captures de la page de l'agrégateur s'en vont ; celles de WhatsApp restent. Un code vaut deux minutes et demie : le parcours en redonne un second, pas un troisième — après deux codes refusés ou perdus, il dit d'attendre. Il dit sous quel nom l'appareil apparaît dans WhatsApp. Un compte qui demande une clé d'accès se l'entend dire. La promesse « le numéro ne passe pas par Relvo » est retirée, et dite (choix n° 8). **[proposé]** le QR code sur un autre écran, par un lien | Le parcours se joue de bout en bout sur un téléphone, sans quitter Relvo que pour WhatsApp | ✅ fait le 2026-12-26 — le parcours a une seconde forme, choisie quand la messagerie est servie par notre serveur (`parcours/relier-whatsapp-par-code.tsx`, règles dans `lib/parcours-whatsapp.ts` : `ECRANS_PAR_CODE`, `MOTS_PAR_CODE`) : les trois étapes, l'annonce, **deux captures de WhatsApp** (celles de la page de l'agrégateur n'y sont plus), le numéro, le code, « WhatsApp est relié ». Le numéro part par `demanderLeCodeWhatsAppAction` ; **le code n'est gardé nulle part côté serveur** — il vit dans l'onglet, le temps d'aller dans WhatsApp, pour qu'une page rechargée n'en coûte pas un second. **Deux codes de suite, puis six heures d'attente** (`codesPermis`) : la demande est comptée sur le compte avant de partir. « Ouvrir WhatsApp » copie le code et ouvre l'application. L'écran se relit et passe de lui-même à « WhatsApp est relié » ; il dit le blocage, la clé d'accès et l'attente quand le serveur les dit (`etatDeLaLiaison`). « Reconnecter WhatsApp », sur la fiche, ouvre ce même parcours ; revenu avec un autre numéro, la session est retirée et la messagerie reste « à reconnecter ». La production ne change pas tant que `WHATSAPP_FOURNISSEUR` ne dit pas `waha`. **Joué de bout en bout le 2026-12-26** sur le numéro du dirigeant, un serveur local et un Relvo local : numéro saisi dans le parcours, code affiché, saisi dans WhatsApp, et l'écran est passé seul à « WhatsApp est relié » ; l'onglet ne gardait plus le code ; tout est effacé. **Non vus** : un code refusé, le second code, l'attente de six heures, la clé d'accès, la reconnexion, l'autre numéro — tenus par des tests seulement. **Non fait** : le QR code sur un autre écran, qui reste proposé. **Repris le soir même, à la demande du dirigeant, après qu'il l'a joué sur son compte** : **trois écrans au lieu de sept** — le numéro et « Recevoir le code » d'abord ; où le saisir se dit SOUS le code, en trois gestes à côté d'une petite capture ; plus d'écran qui annonce ni de capture à part — et **le dernier écran fête** : un dessin à main levée et des cotillons, une fois. Rendu et vu en local, cotillons compris |

| M51.18 | **Le filet de la réception.** Ce qui est arrivé pendant que l'application ou le serveur ne répondait pas se relit par l'API, depuis le dernier message connu de chaque messagerie : au retour du serveur, et aux deux crons. Tout passe par `recevoir…` | Un message arrivé pendant une coupure entre une fois, et une seule | ✅ fait le 2026-12-26 — `server/waha/filet.ts` : la relecture reprend dix minutes avant le dernier message connu du canal, **jamais avant sa liaison** ; tout passe par `recevoirMessagerie`, dans l'ordre du temps ; un serveur muet laisse le filet pour le passage suivant. Lancé au retour d'une session (après la réponse du webhook) et aux deux crons. Le serveur sait aussi relire UN fil (le retour d'une conversation ignorée). **Vérifié le 2026-12-26** sur le numéro du dirigeant, relié à un serveur local. Le filet a relu le serveur sans rien doubler ni rien importer d'avant la liaison ; **un message réellement manqué n'a pas été vu rattrapé**. **Corrigé avec M51.15** : la date qui borne la relecture ne se déplace plus quand une session redémarre sans changer de statut — elle cachait au filet ce qui était arrivé pendant le redémarrage. |

**Troisième tranche — mettre en service.**

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M51.13 | **Veiller sur le serveur.** Il ne répond plus, une session a échoué : Relvo le sait et le dit — à l'administrateur, et au dirigeant concerné par sa fiche. Les deux crons le vérifient ; **une surveillance extérieure de `/ping`** dit la panne plus vite qu'eux. La montée de version : à la main, jamais d'elle-même, avec ce qu'on vérifie après | Le serveur arrêté une minute se voit ; la procédure a été jouée une fois | 🟡 **construit le 2026-12-26, la surveillance extérieure reste à brancher** — `server/waha/veille.ts` : aux deux crons, Relvo demande au serveur où il en est ; **il corrige, par le domaine, le statut qu'un webhook perdu a laissé faux** (la table des états est celle du webhook ; une session que le serveur ne connaît plus est à reconnecter ; un passage ne dit rien) ; **un serveur qui se tait ne fait passer aucune messagerie « à reconnecter »**, et les administrateurs reçoivent un e-mail, une fois par jour ; de même quand WhatsApp refuse la version du serveur (le webhook le dit). Le backoffice a sa lecture, « Serveur WhatsApp » : répond-il, sa version, les messageries reliées, à reconnecter, bloquées, et **les sessions que plus aucun compte ne porte**. La montée de version est écrite (`infra/whatsapp/README.md`). **Vu en local** : le cron corrige une messagerie dont la session a disparu ; serveur arrêté, il le dit, prévient, et le backoffice affiche « Ne répond pas ». **La surveillance extérieure est écartée par le dirigeant pour l'essai** (« pas utile pour le moment ») : seuls les deux crons et le backoffice veillent ; à reprendre avant d'amener les testeurs. **Reste** : jouer la montée de version une fois ; la version refusée n'a jamais été vue en vrai |
| M51.14 | **Le compte du dirigeant seul, en production**, une à deux semaines : ses messages, ses groupes, ses pièces, ses envois — et ce que WhatsApp fait d'une session venue de ce serveur, sans proxy (choix n° 6). À regarder aussi : son téléphone sonne-t-il toujours | Deux semaines sans déconnexion subie, ou ce qui s'est passé est écrit | 🟡 **commencé le 2026-12-26** — le compte du dirigeant est passé le soir même : proposé par `whatsapp:passer`, il a relié son téléphone par le parcours, la bascule s'est faite seule, son compte n'existe plus chez l'agrégateur et le serveur porte sa session. Les lectures chez le vrai agrégateur avaient été vérifiées juste avant, en lecture seule : 278 fils dont 93 groupes, tous nommés par WhatsApp. **Sans surveillance extérieure ni sauvegarde de chaque nuit**, écartées par le dirigeant pour l'essai. **À regarder pendant deux semaines** : une déconnexion subie, ses messages, ses groupes, ses pièces, ses envois ; et si une session restaurée lit encore. Le remboursement de la machine court jusqu'au 2027-01-25 environ |
| M51.15 | **Le passage des comptes**, sur le modèle du passage des boîtes à Google : Relvo le **propose**, le dirigeant relie à nouveau son téléphone par le parcours, la messagerie garde son canal et ses conversations, et note d'où elle vient. **Ses fils sont renommés** avec l'identifiant de WhatsApp — celui de chaque groupe lu chez l'agrégateur tant que le compte y existe, celui de chaque personne tiré de son numéro. Rien ne se relit. Ce qu'un sujet porte est complété avant de quitter l'agrégateur ; les autres références se disent indisponibles (choix n° 2). Revenu avec un autre numéro, rien ne passe. Un script le propose à un compte, un autre retire une proposition faite à tort | Un compte passé retrouve ses conversations, sans doublon ; son compte chez l'agrégateur est retiré | 🟡 **construit et répété le 2026-12-26 ; reste à jouer sur un vrai compte** — le domaine (`domain/passage-whatsapp.ts`) : le passage se propose par une question que seule la liaison ferme (`proposerLePassageWhatsApp`, `retirerLaPropositionDePassage`) ; la bascule (`passerWhatsAppAuServeur`) change le fournisseur du canal, renomme les fils de ses conversations — un groupe par l'identifiant lu chez l'agrégateur, une personne d'après son numéro —, garde d'où il vient, et refuse un autre numéro. Autour (`server/waha/passage.ts`, `terminerLePassage`) : les pièces qu'un sujet porte, les identifiants lus chez l'agrégateur par la frontière (`identifiantsDeWhatsApp`), la bascule, le retrait de l'ancien compte, le filet. Lancé par le webhook du serveur quand la session d'un canal encore chez l'agrégateur est reliée, repris par les deux crons (`finirLesPassages`). Le parcours : la variante par code, sans numéro à saisir (`?passage=`), l'écran « je range », puis « WhatsApp est relié à nouveau. » ; la question de Relvo et la feuille de WhatsApp y mènent. Les scripts : `whatsapp:passer <e-mail> [--retirer]`. **Choisi en l'écrivant, au-delà de l'étude** : les messages des trente dernières minutes prennent l'identifiant de WhatsApp et la réception du serveur reprend dix minutes avant la bascule — les deux fournisseurs voyant les mêmes messages, c'est ce qui évite qu'un message se perde ou double pendant qu'elle se fait ; le passage ne se fait pas tant que des pièces portées par un sujet restent à compléter ; rien ne bascule si l'agrégateur ne répond pas, et un cron reprend sans redemander de code. **Vu en local** : la question, la ligne et la feuille de WhatsApp, les écrans du parcours, l'écran final après une bascule faite par le domaine. **Répété le même jour** avec le téléphone du dirigeant, relié à un serveur local, un Relvo local et **un faux agrégateur** — le compte de production n'est pas appelé : le code demandé par le parcours passe ; la session reliée lance la bascule par le webhook ; l'écran passe de lui-même de « C'est presque fait. » à « WhatsApp est relié à nouveau. » ; le groupe est retrouvé et renommé, la personne prend son fil d'après son numéro, l'ancien compte est retiré et noté, la question se ferme ; **un message envoyé ensuite dans le groupe, et un autre reçu de la personne, retombent dans les deux conversations d'avant**, sans en créer ; le cron relit sans rien doubler. **Non vu** : les vraies réponses de l'agrégateur ; un message arrivé juste avant la bascule, que le renommage doit empêcher de doubler — tenu par les tests du domaine seulement ; des pièces à compléter avant de passer. C'est M51.14 qui le jouera sur le compte du dirigeant |
| M51.16 | **Tout nouveau WhatsApp passe par ce serveur.** | Un compte neuf se relie sans que l'agrégateur soit appelé | ✅ fait le 2026-12-26, sur décision du dirigeant le soir du passage de son compte (« le parcours d'inscription de WhatsApp doit suivre uniquement celui du nouveau serveur ; Unipile ne DOIT plus servir aucun canal ») — `fournisseurDesNouvelles` rend toujours le serveur de l'organisation, et le réglage `WHATSAPP_FOURNISSEUR` n'existe plus. **L'agrégateur s'arrête le lundi 4 janvier 2027** (`FIN_DE_L_AGREGATEUR`) : tout ce qu'il sert encore — neuf WhatsApp et cinq boîtes Gmail de testeurs à cette date — est « à relier à nouveau » sans attendre une proposition ; sa fiche le dit avec la date ; « Reconnecter » ouvre le passage (WhatsApp) ou le relais Gmail (une boîte), plus jamais la page de l'agrégateur ; le parcours « Relier WhatsApp » d'un compte qu'il sert est celui du passage ; les scripts poussent le rappel, avec la date dans la question. Après la date, un WhatsApp passe quand même, sans le nom de ses groupes |
| M51.12 | **Ce que WhatsApp apporte à la liaison** (choix n° 10). ⏸ **Bloqué par le dirigeant le 2026-12-26** : rien ne se lit de l'historique, pour personne — ni pour un compte qui passe, ni pour un compte neuf —, tant qu'on ne sait pas **borner ou évaluer ce que cette lecture coûterait** en appels au modèle. Avant de le rouvrir : mesurer, sur le banc d'essai et sans rien écrire, ce que coûtent quatorze jours de WhatsApp d'un compte réel. ⚠️ Le serveur reçoit **tout** l'historique quoi qu'on lui demande : rien n'en entre, la réception comme le filet ne remontant jamais avant la liaison | Le coût est mesuré et borné, et le dirigeant a tranché de nouveau | ⏸ |
| M51.17 | **L'agrégateur est retiré pour la messagerie** : son code, ses webhooks, ses réglages, ses tests, et ce que `CLAUDE.md` et `conception/` en disent. Il reste pour les boîtes e-mail d'avant le relais, tant qu'il y en a | Plus aucun compte WhatsApp chez l'agrégateur ; rien dans le dépôt n'y renvoie pour la messagerie | ⬜ **à faire après le 2027-01-04**, quand le dirigeant aura éteint l'agrégateur : son code, le parcours en sept écrans qui passait par sa page (déjà injoignable), ses webhooks, ses réglages, la date et ses phrases (`lib/agregateur.ts`) |

## Les choix tranchés (M51.2)

Ce que l'essai a montré de chacun, et ce qui est écarté, sont dans l'étude (§ 9) et sur sa page
de schémas. **Tous sont tranchés par le dirigeant le 2026-12-26** : les dix premiers d'un mot
(« Oui pour les dix »), le onzième à part.

1. **La continuité.** Les fils d'un compte qui passe doivent retomber dans ses conversations.
   **Tranché** : au passage, renommer les fils en base avec l'identifiant de WhatsApp, lu chez
   l'agrégateur avant de le quitter ; les messages ne se relisent pas.
2. **Les pièces qui sont des références chez l'agrégateur** au moment du passage.
   **Tranché** : compléter ce qu'un sujet porte, dire les autres indisponibles.
3. **Où vivent les sessions.** **Tranché** : le disque de la machine, sauvegardé chiffré chaque
   nuit ; pas de base PostgreSQL à côté.
4. **Où vont les pièces que le serveur télécharge.** **Tranché** : son disque, trois minutes ;
   l'application prend le fichier et passe par le dépôt unique.
5. **Comment l'application joint le serveur.** **Tranché** : une adresse publique en HTTPS, la
   clé dans l'en-tête, le pare-feu fermé au reste ; des webhooks signés dans l'autre sens.
6. **Un proxy** par où sortir. **Tranché** : aucun au départ ; M51.14 le dira.
7. **Les gestes « lu » et « en train d'écrire »** avant un envoi. **Tranché** : ni l'un ni
   l'autre.
8. **Ce que devient la promesse « le numéro ne passe pas par Relvo ».** **Tranché** : elle est
   retirée, et dite ; le code s'affiche une fois et ne s'écrit nulle part ; la politique de
   confidentialité nomme l'hébergeur à la place de l'agrégateur.
9. **Un second moteur en réserve.** **Tranché** : non ; la réserve, c'est la frontière.
10. **Ce que WhatsApp apporte à la liaison** (M51.12). **Tranché** : rien pour un compte qui
    passe ; quatorze jours pour un compte neuf, après la mise en service. **Puis bloqué le même
    jour** par le dirigeant : aucune lecture de l'historique, pour personne, tant que son coût
    en appels au modèle n'est ni borné ni évalué.
11. **L'hébergeur** (M51.3). **Tranché** par le dirigeant le 2026-12-26 : Hostinger, payé d'avance
    (« cela revient moins cher dans tous les cas »). La machine se commande au dernier moment,
    pour que les deux semaines de M51.14 tombent dans les trente jours remboursables.

## Ce qui n'est pas dans cette épique

Plusieurs WhatsApp par compte (`ecarts`, proposition reportée). La transcription des vocaux
reçus. L'e-mail : les boîtes passent par le relais Gmail, et celles qui restent chez
l'agrégateur y restent (M24.9).
