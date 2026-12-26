#!/usr/bin/env bash
# LES RÉGLAGES DE LA MACHINE (M51.3) — écrit `.env` à côté de compose.yml, en
# tirant les secrets au hasard, et écrit À PART ce que l'application doit
# recevoir. Sans effet si `.env` existe : on ne retire jamais une clé en
# service par mégarde (pour en changer, voir README.md, « Changer les clés »).
#
#   regler.sh <domaine> <adresse de contact> [dossier]
#
# Rien n'est affiché : les secrets ne passent ni par l'écran ni par un journal.
set -euo pipefail
umask 077

DOMAINE="${1:?Usage : regler.sh <domaine> <adresse de contact> [dossier]}"
CONTACT="${2:?Usage : regler.sh <domaine> <adresse de contact> [dossier]}"
DOSSIER="${3:-/srv/whatsapp}"
REGLAGES="$DOSSIER/.env"
POUR_L_APPLICATION="$DOSSIER/pour-l-application.env"

if [ -e "$REGLAGES" ]; then
  echo "Les réglages existent déjà ($REGLAGES) : rien n'est changé."
  exit 0
fi

hasard() { openssl rand -hex "$1"; }
CLE="$(hasard 32)"
SIGNATURE="$(hasard 32)"
# Le serveur ne garde que le hachage de la clé.
HACHAGE="$(printf '%s' "$CLE" | sha512sum | cut -d' ' -f1)"

cat > "$REGLAGES" <<FIN
WAHA_DOMAINE=$DOMAINE
CONTACT_CERTIFICAT=$CONTACT
WAHA_CLE_HACHEE=$HACHAGE
WAHA_WEBHOOK_HMAC_KEY=$SIGNATURE
WAHA_TABLEAU_UTILISATEUR=u$(hasard 8)
WAHA_TABLEAU_MOT_DE_PASSE=$(hasard 24)
SAUVEGARDE_CLE_PUBLIQUE=
SAUVEGARDE_DESTINATION=
SAUVEGARDE_JOURS=14
SAUVEGARDE_TEMOIN_URL=
FIN

# Ce que l'application reçoit, et elle seule : à recopier dans ses réglages,
# puis à EFFACER d'ici (README.md, étape 5). La clé en clair ne reste pas sur
# la machine.
cat > "$POUR_L_APPLICATION" <<FIN
WAHA_URL=https://$DOMAINE
WAHA_API_KEY=$CLE
WAHA_WEBHOOK_HMAC_KEY=$SIGNATURE
FIN

echo "Réglages écrits : $REGLAGES"
echo "À recopier dans les réglages de l'application, puis à effacer : $POUR_L_APPLICATION"
