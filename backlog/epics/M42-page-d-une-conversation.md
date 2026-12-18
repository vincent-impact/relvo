# M42 — La page d'une conversation, redessinée

**Objectif** — lire, décider et répondre au même endroit. **Dépendances** : M38, M41.

**Pourquoi.** La décision se prend dans la conversation, plus dans la tâche. Décision :
`ecarts`, « La page d'une conversation : la boîte en en-tête, la tâche en un seul composant ».
Étude : [`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.6.
Planches : `P-*`.

**Ce qui ne change pas.** L'onglet Sujets est le seul endroit où l'on affecte
(`domain/affectation.ts`). La réponse préparée vit dans la zone de réponse, jamais dans le fil,
et ne part jamais seule (invariant n° 9). Une conversation ignorée n'a pas de zone de réponse.
Un e-mail se déplie et se replie ; une ligne de couleur longe les messages d'un même sujet.

**Ce qu'elle ajuste.** M32, livrée et en production, item par item :

- M32.3 l'en-tête et M32.4 la zone de lecture rapide → **M42.1** : le rang disparaît, la boîte
  de réception entre, l'actualité devient « un mot de Relvo ».
- M32.5 les trois onglets → **M42.2**, soulignés et centrés.
- M32.7 la tâche sous son message → **M42.3**, un seul composant, toujours violet.
- M32.8 l'onglet Tâches, M32.9 l'onglet Sujets → **M42.2**, **M42.7**.
- M32.10 le composer → **M42.4**, **M42.5**.
- M32.12 répondre dans un fil à plusieurs → **M42.5**, qui rejoint M49.2.
- M32.6 le fil, M32.11 répondre par e-mail à une personne : voir « Écarts ».

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M42.1 | **L'en-tête** : à qui l'on parle, « Reçu sur … », la nature, un mot de Relvo ; le rang disparaît ; pas de dock | `P-Fil` | 🟡 sur la branche — `conversations/page-entete.tsx`, règles dans `lib/conversation-page.ts` ; l'en-tête part avec la page et laisse une bande collée (`layout/fiche-defilante.tsx`, extrait de la fiche d'un sujet, qui s'en sert aussi) ; dans le fil, l'e-mail en verre, l'étiquette du sujet et son trait (`P-Fil`) ; `boite` entre dans la fiche du domaine |
| M42.2 | **Trois onglets soulignés, centrés** : Fil · Tâches · Sujets | `P-Taches`, `P-Sujets` | 🟡 sur la branche — `ongletsDeConversation`, `compteDesTaches` (`lib/conversation-page.ts`) ; `SegTabs` gagne le mode `comptes` et perd `fort`, qui ne servait plus ; l'onglet Tâches de `P-Taches`. L'onglet Sujets de `P-Sujets` est M42.7 |
| M42.3 | **La tâche dans le fil, un seul composant, toujours violet** : intitulé, décision à prendre et ses choix, « Rédiger la réponse » | `P-Decision`, `P-Decidee` | 🟡 sur la branche — `conversations/tache-du-fil.tsx`, règles `motDeLaTache`, `decisionsAPrendre`, `piedDeLaTache` (`lib/conversation-page.ts`) ; `decision-sheet.tsx` disparaît — le formulaire, son relevé et la ligne de tâche du fil ne font plus qu'un |
| M42.4 | **La réponse préparée** arrive dans la zone de réponse (invariant n° 9) | `P-Brouillon` | 🟡 sur la branche — `conversations/zone-de-reponse.tsx` : la zone de réponse de la page, redessinée (`P-Fil`, `P-Brouillon`, `P-WhatsApp`) ; `RecipientComposer` ne sert plus qu'à l'échange avec Relvo, que M43 redessine |
| M42.5 | **La zone de réponse d'un e-mail** : « De … · À … » toujours ; à plusieurs, « Répondre à tous » ou un seul destinataire, l'adresse sous le nom | `P-Plusieurs` ; rejoint M49.2 | 🟡 sur la branche — `conversations/de-a.tsx` (la ligne, le segment, la feuille « Votre réponse ») ; règles `boitesQuiEcrivent`, `choixDeDestinataires`, `destinatairesDeLaReponse`, `ligneDeReponse` (`lib/conversation-page.ts`) ; `avecDestinataires` dit à qui chaque e-mail d'un fil est parti ; la barre « Répondre » et les puces d'objet disparaissent |
| M42.6 | **Un groupe WhatsApp** | `P-WhatsApp` | 🟡 sur la branche — la bulle du fil (`conversation-thread.tsx`) : verre et violet plein, le nom dans un groupe ; une seule mise en page du fil pour l'e-mail et la messagerie ; l'en-tête (M42.1), la tâche sans bouton (M42.3) et le champ « Message » sans ligne « De … · À … » (M42.4, M42.5) y étaient déjà |
| M42.7 | **L'onglet Sujets** : « Ajouter à un sujet » fait cocher les messages ; un balayage délie ; annulable | `P-Choisir`, `P-Delier` | 🟡 sur la branche — `onglets-conversation.tsx` (la ligne de sujet commune, `SubjectRow`, avec sa précision ; `SwipeRow`) ; le geste « délier » extrait (`hooks/use-deliaison.ts`), partagé avec la fiche d'un sujet ; le fil en choix (`conversation-thread.tsx`) et sa barre ; règles `messagesDansLeSujet`, `noteDesSujets`, `messagesCoches` |
| M42.8 | **La conversation ignorée** : pas de zone de réponse, qui l'a ignorée et pourquoi, « Réactiver » | `P-Ignoree` | 🟡 sur la branche — `conversations/carte-ignoree.tsx`, en tête du fil ; « Réactiver » est le geste de la liste et du menu (`hooks/use-sourdine.ts`) ; règle `motDeLIgnoree` ; `conversations/avis-badges.tsx` retiré |
| M42.9 | **Le menu** de la page | `P-Menu` | 🟡 sur la branche — `conversations/page-menu.tsx`, règle `gestesDuMenu` (`lib/conversation-page.ts`) ; la feuille est celle de la fiche d'un sujet, extraite (`shared/feuille-de-menu.tsx`) ; ignorer et réactiver sont le geste de la liste, extrait (`hooks/use-sourdine.ts`) |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Le choix de l'objet n'est pas dans l'étude.** Aujourd'hui, répondre par e-mail à une
  personne propose les objets en cours et « Nouvel objet » (M32.11). Les planches `P-*` ne
  montrent que « De … · À … ». Sans objet à choisir, on ne peut plus écrire un nouvel e-mail à
  quelqu'un depuis sa conversation : **à vérifier sur `P-Fil` et `P-Brouillon`, et à demander
  si les planches ne le montrent pas.** → **Tranché le 2026-12-18** : il vit dans la feuille
  qu'ouvre « De … · À … » (`ecarts`, « Répondre par e-mail : l'objet se choisit dans la
  feuille »).
- **« De … »** suppose le choix de la boîte d'envoi quand plusieurs peuvent répondre (M24.8) :
  il reste, sous cette forme.
- **L'étiquette de sujet dans le fil** (M32.6) est gardée par l'étude ; l'étiquette « suite » et
  le repli des e-mails ne sont pas redessinés : inchangés.

**Écarts de construction** :

- **Le nom en tête est celui de la conversation** (M42.1) : la personne, le groupe, ou l'objet
  d'un fil à plusieurs ; le **mot de Relvo** est le résumé de son actualité, absent s'il n'y en
  a pas.
- **Les pictogrammes de boîte sont pleins** (M42.1), comme dans la liste (M41.2) ; la planche les
  dessine au trait.
- **Le disque et le nom ne se touchent pas** (M42.9) : c'est le menu qui mène au contact. Après
  « Ignorer la conversation », on reste sur la page, qui dit son nouvel état.
- **L'onglet Tâches compte toutes les tâches, faites comprises** (M42.2), comme sur `P-Taches` ;
  l'interrupteur « Masquer les faites » ne se montre que s'il y en a.
- **Une tâche à plusieurs décisions** (M42.3) nomme chaque décision prise par sa question ; le
  compte « N décisions à prendre » coiffe la première qui reste. **Changer une décision après la
  préparation rallume « Rédiger la réponse »**, qui en refait une. Faite, la tâche garde ses
  décisions, sans bouton. « Autre… » ouvre un champ, qui se valide par « Valider ».
- **Dans le fil, ce qu'on a écrit soi-même porte « M »** (M42.6) dans son disque d'e-mail ; une
  bulle ne nomme qui parle que dans un groupe, une fois par suite. Les pièces jointes ne sont pas
  redessinées.
- **Dans un fil à plusieurs, chaque e-mail dit à qui il est parti** (M42.5) : « à tous », « à X
  seulement », « à vous et à X ».
- **« De » ne propose que les boîtes e-mail reliées** (M42.5), celle de la conversation d'office ;
  avec une seule, il n'y a rien à choisir.
- **Le trombone des planches n'est pas posé** : on ne peut pas encore joindre un fichier à une
  réponse (M20.2), et un bouton sans effet se retire. Il reviendra avec M20.2.
- **Les planches ne montrent ni les sources de la réponse préparée, ni de quoi en demander une
  autre ou l'effacer** : les trois existent (`05` §10.4, M7.7) et sont gardés, sur la ligne de
  l'étiquette « Réponse préparée ».
- **La ligne « De … · À … » dit aussi l'objet quand il n'est pas celui qu'on attend**
  (« Nouvel objet », « Re: … ») : les planches ne le montrent pas, mais un choix fait dans la
  feuille doit rester visible une fois la feuille refermée.
- **Les champs de saisie sont à 16 px** (la zone de réponse, « Autre… », l'objet), contre 14 sur
  les planches : en dessous, Safari zoome sur le champ — la règle des autres champs de la refonte.
- **Après « Choisir le sujet », les trois feuilles qui suivent ne sont pas redessinées**
  (ranger dans un sujet existant ou nouveau, créer le sujet, choisir le sujet) : aucune planche
  `P-*` ne les montre. Elles gardent leur rendu actuel.
- **« Sans sujet » ne se compte plus dans un cadre** : la phrase sous la liste le dit (« 3
  messages de cette conversation ne sont dans aucun sujet. »), sur le modèle de celle de la
  planche. Les tâches sans sujet se lisent dans l'onglet Tâches.
- **La carte d'une conversation ignorée dit aussi la raison écrite par Relvo et ce qu'elle
  n'importe plus** (M25.10), que la planche `P-Ignoree` ne montre pas : les deux se lisaient en
  tête du fil et ne se lisent nulle part ailleurs.
- **Un sujet qui ne tient aucun message de la conversation ne se délie pas** (M42.7) : sa ligne
  ouvre sa fiche, sans balayage — il n'y a rien à en sortir.
- **Le balayage au doigt n'a pas été rejoué sur téléphone** (délier, M42.7), ni le flou du verre,
  que le rendu sans écran ne montre pas.
