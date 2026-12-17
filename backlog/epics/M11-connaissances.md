# M11 — Connaissances

**Objectif** — permettre à l'utilisateur d'alimenter la mémoire de Relvo.
**Dépendances** : M3, M4. **Débloque** M7 et M10.

| #     | Item                                                                                    |
| ----- | --------------------------------------------------------------------------------------- |
| M11.1 | ~~Dépôt d'un fichier dans la fiche d'un dossier~~ — livré par M27.5 (l'onglet Connaissances, « Ajouter une connaissance », l'état « à lire ») ; reste ici la **lecture** du dépôt par Relvo |
| M11.2 | Copie d'inférence + stockage de son identifiant                                         |
| M11.3 | Étiquetage automatique du fichier                                                       |
| M11.4 | Rédaction et modification des instructions                                              |
| M11.5 | Affichage discret de la source quand une tâche ou un brouillon s'appuie sur un document |

> **Cette épique est plus importante que sa taille ne le suggère.** C'est elle qui fait la
> différence entre un assistant générique et un assistant **qui connaît le métier** — et c'est
> aussi elle qui donne à l'utilisateur la **sensation de contrôle** sur ce que Relvo sait.

⚠️ **M11 doit livrer M4.7** dans la foulée (dépôts abandonnés) : c'est l'interface de dépôt qui
donne enfin un sens à ce garde-fou.

⚠️ **Sans domicile dans le modèle de la refonte** (2026-12-17) : Activité › Dossier n'a ni
onglet Connaissances ni instructions de dossier. Ce que deviennent le dépôt d'une connaissance
et sa lecture est à trancher — [M36.13](M36-activites.md) — **avant** de construire quoi que
ce soit ici. M11.4 (les instructions) passe à la fiche d'une activité (M45.3).
