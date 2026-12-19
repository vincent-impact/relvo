# M48 — Entrer dans Relvo

**Objectif** — des écrans d'entrée au rendu de la refonte, sans changer le tunnel.
**Dépendances** : M35.

**Pourquoi.** C'est la première chose que l'on voit. Décision : `ecarts`, « Entrer dans Relvo,
dans le nouveau rendu » — proposé par le concepteur, validé en bloc. Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.1.
Planches : `E-*`.

**Ce qui ne change pas.** L'inscription est libre, l'accès s'ouvre quand un administrateur
valide la demande (M21.6) ; les libellés et les messages d'erreur du code ; le message d'un mot
de passe oublié ne dit jamais si l'adresse a un compte ; huit caractères au minimum. Les pages
vivent dans `(shell)/(auth)`, jamais ailleurs.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M48.1 | **Connexion** et son erreur ; Google d'abord, bouton à la forme officielle | `E-Connexion`, `E-Connexion-Erreur` | ⬜ |
| M48.2 | **Inscription**, adresse déjà prise, demande notée, connexion avant l'ouverture de l'accès | `E-Inscription`, `E-Inscription-Existe`, `E-Attente`, `E-Connexion-Attente` | ⬜ |
| M48.3 | **Mot de passe oublié** : e-mail, lien parti, nouveau mot de passe, changé, lien expiré | `E-Oublie`, `E-Envoye`, `E-Nouveau`, `E-Change`, `E-Invalide` | ⬜ |
| M48.4 | **Changer son mot de passe** depuis le Profil | `E-Changer` | 🟡 sur la branche — construit avec le Profil (M44.4) : `/profil/mot-de-passe` |
| M48.5 | **« E-mail vérifié »** : à dessiner dans le même rendu | — | ⬜ **[ouvert]** — non dessiné |

**Écart relevé à l'enregistrement** (2026-12-17) : les libellés des planches reprennent ceux du
code relevés au commit `b7fa86b` ; si un libellé du code et celui d'une planche diffèrent au
moment de construire, c'est un désaccord à signaler, pas à trancher seul.
