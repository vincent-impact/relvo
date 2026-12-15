# Chantier « Les groupes à la lecture » — M34, 15 décembre 2026

## Démarrage à froid — à lire en premier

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
> **M34.4 et M34.5 sont partis ensemble**, et il faut le savoir avant de toucher à l'un : un
> sujet né de la lecture tient ses messages par une ligne sans borne de fin, ce que l'ancien
> modèle appelait « écouter » (`ecarts`, « La lecture des groupes et la fin de l'entrée
> d'office partent ensemble »). `createMessage` ne lit donc plus l'écoute.
>
> **La mesure (M34.3)** : trois passes de trois jours sur les comptes des testeurs, la même
> fenêtre (`--jusqua 2026-12-15T19:18:25.000Z --jours 3`). Le coût tient ; 21 sujets contre 6
> pour l'ancien chemin, lus et acceptés. ⚠️ La justesse des messages désignés ne se lit que sur
> le détail, donc sur le compte du dirigeant. ⚠️ Toute nouvelle passe sur les comptes des
> testeurs redemande son accord — trois jours, agrégats seuls.
>
> **Ensuite : M34.6, le retrait.** Ce qui ne tourne plus et se lit encore : la suite de
> `pipeline/tri.ts`, `groupe.ts`, `groupe-jugement.ts`, `groupe-lecture.ts`,
> `structuration.ts`, `relecture.ts` ; dans le domaine `listGroupesALire`,
> `reserverLectureGroupe`, `findListeningSubjectForConversation`, `openSubjectOnConversation`,
> les bornes d'un sujet sur une conversation ; à l'écran le geste d'ouvrir un sujet sur un
> message d'un groupe et la mention « écoute encore ce fil » ; dans la conception les sections
> de `04` sur l'écoute et le cas d'usage de `03` ; les commandes `groupes:juger` et
> `groupes:lire`. Les colonnes devenues mortes partent en deux déploiements.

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
