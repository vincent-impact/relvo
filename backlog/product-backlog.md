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
| **[M21 — Mini backoffice](epics/M21-mini-backoffice.md)**                  | ✅ — accès, liste, gestes, porte de l'alpha, fiche, vue d'ensemble ; la refonte ne l'a pas redessiné — son entrée est la dernière ligne de Paramètres, pour les administrateurs ; il lit aussi le stockage (M25.1) et le serveur WhatsApp (M51.13) ; **redessiné par M52** | l'alpha                         |
| **[M22 — Parler à Relvo](epics/M22-voix.md)**                              | ✅                                               | M20.1                           |
| **[M7 — Pipeline IA d'arrivée](epics/M7-pipeline-ia.md)**                  | ✅ — vérifié en production par le dirigeant ; reste hors épique la lecture de l'historique de la messagerie à la connexion | M8, M10                         |
| **[M18 — Disposition générale](epics/M18-disposition-generale.md)**       | ✅ — M18.9 livré par M10 ; M18.11 glissé vers M12.9 (pas de socle push) ; **la refonte remplace sa navigation et son accueil** : le dock et le menu par M35 et M44, l'accueil et le Calendrier par M38 | M19, M10, M13 |
| **[M19 — Direction artistique, allègement et prise en main](epics/M19-direction-artistique.md)** | ✅ — **la refonte remplace son rendu** (M35) et ses diapositives de bienvenue (M46.3) ; son langage de mouvement reste | M10, M13.2                      |
| **[M23 — Les dossiers](epics/M23-dossiers.md)**                            | ✅ — l'arbre, la Mémoire en arborescence, Relvo range en chemins ; **la refonte remplace l'arbre** par Activité › Dossier (M36), retiré en deux temps (M37.8, M37.10) | M11, M17.4                      |
| **[M27 — Dossiers et sujets](epics/M27-dossiers-et-sujets.md)**            | ✅ — le mot, l'arbre, la fiche en quatre onglets, « Ranger dans… », le dépôt d'une connaissance ; **la refonte garde le mot** et remplace la fiche d'un dossier (M45) ; le dépôt d'une connaissance attend M36.13 | M24                             |
| **[M28 — Sujets : une page, deux vues](epics/M28-sujets-deux-vues.md)**   | ✅ — l'arbre dans la page Sujets, l'ajout en fin de branche, le glisser-déposer, la fiche qui glisse ; **la refonte revient à une seule vue** (M39), l'arbre passe dans Activités (M45) | l'alpha                         |
| **[M24 — Dix boîtes par compte](epics/M24-dix-boites.md)**                 | 🟡 **livrée, en attente du dirigeant** — les huit tranches sont en production ; restent la vérification Google puis la migration des boîtes (`sprints/2026-10-m24-dix-boites.md`) ; la refonte montre l'avertissement de Google dans son parcours tant que la vérification attend (M46.5), change le logo de la console (M49.7) et laisse la migration d'une boîte à dessiner (M45.10) | la marge                        |
| **[M25 — La maîtrise des médias](epics/M25-maitrise-des-medias.md)**       | 🔶 **en cours** — ouvert le 2026-11-24, `sprints/2026-11-m25-maitrise-des-medias.md` ; tranches 1 à 7 livrées (le quota par compte et la déduplication ; « décider avant de télécharger » : une pièce de messagerie n'est stockée que si un sujet la porte, le reste se relit à la source ; « ignorer, c'est ne plus importer » ; le compte montré, le trou relu au retour ; le filet d'un faux verdict ; la purge du stock déjà ignoré, retirée au profit du nettoyage ; la mesure du stockage au backoffice) et **le nettoyage** (ce qu'aucun sujet ne porte expire à trente jours — armé le 2026-11-25) ; reste au dirigeant : sortir du palier gratuit, dédoublonner le stock | M29, M8.6, M20.3                |
| **[M29 — Les groupes et les mentions](epics/M29-groupes-et-mentions.md)** | 🟡 **livrée, en attente de l'usage** — ouvert le 2026-11-24, `sprints/2026-11-m29-groupes-et-mentions.md` ; tranches 1 à 4 livrées (l'annuaire des identifiants, la mention qui se lit ; la mention du dirigeant qui fait lire le groupe ; le groupe jugé une fois — le lot du stock à lancer par le dirigeant ; les deux lectures du jour), puis M29.7 (une réponse au dirigeant vaut mention) le 2026-11-25 ; plus rien à construire | —                               |
| **[M30 — Une conversation par personne](epics/M30-conversation-par-personne.md)** | ✅ — **en production depuis le 2026-12-04**, pour tous les comptes ; la bascule a quitté le dépôt le 2026-12-15 (`sprints/2026-12-conversations-et-sujets.md`) | M31, M32, M33                   |
| **[M31 — La lecture en cinq questions](epics/M31-lecture-en-cinq-questions.md)** | ✅ — en production depuis le 2026-12-04 ; reprend M12.11 ; les groupes sont repris par M34 | M32, M33, M17.16                |
| **[M32 — La page d'une conversation](epics/M32-page-conversation.md)**     | ✅ — en production depuis le 2026-12-04 ; reprend M12.12 ; **la refonte l'ajuste** (M41, M42) | —                               |
| **[M33 — Les tâches et le calendrier](epics/M33-taches-et-calendrier.md)** | ✅ — en production depuis le 2026-12-04 ; **la refonte la redessine** (M38) : le Calendrier n'est plus une page | —                               |
| **[M34 — Les groupes à la lecture](epics/M34-groupes-a-la-lecture.md)**   | ✅ — validée par le dirigeant le 2026-12-16 ; un groupe de messagerie se range par la lecture en cinq questions, plus rien n'entre d'office dans un sujet, l'ancienne chaîne et l'écoute ont quitté le code et la base ; restent hors épique la section « Ce que tu décides au tri » du socle et la justesse des messages désignés, à relire sur le compte du dirigeant (`sprints/2026-12-m34-groupes-a-la-lecture.md`) | M31, M29                        |
| **[M49 — Correctifs et dettes](epics/M49-correctifs-et-dettes.md)**       | 🟡 **en cours** — M49.2, M49.3, M49.6 et M49.8 livrés ; M49.1 repris par M40.2 ; M49.4 et M49.5 tranchés le 2026-12-19 ; reste M49.7, qui attend le logo (`sprints/2026-12-refonte.md`) | ce que le parcours « Ce qui change » annonce |
| **[M35 — Le socle de la refonte](epics/M35-socle-de-la-refonte.md)**      | ✅ — en production depuis le 2026-12-23 ; ses neuf items sont faits, choix validés le 2026-12-21 | M36 à M48                       |
| **[M36 — Les activités](epics/M36-activites.md)**                         | ✅ — en production depuis le 2026-12-23 ; **le verrou de la refonte** : l'activité, ses dossiers à un niveau, ses messageries, ses instructions ; les dossiers types (M36.12) construits avec M46.4 | M37, M38 à M45                  |
| **[M37 — La migration des comptes](epics/M37-migration-des-comptes.md)**  | ✅ — les dix-sept comptes sont passés (2026-12-23) ; l'ancien arbre et le code du passage ont quitté le dépôt, puis la base (M37.10, 2026-12-27) | — |
| **[M38 — La tâche et l'accueil](epics/M38-tache-et-accueil.md)**          | ✅ — en production depuis le 2026-12-23 ; redessine M33 ; choix validés le 2026-12-18 ; M38.11 construite avec M46.11, M38.10 avec M47.8 | M39, M40, M42, M47              |
| **[M39 — Sujets, l'espace de travail](epics/M39-sujets-espace-de-travail.md)** | ✅ — en production depuis le 2026-12-23 ; remplace M28 ; choix validés le 2026-12-18 | M40                             |
| **[M40 — La fiche d'un sujet](epics/M40-fiche-sujet.md)**                 | ✅ — en production depuis le 2026-12-23 ; choix validés le 2026-12-18 | —                               |
| **[M41 — Conversations](epics/M41-conversations.md)**                     | ✅ — en production depuis le 2026-12-23 ; ajuste M32.1 et M32.2 ; choix validés le 2026-12-18 | M42                             |
| **[M42 — La page d'une conversation, redessinée](epics/M42-page-d-une-conversation.md)** | ✅ — en production depuis le 2026-12-23 ; ajuste M32 ; choix validés le 2026-12-18 | —                               |
| **[M43 — L'échange avec Relvo : le portail et l'historique](epics/M43-echange-le-portail.md)** | ✅ — en production depuis le 2026-12-23 ; étend M10 ; choix validés le 2026-12-19 | M46                             |
| **[M44 — Paramètres, Assistant, Contacts](epics/M44-parametres-assistant-contacts.md)** | ✅ — en production depuis le 2026-12-23 ; choix validés le 2026-12-19 ; Canaux est partie avec M45 ; la ligne Parcours est venue avec M46.2, la ligne Bilan avec M47.8 | M45                             |
| **[M45 — Activités, l'espace de construction](epics/M45-activites-espace-de-construction.md)** | ✅ — en production depuis le 2026-12-23 ; choix validés le 2026-12-19 ; M45.9 construit avec M46.4, M45.10 dessiné puis construit le 2026-12-22 ; le menu d'un dossier et « Modifier l'activité » (M45.11, M45.12), tranchés, construits et validés le 2026-12-21 | M46                             |
| **[M46 — Les parcours](epics/M46-parcours.md)**                           | 🟡 — en production depuis le 2026-12-23 ; reprend M13.2, M13.6 et M19.9 ; choix validés le 2026-12-19 ; reste M46.12, les captures à refaire, qui attend le dirigeant | la mise en service              |
| **[M47 — Le Bilan](epics/M47-bilan.md)**                                  | ✅ — en production depuis le 2026-12-23 ; reprend M26 ; choix validés le 2026-12-20 | —                               |
| **[M48 — Entrer dans Relvo](epics/M48-entrer-dans-relvo.md)**             | ✅ — en production depuis le 2026-12-23 ; choix validés le 2026-12-21 | —                               |
| **[M50 — La préproduction](epics/M50-preproduction.md)**                   | ⏸ **enregistrée puis reportée le 2026-12-21** — la refonte part directement en production ; la préproduction se fera quand le nombre d'utilisateurs l'imposera, au plus tard avant un fournisseur de paiement. Rien n'est provisionné ; ce qui s'en est dit est en pied de l'épique | — |
| **[M51 — WhatsApp sur un serveur à nous](epics/M51-whatsapp-serveur-a-nous.md)** | 🟡 **en cours** — quitter l'agrégateur pour un serveur WAHA hébergé par l'organisation, et donner à la messagerie sa frontière de fournisseur ; l'essai en local (M51.1) est **positif**, l'étude (M51.2) est écrite et **ses onze choix sont tranchés** (`etudes/whatsapp-serveur-a-nous/`) ; **le serveur est en service** depuis le 2026-12-26 (M51.3, `infra/whatsapp/` — la sauvegarde de chaque nuit et la surveillance extérieure sont reportées par le dirigeant), toute la construction est en production (M51.4 à M51.11, M51.13, M51.15, M51.16, M51.18) ; **le compte du dirigeant y est passé**, son essai court (M51.14) ; **l'agrégateur ne relie plus rien et s'arrête le lundi 4 janvier 2027** : chaque messagerie et chaque boîte e-mail qu'il sert encore est « à relier à nouveau », les testeurs ont reçu la question ; reste : le passage de chacun, par son propre geste, puis le retrait du code de l'agrégateur (M51.17), après l'arrêt ; M51.12 (l'historique) est **bloqué** par le dirigeant | se passer de l'agrégateur pour la messagerie |
| **[M52 — Le backoffice : les services, l'usage, le compte](epics/M52-backoffice-services-usage-compte.md)** | 🟡 **en production depuis le 2026-12-28** — tranchée sur sept planches (`etudes/backoffice/`) : l'accueil en cinq widgets, une page par service avec ses graphiques, l'usage et la charge de chaque compte, une fiche de compte concise, le journal des crons (une migration) ; redessine M21 ; ajustements validés le même jour, et l'écran dit « IA », pas « inférence » | voir si Relvo tourne et s'il sert |
| **[M26 — Des chiffres vrais](epics/M26-chiffres-vrais.md)**                | ⏩ **reprise par M47** (2026-12-17) — le Bilan change de mesures ; l'Usage (M26.3) n'est pas repris | —                               |
| [M11 — Connaissances](epics/M11-connaissances.md)                          | ⬜ — **hors de la refonte** : les connaissances rejoignent l'activité, sans écran (M36.13, tranché le 2026-12-17) | M7, M10                         |
| **[M10 — Échange avec Relvo](epics/M10-echange-relvo.md)**                 | ✅ — le déclencheur du script à la connexion d'un canal est M7.19 ; **la refonte l'étend** (M43) : un portail unique, un historique tenu côté serveur | M13                             |
| [M8 — Pièces jointes IA](epics/M8-pieces-jointes-ia.md)                    | ⬜ — **M8.7 (le vocal transcrit, qui participe au tri) demandé par le dirigeant le 2026-11-25**, après M12.11 et M12.12 | —                               |
| [M17 — Mémoire et apprentissage](epics/M17-memoire-apprentissage.md)       | ⬜                                               | la qualité du tri dans la durée |
| [M20 — Les usages de la messagerie](epics/M20-usages-messagerie.md)        | ⬜ après M7 et M10                               | —                               |
| [M12 — Mécanismes transverses](epics/M12-transverses.md)                   | 🟡 partiellement livré au fil de l'eau — M12.11 et M12.12 sont repris par M31 et M32 (2026-12-01) ; M12.13 (la connexion WhatsApp rompue) reste à construire, sa face à l'écran est M44.1 et M45.5 | —                               |
| [M13 — Onboarding et bêta](epics/M13-onboarding-beta.md)                   | ⬜ — M13.2 livré ; **la prise en main et M13.6 sont repris par M46** (2026-12-17) ; M13.1, M13.3 à M13.5 restent | mise en service                 |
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

**La refonte passe devant tout le reste** (décisions du 2026-12-15 au 2026-12-17, `ecarts`,
« La refonte : activités, parcours, nouveau rendu » et les entrées qui la suivent) : après trois
mois de retours, les testeurs trouvent l'application trop chargée, et ils gèrent tous plusieurs
entreprises que le modèle ne sait pas nommer. Quinze épiques, **M35 à M49**. **M49 part sur la
branche principale**, sans attendre. Le reste vit sur une branche longue, `refonte`, et **se
livre en une fois** : une seule mise en production, puis chaque compte migre à sa première
ouverture et voit le parcours « Ce qui change ».

**Elle est en production depuis le 2026-12-23**, et les dix-sept comptes sont passés aux
activités : par script, chacun d'après sa carte, et non à leur première ouverture. L'ancien arbre
des dossiers a quitté le code puis la base le 2026-12-27 (M37.10, M49.8).

**Le backoffice passe devant** (demande du dirigeant du 2026-12-27, `ecarts`, « Le backoffice
passe devant : l'état des serveurs et des utilisateurs ») : avec un serveur WhatsApp à
l'organisation et des testeurs qui quittent l'agrégateur, il veut y voir et y comprendre mieux
l'état des serveurs et celui des utilisateurs. Rien n'est conçu : ce qu'il doit dire se propose
d'abord sur une page, et l'épique s'enregistre alors, au premier numéro libre.

**Elle part directement en production** (décidé le 2026-12-21) : la préproduction (M50) est
reportée, les corrections se font à la volée. Avant de pousser : l'analyse des comptes réels,
qui prépare leur passage aux activités, et ce qu'un correctif ne rattrape pas — les données.

```
M49 (à part, sur la branche principale)
M35 ─→ M36 ─┬─→ M37 ───────────────────────────────→ mise en production
            ├─→ M38 ─┬─→ M39 ─→ M40
            │        ├─→ M42 ←─ M41
            │        └─→ M47
            ├─→ M44 ─→ M45 ─┐
M35 ─→ M43 ─────────────────┴─→ M46 (dont « Ce qui change », après M37)
M35 ─→ M48
```

**M36 est le verrou** : toute page montre la couleur d'une activité. Ce qui reste à trancher
bloque un item, jamais la refonte (`ecarts`, « La refonte : ce qui reste à trancher avant de
construire ») — dans l'ordre où cela bloque : M46.12 (M36.12, M47.1, M49.4 et M49.5 sont tranchés). L'étude est dans [`etudes/refonte/`](etudes/refonte/README.md). M12.13, M8.7,
M14, M17 et M20 gardent leur place : ils ne dépendent pas de la refonte.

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
