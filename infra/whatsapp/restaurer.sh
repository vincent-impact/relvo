#!/usr/bin/env bash
# RESTAURER LES SESSIONS (M51.3) — à la main, jamais d'un minuteur.
#
# L'archive arrive DÉJÀ DÉCHIFFRÉE : la clé privée ne vient pas sur la machine.
# Sur le poste qui la garde :
#     age -d -i <clé privée> sessions-….tar.gz.age > sessions.tar.gz
#     scp sessions.tar.gz root@<machine>:/root/
# puis ici :
#     restaurer.sh /root/sessions.tar.gz [dossier]
#
# Les sessions en place ne sont PAS effacées : elles sont mises de côté, dans
# un dossier daté, à supprimer à la main une fois la restauration vérifiée.
# ⚠️ Une session restaurée reprend là où la sauvegarde l'a laissée : WhatsApp
# peut la refuser si elle a trop vécu depuis — elle se relie alors à nouveau.
set -euo pipefail
umask 077

ARCHIVE="${1:?Usage : restaurer.sh <archive.tar.gz> [dossier]}"
DOSSIER="${2:-/srv/whatsapp}"
set -a
# shellcheck disable=SC1091
. "$DOSSIER/.env"
set +a
SESSIONS="${WAHA_SESSIONS:-$DOSSIER/sessions}"
COMPOSE=(docker compose --project-directory "$DOSSIER" -f "$DOSSIER/compose.yml")

# L'archive est-elle bien une sauvegarde de sessions ? Avant de toucher à rien.
CONTENU="$(tar -tzf "$ARCHIVE")"
grep -q '^sessions/' <<<"$CONTENU" || {
  echo "Cette archive ne contient pas de dossier sessions/ : rien n'est changé." >&2
  exit 1
}

"${COMPOSE[@]}" stop waha
COTE="$SESSIONS.avant-$(date -u +%Y-%m-%d-%H%M%S)"
[ -d "$SESSIONS" ] && mv "$SESSIONS" "$COTE"
mkdir -p "$SESSIONS"
tar -C "$SESSIONS" --strip-components=1 -xzf "$ARCHIVE"
"${COMPOSE[@]}" up -d waha

echo "Sessions restaurées. Les précédentes sont dans : $COTE"
echo "À vérifier : le backoffice de Relvo (« Serveur WhatsApp »), puis un message reçu."
echo "Ensuite : effacer l'archive ($ARCHIVE) et le dossier mis de côté."
