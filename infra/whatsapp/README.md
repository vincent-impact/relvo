# Le serveur WhatsApp

Relvo lit et écrit dans WhatsApp par un serveur que l'organisation héberge : **WAHA** (moteur
GOWS), sur une machine à part, derrière un proxy HTTPS. C'est le seul processus permanent du
projet. Ce dossier porte de quoi le lancer, le sauvegarder et le réparer ; l'application le
joint par `server/waha/` (`CLAUDE.md`, « Architecture »).

```
le téléphone ⇄ WhatsApp ⇄ ┌ la machine ───────────────────────────┐
                          │ proxy HTTPS (443) → WAHA → sessions/ │ ⇄ app.relvo.net
                          └───────────────────────────────────────┘
                                         │ chaque nuit, chiffré
                                         ▼ hors de la machine
```

**Ce que la machine détient** : pour chaque WhatsApp relié, de quoi le lire et y écrire, et
**des années de ses messages en clair**. Son disque et ses sauvegardes se traitent comme la
base de production.

| Fichier | Ce qu'il fait |
|---|---|
| `compose.yml` | Le serveur et son proxy, **versions figées** par étiquette et empreinte |
| `Caddyfile` | Le proxy : le certificat, et ne laisser passer que `/ping` et l'API |
| `env.exemple` | La forme des réglages de la machine (`.env`, jamais au dépôt) |
| `deployer.sh` | Depuis ce poste : pose ces fichiers sur la machine |
| `installer.sh` | Sur la machine, une fois : paquets, pare-feu, SSH, réglages, minuteur, lancement |
| `regler.sh` | Écrit `.env` et tire les secrets au hasard — sans jamais les afficher |
| `sauvegarder.sh` | Chaque nuit : copie cohérente, chiffrée, déposée hors de la machine |
| `restaurer.sh` | À la main : remet des sessions sauvegardées |
| `compose.local.yml` | Le même serveur sur ce poste, pour développer contre lui |

## Mettre en service

À faire une fois, dans l'ordre. Les étapes 1 à 3 et 6 à 8 sont des gestes du dirigeant : elles
créent ou règlent une ressource **au nom de l'organisation**.

**1. Commander la machine.** Chez Hostinger, la formule à deux processeurs et 8 Go. À vérifier
avant de payer :

- le centre de données est en France, sinon dans l'Union européenne ;
- la machine a une adresse IPv4 **à elle seule** ;
- les conditions du remboursement sous trente jours ;
- le compte est au nom de l'organisation ;
- le système est **Ubuntu 24.04**, sans panneau de gestion ;
- une **clé SSH** est posée à la commande (celle du dirigeant) — pas de mot de passe.

**2. Donner son adresse au serveur.** Chez le gestionnaire du domaine `relvo.net`, un
enregistrement `A` : `whatsapp` → l'adresse IPv4 de la machine. Attendre qu'il réponde :

```bash
dig +short whatsapp.relvo.net
```

**3. Ouvrir le pare-feu de l'hébergeur**, s'il en a un dans son panneau : les ports `22` et
`443` en entrée, rien d'autre. Le port `80` reste fermé.

**4. Poser les fichiers**, depuis ce poste :

```bash
infra/whatsapp/deployer.sh root@<adresse de la machine>
```

**5. Installer**, toujours depuis ce poste :

```bash
ssh root@<adresse de la machine> /srv/whatsapp/installer.sh whatsapp.relvo.net <adresse e-mail de contact>
```

Le script se termine par « `https://whatsapp.relvo.net/ping` répond ». S'il dit que non, il dit
aussi quoi regarder ; il peut se relancer.

**6. Donner les clés à l'application.** Le script a écrit sur la machine
`/srv/whatsapp/pour-l-application.env` : trois lignes — `WAHA_URL`, `WAHA_API_KEY`,
`WAHA_WEBHOOK_HMAC_KEY`. Les recopier dans les réglages de **production** de l'application,
redéployer, puis effacer le fichier :

```bash
ssh root@<adresse de la machine> shred -u /srv/whatsapp/pour-l-application.env
```

⚠️ **Ne pas poser `WHATSAPP_FOURNISSEUR=waha`** à cette étape : ce réglage envoie **tout nouveau
WhatsApp** vers ce serveur (M51.16). Sans lui, la production continue comme avant, et le serveur
attend.

**7. Régler la sauvegarde.** ⚠️ **Reportée** par le dirigeant à la mise en service : le
minuteur est coupé sur la machine (`systemctl is-enabled relvo-whatsapp-sauvegarde.timer` dit
`disabled`), et seule la sauvegarde hebdomadaire de l'hébergeur tourne. La paire de clés existe
déjà ; la clé publique est dans `.env`. Pour la mettre en place le jour venu, reprendre à la
création du bucket, puis `systemctl enable --now relvo-whatsapp-sauvegarde.timer`.

- Sur le poste du dirigeant, tirer la paire de clés, **une fois** :

  ```bash
  age-keygen -o relvo-whatsapp-sauvegarde.cle
  ```

  Le fichier porte la clé privée : il va dans le gestionnaire de mots de passe, et **jamais sur
  la machine**. La ligne `# public key: age1…` donne la clé publique.
- Chez l'hébergeur du stockage de l'organisation, créer un bucket à part, privé
  (`relvo-whatsapp-sauvegardes`), **dans la même juridiction que celui de l'application**
  (l'Union européenne), et un jeton **limité à ce bucket**, en lecture et écriture.
- Sur la machine, remplir `/root/.config/rclone/rclone.conf` (l'identifiant du jeton, son
  secret, et l'adresse du stockage — celle de la juridiction du bucket), puis dans
  `/srv/whatsapp/.env` :

  ```
  SAUVEGARDE_CLE_PUBLIQUE=age1…
  SAUVEGARDE_DESTINATION=sauvegardes:relvo-whatsapp-sauvegardes
  ```

- L'essayer tout de suite, sans attendre la nuit :

  ```bash
  ssh root@<adresse de la machine> /srv/whatsapp/sauvegarder.sh
  ```

  Elle doit répondre « Sauvegarde déposée : … ».

**8. Brancher la surveillance extérieure.** Un service hors de la machine et hors de
l'application appelle `https://whatsapp.relvo.net/ping` toutes les une à cinq minutes, et écrit
à l'administrateur quand il ne répond plus. Sans lui, une panne ne se sait qu'au passage
suivant d'un cron, soit jusqu'à une demi-journée plus tard. S'il sait attendre un appel (un
« témoin »), lui en créer un par jour et poser son adresse dans `SAUVEGARDE_TEMOIN_URL` : il
s'inquiétera aussi le jour où la sauvegarde ne passe plus.

**9. Vérifier.**

```bash
curl -s https://whatsapp.relvo.net/ping                                    # {"message":"pong"}
curl -s -o /dev/null -w '%{http_code}\n' https://whatsapp.relvo.net/api/sessions   # 401 : la clé est exigée
curl -s -o /dev/null -w '%{http_code}\n' https://whatsapp.relvo.net/dashboard      # 404 : coupé
```

Puis, dans le backoffice de Relvo, la carte **« Serveur WhatsApp »** dit « Répond » et sa
version.

## Y amener un compte

Le serveur en service, un WhatsApp que l'agrégateur lit encore y passe par un geste de son
dirigeant, que Relvo lui **propose** :

```bash
pnpm --filter web whatsapp:passer <e-mail du compte>
```

Il reçoit une question de Relvo, relie son téléphone à nouveau par un code, et son canal
bascule : ses conversations restent, rien ne se relit, l'ancien compte est retiré chez
l'agrégateur. Tant qu'il n'a pas fait le geste, rien ne change pour lui. `--retirer` défait une
proposition faite à tort. Le script refuse si le serveur ne répond pas.

## Ce que Relvo surveille de lui-même

- **Le backoffice** (`/admin`, « Serveur WhatsApp ») : répond-il, sa version, et combien de
  messageries sont reliées, à reconnecter, bloquées par WhatsApp. Une ligne rouge « Sessions
  sans messagerie » dit qu'une session lit un WhatsApp que plus aucun compte ne porte : à
  retirer (plus bas).
- **Les deux crons** (le matin et la mi-journée) demandent au serveur où il en est, corrigent le
  statut qu'un webhook perdu a laissé faux, et **écrivent aux administrateurs** quand il ne
  répond pas — une fois par jour.
- **Un webhook** dit quand WhatsApp refuse la version du serveur : les administrateurs
  reçoivent « Le serveur WhatsApp doit être mis à jour ».
- **La fiche du dirigeant** dit « Service interrompu » tant que le serveur ne répond pas : il
  n'a rien à faire.

## Quand le serveur ne répond pas

Depuis ce poste, `ssh root@<adresse de la machine>`, puis dans `/srv/whatsapp` :

```bash
docker compose ps                      # les deux conteneurs tournent-ils ?
docker compose logs --tail 50 waha     # ce que dit le serveur
docker compose logs --tail 50 proxy    # ce que dit le proxy (le certificat, surtout)
docker compose up -d                   # relance ce qui est arrêté
df -h /srv                             # le disque est-il plein ?
```

Un redémarrage ne perd aucune session : elles reprennent d'elles-mêmes en quelques secondes,
et Relvo relit ce qui est arrivé entre-temps. Si la machine elle-même ne répond plus, la
redémarrer depuis le panneau de l'hébergeur.

## Monter la version

Jamais d'elle-même : une version nouvelle peut changer la forme des messages, et WhatsApp
finit par refuser une version trop ancienne. C'est un geste, en quatre temps.

1. **Lire ce qui change** dans le journal des versions du serveur, entre la version en service
   et la nouvelle.
2. **L'essayer sur ce poste** : changer l'étiquette dans `compose.local.yml`, relancer, et
   passer les tests de l'application (`pnpm --filter web test`) — ils rejouent les formes de
   messages gardées dans l'étude.
3. **Figer la nouvelle version** dans `compose.yml`, étiquette **et** empreinte, et commiter :

   ```bash
   docker buildx imagetools inspect devlikeapro/waha:gows-<version>    # la ligne « Digest »
   ```

4. **La poser**, après une sauvegarde :

   ```bash
   ssh root@<adresse de la machine> /srv/whatsapp/sauvegarder.sh
   infra/whatsapp/deployer.sh root@<adresse de la machine>
   ssh root@<adresse de la machine> 'cd /srv/whatsapp && docker compose pull && docker compose up -d'
   ```

**Ce qu'on vérifie après** : `/ping` répond ; le backoffice dit la nouvelle version et autant
de messageries reliées qu'avant ; un message reçu sur le WhatsApp du dirigeant entre dans
Relvo ; une réponse part. Si quelque chose manque : remettre l'ancienne étiquette et son
empreinte, reposer, relancer — et restaurer la sauvegarde si les sessions ne reviennent pas.

Le proxy se monte de la même façon (`caddy:<version>` et son empreinte). Après une
modification du seul `Caddyfile`, le reposer puis `docker compose restart proxy` — et repasser
les trois appels de l'étape 9, plus celui-ci, qui doit répondre `404` même avec la clé :

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "X-Api-Key: <la clé>" https://whatsapp.relvo.net/api/server/environment
```

## Restaurer une sauvegarde

Sur le poste qui garde la clé privée — elle ne va jamais sur la machine :

```bash
# 1. prendre la sauvegarde voulue dans le bucket, puis la déchiffrer
age -d -i relvo-whatsapp-sauvegarde.cle sessions-AAAA-MM-JJ-HHMM.tar.gz.age > sessions.tar.gz
# 2. la porter sur la machine et la remettre
scp sessions.tar.gz root@<adresse de la machine>:/root/
ssh root@<adresse de la machine> /srv/whatsapp/restaurer.sh /root/sessions.tar.gz
```

Le script arrête le serveur, **met de côté** les sessions en place (un dossier
`sessions.avant-…`), remet celles de l'archive et relance. Une fois le backoffice vérifié,
effacer l'archive en clair — sur la machine **et** sur le poste — et le dossier mis de côté.

⚠️ Une session restaurée reprend là où la sauvegarde l'a laissée. WhatsApp peut la refuser si
elle a trop vécu depuis : la messagerie passe alors « à reconnecter », et le dirigeant la relie
à nouveau par le parcours.

## Retirer une session sans messagerie

Le backoffice en compte une : une session vit sur le serveur sans qu'aucun compte la porte.
Elle garde un WhatsApp relié pour rien. Sur la machine :

```bash
cd /srv/whatsapp/sessions/gows && ls      # le nom de chaque session est l'identifiant de son canal
```

La retirer par l'API du serveur, pas en effaçant son dossier — c'est ce qui retire l'appareil
du WhatsApp concerné : `POST /api/sessions/<nom>/logout`, puis `DELETE /api/sessions/<nom>`,
avec la clé de l'application dans l'en-tête `X-Api-Key`.

## Changer les clés

La clé d'API ou la clé des webhooks a pu fuir : en tirer de nouvelles, sans toucher aux
sessions.

```bash
ssh root@<adresse de la machine>
cd /srv/whatsapp && mv .env .env.ancien
./regler.sh whatsapp.relvo.net <adresse e-mail de contact>
# reporter dans le nouveau .env les quatre lignes SAUVEGARDE_… de l'ancien, puis :
docker compose up -d && shred -u .env.ancien
```

Puis l'étape 6 : les nouvelles valeurs dans les réglages de l'application, un redéploiement,
le fichier effacé. Entre les deux, l'application ne joint plus le serveur : quelques minutes,
que le filet de la réception rattrape.

## Ce qui est vérifié, et ce qui ne l'est pas

**Vérifié sur ce poste**, avec ces fichiers : le proxy ne laisse passer que `/ping` et l'API, et
refuse les réglages et l'arrêt du serveur même avec la clé ; le serveur n'a aucun port publié ;
son journal ne porte aucun identifiant tiré au hasard ; un redémarrage complet rend ses
sessions ; une sauvegarde prise pendant qu'il tourne est cohérente, chiffrée, et purge les
anciennes ; une session supprimée revient par la restauration.

**À vérifier sur la machine**, la première fois : `installer.sh` lui-même, qui n'a jamais
tourné ; le certificat obtenu avec le seul port 443 ; le dépôt de la sauvegarde dans le vrai
bucket ; et **une session reliée à un téléphone, restaurée, qui lit encore**.
