#!/usr/bin/env bash
# INSTALLER LE SERVEUR WHATSAPP SUR SA MACHINE (M51.3) — une fois, en root, sur
# un Ubuntu neuf où `deployer.sh` a déjà posé ce dossier. Peut se relancer : ce
# qui est fait n'est pas refait, et les clés en service ne sont jamais retirées.
#
#   /srv/whatsapp/installer.sh <domaine> <adresse de contact>
#
# Ce qu'il fait, dans l'ordre : les paquets, Docker, le pare-feu (SSH et 443,
# rien d'autre), SSH par clé seulement, les correctifs de sécurité automatiques,
# les réglages et leurs secrets (regler.sh), le minuteur de la sauvegarde, puis
# le serveur lui-même. La suite — les réglages de l'application, la sauvegarde,
# la surveillance — est dans README.md.
set -euo pipefail

DOMAINE="${1:?Usage : installer.sh <domaine> <adresse de contact>}"
CONTACT="${2:?Usage : installer.sh <domaine> <adresse de contact>}"
DOSSIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
etape() { printf '\n── %s\n' "$1"; }

[ "$(id -u)" = "0" ] || { echo "À lancer en root." >&2; exit 1; }
# L'image du serveur est figée par son empreinte x86 (compose.yml).
[ "$(uname -m)" = "x86_64" ] || { echo "Cette machine n'est pas en x86_64 : l'image figée ne lui convient pas." >&2; exit 1; }
# shellcheck disable=SC1091
. /etc/os-release
[ "${ID:-}" = "ubuntu" ] || { echo "Prévu pour Ubuntu ; ici : ${ID:-inconnu}." >&2; exit 1; }
for f in compose.yml Caddyfile regler.sh sauvegarder.sh restaurer.sh; do
  [ -f "$DOSSIER/$f" ] || { echo "Il manque $f dans $DOSSIER : lancer deployer.sh d'abord." >&2; exit 1; }
done

etape "Les paquets"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl ufw age rclone sqlite3 openssl unattended-upgrades

etape "Docker"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${UBUNTU_CODENAME:-$VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
docker compose version

etape "Le pare-feu : SSH et 443, rien d'autre"
ufw default deny incoming
ufw default allow outgoing
ufw limit 22/tcp
ufw allow 443/tcp
ufw --force enable

etape "SSH : par clé seulement"
# Jamais sans une clé déjà posée : on ne s'enferme pas dehors.
if [ -s /root/.ssh/authorized_keys ]; then
  # « 00- » : le premier fichier lu l'emporte sur ceux de l'hébergeur.
  cat > /etc/ssh/sshd_config.d/00-relvo.conf <<'FIN'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
FIN
  sshd -t
  systemctl reload ssh
else
  echo "⚠️  Aucune clé dans /root/.ssh/authorized_keys : le mot de passe reste permis."
  echo "    Poser une clé SSH, puis relancer ce script."
fi

etape "Les correctifs de sécurité, d'eux-mêmes"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'FIN'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
FIN

etape "Les réglages et leurs secrets"
chmod 700 "$DOSSIER"
chmod 700 "$DOSSIER"/*.sh
mkdir -p "$DOSSIER/sessions"
"$DOSSIER/regler.sh" "$DOMAINE" "$CONTACT" "$DOSSIER"

etape "Le minuteur de la sauvegarde, chaque nuit"
cat > /etc/systemd/system/relvo-whatsapp-sauvegarde.service <<FIN
[Unit]
Description=Relvo — sauvegarde chiffrée des sessions WhatsApp
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=$DOSSIER/sauvegarder.sh $DOSSIER
FIN
cat > /etc/systemd/system/relvo-whatsapp-sauvegarde.timer <<'FIN'
[Unit]
Description=Relvo — la sauvegarde des sessions WhatsApp, chaque nuit

[Timer]
OnCalendar=*-*-* 03:30:00 Europe/Paris
RandomizedDelaySec=600
Persistent=true

[Install]
WantedBy=timers.target
FIN
# Le modèle du dépôt des sauvegardes : à remplir (README.md, étape 7).
if [ ! -e /root/.config/rclone/rclone.conf ]; then
  install -m 700 -d /root/.config/rclone
  (umask 077; cat > /root/.config/rclone/rclone.conf <<'FIN'
[sauvegardes]
type = s3
provider = Cloudflare
access_key_id =
secret_access_key =
endpoint =
acl = private
no_check_bucket = true
FIN
  )
fi
systemctl daemon-reload
systemctl enable --now relvo-whatsapp-sauvegarde.timer

etape "Le serveur"
cd "$DOSSIER"
docker compose pull --quiet
docker compose up -d
docker compose ps

etape "Répond-il ?"
# Le certificat se demande au premier appel : quelques secondes, parfois une minute.
for _ in $(seq 1 24); do
  if curl -fsS -m 5 -o /dev/null "https://$DOMAINE/ping"; then
    echo "https://$DOMAINE/ping répond."
    echo
    echo "Reste à faire (README.md, à partir de l'étape 6) :"
    echo "  · recopier $DOSSIER/pour-l-application.env dans les réglages de l'application, puis l'effacer ;"
    echo "  · régler la sauvegarde ; brancher la surveillance extérieure."
    exit 0
  fi
  sleep 5
done
echo "⚠️  https://$DOMAINE/ping ne répond pas encore." >&2
echo "    À regarder : l'enregistrement DNS de $DOMAINE pointe-t-il sur cette machine ? le port 443 est-il ouvert" >&2
echo "    dans le pare-feu de l'hébergeur ? Puis : docker compose logs proxy" >&2
exit 1
