# M49 — Correctifs et dettes

**Objectif** — corriger ce qui gêne aujourd'hui, sans attendre la refonte. **Dépendances** :
aucune. **Part sur la branche principale** : c'est la seule épique du bloc M35–M49 qui ne vit
pas sur la branche `refonte`.

**Pourquoi.** Deux défauts remontés par les clients ont un diagnostic écrit ; et le parcours de
mise à jour (M46.9, écran « Et beaucoup de corrections ») annonce des contacts en double
réunis, des messages mieux compris, le bon expéditeur sur chaque e-mail et une recherche
améliorée : chaque phrase doit être vraie le jour où il s'ouvre. Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-backlog.md`, « M49 » ;
`refonte-specifications.md` §10, « Hors de la refonte, mais à faire ».

**Ce qui ne change pas.** Aucune écriture en production sans l'accord du dirigeant ; une reprise
de données passe par un script, simulé d'abord, journalisé ; le détail des messages d'un testeur
ne se lit qu'avec l'accord du dirigeant concerné.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M49.1 | **Le résumé du sujet ne se répète plus.** Ne plus recopier le résumé dans `situationWhere`, garde d'affichage, reprise des données par script simulé puis journalisé. Le détail est dans le document « Relvo — Correctifs à mener dans Claude Code », correctif 1 | Après une lecture qui ouvre puis rejoint un sujet, `situationWhere` est nul ou différent de `summary` (test d'intégration) | ⬜ **attend le document** |
| M49.2 | **Le bon nom d'expéditeur, et « Répondre à » vise la bonne personne.** Correctif 2 du même document : diagnostic sur le message réel d'abord (accord du dirigeant concerné), puis une seule source pour le nom et l'adresse, `Reply-To` lu chez les deux fournisseurs, séparateurs français de transfert | Les trois cas (deux noms sur une adresse, `Reply-To`, transfert en français) passent dans `email-ingestion.test.ts` | ⬜ **attend le document** — voir « Écarts » |
| M49.3 | **Les contacts en double.** Vérifier que le correctif du 2026-12-16 (`b7fa86b`) couvre les cas remontés ; mesurer ce qui reste, en agrégats | Aucun doublon créé sur le jeu de test ; le compte de doublons restants est connu | ⬜ |
| M49.4 | **La recherche améliorée.** Le parcours de mise à jour l'annonce : préciser avec le dirigeant ce qui a été amélioré ou doit l'être (recherche d'un message, d'un contact, d'un sujet par Relvo) | La phrase du parcours décrit un comportement livré et testé | ⬜ **[ouvert]** |
| M49.5 | **La lecture améliorée.** Même exigence pour « Je comprends mieux vos messages » : rattacher la phrase à ce qui est livré (M31, M34) | Idem | ⬜ **[ouvert]** — même décision que M49.4 |
| M49.6 | **Le tableau d'ordre du backlog.** `product-backlog.md` affichait M30 à M33 « à construire » alors qu'elles sont en production. **Livré** à l'enregistrement de la refonte : le tableau, et les cinq lignes de M30 et M31 restées « posé, éteint » alors que tous les comptes ont basculé | Le tableau dit l'état réel | ✅ |
| M49.7 | **La console Google.** Remplacer l'ancien logo (l'éclat à quatre branches) par le logo retenu sur l'écran de consentement ; suivre la vérification de l'application (M24.7). Le geste se fait dans la console de Google, par le dirigeant | L'écran de Google montre le nouveau logo | ⬜ — dépend du logo retenu (M35.6) |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Le document « Relvo — Correctifs à mener dans Claude Code » n'est pas au dépôt.** M49.1 et
  M49.2 ne se construisent pas sans lui : le déposer dans `backlog/etudes/refonte/` ou en donner
  le contenu.
- **M49.2 est en partie livré.** Le commit `b87e34b` (2026-12-16) a déjà posé une seule source
  pour le nom et l'adresse (`lib/repondre-a.ts`), la lecture de `Reply-To` chez les deux
  fournisseurs et les séparateurs français de transfert ; `0529be1` a corrigé la cause d'un nom
  faux (Relvo rebaptisait la fiche). Reste ce que le commit dit lui-même : « la cause du cas
  remonté n'est pas confirmée : le message réel reste à lire ». À rapprocher du document avant
  de coder quoi que ce soit.
- **M49.3** : `ecarts`, « Les fiches contact en double sont fondues » porte déjà la mesure du
  2026-12-16 — vingt-quatre fiches fondues, six paires laissées, qui demandent le dirigeant.
