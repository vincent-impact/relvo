# M48 — Entrer dans Relvo

**Objectif** — des écrans d'entrée au rendu de la refonte, sans changer le tunnel.
**Dépendances** : M35.

**Pourquoi.** C'est la première chose que l'on voit. Décision : `ecarts`, « Entrer dans Relvo,
dans le nouveau rendu » — proposé par le concepteur, validé en bloc. Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.1.
Planches : `E-*`.

**Ce qui ne change pas.** L'inscription est libre, l'accès s'ouvre quand un administrateur
valide la demande (M21.6) ; le message d'un mot de passe oublié ne dit jamais si l'adresse a un
compte ; huit caractères au minimum. Les pages vivent dans `(shell)/(auth)`, jamais ailleurs.
**Les mots sont ceux des planches** (tranché le 2026-12-20, `ecarts`, « Entrer dans Relvo : les
mots des planches, et « E-mail vérifié » ») : « e-mail » partout, des phrases courtes, Relvo à
la première personne.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M48.1 | **Connexion** et son erreur ; Google d'abord, bouton à la forme officielle | `E-Connexion`, `E-Connexion-Erreur` | 🟡 sur la branche — `auth/login-form.tsx`, sur l'écran commun `auth/ecran-d-entree.tsx` ; mots, adresses et refus dans `lib/entree.ts` ; le bandeau dans `auth/form-bits.tsx` ; `auth/google-button.tsx` à la forme officielle |
| M48.2 | **Inscription**, adresse déjà prise, demande notée, connexion avant l'ouverture de l'accès | `E-Inscription`, `E-Inscription-Existe`, `E-Attente`, `E-Connexion-Attente` | 🟡 sur la branche — `auth/signup-form.tsx` ; « Votre demande est notée. » sur l'écran d'une nouvelle (`EcranDeNouvelle`, `auth/ecran-d-entree.tsx`) ; l'adresse de la demande suit dans un témoin (`TEMOIN_DE_DEMANDE`), `direDeLAttente` |
| M48.3 | **Mot de passe oublié** : e-mail, lien parti, nouveau mot de passe, changé, lien expiré | `E-Oublie`, `E-Envoye`, `E-Nouveau`, `E-Change`, `E-Invalide` | 🟡 sur la branche — `auth/forgot-password-form.tsx`, `auth/reset-password-form.tsx`, « Ce lien ne marche plus. » écrit une fois (`auth/lien-perime.tsx`) ; `direDeLEnvoi` |
| M48.4 | **Changer son mot de passe** depuis le Profil | `E-Changer` | 🟡 sur la branche — construit avec le Profil (M44.4) : `/profil/mot-de-passe` |
| M48.5 | **« E-mail vérifié »** : sur le modèle de « C'est changé. » — une icône, « Votre e-mail est vérifié. », « Continuer » ; un lien qui ne vaut plus montre « Ce lien ne marche plus. » | l'écran rendu ; `E-Change` et `E-Invalide` pour le modèle | 🟡 sur la branche — tranché le 2026-12-20 ; `(auth)/verifier-email/page.tsx`, sur `EcranDeNouvelle` et `auth/lien-perime.tsx` |

**Écart relevé à l'enregistrement** (2026-12-17) : les libellés des planches reprennent ceux du
code relevés au commit `b7fa86b` ; si un libellé du code et celui d'une planche diffèrent au
moment de construire, c'est un désaccord à signaler, pas à trancher seul. **Signalé et tranché
le 2026-12-20** : ils différaient (« email » contre « e-mail », des phrases plus longues, un
ton impersonnel) ; les mots des planches l'emportent.

**Écarts de construction** (2026-12-20) :

- **M48.1 — Le bouton Google suit les règles de marque de Google, pas la planche** : la planche
  l'écrit en gras et sans logo ; la règle demande le « G » en couleurs sur fond blanc, le filet,
  le texte sombre. Il garde la pilule et la hauteur des autres boutons, ce que la règle permet.
  **Sa police reste celle de l'application**, et non celle de Google : à confirmer lors de la
  vérification de l'application par Google.
- **M48.1 — Le mot de passe ne revient jamais après un refus.** La planche `E-Connexion-Erreur`
  le montre encore écrit ; un mot de passe ne repasse pas par le serveur pour être réaffiché.
  L'adresse reste, le champ du mot de passe est vide, cerné de rouge, et reprend la main.
- **M48.1 — Google passe sous le formulaire après un refus**, comme la planche ; quand l'accès
  n'est pas encore ouvert (M48.2), il se retire : y passer ne changerait rien.
- **M48.1 — « Adresse e-mail invalide »** : le message de validation, qu'aucune planche ne
  montre, suit la décision sur les mots.
- **M48.2 — L'adresse d'une demande ne passe pas par l'adresse de la page.** Elle suit dans un
  témoin que seul le serveur lit, un quart d'heure, sur cette page seulement. **Sans lui** — une
  demande venue par Google, une page rouverte plus tard —, la phrase tient sans l'adresse :
  « Vous recevrez un e-mail dès que votre accès sera prêt. »
- **M48.2 — Google ne se montre plus après un refus d'inscription** (`E-Inscription-Existe` ne
  le dessine pas), ni sur la connexion quand l'accès attend (`E-Connexion-Attente`).
- **M48.2 — Le mot de passe se retape après « Un compte existe déjà »**, pour la raison de
  M48.1 ; le prénom, le nom et l'adresse restent, l'adresse cernée de rouge.
- **M48.3 — Un lien qui ne vaut plus change d'écran.** Sans jeton dans l'adresse, la page montre
  aussitôt « Ce lien ne marche plus. » ; avec un jeton expiré ou déjà utilisé, on ne le sait
  qu'en enregistrant : le formulaire laisse alors la place au même écran, sans bandeau.
- **M48.3 — Les e-mails eux-mêmes ne sont pas redessinés** (le lien de réinitialisation,
  l'adresse à vérifier, l'accès ouvert) : l'épique porte sur les écrans. Leur gabarit et leurs
  mots sont ceux d'avant — « email » compris.
- **M48.5 — Un lien de vérification qui ne vaut plus ne propose rien à refaire** : « Ce lien ne
  marche plus. » y dit seulement « Il est incomplet ou il a expiré. » et ramène à la connexion.
  Il n'existe pas de geste pour redemander ce lien ; en créer un n'est pas dans l'épique.
- **M48.5 — « Continuer » mène à l'application** : connecté, on y entre ; sinon elle renvoie à
  la connexion, ou à l'attente tant que l'accès n'est pas ouvert.
- **L'ancienne carte du tunnel est retirée** (`auth/auth-card.tsx`) avec son dernier écran.
