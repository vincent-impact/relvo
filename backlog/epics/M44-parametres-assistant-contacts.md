# M44 — Paramètres, Assistant, Contacts

**Objectif** — une page de réglages courte, et un annuaire qui rappelle l'activité.
**Dépendances** : M35, M36. **Débloque** M45.

**Pourquoi.** Le menu « Plus » portait mal son nom ; Canaux, Usage et Rechercher n'ont plus de
raison d'être des pages. Décision : `ecarts`, « Le menu devient une page : « Paramètres », cinq
entrées ». Étude : [`etudes/refonte/`](../etudes/refonte/README.md) —
`refonte-specifications.md` §4.8, §4.9. Planches : `M-Menu*`, `M-Assistant*`, `M-Profil`,
`M-Contact*`.

**Ce qui ne change pas.** L'usage se montre en pourcentage, jamais en euros (invariant n° 38).
Un abonnement de notification par appareil. L'assistant coupé, les messages arrivent quand même.
Le canal par lequel un contact nous joint se déduit du dernier message reçu de lui (M24.8).
Relvo ne rebaptise pas une fiche : compléter n'est jamais remplacer (`PITFALLS.md` #88).

**Ce qu'elle remplace.** Le menu latéral de M18.2 et ses quatre pages (Canaux, Profil,
Préférences, Usage), la recherche transverse `/recherche`, et la carte « Espace » de l'Usage
(M25.7), qui passe dans Assistant.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M44.1 | **Paramètres, une page du dock** : la carte du compte, cinq entrées (Activités, Contacts, Bilan, Parcours, Assistant), « Se déconnecter ». Une entrée dit quand elle demande l'attention | `M-Menu`, `M-Menu-Alerte` | 🟡 sur la branche — la page existe (M35.5) : le compte, une ligne par page, « Se déconnecter ». Restent les cinq entrées de la planche (Activités, Bilan et Parcours arrivent avec M37, M47, M46), les chiffres et l'alerte |
| M44.2 | **L'entrée du Backoffice** pour les administrateurs | Un administrateur atteint `/admin` depuis Paramètres | ✅ sur la branche (M35.5) — tranché le 2026-12-17 : dans Paramètres, à la fin, comme dans le menu ; montrée seulement si le rôle est en base et dans le jeton |
| M44.3 | **Assistant** : l'assistant, les notifications de ce téléphone, l'espace en pourcentage ; cas limites (coupé, iPhone sans l'application, espace plein) | `M-Assistant`, `M-Assistant-Limites` | ⬜ |
| M44.4 | **Profil** : prénom, nom, e-mail, mot de passe | `M-Profil`, `E-Changer` | ⬜ |
| M44.5 | **L'annuaire** : recherche « Nom ou entreprise », onglets Contacts · Groupes, « Ajouter un contact », par lettre, points d'activité | `M-Contacts`, `M-Contacts-Recherche`, `M-Contacts-Vide` | ⬜ |
| M44.6 | **Les groupes WhatsApp** : un groupe s'ouvre sur sa conversation ; un groupe ignoré le dit | `M-Contacts-Groupes` | ⬜ |
| M44.7 | **La fiche d'un contact** : nom, entreprise, rôle, puce d'activité, mot de Relvo, sa conversation, ses coordonnées, ses sujets en cours, une note | `M-Contact` | ⬜ **[ouvert]** — voir « À trancher » |
| M44.8 | **Modifier, créer, supprimer un contact** ; ses activités | `M-Contact-Modifier`, `M-Contact-Nouveau` | ⬜ |
| M44.9 | **Le retrait** de Canaux, Usage, Rechercher, Préférences comme pages ; le plafond mensuel de l'Usage n'est pas repris | Leurs adresses redirigent (M35.5) | ⬜ |

**À trancher avant de construire.**

- **M44.7**, la cinquième des sept décisions : la fiche montre la conversation du contact et ses
  sujets en cours, que l'étude oppose à une règle « purement informative ».

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **La règle « purement informative » ne se retrouve pas au dépôt.** L'étude la cite dans
  `contacts/[id]/page.tsx` ; ni ce fichier, ni `apps/web/src`, ni `conception/01` et `04` ne
  portent ces mots. Ce que le dépôt pose, c'est : « la mémoire courte vit sur la conversation,
  jamais sur la fiche du contact » (M30). La question à trancher reste — que montre la fiche —
  mais elle ne tient à aucun invariant numéroté : à reformuler avec le dirigeant.
- **« Le mot de Relvo » sur la fiche** : s'il s'agit de l'actualité de sa conversation, il se
  lit de la conversation et ne s'écrit pas sur la fiche (même règle de M30).
- **Le plafond mensuel d'inférence** n'a plus d'écran côté client (M26.3 ne sera pas
  construit) ; l'invariant n° 38 reste vrai pour ce qui s'affiche. Le backoffice continue de
  lire le coût par compte, et le disjoncteur par compte reste M14.5.
- **M12.13** (prévenir quand la connexion WhatsApp est rompue) rejoint « une entrée dit quand
  elle demande l'attention » : l'alerte de M44.1 et la boîte à reconnecter de M45.5 en sont la
  face à l'écran, la notification push reste M12.13.
