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
> **M34.6, le retrait, se fait en trois tranches** (`ecarts`, « Le retrait de l'ancienne chaîne
> se fait en trois tranches »).
>
> - **Faite : ce qui n'avait plus d'appelant.** Le tri sur mention, le jugement à part, la
>   lecture du jour d'avant, la structuration, la relecture, leurs schémas, leurs profils de
>   contexte, les précédents, les commandes `groupes:juger` et `groupes:lire`.
>   `trierConversation` n'est plus qu'un aiguillage ; `domain/structuration.ts` est devenu
>   `domain/fiche-sujet.ts`. Rien ne change dans ce que Relvo fait.
> - **À faire : l'écoute.** Elle n'agit plus, mais elle porte encore un sens : la borne de fin
>   vide d'un sujet sur une conversation dit qu'il y est « en cours » (la liste, l'onglet
>   Sujets, le brouillon, l'avertissement avant d'ignorer). Avant de la retirer, il faut dire ce
>   qui le dira à sa place, et ce que deviennent trois gestes : « Ajouter une conversation »
>   sur la fiche d'un sujet, « Classer cette conversation » et son message d'ancrage, la borne
>   posée quand on valide ou ferme un sujet. **Au dirigeant de trancher** — rien n'est touché.
> - **En cours : les colonnes**, en deux déploiements. Première étape faite pour
>   `group_read_until` et `Message.folder_id` : le code ne les nomme plus, et une migration
>   reprend dans `lecture_until` le repère des groupes que la lecture n'a pas encore lus.
>   **Reste** : la migration qui retire ces deux colonnes, à pousser APRÈS que cette version
>   est en production, et les deux bornes de l'écoute, qui attendent la tranche d'avant.
>
> **En attente du dirigeant** : lire à l'envoi ce qu'il écrit depuis son téléphone à une
> personne (`ecarts`, proposition du même nom).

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
