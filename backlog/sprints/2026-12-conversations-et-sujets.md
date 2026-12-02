# Chantier « Conversations, sujets et tâches » — M30 à M33, 1ᵉʳ décembre 2026

## Démarrage à froid — à lire en premier

> ⬜ **Tout est conçu, rien n'est construit.** Le 2026-12-01, une session de conception avec le
> dirigeant a refondu le modèle conversation / sujet / tâche, sur le retour unanime des testeurs
> de la bêta : Relvo mélange dans un même sujet des conversations sans rapport. Aucun fichier de
> code n'a été touché, aucune migration n'existe. **La prochaine action est de construire M30**,
> sur le mot du dirigeant.

**Où sont les choses.**

- **Le modèle et ses schémas** : [`etudes/conversations-et-sujets/`](../etudes/conversations-et-sujets/README.md).
  Le `README.md` porte le modèle en clair avec ses schémas ; `schemas/modele.html` est l'image
  unique à ouvrir dans un navigateur, maquettes d'écrans comprises ; `schemas/existant-…html`
  montre le chemin d'un message **avant** la refonte.
- **Le quoi construire** : `epics/M30` (la conversation par personne), `M31` (la lecture en cinq
  questions), `M32` (la page d'une conversation), `M33` (les tâches et le calendrier).
- **Le pourquoi** : `ecarts`, cinq entrées du 2026-12-01, de « Une conversation, c'est une
  personne sur un canal » à « Quatre simulations sur les mêmes sept jours ».
- `conception/` **n'a pas bougé** et décrit toujours l'existant : chaque tranche livrée y écrit
  ce qu'elle change, dans le même commit.

**Ce qui est tranché, à ne pas rouvrir.**

- Une conversation, c'est une personne sur un canal ; par e-mail à plusieurs, c'est le fil, et
  **le fil décide**.
- Un message se range seul, jamais une conversation entière ; il appartient à un seul sujet, ou
  à aucun.
- Cinq questions en une lecture : continuité, liaison, ouverture, action, résolution. L'ouverture
  est séparée de l'action et se pose dès le premier message. Dans le doute, pas de sujet.
- Une tâche suit son message et peut vivre sans sujet. Rien ne s'affiche pour dire « sans
  sujet ».
- On affecte à un seul endroit : l'onglet Sujets de la conversation.
- La liste se lit en À traiter, À classer, Ignorées ; le calendrier en Aujourd'hui, À faire, En
  retard.
- La mémoire courte vit sur la conversation, **jamais sur la fiche du contact**.
- L'éclatement d'un sujet de production en plusieurs sujets est voulu.
- Le jour où un compte bascule, **le passé n'est pas relu** : les sujets existants restent tels
  quels. La reprise (M30.7) reste le point le plus risqué — elle touche les données réelles des
  testeurs — et se simule avant de s'exécuter.
- Deux sujets proches se fusionnent d'un geste du dirigeant, jamais de Relvo (M32.13, M32.14).
- Le brouillon de réponse s'écrit à la demande.
- **Plus de second appel à l'ouverture d'un sujet** (M31.12, tranché le 2026-12-02) : ce que la
  structuration écrivait se répartit dans les cinq questions et la mémoire. Le banc d'essai
  vérifie que la lecture n'y perd pas.

**Ce qui reste ouvert.**

- **Les groupes WhatsApp dans ce modèle (M31.11)** : à dessiner après que la lecture a tourné
  sur les conversations en tête-à-tête. D'ici là ils restent lus comme aujourd'hui.

## L'ordre proposé — à confirmer par le dirigeant

Les quatre épiques se suivent, mais une tâche sans sujet doit avoir une place à l'écran avant
que la lecture n'en crée chez un testeur. D'où cet ordre :

1. **Le socle sans risque** — M30.3 (l'actualité et la nature tenue, en plus de l'existant),
   M30.4 (la tâche porte sa conversation), M31.1 (le banc d'essai en commande). Tout s'ajoute,
   rien ne change de comportement.
2. **L'identité** — M30.1 et M30.2, puis la reprise M30.7 **sur le seul compte du dirigeant**,
   simulée d'abord.
3. **La lecture** — M31.2 à M31.9, basculée sur le seul compte du dirigeant. Le tri et la
   relecture continuent pour tous les autres.
4. **Les écrans qui montrent ce que la lecture pose** — M33.2 à M33.4 (À faire), M32.8 et M32.9
   (les onglets Tâches et Sujets), M30.5 (délier et attacher) et M30.6 (le nettoyage).
5. **Le reste des écrans** — M32 et M33.
6. **La bascule des testeurs** — la reprise compte par compte, puis M31.10, et le retrait de
   l'ancien pipeline.

## Ce que le code porte aujourd'hui, et que la refonte touche

- **L'identité d'une conversation e-mail** : `packages/db/src/domain/conversations.ts`, la clé
  `email:<objet>:<destinataires>`.
- **L'avis de tri sur la conversation** (`triageVerdict`, `triageNature`, `triageConfidence`,
  `triageReason`, `noiseStreak`) : `domain/triage.ts`, `recordTriageVerdict`. C'est le dernier
  avis, figé dès qu'un sujet porte la conversation.
- **La décision de tri** : `apps/web/src/server/ia/pipeline/decision.ts`, `deciderTri` — « le
  rattachement prime ». Le tri est dans `pipeline/tri.ts`, la relecture dans
  `pipeline/relecture.ts` et `domain/relecture.ts` (`applyRelecture`, qui crée les tâches).
- **Délier** : `domain/subject-conversations.ts`, `detachConversationFromSubject` — retire la
  liaison et vide `subjectId` sur les messages et les pièces, sans toucher aux tâches.
- **Les tâches** : `Task` porte `subjectId` et `messageId`, pas de conversation. Toutes celles
  que Relvo crée portent leur message.
- **Le calendrier** : `server/cached.ts` (`cachedAgendaTasks`, `cachedTaskFeed`) ne lit que les
  tâches datées ; `components/calendrier/task-kpi-tabs.tsx` porte les trois indicateurs.
- **Les écrans** : `components/conversations/` (`conversation-list`, `conversation-detail`,
  `avis-badges`), `lib/conversation-row.ts`, `components/subject/task-modal.tsx`. Le composer
  n'apparaît aujourd'hui que si un sujet porte la conversation.

## La simulation

Le script de la dernière passe est dans `etudes/conversations-et-sujets/simulation/` : il porte
les consignes des cinq questions, la proposition des candidats de la liaison et la fonction de
décision. C'est le point de départ de M31.1, pas un outil maintenu.

⚠️ **Elle lit la production.** Accès en lecture seule, requêtes bornées, agrégats seuls hors du
compte du dirigeant, données extraites effacées après chaque passe. Le dirigeant a autorisé sept
jours de données, pas davantage.

**Ce qu'elle n'a pas tranché** : la justesse. Le dirigeant a relu 44 décisions prises sur son
propre compte et les a jugées bonnes dans l'ensemble ; il attend l'usage pour un retour chiffré.
