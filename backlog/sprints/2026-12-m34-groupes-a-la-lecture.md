# Chantier « Les groupes à la lecture » — M34, 15 décembre 2026

## Démarrage à froid — à lire en premier

> ▶ **M34 est close le 2026-12-16** : le dirigeant l'a validée, les écrans touchés par le
> retrait de l'écoute rendus sous ses yeux. Plus rien n'est à construire ici. **Restent, hors
> épique** : la section « Ce que tu décides au tri » du socle des consignes (à retirer en la
> mesurant, `eval:echange`), et la justesse des messages désignés, qui ne se relit que sur le
> détail — donc sur le compte du dirigeant.
>
> ▶ **La lecture des groupes est construite de bout en bout** (M34.1 à M34.5). Le dirigeant a
> dit oui aux huit points du cadrage le 2026-12-15 (`ecarts`, « Les groupes de messagerie
> passent à la lecture : huit points » ; l'étude est dans `etudes/groupes-et-lecture/`), puis à
> la règle « un sujet ne s'ouvre que si le dirigeant est concerné ».
>
> **Ce qui tourne** : un message de groupe entre sans sujet. `trierConversation` le passe à
> `lireGroupeALaReception` (`server/ia/pipeline/lecture-groupe.ts`) : lu à la fin de la salve
> sur une mention, ou si le groupe porte un sujet en cours ou une tâche ouverte ; sinon il
> attend. Les deux crons lisent les groupes dus (`lireLesGroupesDus` → `lireGroupeDuJour`), au
> tarif différé, six sujets au plus par compte. Relvo désigne les messages qui rejoignent le
> sujet ; une tâche suit le sien.
>
> **M34.4 et M34.5 sont partis ensemble** (`ecarts`, « La lecture des groupes et la fin de
> l'entrée d'office partent ensemble ») : plus rien n'entre d'office dans un sujet.
>
> **La mesure (M34.3)** : trois passes de trois jours sur les comptes des testeurs, la même
> fenêtre (`--jusqua 2026-12-15T19:18:25.000Z --jours 3`). Le coût tient ; 21 sujets contre 6
> pour l'ancien chemin, lus et acceptés. ⚠️ La justesse des messages désignés ne se lit que sur
> le détail, donc sur le compte du dirigeant. ⚠️ Toute nouvelle passe sur les comptes des
> testeurs redemande son accord — trois jours, agrégats seuls.
>
> **M34.6, le retrait, se fait en trois tranches** (`ecarts`, « Le retrait de l'ancienne chaîne
> se fait en trois tranches »).
>
> - **Faite : ce qui n'avait plus d'appelant.** Le tri sur mention, le jugement à part, la
>   lecture du jour d'avant, la structuration, la relecture, leurs schémas, leurs profils de
>   contexte, les précédents, les commandes `groupes:juger` et `groupes:lire`.
>   `trierConversation` n'est plus qu'un aiguillage ; `domain/structuration.ts` est devenu
>   `domain/fiche-sujet.ts`. Rien ne change dans ce que Relvo fait.
> - **Faite : l'écoute**, sur quatre décisions du dirigeant (2026-12-16). Un sujet est « en
>   cours » sur une conversation tant qu'il est **ouvert** ; la ligne `SubjectConversation`
>   n'est plus qu'un inventaire, sans borne. « Ajouter une conversation » ne sert plus qu'à
>   écrire depuis le sujet ; « Classer » ouvre la sélection de messages ; valider ou fermer ne
>   pose plus rien. Un message entre dans un sujet par la lecture, par `attacherMessages`, ou
>   par la réponse à une tâche — rien d'autre. Tout envoi fait depuis le téléphone est lu dès
>   l'envoi (`trierConversation`, dans le webhook de l'agrégateur).
> - **Faites : les colonnes**, chacune en deux déploiements. `group_read_until`,
>   `Message.folder_id` et les deux bornes de l'écoute (`anchor_message_id`,
>   `closing_message_id`) sont sorties de la base.
>
> **Le retrait est fini.** Reste, hors retrait : la section « Ce que tu décides au tri » du
> socle des consignes, que seuls le brouillon et l'échange lisent encore — la retirer se mesure
> (`eval:echange`).

## Ce que le banc sait, et ne sait pas

- Il lit un message de groupe comme Relvo le lira : mentions résolues, réponse à un message du
  dirigeant rappelée en tête.
- Il rejoue le moment de chaque lecture : la fin de la salve sur mention ou quand le groupe
  porte un sujet en cours ou une tâche ouverte, sinon six heures et onze heures en temps
  universel — les deux crons.
- Il ne connaît pas la taille d'un groupe (l'agrégateur la donne, pas la base), ni ce que le
  dirigeant a validé ou fermé pendant la fenêtre.
- Il ne rejoue pas le courrier des personnes dans la même passe : les sujets où la liaison
  cherche sont ceux du début de la fenêtre.
