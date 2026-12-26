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

### WAHA, lu dans sa documentation le 2026-12-26 — rien n'a été essayé

- **Un serveur existant**, livré en image Docker (`devlikeapro/waha`) : une API HTTP et des
  webhooks. Version du jour : **2026.11.1**. Gratuit, sans clé de licence ni limite de sessions
  depuis la 2026.6.1.
- **Son moteur « GOWS »** (`devlikeapro/waha:gows`) parle à WhatsApp sans navigateur, par la
  bibliothèque whatsmeow ; sa documentation le dit recommandé. Écartés avec lui : une
  bibliothèque en direct (Baileys, whatsmeow — le service permanent serait à écrire), Evolution
  API (activation auprès d'un serveur de licence), l'API officielle de Meta (pas de groupes, et
  l'application Business).
- **Relier** : `POST /api/sessions` crée une session ; `POST /api/{session}/auth/request-code`
  avec le numéro rend le code ; le QR code existe aussi. L'état d'une session arrive par
  l'événement `session.status` : `STARTING`, `SCAN_QR_CODE`, `WORKING`, `FAILED`, `STOPPED`,
  `PASSKEY_REQUIRED`, `PASSKEY_CONFIRMATION_REQUIRED`.
- **Recevoir** : des webhooks par session, signés (`X-Webhook-Hmac`, SHA-512 sur le corps brut),
  rejoués selon une règle réglable. Événements utiles : `message`, `message.any` (ce que le
  dirigeant écrit depuis son téléphone), `session.status`, `group.v2.*`.
- **Écrire** : `POST /api/sendText`, dans un fil existant. Sa documentation recommande de ne
  jamais ouvrir une conversation, et de marquer « lu » puis « écrit » avant d'envoyer.
- **Les identifiants** : un message direct arrive le plus souvent d'un identifiant masqué
  (`…@lid`), pas d'un numéro (`…@c.us`) ; `GET /api/{session}/lids/{lid}` rend le numéro quand
  il est connu. Un groupe est `…@g.us`.
- **Les pièces** : téléchargées à la réception ou à la demande, gardées 180 secondes par défaut
  sur son disque (`WHATSAPP_FILES_LIFETIME`), servies derrière la clé de l'API ; un stockage S3
  est possible.
- **L'historique** : GOWS synchronise par défaut **tout l'historique disponible, parfois des
  années** ; des réglages le bornent en jours (`WAHA_GOWS_DEVICE_HISTORY_SYNC_*`).
- **La sécurité** : une clé d'API (`WAHA_API_KEY`, stockable hachée), un tableau de bord et une
  documentation interactive à couper en production, jamais exposé nu sur Internet.
- **La taille** : au moins 2 CPU et 4 Go ; dix sessions GOWS demandent environ 0,5 CPU et 1 Go,
  cent 3 à 5 CPU et 5 Go.
- **La santé** : `GET /ping`, `GET /health` ; une session refusée pour de bon passe à `FAILED`
  avec son motif (`LoggedOut`, `TemporaryBan`, `ClientOutdated`…). Pendant un blocage
  temporaire, on ne relie pas à nouveau : on attend.

### Les risques connus

- **Un compte protégé par une clé d'accès ne se relie pas depuis un téléphone.** WhatsApp
  déploie par vagues une vérification par clé d'accès à la liaison d'un appareil. WAHA la gère
  (`PASSKEY_REQUIRED`), mais la signature se fait sur l'origine de WhatsApp, **par une extension
  de navigateur, sur ordinateur**. Le premier essai doit dire si le compte du dirigeant est
  concerné, et le parcours doit savoir le dire.
- **Les comptes WhatsApp Business sur Android** : un refus à la liaison (« erreur 516 ») est
  signalé depuis novembre 2026 dans les deux bibliothèques, sans correctif lu au 2026-12-21.
- **Le code d'appairage est moins sûr que le QR code** — la documentation de WAHA le dit, et
  qu'il échoue sans doute si l'appareil porte un nom à lui. Un QR code en secours, sur un autre
  écran, reste à prévoir (`ecarts`, « Le QR code de WhatsApp sur un autre écran, par un lien »).
- **L'adresse du serveur.** WhatsApp pourrait se méfier d'une adresse de centre de données ;
  rien de mesuré ne le dit. WAHA sait passer par un proxy, par session. À regarder sur le vrai
  serveur, avec un seul compte, avant d'y inviter quiconque (M51.14).
- **Les sessions valent un accès complet aux comptes** : le disque du serveur et ses
  sauvegardes sont des données sensibles.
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

**Première tranche — décider.** Rien ne se construit dans l'application avant M51.2.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M51.1  | **L'essai en local.** WAHA dans Docker sur le poste, moteur GOWS, version figée. Relier le numéro du dirigeant **par code, une fois** ; puis par QR code. Relever l'état de la session à chaque pas — dont une demande de clé d'accès. Enregistrer ce que WAHA envoie : message direct, groupe, mention, réponse à un message, image, document, vocal, message écrit depuis le téléphone, réaction ; ce qu'il rend d'un identifiant masqué ; ce que l'historique apporte, borné. Envoyer un message. Rouvrir une pièce plusieurs heures après. ⚠️ Les messages du dirigeant arrivent dans ce conteneur : il est détruit à la fin, et seuls des exemples **rendus anonymes** entrent au dépôt | Un compte rendu écrit, avec les exemples ; le dirigeant dit **oui ou non** | ⬜ |
| M51.2  | **L'étude**, dans `backlog/etudes/` : la frontière de la messagerie, le serveur, la sécurité, les pièces, les identifiants et la continuité des conversations, la surveillance, le passage des comptes — avec ses schémas, et **la liste des choix à trancher** ci-dessous, chacun avec ce que l'essai en a montré | Le dirigeant a tranché chaque choix ; les items qui suivent sont ajustés | ⬜ |
| M51.3  | **Le serveur.** L'hébergeur choisi ; la machine au nom de l'organisation (gestes du dirigeant) ; un dossier `infra/whatsapp/` au dépôt : Docker Compose, WAHA à version figée, un proxy pour le HTTPS, le tableau de bord et la documentation coupés, la clé d'API hachée, le disque des sessions, sa sauvegarde chiffrée, la procédure écrite. **Aucun secret au dépôt.** `CLAUDE.md` et `README.md` disent qu'il existe un processus permanent | Le serveur répond à `/ping` à son adresse ; un redémarrage ne perd aucune session ; une sauvegarde a été restaurée une fois | ⬜ |

**Deuxième tranche — construire dans Relvo**, contre le WAHA local. Les comptes existants ne
bougent pas.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M51.4  | **La frontière de la messagerie.** Un contrat à elle (`server/messagerie/`), choisi d'après `ChannelConfig.provider` : relier, l'état, écrire dans un fil, lire une pièce, nommer un fil, lister ses participants, relire un fil, retirer le compte. **L'agrégateur passe derrière, sans rien changer à ce qu'il fait.** `CLAUDE.md` dit la frontière telle qu'elle est | Plus aucun fichier hors de `server/unipile/` et de la frontière n'importe l'agrégateur pour la messagerie — tenu par un test ; les tests existants passent sans retouche de comportement | ⬜ |
| M51.5  | **Le fournisseur `waha`.** La valeur entre dans le domaine et dans la contrainte de la base (migration, `conception/02`) ; un client HTTP à lui, sans bibliothèque tierce ; ses réglages (`.env.example`) ; une session par messagerie, nommée d'après elle | Une messagerie préparée chez `waha` a sa session ; la retirer la supprime | ⬜ |
| M51.6  | **La réception.** Un webhook à lui, qui **vérifie la signature** avant tout ; il traduit et appelle `recevoirWhatsAppEntrant` et `recevoirWhatsAppSortant` — rien d'autre ne change après. Ce qui n'est pas une conversation (statuts, diffusions, chaînes) ne s'importe pas. La garde de la réception (`reception-garde.test.ts`) le connaît | Les exemples de M51.1 entrent comme ceux de l'agrégateur : même conversation, même salve, même lecture ; un message rejoué n'entre qu'une fois ; un envoi de Relvo qui revient n'entre pas deux fois | ⬜ |
| M51.7  | **Qui parle.** Un identifiant masqué devient un numéro avant de ranger : la clé d'une conversation directe reste `wa-direct:<numéro>`. L'annuaire des identités, les mentions, « c'est le dirigeant », le nom et les membres d'un groupe | Un interlocuteur déjà connu retombe dans sa conversation ; une mention du dirigeant dans un groupe est vue | ⬜ |
| M51.8  | **Les pièces.** « Décider avant de télécharger » avec ce serveur : ce qu'il télécharge de lui-même, ce qu'on lui demande à l'ouverture, combien de temps il le garde. Un vocal est toujours stocké | Une image reçue reste une référence et s'ouvre plus tard ; ce qui ne se retrouve plus se dit indisponible | ⬜ |
| M51.9  | **L'envoi**, dans un fil existant, et son écho reconnu. Un échec qui vient de la session marque la messagerie à reconnecter | Une réponse part, apparaît une fois, et arrive sur le téléphone | ⬜ |
| M51.10 | **L'état d'une messagerie.** Ce que la session dit devient ce que la fiche montre : reliée, à reconnecter, bloquée pour un temps — et alors on dit d'attendre, on ne relie pas à nouveau | Une session déconnectée depuis le téléphone passe « À reconnecter » ; un blocage temporaire dit sa durée | ⬜ |
| M51.11 | **« Relier WhatsApp » sans page tierce.** Le numéro se saisit dans Relvo, le code s'y affiche et s'y copie, et l'écran passe de lui-même à « WhatsApp est relié ». Les captures de la page de l'agrégateur s'en vont ; celles de WhatsApp restent. Après deux codes refusés, le parcours dit d'attendre. Un compte qui demande une clé d'accès se l'entend dire. **[proposé]** le QR code sur un autre écran, par un lien | Le parcours se joue de bout en bout sur un téléphone, sans quitter Relvo que pour WhatsApp | ⬜ |
| M51.12 | **Ce que WhatsApp apporte à l'appairage.** **[ouvert]** — lire les dernières semaines, comme pour une boîte, ou ne rien reprendre. Dans les deux cas l'historique que le serveur reçoit est **borné**, et rien de plus de trente jours n'entre | Tranché ; le serveur ne garde pas des années de messages | ⬜ |

**Troisième tranche — mettre en service.**

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M51.13 | **Veiller sur le serveur.** Il ne répond plus, une session a échoué : Relvo le sait et le dit — à l'administrateur, et au dirigeant concerné par sa fiche. La montée de version : à la main, jamais d'elle-même, avec ce qu'on vérifie après | Le serveur arrêté une minute se voit ; la procédure a été jouée une fois | ⬜ |
| M51.14 | **Le compte du dirigeant seul, en production**, une à deux semaines : ses messages, ses groupes, ses pièces, ses envois — et ce que WhatsApp fait d'une session venue de ce serveur | Deux semaines sans déconnexion subie, ou ce qui s'est passé est écrit | ⬜ |
| M51.15 | **Le passage des comptes**, sur le modèle du passage des boîtes à Google : Relvo le **propose**, le dirigeant relie à nouveau son téléphone par le parcours, la messagerie garde son canal et ses conversations, et note d'où elle vient. Rien ne se relit. Un script le propose à un compte, un autre retire une proposition faite à tort | Un compte passé retrouve ses conversations, sans doublon ; son compte chez l'agrégateur est retiré | ⬜ |
| M51.16 | **Tout nouveau WhatsApp passe par ce serveur.** | Un compte neuf se relie sans que l'agrégateur soit appelé | ⬜ |
| M51.17 | **L'agrégateur est retiré pour la messagerie** : son code, ses webhooks, ses réglages, ses tests, et ce que `CLAUDE.md` et `conception/` en disent. Il reste pour les boîtes e-mail d'avant le relais, tant qu'il y en a | Plus aucun compte WhatsApp chez l'agrégateur ; rien dans le dépôt n'y renvoie pour la messagerie | ⬜ |

## Les choix à trancher dans l'étude (M51.2)

1. **La continuité.** Les fils d'un compte qui passe doivent retomber dans ses conversations.
   Les directes, par le numéro. Les groupes ont pour clé l'identifiant de fil de l'agrégateur :
   s'il n'est pas celui de WhatsApp, il faut une correspondance — ou un geste qui les rapproche.
   **Ce que vaut cet identifiant n'a pas été lu** : à regarder en premier.
2. **Les pièces qui sont des références chez l'agrégateur** au moment du passage : les compléter
   avant de le quitter, ou les dire indisponibles.
3. **Où vivent les sessions** : des fichiers sur le disque du serveur, ou une base PostgreSQL à
   côté — ce qui change la sauvegarde et la reprise.
4. **Où vont les pièces que le serveur télécharge** : son disque, pour quelques minutes, ou
   notre stockage — sans contourner le dépôt unique ni le quota.
5. **Comment l'application joint le serveur** : une adresse publique en HTTPS, gardée par sa
   clé ; les fonctions de l'application n'ont pas d'adresse fixe à autoriser.
6. **Un proxy** par où sortir, si l'adresse du serveur gêne WhatsApp.
7. **Les gestes « lu » et « en train d'écrire »** avant un envoi, que la documentation de WAHA
   recommande : Relvo ne marque rien comme lu aujourd'hui.
8. **Ce que devient la promesse « le numéro ne passe pas par Relvo »**, et ce que le parcours et
   la politique de confidentialité en disent.
9. **Un second moteur en réserve** : WAHA en change par un réglage. Le garder possible, ou non.

## Ce qui n'est pas dans cette épique

Plusieurs WhatsApp par compte (`ecarts`, proposition reportée). La transcription des vocaux
reçus. L'e-mail : les boîtes passent par le relais Gmail, et celles qui restent chez
l'agrégateur y restent (M24.9).
