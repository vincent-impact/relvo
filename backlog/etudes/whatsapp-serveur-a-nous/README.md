# Étude — WhatsApp sur un serveur à nous

> **Ce dossier garde l'essai du 2026-12-26 et le chemin retenu pour que WhatsApp passe de
> l'agrégateur à un serveur WAHA hébergé par l'organisation.** Il ne fait pas foi : ce qui est
> livré passe dans `conception/` (règle « doc et code dans le même commit »), et ce dossier
> reste comme la trace de ce qui a été essayé et voulu.
>
> - **Le quoi construire** : l'épique [`M51`](../../epics/M51-whatsapp-serveur-a-nous.md).
> - **Le pourquoi** : [`ecarts-et-propositions.md`](../../ecarts-et-propositions.md),
>   « WhatsApp quittera l'agrégateur pour un serveur à nous » et « L'essai de WAHA en local ».

| Fichier | Ce que c'est |
|---|---|
| Ce fichier | Le compte rendu de l'essai, le chemin retenu avec ses schémas en Mermaid, et les onze choix tranchés |
| [`schemas/whatsapp-serveur-a-nous.html`](schemas/whatsapp-serveur-a-nous.html) | La page qui a servi à trancher : le chemin d'aujourd'hui, le chemin proposé, et chaque choix avec ce que l'essai a montré, ce qui a été tranché et ce qui est écarté. À ouvrir dans un navigateur |
| [`exemples/`](exemples/) | Quinze messages de l'essai **rendus anonymes** — numéros, noms, textes et identifiants remplacés. Ce sont les cas d'essai de la réception (M51.6) |

Trois mots reviennent : un **identifiant masqué** est ce que WhatsApp donne à la place d'un
numéro (`…@lid`) ; une **session** est, chez WAHA, un WhatsApp relié ; une **référence** est,
chez Relvo, une pièce dont la ligne existe et dont le fichier n'est pas stocké.

---

## En bref

**L'essai est positif.** Le numéro du dirigeant s'est relié **par code, du premier coup, en
vingt-six secondes**, sans demande de clé d'accès. Tout ce que Relvo lit aujourd'hui de
l'agrégateur arrive aussi de WAHA — et la description d'une pièce arrive **avec le message**,
sans second appel. Un message est parti et son écho a été reconnu. Le conteneur arrêté puis
relancé, la session est revenue seule.

**Quatre constats changent ce qu'on croyait :**

1. **L'historique ne se borne pas.** Trois jours et vingt messages par fil étaient demandés ;
   le serveur a reçu 4 930 messages, jusqu'à mars 2021. La borne se tient chez nous, pas chez
   lui.
2. **Une pièce ne se rouvre pas indéfiniment** : sans faute jusqu'à trois semaines environ,
   presque jamais après un mois.
3. **L'identifiant de fil que la base garde n'est pas celui de WhatsApp** — mais l'agrégateur
   rend la correspondance, et elle a été vérifiée sur les 63 groupes que WAHA connaissait.
4. **Le serveur garde les messages en clair**, pas seulement les clés de la session : son
   disque et ses sauvegardes sont aussi sensibles que la base.

---

## 1. Le compte rendu de l'essai (M51.1)

### Le montage

- L'image `devlikeapro/waha:gows-arm-2026.11.1` (le poste est en arm64 ; sur une machine x86
  c'est `devlikeapro/waha:gows-2026.11.1`). La documentation ne nomme pas l'image arm de GOWS ;
  elle existe au registre, à la même version.
- Écoute sur `127.0.0.1` seulement. Clé d'API donnée **hachée** (`WAHA_API_KEY=sha512:…`).
  Tableau de bord et documentation interactive coupés. Sans la clé, tout répond 401 sauf
  `/ping`.
- Aucune pièce téléchargée d'office (`WAHA_EVENTS_DOWNLOAD_MEDIA=false`,
  `WAHA_API_DOWNLOAD_MEDIA=false`).
- La session ignore les statuts, les diffusions et les chaînes ; elle garde les groupes. Aucun
  nom d'appareil.
- Les webhooks vont à un récepteur local qui vérifie la signature (`X-Webhook-Hmac`, SHA-512 du
  corps brut) : **toutes ont été vérifiées**.

### La liaison

| Pas | État de la session | Relevé |
|---|---|---|
| Session créée, à l'arrêt | `STOPPED` | — |
| Session démarrée | `STARTING` puis `SCAN_QR_CODE` en deux secondes | c'est dans cet état que le code se demande |
| `POST /api/essai/auth/request-code` avec le numéro | `SCAN_QR_CODE` | réponse immédiate : `{"code":"XXXX-XXXX"}` |
| Le dirigeant saisit le code dans WhatsApp | `WORKING` | vingt-six secondes après la demande |

- **Aucune demande de clé d'accès** (`PASSKEY_REQUIRED` n'est jamais passé). Cela vaut pour ce
  compte, ce jour : WhatsApp la déploie par vagues.
- L'appareil s'affiche dans WhatsApp sous le nom **« Firefox (Ubuntu) »**. Le changer est
  possible, mais la documentation dit que le code d'appairage échoue alors sans doute.
- **Le QR code n'a pas été essayé** : le code a marché, et relier une seconde fois le même
  numéro le lendemain d'un blocage ne se justifiait pas. Il se demande par
  `GET /api/{session}/auth/qr`, et la session passe à `FAILED` après six QR codes non scannés
  (environ deux minutes et demie) — lu dans la documentation.

### Ce qui arrive, message par message

Deux événements portent les messages, et **ils se recouvrent** : `message` ne porte que ce que
les autres envoient ; `message.any` porte tout, y compris ce que le dirigeant écrit depuis son
téléphone. **Il faut n'écouter que `message.any`**, sinon chaque message reçu arrive deux fois.

| Ce qui a été essayé | Ce que WAHA envoie | Exemple |
|---|---|---|
| Un texte d'une personne | `message.any`, `fromMe: false`. Le fil et l'expéditeur sont un identifiant masqué ; **le numéro est dans `_data.Info.SenderAlt`**, le nom dans `_data.Info.PushName` | `01` |
| Un texte dans un groupe | `from` est le groupe (`…@g.us`), `participant` l'auteur, son numéro dans `SenderAlt` | `02` |
| Une mention du dirigeant | Son identifiant masqué figure dans `contextInfo.mentionedJID`, et le texte porte « @ » suivi de ses chiffres — la forme que l'annuaire de Relvo lit déjà. La charge utile n'a pas de champ « mentions » | `03` |
| Une réponse à un message | `replyTo` : l'identifiant WhatsApp du message cité et son auteur. Lu dans l'historique : 73 réponses, toutes avec les deux | `04` |
| Une image | `hasMedia: true`, `media.url: null`. Poids, dimensions et **vignette** dans `_data.Message.imageMessage` | `05` |
| La même image, en haute définition | **Un second message**, deux secondes après, qui pointe le premier (`associatedChildMessage`). Ce n'est pas une seconde pièce | `06` |
| Un vocal | `audioMessage`, `PTT: true`, sa durée | `07` |
| Un document | Son nom, son nombre de pages, sa vignette | `08` |
| Un message écrit depuis le téléphone | `message.any` seul, `fromMe: true`, `source: "app"` | `09` |
| Un envoi fait par le serveur | `message.any`, `fromMe: true`, `source: "api"`, **le même identifiant** que celui rendu par l'envoi | `10` |
| Une réaction | Un événement à part, `message.reaction` — jamais un message | `11` |
| Un accusé « lu » | `message.ack`, pour plusieurs messages d'un coup | `12` |
| L'entrée dans un groupe | `group.v2.join` : le nom du groupe, ses participants avec leur numéro | `13` |

Ce qui n'a pas été vu en direct : une mention du dirigeant **dans un groupe** (la forme est
celle du fil direct, et l'historique en porte une, lue de la même façon), un autocollant, un
GIF, une vidéo, un message modifié ou supprimé.

### Les identifiants

- **L'identifiant d'un message** est `{true|false}_{fil}_{ID}` — suivi de l'auteur dans un
  groupe. L'`ID` est celui de WhatsApp (`_data.Info.ID`).
- **Un message direct arrive toujours d'un identifiant masqué**, en direct. Le numéro
  l'accompagne dans le message ; `GET /api/{session}/lids/{lid}` le rend aussi. Aussitôt relié,
  le serveur connaissait 2 028 correspondances.
- **Dans l'historique, c'est mêlé** : 139 fils directs en identifiant masqué, 200 en numéro, et
  `SenderAlt` y est vide — il faut alors demander la correspondance.
- **Le compte lui-même** est décrit par `me` : son numéro (`id`), son identifiant masqué
  (`lid`), son nom. C'est par `me.lid` que se reconnaissent une mention du dirigeant et une
  réponse à l'un de ses messages.
- **Un groupe** : `GET /api/{session}/groups/{id}` rend son nom ;
  `…/participants/v2` rend chaque membre avec son identifiant masqué et son numéro.

### L'historique

- **Il n'arrive pas par webhook.** Le serveur le garde, et il se lit par son API
  (`GET /api/{session}/chats/all/messages`, borné par date).
- **Les bornes ne sont pas tenues.** Demandé : trois jours, vingt messages par fil
  (`WAHA_GOWS_DEVICE_HISTORY_SYNC_*`). Reçu : 4 930 messages sur 224 fils, 243 jours distincts,
  le plus ancien de mars 2021, 1 307 dans un seul fil, 3 490 de plus de trente jours. La
  documentation dit ces réglages « expérimentaux » : ce sont des demandes faites à WhatsApp.
- Sur le disque : une base SQLite par session, 33 Mo après cette synchronisation.

### Les pièces

- **Rien n'est téléchargé à la réception** avec les deux réglages ci-dessus. Le message dit
  déjà tout ce qu'il faut pour décider : le type, le poids, le nom, la vignette, si c'est un
  vocal.
- **À la demande** : `GET …/messages/{id}?downloadMedia=true` rend une adresse
  (`/api/files/…`), servie **derrière la clé**. Une image, un vocal et un PDF sont revenus en
  une demi-seconde, au bon poids et à la bonne empreinte.
- Le fichier reste 180 secondes sur le disque du conteneur, puis il est effacé — vérifié.
- **La réouverture selon l'âge**, sur des pièces de l'historique, trois par tranche :

| Âge de la pièce | Rouvertes |
|---|---|
| Moins de deux jours | 3 sur 3 |
| De deux à six jours | 3 sur 3 |
| De six à treize jours | 3 sur 3 |
| De treize à vingt-cinq jours | 2 sur 3 — refus à 24 jours |
| De vingt-cinq à quarante-cinq jours | 1 sur 3 |
| De quarante-cinq à quatre-vingt-dix jours | 0 sur 3 |
| Plus d'un an | 1 sur 3 |

  Passé un mois, WhatsApp ne sert plus le fichier. Le serveur demande alors au téléphone de le
  renvoyer : cela a marché deux fois (huit secondes), et sinon l'appel **attend près d'une
  minute** avant d'échouer. L'appel de Relvo doit avoir sa propre limite de temps.

### L'envoi

`POST /api/sendText` dans le fil du second téléphone, en donnant l'identifiant masqué reçu : le
message est arrivé, l'écho est revenu avec le même identifiant, puis les accusés « remis » et
« lu ». **Ni « lu » ni « en train d'écrire » n'ont été envoyés avant.**

### Le redémarrage

Conteneur arrêté vingt secondes puis relancé : la session est repassée par `STOPPED`,
`STARTING`, `WORKING` en huit secondes, sans nouvelle liaison. Les trois états sont arrivés par
webhook.

À chaque démarrage, le serveur **écrit dans son journal** un identifiant et un mot de passe
tirés au hasard pour le tableau de bord, même coupé. Son journal porte aussi les identifiants
des fils dans les adresses appelées.

### La déconnexion

`POST /api/sessions/{session}/logout` retire l'appareil du compte WhatsApp. La session passe
par `STOPPED`, `STARTING`, puis **se remet d'elle-même à attendre une liaison**
(`SCAN_QR_CODE`) : pour qu'elle se taise, il faut encore l'arrêter, ou la supprimer.

### La charge

Une session, au repos : 313 Mo de mémoire, processeur à peu près nul. La documentation annonce
1 Go et un demi-processeur pour dix sessions.

### Ce que vaut un identifiant chez l'agrégateur

Lu chez l'agrégateur, en lecture seule, sur le compte du dirigeant :

| Ce que la base garde | Ce que c'est | Ce que l'agrégateur rend à côté |
|---|---|---|
| `Conversation.externalThreadId`, la clé `wa-group:<fil>` | Un identifiant **de l'agrégateur**, 22 caractères opaques | `provider_id` : l'identifiant WhatsApp du fil (`…@g.us`) |
| `Message.externalId` | Un identifiant **de l'agrégateur** | `provider_id` : l'identifiant WhatsApp du message — **égal à `Info.ID` de WAHA**, vérifié sur le message d'essai |
| `MessagingIdentity.internalId` | L'identifiant masqué de WhatsApp | le même que celui de WAHA — vérifié |
| La clé `wa-direct:<numéro>` | Le numéro, écrit `+33…` | — |

- **Les 63 groupes que WAHA connaissait se retrouvent tous** chez l'agrégateur par
  `provider_id`. L'agrégateur en connaît 92 : les autres n'ont pas parlé récemment.
- L'envoi fait par WAHA a été vu par l'agrégateur comme un message du dirigeant : **les deux
  fournisseurs voient les mêmes messages**. Un compte ne peut donc être lu que par un seul des
  deux à la fois.

### Ce que l'essai n'a pas montré

- Le QR code, et une demande de clé d'accès.
- Un blocage temporaire : sa forme est lue dans la documentation (`FAILED`, avec son motif),
  pas vue. **Une session déconnectée depuis le téléphone a été vue l'après-midi même**, à la
  vérification de la deuxième tranche : la session passe aussitôt à `FAILED`, motif `LoggedOut`
  (401), et le webhook d'état part dans la seconde.
- Un compte WhatsApp Business sur Android.
- Ce que WhatsApp fait d'une session venue d'un centre de données : le poste est sur une
  connexion ordinaire.
- Le rejeu d'un webhook refusé, et plusieurs sessions à la fois.
- La restauration d'une sauvegarde.

---

## 2. La frontière de la messagerie (M51.4)

### Aujourd'hui

`server/courrier/` est un contrat d'e-mail. La messagerie appelle l'agrégateur en direct, en
une dizaine d'endroits ; le domaine, lui, a déjà deux ports qui ne nomment personne
(`WhatsAppSenderPort`, `WhatsAppChatDirectoryPort`).

```mermaid
flowchart LR
  W["webhooks/unipile/route.ts<br/>toute la réception"] --> U
  M["server/medias.ts<br/>décrire et lire une pièce"] --> U
  A["server/annuaire-messagerie.ts<br/>participants, message cité"] --> U
  R["server/retour-conversation.ts<br/>relire un fil"] --> U
  L["ia/pipeline/lecture-groupe.ts<br/>membres d'un groupe"] --> U
  E["server/envoi.ts · actions/whatsapp.ts<br/>écrire dans un fil"] --> U
  P["actions/parcours.ts · actions/channels.ts<br/>relier, reconnecter"] --> U
  U[("server/unipile/<br/>l'agrégateur")]
```

### Retenu

Un contrat à elle, choisi d'après `ChannelConfig.provider`, sur le modèle exact du courrier :
le fournisseur **traduit sa matière** dans une forme commune, et **tout ce qui suit la
réception est écrit une fois**.

```mermaid
flowchart TD
  subgraph F["Les fournisseurs — chacun traduit sa matière"]
    WU["webhooks/unipile<br/>inchangé dans ce qu'il fait"]
    WW["webhooks/waha<br/>vérifie la signature d'abord"]
  end
  WU --> T["MessageDeMessagerie<br/>la forme commune"]
  WW --> T
  T --> RM["server/messagerie/reception.ts<br/>recevoirMessagerie — écrit une fois :<br/>l'annuaire, la mention, recevoir…, la réponse citée,<br/>les pièces, la lecture"]
  RM --> D[("Le domaine<br/>recevoirWhatsAppEntrant · recevoirWhatsAppSortant")]
  X["medias · annuaire · retour-conversation<br/>lecture-groupe · envoi · parcours"] --> C{"fournisseurDeMessagerie<br/>d'après ChannelConfig.provider"}
  C --> FU["server/unipile/messagerie.ts"]
  C --> FW["server/waha/"]
```

**Le contrat**, tel que le code d'aujourd'hui le demande — rien de plus :

| Ce que la frontière sait faire | Qui s'en sert aujourd'hui | Chez l'agrégateur | Chez WAHA |
|---|---|---|---|
| Relier, reconnecter | le parcours, la feuille de WhatsApp | une page à lui, où l'on part | un code, rendu à Relvo |
| Dire l'état | la fiche d'une activité | les sources du compte | l'état de la session |
| Écrire dans un fil | l'envoi, l'échange | `sendMessage` | `POST /api/sendText` |
| Nommer un fil, dire si c'est un groupe | le domaine, à la découverte d'un fil | `getChat` | le suffixe de l'identifiant, `groups/{id}` |
| Lister les participants | l'annuaire, la lecture d'un groupe | `getAllAttendeesFromChat` | `participants/v2` |
| Relire un fil depuis une date | le retour d'une conversation ignorée | `getAllMessagesFromChat` | `chats/{id}/messages` |
| Décrire les pièces d'un message | la réception | un second appel | **déjà dans le message** |
| Lire une pièce | la réception, l'ouverture | `getMessageAttachment` | `?downloadMedia=true`, puis le fichier |
| Dire le message cité | la réponse au dirigeant | le webhook, sinon un appel | `replyTo`, dans le message |
| Retirer le compte | le retrait d'une messagerie | supprimer le compte | fermer et supprimer la session |

**La forme commune** dit, pour un message : son sens (reçu, envoyé, laissé), l'entrée du
domaine déjà remplie, qui parle (pour l'annuaire), ses pièces — décrites, ou « à décrire » —,
le message cité s'il est connu, et s'il mentionne le dirigeant quand le fournisseur le dit.
Les deux ports du domaine restent ; la frontière les fournit.

**Ce que M51.4 ne change pas** : le comportement. L'agrégateur passe derrière la frontière tel
qu'il est, et les tests existants passent sans retouche. Un test tient la règle : plus aucun
fichier hors de `server/unipile/` et de `server/messagerie/` n'importe l'agrégateur pour la
messagerie. Le texte des avis que l'agrégateur écrit à la place d'un message
(`ia/lecture/creux.ts`) est de la matière déjà en base : il reste où il est.

---

## 3. Le serveur (M51.3)

```mermaid
flowchart LR
  T["Le téléphone<br/>du dirigeant"] <--> WA(("WhatsApp"))
  WA <--> S
  subgraph H["Une machine, au nom de l'organisation"]
    P["Le proxy HTTPS<br/>seul port ouvert : 443"] --> S["WAHA · moteur GOWS<br/>version figée"]
    S --- V[("Le disque des sessions<br/>clés et messages")]
  end
  APP["L'application<br/>app.relvo.net"] -- "API · clé dans l'en-tête" --> P
  S -- "webhooks signés" --> APP
  V -. "sauvegarde chiffrée, chaque nuit" .-> B[("Hors de la machine")]
  APP --> R2[("Le stockage<br/>le dépôt unique")]
```

- **Une machine, un fichier Compose** dans `infra/whatsapp/` : WAHA à version figée, un proxy
  devant lui pour le HTTPS. Rien d'autre.
- **La taille** : deux processeurs et 4 Go — le minimum que la documentation demande, et de
  quoi tenir quelques dizaines de sessions d'après ses chiffres et la mesure d'une session.
- **L'hébergeur : Hostinger**, choisi par le dirigeant le 2026-12-26 (« je vais très
  certainement passer par Hostinger, quitte à payer 12 ou 24 mois. Cela revient moins cher dans
  tous les cas »). Les trois qui ont été regardés :

| | Hostinger | Scaleway | Railway |
|---|---|---|---|
| Ce que c'est | une machine virtuelle | une machine virtuelle, à Paris | un service qui fait tourner un conteneur |
| L'adresse d'où sort le serveur | celle de la machine — **à confirmer à la commande** | une adresse fixe, à la machine seule | fixe sur l'offre Pro, **partagée avec d'autres clients** |
| Où | un centre de données en France figure à son catalogue | Paris | l'Europe |
| La sauvegarde | une par semaine, comprise | à faire | à faire |
| Qui tient le système | nous | nous | lui |
| Le paiement | **d'avance**, douze ou vingt-quatre mois ; la formule à deux processeurs et 8 Go est affichée autour de neuf dollars par mois sur vingt-quatre mois | à l'heure, de l'ordre de quinze à vingt euros par mois | l'offre Pro, vingt dollars par mois, plus l'usage |

  Prix lus le 2026-12-26, à relire à la commande. L'étude proposait Scaleway, pour son adresse
  fixe et son paiement à l'heure ; le prix a tranché.

  **Ce que le paiement d'avance demande** : la seule chose que l'essai n'a pas pu mesurer est
  ce que WhatsApp fait d'une session venue d'un centre de données, et c'est M51.14 qui le
  dira — deux semaines. Hostinger affiche un remboursement sous trente jours. **La machine se
  commande donc au dernier moment**, quand tout le reste est construit contre un WAHA local,
  pour que ces deux semaines tombent dans les trente jours. À vérifier à la commande : le
  centre de données en France ou dans l'Union, une adresse IPv4 à la machine seule, les
  conditions exactes du remboursement, et le compte **au nom de l'organisation**.
- **La version** est figée dans le fichier, par son étiquette et son empreinte. Une montée de
  version est un geste, jamais automatique (M51.13).
- **Les réglages, vus à l'essai** : `WHATSAPP_DEFAULT_ENGINE=GOWS`,
  `WAHA_EVENTS_DOWNLOAD_MEDIA=false`, `WAHA_API_DOWNLOAD_MEDIA=false`,
  `WAHA_DASHBOARD_ENABLED=false`, `WHATSAPP_SWAGGER_ENABLED=false`, `WAHA_PRINT_QR=False`, et les
  webhooks posés pour toutes les sessions par l'environnement (`WHATSAPP_HOOK_URL`,
  `WHATSAPP_HOOK_EVENTS`, `WHATSAPP_HOOK_HMAC_KEY`) plutôt que session par session.
- **Une session par messagerie, nommée d'après le canal.** Le nom de la session revient dans
  chaque webhook : c'est lui que garde `ChannelConfig.externalAccountId`, et c'est par lui que
  le webhook trouve le compte — comme aujourd'hui.

---

## 4. La sécurité

**Ce que le serveur détient** : pour chaque compte relié, de quoi lire et écrire dans son
WhatsApp, **et des années de ses messages en clair** — l'historique arrive entier, quoi qu'on
demande. Son disque et ses sauvegardes se traitent comme la base de production.

| Ce qui est exposé | La garde |
|---|---|
| L'API du serveur | HTTPS seulement ; la clé d'API dans l'en-tête, **gardée hachée** sur le serveur, en clair dans les seuls réglages de l'application ; le pare-feu ne laisse entrer que le port 443 |
| Le tableau de bord, la documentation interactive | coupés ; leurs identifiants posés quand même, pour qu'aucun ne soit tiré au hasard et écrit au journal |
| Le webhook de l'application | la signature vérifiée **avant de lire le corps** (SHA-512, sur le corps brut) ; une requête non signée ne touche pas la base |
| Les fichiers que le serveur télécharge | derrière la clé, effacés après trois minutes ; jamais d'adresse de fichier donnée au navigateur |
| Le disque des sessions | chiffré au repos par l'hébergeur ; la sauvegarde chiffrée par nous avant de quitter la machine |
| Le journal du serveur | il porte des identifiants de fils : gardé peu de temps, jamais envoyé ailleurs |
| Le code d'appairage | affiché une fois, jamais écrit — ni en base, ni au journal |
| Les secrets | aucun au dépôt : la clé d'API, la clé des webhooks, la clé de la sauvegarde vivent chez l'hébergeur et dans les réglages de l'application |
| L'accès à la machine | par clé SSH, celle du dirigeant ; pas de mot de passe |

**Ce qui reste un risque** : les conditions d'utilisation de WhatsApp, inchangées ; et la
maintenance, qui devient la nôtre.

---

## 5. Les pièces (M51.8)

La règle ne change pas : **décider avant de télécharger**, un seul dépôt, le quota. Ce serveur
la sert mieux que l'agrégateur — la description arrive avec le message.

```mermaid
flowchart TD
  M(["Un message arrive, avec sa description :<br/>type, poids, nom, vignette, vocal ou non"]) --> D{"Relvo décide<br/>lib/medias.ts, inchangé"}
  D -- "un sujet porte le message,<br/>ou c'est un vocal" --> S["Demander le fichier au serveur<br/>puis deposerUnePiece"]
  D -- "sinon" --> R["Une référence :<br/>la ligne, la vignette, pas le fichier"]
  D -- "autocollant, GIF" --> T["Une trace"]
  R -- "le dirigeant l'ouvre,<br/>ou un sujet prend le message" --> S
  S -- "le serveur ne l'a plus" --> I["Indisponible — et l'écran le dit"]
```

- **La version haute définition d'une photo n'est pas une seconde pièce** : le second message
  est laissé à la réception.
- **Une référence se rouvre trois semaines, pas plus** — mesuré. Le nettoyage efface à trente
  jours ce qu'aucun sujet ne porte : l'écart est d'une semaine, pendant laquelle une pièce
  jamais ouverte peut se dire indisponible. L'agrégateur n'a pas été mesuré sur ce point.
- **L'appel a une limite de temps** : une pièce que WhatsApp ne sert plus fait attendre une
  minute. Passé la limite, la pièce est dite indisponible, et « insister » la redemande.
- **Rien n'est stocké par le serveur** : ses fichiers vivent trois minutes, le temps que
  l'application les prenne.

---

## 6. Les identifiants et la continuité (M51.7, M51.15)

**Avec WAHA, un fil se nomme par l'identifiant de WhatsApp** : le groupe par `…@g.us`, la
personne par **son numéro** (`<numéro>@c.us`), jamais par son identifiant masqué — la
conversation directe reste une par personne, sous la même clé `wa-direct:+<numéro>`
qu'aujourd'hui.

| Ce qu'il faut savoir | D'où WAHA le donne |
|---|---|
| Le numéro de qui écrit | `_data.Info.SenderAlt` ; sinon `lids/{lid}` ; sinon le message est rangé sous l'identifiant masqué, comme aujourd'hui en dernier recours |
| Son nom | `_data.Info.PushName` |
| « C'est le dirigeant » | `fromMe`, et `me.lid` noté dans l'annuaire dès la liaison |
| Une mention du dirigeant | le texte, lu par l'annuaire comme aujourd'hui ; `mentionedJID` le confirme |
| Une réponse à l'un de ses messages | `replyTo.id` est un envoi connu, ou `replyTo.participant` est le dirigeant |
| Le nom d'un groupe, ses membres | `groups/{id}`, `participants/v2` |

**Au passage d'un compte**, ses conversations sont gardées. Ce qui se traduit, une fois, tant
que son compte existe encore chez l'agrégateur :

| Ce qui est en base | Ce qu'on en fait |
|---|---|
| Un groupe : `externalThreadId` et la clé `wa-group:<fil>` | réécrits avec l'identifiant WhatsApp du groupe, lu chez l'agrégateur (`provider_id`) |
| Une conversation directe : `externalThreadId` | réécrit en `<numéro>@c.us`, d'après sa clé — sans rien demander à personne |
| L'annuaire des identifiants | rien : ce sont déjà ceux de WhatsApp |
| Les messages (`externalId`) | rien : **rien ne se relit**, comme au passage d'une boîte vers Google. Relire importerait tout en double |
| Les pièces en référence | voir le choix n° 2 |

Un groupe que l'agrégateur ne sait plus nommer garde son ancien identifiant : son prochain
message ouvrira une conversation neuve. Le script de passage le dit, groupe par groupe.

---

## 7. L'état d'une messagerie et la surveillance (M51.10, M51.13)

| Ce que le serveur dit | Ce que la fiche montre | Ce que Relvo fait |
|---|---|---|
| `WORKING` | reliée | — |
| `STARTING` | reliée — c'est un passage | rien, sauf s'il dure |
| `SCAN_QR_CODE` hors d'un parcours | à reconnecter | — |
| `FAILED`, motif `LoggedOut` | à reconnecter | le parcours la relie à nouveau |
| `FAILED`, motif `TemporaryBan` | bloquée par WhatsApp, avec sa durée | **dit d'attendre ; ne relie pas** |
| `FAILED`, motif `ClientOutdated` | à reconnecter — pour tous à la fois | prévient l'administrateur : il faut monter de version |
| `PASSKEY_REQUIRED` | — | le parcours dit que ce compte demande un ordinateur |
| Le serveur ne répond plus | « à reconnecter » serait faux : la fiche dit que le service est interrompu | prévient l'administrateur |

- **Le serveur prévient** par l'événement `session.status`, signé comme les autres.
- **Relvo vérifie** : le cron du matin et celui de la mi-journée appellent `/ping` et relisent
  l'état de chaque session. Deux crons suffisent pour savoir, pas pour savoir vite : une
  surveillance externe de `/ping`, chez l'hébergeur ou ailleurs, est à ajouter.
- **Un webhook perdu ne revient pas** : le serveur réessaie quelques fois, puis abandonne. Un
  filet relit, par l'API, ce qui est arrivé depuis le dernier message connu de chaque
  messagerie — au retour du serveur, et aux deux crons. `recevoir…` est idempotent : relire ne
  double rien.

---

## 8. Relier, et le passage des comptes (M51.11, M51.15)

### Relier, sans page tierce

```mermaid
sequenceDiagram
  participant D as Le dirigeant
  participant R as Relvo
  participant S as Le serveur
  participant W as WhatsApp
  D->>R: saisit son numéro
  R->>S: crée la session du canal, la démarre
  S-->>R: elle attend la liaison
  R->>S: demande le code, une fois
  S-->>R: le code
  R-->>D: affiche le code, à copier
  D->>W: Appareils connectés › Connecter avec un numéro › colle le code
  W-->>S: appareil relié
  S->>R: webhook signé : la session est reliée
  R-->>D: « WhatsApp est relié » — l'écran se relit, le compte fait foi
```

- Le code vaut environ deux minutes et demie : passé ce délai la session échoue, et le
  parcours propose d'en demander **un second, pas un troisième** — après deux codes refusés ou
  perdus, il dit d'attendre.
- Le parcours dit sous quel nom l'appareil apparaît dans WhatsApp.
- Un compte qui demande une clé d'accès se l'entend dire.

### Le passage d'un compte

```mermaid
sequenceDiagram
  participant A as L'administrateur
  participant R as Relvo
  participant D as Le dirigeant
  participant U as L'agrégateur
  participant S as Le serveur
  A->>R: propose le passage à un compte (script)
  R-->>D: une question de Relvo : relier à nouveau WhatsApp
  D->>R: joue le parcours, relie par code
  S->>R: la session est reliée — au même numéro
  R->>U: lit l'identifiant WhatsApp de chaque groupe
  R->>R: une transaction : le canal change de fournisseur,<br/>ses fils sont renommés, il note d'où il vient
  R->>U: complète ce qu'un sujet porte, puis retire le compte
  R-->>D: « WhatsApp est relié » — ses conversations sont là
```

- **Le même numéro, ou rien** : revenu avec un autre numéro, le passage ne se fait pas et
  l'agrégateur continue de lire, comme pour une boîte revenue avec une autre adresse.
- **Entre la liaison et la bascule**, les deux fournisseurs voient les mêmes messages : le
  webhook du serveur ne reçoit rien pour un canal qui n'a pas basculé, et celui de l'agrégateur
  plus rien ensuite. Aucun message n'entre deux fois, aucun n'est perdu : le filet relit ce qui
  est arrivé pendant la bascule.
- Rien ne bascule sans le geste du dirigeant.

---

## 9. Les choix, tranchés le 2026-12-26

Les neuf de l'épique, puis deux que l'essai ajoute. **Le dirigeant a dit oui aux dix premiers
tels qu'ils étaient proposés** (« Oui pour les dix ») ; il a tranché le onzième à part.

| # | Le choix | Ce que l'essai a montré | Retenu | Écarté |
|---|---|---|---|---|
| 1 | **La continuité** des conversations d'un compte qui passe | L'identifiant de fil en base est celui de l'agrégateur ; il rend celui de WhatsApp ; les 63 groupes connus des deux côtés se retrouvent | Au passage, **renommer les fils en base** avec l'identifiant de WhatsApp, lu chez l'agrégateur avant de le quitter. Les messages ne se relisent pas | Une table de correspondance gardée pour toujours ; un geste du dirigeant pour rapprocher les groupes |
| 2 | **Les pièces en référence** chez l'agrégateur au moment du passage | Une pièce ne se rouvre que trois semaines chez WAHA, et il faudrait traduire l'identifiant de chaque message | **Compléter ce qu'un sujet porte**, puis dire les autres indisponibles : elles n'ont pas été ouvertes et s'effacent à trente jours | Garder le compte de l'agrégateur un mois de plus, pour elles seules |
| 3 | **Où vivent les sessions** | Des fichiers sur le disque ; la session survit à un redémarrage ; 33 Mo pour un compte | **Le disque de la machine**, sauvegardé chiffré chaque nuit | Une base PostgreSQL à côté : un service de plus à tenir, utile seulement à plusieurs serveurs |
| 4 | **Où vont les pièces** que le serveur télécharge | Rien ne se télécharge de lui-même ; à la demande, le fichier vit trois minutes derrière la clé | **Son disque, trois minutes** ; l'application le prend et passe par le dépôt unique | Brancher le serveur sur notre stockage : il contournerait le dépôt, la déduplication et le quota |
| 5 | **Comment l'application joint le serveur** | Sans la clé, tout est refusé sauf `/ping` ; les webhooks signés se vérifient | **Une adresse publique en HTTPS**, la clé dans l'en-tête, le pare-feu fermé à tout le reste ; les webhooks signés dans l'autre sens | Un réseau privé — les fonctions de l'application n'y entrent pas ; des adresses fixes pour l'application — une option payante de plus |
| 6 | **Un proxy** par où sortir | Rien : le poste est sur une connexion ordinaire | **Aucun au départ.** Le compte du dirigeant seul, deux semaines sur le vrai serveur (M51.14), le dira. Le réglage existe, par session | En mettre un d'emblée : un tiers de plus sur le chemin, pour un risque non mesuré |
| 7 | **« Lu » et « en train d'écrire »** avant un envoi | L'envoi est passé sans l'un ni l'autre | **Ni l'un ni l'autre.** « Lu » effacerait les non-lus du téléphone du dirigeant et enverrait un accusé à sa place ; « en train d'écrire » met le compte « en ligne », ce qui peut taire les notifications du téléphone. Relvo n'écrit que dans un fil existant, un message que le dirigeant a voulu | Suivre la documentation de WAHA, écrite pour des envois en nombre |
| 8 | **La promesse « le numéro ne passe pas par Relvo »** | Le numéro est demandé par l'API, le code en revient | **Elle est retirée, et dite** : le numéro est déjà l'identifiant de la messagerie ; le code s'affiche une fois et ne s'écrit nulle part. La politique de confidentialité nomme l'hébergeur à la place de l'agrégateur, quand le premier compte y passe | Garder une page tierce pour tenir la promesse |
| 9 | **Un second moteur en réserve** | Tout ce qui sert à Relvo vient de la matière propre à ce moteur ; en changer demande de relier à nouveau chaque compte | **Non.** La traduction vit dans un seul module, tenu par les exemples ; la réserve, c'est la frontière — l'agrégateur reste derrière elle jusqu'au bout | Écrire dès maintenant pour deux moteurs |
| 10 | **Ce que WhatsApp apporte à la liaison** (M51.12) | L'historique arrive entier, ne se borne pas, n'arrive pas par webhook et se lit par l'API | **Rien, pour personne, pour l'instant.** Le dirigeant avait d'abord pris la proposition — quatorze jours pour un compte neuf, après la mise en service —, puis l'a **bloquée le même jour** : lire deux semaines de WhatsApp pourrait saturer les appels au modèle, et rien ne dit encore ce que cela coûterait | Le lire dès maintenant pour tous ; le lire pour un compte neuf sans l'avoir mesuré |
| 11 | **L'hébergeur** (M51.3) | — | **Tranché par le dirigeant : Hostinger**, payé d'avance — la machine se commande au dernier moment, pour que les deux semaines de M51.14 tombent dans les trente jours remboursables | Scaleway, proposé par l'étude : plus cher ; Railway : son adresse de sortie est partagée |

---

## 10. Ce que l'essai change aux items

- **M51.3** — l'hébergeur est Hostinger, et la machine se commande au dernier moment, juste
  avant M51.14 ; l'image dépend de la machine ; le proxy, le pare-feu, le journal court ; les
  webhooks posés par l'environnement ; la sauvegarde est celle d'un disque qui porte des
  messages.
- **M51.5** — retirer une messagerie, c'est déconnecter la session **puis la supprimer** :
  déconnectée seulement, elle se remet à attendre une liaison.
- **M51.5** — la session porte le nom du canal ; pas de migration au-delà de la valeur `waha`.
- **M51.6** — un seul événement à écouter, `message.any` ; la réaction, l'accusé, la version
  haute définition d'une photo sont laissés ; l'écho d'un envoi se reconnaît à son identifiant.
- **M51.7** — le numéro est dans le message ; la clé d'une conversation directe ne change pas.
- **M51.8** — la description arrive avec le message ; trois semaines pour rouvrir ; une limite
  de temps sur l'appel.
- **M51.11** — la durée de vie d'un code, le nom de l'appareil.
- **M51.12** — bloqué par le dirigeant : aucune lecture de l'historique tant que son coût n'est
  ni borné ni évalué.
- **M51.15** — la traduction des fils, tant que le compte existe chez l'agrégateur.
- **Un item de plus, M51.18** — le filet de la réception.
