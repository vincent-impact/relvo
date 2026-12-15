# Chantier « Les groupes à la lecture » — M34, 15 décembre 2026

## Démarrage à froid — à lire en premier

> ▶ **Tranché le 2026-12-15, banc d'essai construit et poussé le même jour.** Le
> dirigeant a dit oui aux huit points du cadrage (`ecarts`, « Les groupes de messagerie passent
> à la lecture : huit points » ; l'étude est dans `etudes/groupes-et-lecture/`).
>
> **Ce qui existe** : M34.1 — la lecture sait lire un groupe, pour le banc seul (`server/ia/lecture/` :
> le genre « groupe », `CONSIGNE_GROUPE`, `SortieLectureGroupe`, `lireGroupe`, les règles du
> groupe dans `deciderLecture`) ; M34.2 — `pnpm --filter web eval:lecture --groupes`.
> **À la réception, rien n'a changé** : un groupe garde le tri, la structuration, la relecture
> et l'écoute.
>
> **Où on en est de la mesure (M34.3)** : deux passes sur le compte du dirigeant (sept jours,
> trop peu de groupes pour répondre), puis trois passes de trois jours sur les comptes des
> testeurs, la même fenêtre (`--jusqua 2026-12-15T19:18:25.000Z --jours 3`). Le coût tient. Les
> sujets ne tenaient pas — 72 à 82 contre 6 pour l'ancien chemin — et le dirigeant a tranché :
> **dans un groupe, un sujet ne s'ouvre que si le dirigeant est concerné** (`CONSIGNE_GROUPE`).
> La règle les ramène à 21, sur une seule passe (`ecarts`, « Dans un groupe, un sujet ne
> s'ouvre que si le dirigeant est concerné »). ⚠️ **Reste au dirigeant** : dire si 21 contre 6
> convient ; la justesse des messages désignés ne se lit que sur le détail, donc sur son compte.
> ⚠️ Toute nouvelle passe sur les comptes des testeurs redemande son accord — trois jours,
> agrégats seuls.
>
> **Ensuite, dans l'ordre** : M34.4 (la lecture des groupes en production : l'événement lu du
> domaine, l'écriture des messages désignés et de la tâche sur son message, les deux crons et
> la mention), M34.5 (le passage, pour tous les comptes à la fois : l'actualité de départ des
> groupes qu'un sujet écoutait), M34.6 (le retrait de l'ancienne chaîne et de l'écoute ; les
> colonnes en deux déploiements).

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

## Deux points vus en construisant, à garder en tête pour M34.4

- **Une tâche suit son message, un par un.** `appliquerLecture` pose aujourd'hui toutes les
  tâches d'une lecture sur le dernier message reçu. Pour un groupe, chaque tâche a le sien, et
  c'est lui qui dit si elle vit dans le sujet.
- **L'événement d'un groupe n'est pas une salve.** `getLectureEvenement` borne ce qu'il lit à
  la fenêtre d'une salve ; un groupe se lit depuis sa dernière lecture, quarante messages au
  plus, mentions lisibles.
