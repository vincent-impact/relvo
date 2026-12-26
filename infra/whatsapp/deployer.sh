#!/usr/bin/env bash
# POSER LES FICHIERS DU SERVEUR SUR SA MACHINE (M51.3) — depuis ce poste.
#
#   infra/whatsapp/deployer.sh root@<adresse de la machine>
#
# Ne copie QUE les fichiers du dépôt : ni `.env`, ni les sessions ne sont
# touchés. Ne redémarre rien — après une modification de compose.yml ou du
# Caddyfile, c'est un geste à part (README.md, « Monter la version »).
set -euo pipefail

MACHINE="${1:?Usage : deployer.sh root@<adresse de la machine>}"
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

ssh "$MACHINE" 'install -m 700 -d /srv/whatsapp'
scp -q -p \
  "$ICI/compose.yml" "$ICI/Caddyfile" "$ICI/env.exemple" \
  "$ICI/installer.sh" "$ICI/regler.sh" "$ICI/sauvegarder.sh" "$ICI/restaurer.sh" \
  "$MACHINE:/srv/whatsapp/"
echo "Fichiers posés dans /srv/whatsapp sur $MACHINE."
