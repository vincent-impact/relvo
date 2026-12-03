---
id: M30
public: true
ordre_public: 27
titre_client: Une conversation par personne
resume_client: >
  Tous vos échanges avec une même personne tiennent dans une seule conversation par canal, quel
  que soit l'objet de ses e-mails. Chaque conversation garde en tête de quoi vous parliez en
  dernier, et porte ses propres tâches, même celles qui ne relèvent d'aucun sujet.
statut: en-cours
debut: 2026-12-02
---

# M30 — Une conversation par personne

**Objectif** — que la conversation devienne « avec qui je parle, par où », garde une mémoire
courte, et porte ses tâches. C'est le socle de la refonte : sans lui, la lecture de M31 n'a ni
actualité à continuer ni endroit où poser une tâche sans sujet. **Dépendances** : M6quater (dont
elle remplace l'identité e-mail), M24 (l'identifiant de fil du relais Gmail), M25 (le nettoyage).

**Pourquoi.** Les testeurs remontent tous le même défaut : des conversations sans rapport dans un
même sujet. Une conversation e-mail est aujourd'hui « objet + ensemble exact des destinataires » :
chaque nouvel objet est une conversation neuve, sans mémoire, et un fil dont les destinataires
changent s'étale sur plusieurs conversations (147 fils sur 30 jours). Décision, mesures et
schémas : `ecarts`, « Une conversation, c'est une personne sur un canal » et « Une tâche suit son
message, et peut vivre sans sujet » ; l'étude est dans
[`etudes/conversations-et-sujets/`](../etudes/conversations-et-sujets/README.md).

**Ce qui ne change pas.** WhatsApp, tête-à-tête comme groupe. « Ignorer, c'est ne plus importer »
(M25.9). Le nettoyage à trente jours de ce qu'aucun sujet ne porte. Un message appartient à un
seul sujet, ou à aucun. Un contact reste distinct de ses conversations : la mémoire courte vit
sur la conversation, jamais sur la fiche du contact.

| #     | Item | État |
| ----- | ---- | ---- |
| M30.1 | **L'identité d'une conversation e-mail.** Avec une personne : son adresse, tous objets confondus ; toutes les boîtes du compte sont « vous ». À plusieurs : le fil du fournisseur (`external_thread_id`), titré par son objet, dont les participants peuvent changer ; sans identifiant de fil, l'objet normalisé en tient lieu. Remplace la clé `email:<objet>:<destinataires>`. **Posée, éteinte** : la règle (`domain/identite-email.ts`) range la réception, sa garde et la reprise, pour un compte **basculé** seulement (`Account.bascule_at`, nulle pour tous) ; la conversation d'une personne traverse les boîtes, porte celle de son dernier message reçu, et survit à la suppression d'une boîte ; un fil reste propre à sa boîte ; seul le relais Gmail donne un identifiant de fil — pour une boîte de l'agrégateur, l'objet en tient lieu (`PITFALLS.md` #85). **Reste** : basculer, avec la lecture (M31.10) ; et dire ce qu'est « vous » quand le dirigeant reçoit par un alias (`ecarts`, « L'identité par personne, posée éteinte ») | ⬜ |
| M30.2 | **Le fil décide.** Dans un fil à plusieurs, une réponse à une seule personne reste dans le fil, et le message garde à qui il est parti. Un échange commencé avec une personne devient un fil au premier message qui ajoute des destinataires : les messages d'avant restent dans la conversation de la personne. **Posé, éteint**, avec M30.1 : le message garde ses destinataires (`Message.recipients_raw`, écrit pour tous les comptes) ; une réponse envoyée de Relvo garde le fil du message auquel elle répond | ⬜ |
| M30.3 | **La fiche de la conversation.** L'**actualité** (titre de 60 caractères, résumé de 200, sujet auquel elle se rattache, date) ; la **nature tenue**, que Relvo pose seul — le dirigeant ne la règle pas (`ecarts`, « La nature est posée par Relvo seul ») ; les **sujets précédents**, lus des messages et non stockés. Quittent la fiche : la confiance et la raison du tri (il reste la note d'une conversation ignorée). Le rang se déduit : « à traiter » si une tâche est ouverte, sinon « à classer ». **Posées** : l'actualité et la nature tenue, à côté de l'avis de tri qui reste tant que l'ancien pipeline tourne — rien n'écrit encore l'actualité, c'est M31. **Livré** : le rang se déduit des tâches ouvertes, dans la liste (`conversationFilterWhere`) comme sur la page (`getConversationFiche`) ; la page d'une conversation ne montre plus ni la confiance ni la raison du tri — leurs colonnes restent tant que l'ancien pipeline tourne ; les sujets précédents se lisent des messages (`getLectureConversation`) | ✅ |
| M30.4 | **La tâche porte sa conversation.** Une tâche née d'un message garde sa conversation, et le sujet de son message s'il en a un ; elle peut n'avoir aucun sujet. Les tâches existantes sont reliées à leur conversation par leur message. Annuler la suppression d'une tâche lui rend son état exact, conversation comprise. Une tâche née d'un message ne change pas de sujet seule ; une tâche créée à la main garde ce choix — **cette dernière règle reste à poser avec la feuille de M33** : la feuille laisse encore toute tâche changer de sujet | ✅ |
| M30.5 | **Délier et attacher déplacent des messages.** Délier sort d'un sujet les messages d'une conversation ; attacher y fait entrer des messages choisis. Pièces et tâches suivent leurs messages. Délier ne crée un sujet que si la conversation a une actualité ou des tâches, dans le dossier de l'ancien. Une conversation déliée d'un sujet n'y revient plus d'elle-même. Chaque geste est journalisé. **Livré, sans écran** (l'onglet Sujets est M32.9) : `delierConversation`, `annulerDeliaison` et `attacherMessages` (`domain/affectation.ts`) ; la conversation retient les sujets dont elle a été déliée (`Conversation.sujets_delies`), la lecture ne les lui montre plus et le domaine refuse d'y ranger ; l'ancien détachement d'un fil e-mail passe par délier | ✅ |
| M30.6 | **Le nettoyage connaît les tâches.** Un message qui porte une tâche ouverte ne s'efface pas à trente jours. Une tâche sans date qui n'est pas faite se retire d'elle-même deux mois après sa création, journalisée ; son message suit alors la règle des trente jours. Le passage réel et sa simulation lisent les mêmes filtres. **Livré** : `domain/nettoyage.ts` — la tâche retirée passe « supprimée » (elle se restaure), une entrée de journal par tâche (`task_expired`) ; vaut pour toute tâche sans date, dans un sujet ou non, posée par Relvo ou par le dirigeant | ✅ |
| M30.7 | **La reprise de l'existant**, compte par compte, simulée avant d'être exécutée, journalisée. **Le passé n'est pas relu** : la lecture ne vaut que pour les messages qui arrivent après la bascule, et les sujets existants restent tels quels. Les conversations e-mail d'une même adresse se regroupent, comme celles d'un même fil à plusieurs : la conversation regroupée n'est ignorée que si toutes l'étaient, et prend la nature de la plus récente. Une conversation dont un sujet est ouvert reçoit pour actualité le titre et le résumé de ce sujet — le plus récent s'il y en a plusieurs —, sans appel au modèle ; les autres partent sans actualité. Rien n'est perdu. **Posée : la simulation** — `planifierReprise` (`domain/reprise.ts`) calcule le plan en rangeant chaque e-mail par la règle de la réception, et `pnpm --filter web reprise:simuler <e-mail>` l'imprime en agrégats, sans rien écrire. **Construit, répété, non exécuté** : le passage réel (`basculerLeCompte`, `domain/reprise-passage.ts`, `pnpm --filter web reprise:basculer`) — une transaction par conversation regroupée, une conversation d'avant effacée seulement vide, le compte basculé une fois le passage fait, l'actualité de départ posée aussi sur la messagerie en tête-à-tête . Répété sur une copie locale du squelette du compte du dirigeant (`ecarts`, « La reprise s'écrit, et se défait »). **Elle se fait d'elle-même, pour tout le monde** (`ecarts`, « Tout le monde bascule à la mise en production ») : un compte naît basculé ; un compte d'avant bascule sans geste de personne — à son premier message, à sa première ouverture de l'application, ou au cron (`basculerSiBesoin`, `server/bascule.ts`) —, un seul passage à la fois, un échec journalisé et repris à l'occasion suivante. Ce qui défaisait une bascule ne vit plus que sur la branche `ancien-systeme`. **Reste** : la voir passer en production, sur les comptes réels | ⬜ |

**Tranché en construisant.** La reprise ne garde pas les anciennes conversations : elle note au
journal d'où vient chaque message, et un script sait défaire.

**À mesurer en livrant** : le nombre de conversations e-mail avant et après la reprise (la
simulation donnait 1 398 → 922 sur une semaine), et la part des e-mails à plusieurs sans
identifiant de fil (13 % sur la même semaine).
