#!/usr/bin/env bash
# LA SAUVEGARDE DES SESSIONS (M51.3) — chaque nuit, par son minuteur.
#
# Ce disque porte, pour chaque WhatsApp relié, de quoi le lire et y écrire, et
# ses messages en clair : la sauvegarde se traite comme celle de la base.
#   · une copie COHÉRENTE : chaque base est copiée par SQLite lui-même, pendant
#     que le serveur tourne — jamais un fichier pris au vol ;
#   · chiffrée ICI, avec une clé publique : la machine sait chiffrer, pas
#     déchiffrer. La clé privée ne vient jamais sur elle ;
#   · déposée HORS de la machine, puis effacée d'ici ;
#   · gardée un nombre de jours, pas davantage.
#
#   sauvegarder.sh [dossier]        (le dossier qui porte .env et sessions/)
set -euo pipefail
umask 077

DOSSIER="${1:-/srv/whatsapp}"
set -a
# shellcheck disable=SC1091
. "$DOSSIER/.env"
set +a
SESSIONS="${WAHA_SESSIONS:-$DOSSIER/sessions}"

if [ -z "${SAUVEGARDE_CLE_PUBLIQUE:-}" ] || [ -z "${SAUVEGARDE_DESTINATION:-}" ]; then
  echo "La sauvegarde n'est pas réglée : SAUVEGARDE_CLE_PUBLIQUE et SAUVEGARDE_DESTINATION, dans .env." >&2
  exit 1
fi
JOURS="${SAUVEGARDE_JOURS:-14}"

TRAVAIL="$(mktemp -d "$DOSSIER/sauvegarde.XXXXXX")"
trap 'rm -rf "$TRAVAIL"' EXIT
COPIE="$TRAVAIL/sessions"
mkdir -p "$COPIE"

bases=0
while IFS= read -r -d '' fichier; do
  relatif="${fichier#"$SESSIONS"/}"
  mkdir -p "$COPIE/$(dirname "$relatif")"
  case "$fichier" in
    # Le journal d'écriture et son index : la copie de la base les contient.
    *-wal | *-shm) ;;
    *.db | *.sqlite3)
      sqlite3 "$fichier" ".timeout 20000" ".backup '$COPIE/$relatif'"
      [ "$(sqlite3 "$COPIE/$relatif" 'PRAGMA integrity_check;')" = "ok" ] || {
        echo "La copie de $relatif est abîmée : sauvegarde abandonnée." >&2
        exit 1
      }
      bases=$((bases + 1))
      ;;
    *) cp -p "$fichier" "$COPIE/$relatif" ;;
  esac
done < <(find "$SESSIONS" -type f -print0)

NOM="sessions-$(date -u +%Y-%m-%d-%H%M).tar.gz.age"
tar -C "$TRAVAIL" -czf - sessions | age -r "$SAUVEGARDE_CLE_PUBLIQUE" -o "$TRAVAIL/$NOM"
rclone copyto "$TRAVAIL/$NOM" "$SAUVEGARDE_DESTINATION/$NOM"
# Ce qui a passé l'âge s'en va — seulement nos sauvegardes.
rclone delete "$SAUVEGARDE_DESTINATION" --min-age "${JOURS}d" --include "sessions-*.tar.gz.age"

echo "Sauvegarde déposée : $NOM ($bases bases, $(du -h "$TRAVAIL/$NOM" | cut -f1))"
# Le témoin : une surveillance extérieure s'inquiète le jour où il ne vient plus.
if [ -n "${SAUVEGARDE_TEMOIN_URL:-}" ]; then
  curl -fsS -m 10 -o /dev/null "$SAUVEGARDE_TEMOIN_URL" || echo "Le témoin n'a pas répondu." >&2
fi
