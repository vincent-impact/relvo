---
id: M32
public: true
ordre_public: 29
titre_client: La page d'une conversation
resume_client: >
  Chaque conversation a sa page : le fil, ses tâches et ses sujets. Vous voyez d'un coup d'œil de
  quoi il est question, vous répondez d'où vous êtes, et vous corrigez le rangement d'un message
  à un seul endroit. La liste dit ce qui attend une action de vous et ce qui reste à classer.
statut: a-faire
---

# M32 — La page d'une conversation

**Objectif** — que la page d'une conversation ressemble à la fiche d'un sujet vue de l'autre
côté : un fil, des tâches, des sujets ; et que l'affectation se fasse à un seul endroit.
**Dépendances** : M30 (l'actualité, les tâches portées par la conversation, délier et attacher),
M31 (ce que la lecture pose), le design system et le registre de composants.

**Pourquoi.** Décision : `ecarts`, « On affecte à un seul endroit, et l'écran dit ce qui
attend ». Les maquettes sont dans
[`etudes/conversations-et-sujets/schemas/modele.html`](../etudes/conversations-et-sujets/schemas/modele.html),
section 6 : elles fixent des flux et des libellés, **pas un rendu**.

**Ce qui ne change pas.** La page Conversations reste la seule surface d'affichage et de réponse
d'un fil. Une conversation ignorée ne reçoit plus rien et n'a pas de composer. La fiche d'un
sujet et ses gestes.

| #     | Item | État |
| ----- | ---- | ---- |
| M32.1 | **La liste : trois positions.** À traiter (la conversation porte une tâche ouverte), À classer (toutes les autres), Ignorées. Les compteurs sont des totaux et ne retombent pas à zéro après lecture. Un sélecteur fin croise le canal et la nature. Le titre d'une ligne est la personne, le groupe, ou l'objet d'un fil d'e-mails à plusieurs. **Livré** : le rang se déduit des tâches ouvertes (`conversationFilterWhere`, `getConversationRangs`) ; le sélecteur fin borne la liste comme les totaux ; « à traiter » s'ouvre par défaut, les anciens liens mènent à « à classer » ; un fil à plusieurs montre ses participants à la place de l'aperçu ; glisser une ligne à droite ouvre la conversation sur son onglet Sujets. Les pastilles de passage disparaissent. **Retouché à la première recette en production** : le sélecteur fin a un troisième critère, le sujet (avec ou sans sujet en cours — la règle des badges de la ligne, `?sujet=`), et chaque puce porte son pictogramme | ✅ |
| M32.2 | **Les sujets en cours se lisent sur la ligne** : un badge de couleur par sujet ouvert de la conversation ; rien quand il n'y en a pas. **Livré** : trois badges au plus, puis « +N » ; dans « ignorées », la ligne dit à la place qui a ignoré, et la nature | ✅ |
| M32.3 | **L'en-tête de la page.** L'icône du contact (un appui ouvre sa fiche), son nom, son entreprise si elle existe, l'icône du canal et son identifiant. Pour un groupe ou un fil à plusieurs, un sélecteur déplie les participants. **Livré** : un interlocuteur sans fiche s'enregistre d'un appui | ✅ |
| M32.4 | **La zone de lecture rapide** : le rang et la nature, le titre et le résumé de l'actualité, posés sur le ciel et distincts du corps. **Livré** : la zone n'a de cadre que si elle a quelque chose à dire ; une conversation ignorée y dit qui l'a fait taire, et ce qu'elle n'importe plus | ✅ |
| M32.5 | **Trois onglets** : Fil, Tâches, Sujets. **Livré** : `?onglet=` ouvre le bon. **Retouché** : chaque onglet a son pictogramme, la carte des onglets est portée plus haut et ses mots sont plus grands ; le ciel s'arrête au bord des onglets, le corps est blanc | ✅ |
| M32.6 | **Le fil.** Les étiquettes de sujet le découpent, sans filtre par sujet pour le moment. Les e-mails d'une personne se lisent dans l'ordre du temps, l'objet coiffe chaque e-mail ; le dernier et les non lus sont ouverts, le reste replié. Un e-mail qui n'est pas parti à tous le dit. **Livré** (`conversation-thread.tsx`) : les étiquettes ne découpent que si le fil porte au moins un sujet, et mènent à l'onglet Sujets ; un e-mail replié montre qui, quand et sa première ligne ; « à Julie seulement » ne se dit que pour un message dont les destinataires ont été gardés à la réception. **Retouché** : une ligne de couleur longe, à gauche, les messages d'un même sujet, et l'étiquette d'un sujet qui reprend dit « suite » ; un e-mail déplié se replie par son en-tête ; la mention des trente jours ne se lit plus que dans un fil vide | ✅ |
| M32.7 | **Une tâche se lit sous le message qui l'a créée.** Quand Relvo suggère une réponse, elle se déplie sur place : la décision, ses réponses possibles, « Rédiger la réponse ». Sa date se lit en un mot : aujourd'hui, à faire, en retard. **Livré** : la tâche se coche et s'ouvre depuis le fil ; une réponse attendue sans décision à prendre propose « Rédiger la réponse » ; le brouillon se rédige aussi pour une tâche sans sujet, à partir de l'actualité et des derniers messages de sa conversation (`loadConversationSheet`) — l'action qui le garde n'exige plus de sujet | ✅ |
| M32.8 | **L'onglet Tâches** : les tâches de la conversation, avec un interrupteur pour masquer celles qui sont terminées. **Livré** : la date de chaque tâche s'y lit en un mot. **Retouché** : la pastille de couleur du dossier précède le sujet d'une tâche | ✅ |
| M32.9 | **L'onglet Sujets, seul endroit où l'on affecte.** Les sujets ouverts et validés de la conversation, et ce qui n'a pas de sujet. Délier, avec un toast qui annule. Attacher des messages à un sujet existant ou nouveau, par l'écran d'attachement existant, les messages sans sujet de l'actualité cochés d'avance. Restent deux raccourcis vers la même fonction : glisser une conversation dans la fiche d'un sujet, et le demander à Relvo. **Livré** : l'onglet liste les sujets que portent les messages de la conversation (`getConversationFiche`) ; « Attacher des messages » passe le fil en sélection, les derniers messages sans sujet cochés d'avance ; les deux raccourcis n'attachent plus, dans une conversation avec une personne, que ces derniers messages — jamais tout son courrier. **Retouché** : l'ajout est en tête, dans le dessin de tous les ajouts — « + Ajouter à un sujet » | ✅ |
| M32.10 | **Le composer est toujours là**, qu'un sujet porte la conversation ou non. **Livré** : un envoi sans sujet part sans sujet (`sendEmailReply`, `sendWhatsAppReply`), et la lecture le range pour un compte basculé ; une conversation ignorée n'a pas de composer. **Retouché** : le composer est celui du fil — il n'est plus dans les onglets Tâches et Sujets —, et le fil se réserve toute sa hauteur : il ne recouvre plus le dernier message ni ce que Relvo propose | ✅ |
| M32.11 | **Répondre par e-mail à une personne.** Un bouton « Répondre » montre les objets en cours — ceux qui ont reçu un e-mail depuis trente jours, trois visibles, le dernier reçu choisi d'avance — et « Nouvel objet », à taper. Depuis une tâche, l'objet du message qui l'a créée est choisi d'avance. **Livré** : `sendEmailReply` reçoit l'objet choisi (`objet`) ou un nouvel objet (`nouvelObjet`) ; quand aucun objet n'a reçu d'e-mail depuis trente jours, le dernier reçu reste proposé — on doit toujours pouvoir répondre ; les autres objets sont derrière « Autres… » | ✅ |
| M32.12 | **Répondre dans un fil à plusieurs** : « Répondre à tous » ou « Répondre à » l'expéditeur, comme une messagerie. Pas de nouvel objet : un nouvel e-mail s'écrit depuis la conversation de la personne. **Livré** : « Répondre à » vise celui qui a écrit en dernier, et la réponse reste dans le fil | ✅ |
| M32.13 | **Deux sujets « proches » se lisent sur la fiche du sujet** : une ligne « Proche de : *titre* », qui ouvre l'autre sujet, et deux gestes — « Fusionner », et « Ce n'est pas lié », qui retire la ligne. Rien dans les listes, aucune notification. **Livré** : `getProcheDe`, `ecarterProche` (`domain/fusion.ts`), la carte « Proche de » de la fiche ; « ce n'est pas lié » se journalise — c'est une correction de la liaison | ✅ |
| M32.14 | **Fusionner deux sujets.** Les messages, les tâches et les pièces du plus récent passent dans le plus ancien, qui garde son titre et son dossier ; le récent disparaît ; un toast annule ; le geste est journalisé. Il se fait aussi depuis le crayon de la fiche, « Fusionner avec… », sur la feuille de « Ranger dans… ». Relvo ne fusionne jamais seul. **Livré** : `fusionnerSujets` — le plus ancien garde, quel que soit le sens du geste ; un sujet validé qui absorbe un sujet ouvert se rouvre ; un sujet fermé ne se fusionne pas — et `annulerFusion`, d'après la ligne entière du sujet absorbé gardée au journal. « Fusionner avec… » est un bouton du ciel de la fiche, qui ouvre le choix du sujet : la fiche n'a pas de crayon | ✅ |

**Reprend** M12.12 (les filtres de la page Conversations), dont le sélecteur « conseil » devient
le grand sélecteur à trois positions.

**À juger à l'usage** : s'il faut d'autres accès à l'affectation que l'onglet Sujets, et si le
filtre du fil par sujet manque.
