# Product backlog — Relvo V1

> **Ce fichier porte l'ORDRE, jamais la définition.** La définition de chaque item vit **une
> seule fois**, dans [`epics/`](epics/). Redécrire une tâche ici produirait deux vérités qui
> divergent en une semaine.
>
> Le **périmètre V1** fait foi dans
> [`../conception/04-design-domaine.md`](../conception/04-design-domaine.md) §12 — il n'est pas
> recopié ici.

## Convention d'identifiants

`M<n>[bis|ter|quater].<ordre>`. **Un identifiant n'est jamais réattribué**, même quand l'item est
éclaté, superséde ou abandonné. Le numéro dit **quand l'épique a été enregistrée**, pas quand le
travail a eu lieu — M16 en est l'exemple.

## L'ordre

| Épique                                                                     | État                                             | Ce qu'elle débloque             |
| -------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------- |
| [M1 — Fondations](epics/M1-fondations.md)                                  | ✅                                               | tout                            |
| [M2 — Authentification et multi-tenant](epics/M2-auth-multi-tenant.md)     | ✅                                               | M3                              |
| [M3 — Modèle de données et accès](epics/M3-modele-et-acces.md)             | ✅                                               | M4, M5, M6, M9                  |
| [M4 — Stockage fichiers](epics/M4-stockage-fichiers.md)                    | ✅                                               | M11                             |
| [M5 — Ingestion e-mail](epics/M5-ingestion-email.md)                       | ✅                                               | M6                              |
| [M6 — Ingestion messagerie](epics/M6-ingestion-messagerie.md)              | ✅                                               | M7                              |
| [M6bis — Entité Conversation](epics/M6bis-conversation.md)                 | ✅                                               | M6ter                           |
| [M6ter — Divergence par canal](epics/M6ter-divergence-par-canal.md)        | ✅                                               | M6quater                        |
| [M6quater — Sous-typage de la conversation](epics/M6quater-sous-typage.md) | ✅                                               | M7                              |
| [M9 — Pages applicatives](epics/M9-pages-applicatives.md)                  | ✅                                               | démo client                     |
| [M16 — Consolidation](epics/M16-consolidation.md)                          | ✅                                               | —                               |
| **[M21 — Mini backoffice](epics/M21-mini-backoffice.md)**                  | ✅ — accès, liste, gestes, porte de l'alpha, fiche, vue d'ensemble | l'alpha                         |
| **[M22 — Parler à Relvo](epics/M22-voix.md)**                              | ✅                                               | M20.1                           |
| **[M7 — Pipeline IA d'arrivée](epics/M7-pipeline-ia.md)**                  | ✅ — vérifié en production par le dirigeant ; reste hors épique la lecture de l'historique de la messagerie à la connexion | M8, M10                         |
| **[M18 — Disposition générale](epics/M18-disposition-generale.md)**       | ✅ — M18.9 livré par M10 ; M18.11 glissé vers M12.9 (pas de socle push) | M19, M10, M13 |
| **[M19 — Direction artistique, allègement et prise en main](epics/M19-direction-artistique.md)** | ✅                                               | M10, M13.2                      |
| **[M23 — Les dossiers](epics/M23-dossiers.md)**                            | ✅ — l'arbre, la Mémoire en arborescence, Relvo range en chemins | M11, M17.4                      |
| **[M27 — Dossiers et sujets](epics/M27-dossiers-et-sujets.md)**            | ✅ — le mot, l'arbre, la fiche en quatre onglets, « Ranger dans… », le dépôt d'une connaissance | M24                             |
| **[M28 — Sujets : une page, deux vues](epics/M28-sujets-deux-vues.md)**   | ✅ — l'arbre dans la page Sujets, l'ajout en fin de branche, le glisser-déposer, la fiche qui glisse | l'alpha                         |
| **[M24 — Dix boîtes par compte](epics/M24-dix-boites.md)**                 | 🟡 **livrée, en attente du dirigeant** — les huit tranches sont en production ; restent la vérification Google puis la migration des boîtes (`sprints/2026-10-m24-dix-boites.md`) | la marge                        |
| **[M25 — La maîtrise des médias](epics/M25-maitrise-des-medias.md)**       | 🔶 **en cours** — ouvert le 2026-11-24, `sprints/2026-11-m25-maitrise-des-medias.md` ; tranches 1 à 7 livrées (le quota par compte et la déduplication ; « décider avant de télécharger » : une pièce de messagerie n'est stockée que si un sujet la porte, le reste se relit à la source ; « ignorer, c'est ne plus importer » ; le compte montré, le trou relu au retour ; le filet d'un faux verdict ; la purge du stock déjà ignoré, retirée au profit du nettoyage ; la mesure du stockage au backoffice) et **le nettoyage** (ce qu'aucun sujet ne porte expire à trente jours — armé le 2026-11-25) ; reste au dirigeant : sortir du palier gratuit, dédoublonner le stock | M29, M8.6, M20.3                |
| **[M29 — Les groupes et les mentions](epics/M29-groupes-et-mentions.md)** | 🟡 **livrée, en attente de l'usage** — ouvert le 2026-11-24, `sprints/2026-11-m29-groupes-et-mentions.md` ; tranches 1 à 4 livrées (l'annuaire des identifiants, la mention qui se lit ; la mention du dirigeant qui fait lire le groupe ; le groupe jugé une fois — le lot du stock à lancer par le dirigeant ; les deux lectures du jour), puis M29.7 (une réponse au dirigeant vaut mention) le 2026-11-25 ; plus rien à construire | —                               |
| **[M30 — Une conversation par personne](epics/M30-conversation-par-personne.md)** | ⬜ **conçue le 2026-12-01, la prochaine à construire** — `sprints/2026-12-conversations-et-sujets.md` | M31, M32, M33                   |
| **[M31 — La lecture en cinq questions](epics/M31-lecture-en-cinq-questions.md)** | ⬜ conçue le 2026-12-01 — reprend M12.11 | M32, M33, M17.16                |
| **[M32 — La page d'une conversation](epics/M32-page-conversation.md)**     | ⬜ conçue le 2026-12-01 — reprend M12.12         | —                               |
| **[M33 — Les tâches et le calendrier](epics/M33-taches-et-calendrier.md)** | ⬜ conçue le 2026-12-01                          | —                               |
| **[M34 — Les groupes à la lecture](epics/M34-groupes-a-la-lecture.md)**   | 🔶 **en cours** — cadrée et tranchée le 2026-12-15 (`etudes/groupes-et-lecture/`), `sprints/2026-12-m34-groupes-a-la-lecture.md` ; mesurée sur les comptes des testeurs (le coût tient ; 21 sujets contre 6 après la règle « le dirigeant est concerné », lus et acceptés) ; la lecture des groupes tourne à la réception et aux deux crons, plus rien n'entre d'office dans un sujet (M34.4, M34.5) ; l'ancienne chaîne et l'écoute sont retirées du code et de la base (M34.6) ; reste au dirigeant à la juger en production | M31, M29                        |
| **[M26 — Des chiffres vrais](epics/M26-chiffres-vrais.md)**                | ⬜ recette de l'alpha                            | —                               |
| [M11 — Connaissances](epics/M11-connaissances.md)                          | ⬜                                               | M7, M10                         |
| **[M10 — Échange avec Relvo](epics/M10-echange-relvo.md)**                 | ✅ — le déclencheur du script à la connexion d'un canal est M7.19 | M13                             |
| [M8 — Pièces jointes IA](epics/M8-pieces-jointes-ia.md)                    | ⬜ — **M8.7 (le vocal transcrit, qui participe au tri) demandé par le dirigeant le 2026-11-25**, après M12.11 et M12.12 | —                               |
| [M17 — Mémoire et apprentissage](epics/M17-memoire-apprentissage.md)       | ⬜                                               | la qualité du tri dans la durée |
| [M20 — Les usages de la messagerie](epics/M20-usages-messagerie.md)        | ⬜ après M7 et M10                               | —                               |
| [M12 — Mécanismes transverses](epics/M12-transverses.md)                   | 🟡 partiellement livré au fil de l'eau — M12.11 et M12.12 sont repris par M31 et M32 (2026-12-01) | —                               |
| [M13 — Onboarding et bêta](epics/M13-onboarding-beta.md)                   | ⬜                                               | mise en service                 |
| [M14 — Qualité et exploitation](epics/M14-qualite-exploitation.md)         | ⬜                                               | —                               |
| [M15 — Suivi de projet](epics/M15-suivi-client.md)                         | 🗑 livrée, puis **retirée le 2026-12-15** — la page ne servait plus | —                               |

## Le chemin critique

```
M1 → M2 → M3 ─┬─→ M4 ──────────────→ M11 ─┐
              ├─→ M5 → M6 → M6bis        ├─→ M7 ─┬─→ M10 → M13 → M14
              │        → M6ter → M6quater ┘       ├─→ M8
              └─→ M9                              └─→ M17
```

**M7 est le verrou.** Tout ce qui reste d'ambitieux dans le produit en dépend, et c'est aussi ce
qui fera tomber les échafaudages documentés dans `04 §13`.

**M18 s'intercale entre M7 et M10** : l'échange se construit sur la nouvelle disposition — le
bouton central du dock, les questions de Relvo, l'accueil en brief — et la prise en main de M13
se joue dans cette surface. La tranche 10 de M7 passe après M19.

**M21 et M22 passent devant la tranche 10 de M7** (décision du 2026-10-19, `ecarts`, « L'alpha
dans deux jours ») : l'alpha ouvre avec des comptes de test, et personne ne peut les voir, les
couper ni les supprimer sans toucher à la base — ce que le dépôt interdit. La voix suit, parce que
le public dicte plus qu'il n'écrit et que l'échange est désormais la surface où Relvo agit. Le
rattrapage dès la connexion (M7.19) et la prise en main (M13) viennent après.

**La recette de l'alpha réordonne la suite** (décision du 2026-10-27, `ecarts`, « La deuxième
vague de la recette ») : avant M11, **M23 puis M24**, dans cet ordre, tranché par le
dirigeant — les dossiers d'abord, parce que c'est ce que les testeurs n'ont pas adopté ; le
relais Gmail ensuite, parce que dix boîtes par compte est leur exigence première et que
l'agrégateur en fait un poste à perte. **Tout le reste est moins urgent** : M25 attend ses
décisions solution par solution, M26 vient quand il vient. Les correctifs de la vague (R9,
M22.8, M12.10, M13.6) se glissent dans le sprint de recette.

**Après la recette : M25, puis M29** (décision du 2026-11-24, `ecarts`, « Ignorer veut dire ne
plus importer ; un groupe se lit sur mention et deux fois par jour ») : la recette de l'alpha est
close, M28 est terminée, M24 n'attend plus que la vérification Google. Le stockage approche de
son palier et les groupes WhatsApp sont un angle mort : **M25** d'abord, augmentée de la règle
d'ignorance, puis **M29**. Ce que l'étude a proposé pour la justesse du tri sans tenir à cette
règle est dans M17 (M17.15, M17.16).

**M29 passe devant la fin de M25** (décision du 2026-11-24, `ecarts`, « Les mentions d'abord ») :
les tranches 1 à 4 de M25 sont livrées, le stockage est soulagé dès que la purge est lancée,
et la mention qui ne pèse sur rien est ce que les testeurs remontent sans cesse. M25 reprend
après M29, à sa tranche 5.

**La refonte des conversations passe devant** (décision du 2026-12-01, `ecarts`, « Une
conversation, c'est une personne sur un canal » et les quatre entrées qui la suivent) : les
testeurs de la bêta remontent tous que Relvo mélange des conversations sans rapport dans un même
sujet, et la cause est dans le modèle. Quatre épiques, **dans cet ordre** : **M30** (la
conversation par personne, l'actualité, la tâche portée par la conversation), **M31** (la
lecture en cinq questions, basculée compte par compte, celui du dirigeant d'abord), **M32** (la
page d'une conversation), **M33** (les tâches et le calendrier). Une tâche sans sujet doit avoir
une place à l'écran avant que M31 n'en crée chez un testeur : M33.2 à M33.4 et M32.8 remontent
alors devant la bascule. Le modèle et ses schémas sont dans
[`etudes/conversations-et-sujets/`](etudes/conversations-et-sujets/README.md). M12.13 et M8.7
gardent leur place : ils ne dépendent pas de la refonte.

**La quatrième vague de la recette passe en premier** (décision du 2026-11-11, `ecarts`, « Un
fichier s'ouvre dans Relvo, jamais sur une page blanche » et « La recherche de l'échange… ») :
**R18** (un classeur reçu s'ouvre dans Relvo) et **R19** (la recherche de messages de
l'échange), dans `sprints/2026-10-recette-alpha.md`, **livrées le 2026-11-11**, sont passées
**avant** R12, avant la fin de
M24 et avant M25. Ce sont des défauts d'usage vus chez un testeur, pas des chantiers.

**M19 suit M18, pour la même raison** : on habille et on allège **avant** de construire la
surface de l'échange, pas après. La disposition ne rouvre pas ; c'est l'apparence, la densité et
le mouvement qui changent. La tranche 10 de M7 et M10 passent après M19 ; M10 porte la tranche
5 de M18 (`RelvoQuestion` élargie, badge, notification), qui est du domaine et dont il est le
consommateur.

## Ce qui reste manuel jusqu'à M7

Le **tri**. Aucun sujet ne s'ouvre tout seul : l'utilisateur désigne ce qui mérite d'en devenir
un. Tout le produit fonctionne, mais l'utilisateur fait le travail que Relvo est censé lui
retirer.

## Où on en est

> Voir le dernier fichier de [`sprints/`](sprints/). **Lire son démarrage à froid en premier.**
