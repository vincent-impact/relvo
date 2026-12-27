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
| M49.1 | **Le résumé du sujet ne se répète plus.** Ne plus recopier le résumé dans `situationWhere`, garde d'affichage, reprise des données par script simulé puis journalisé. Le détail est dans le document « Relvo — Correctifs à mener dans Claude Code », correctif 1 | Après une lecture qui ouvre puis rejoint un sujet, `situationWhere` est nul ou différent de `summary` (test d'intégration) | ⏩ **repris par M40.2** (2026-12-17) : la fiche n'aura plus qu'un texte de Relvo, la répétition part avec la refonte — rien ne se construit sur la branche principale. 🟡 **Construit avec M40.2, sur la branche `refonte`** (2026-12-18) : la lecture n'écrit plus `situationWhere`, tenu par `lecture-ecriture.test.ts` ; sans reprise des données, plus rien ne les lisant |
| M49.2 | **Le bon nom d'expéditeur, et « Répondre à » vise la bonne personne.** Correctif 2 du même document : diagnostic sur le message réel d'abord (accord du dirigeant concerné), puis une seule source pour le nom et l'adresse, `Reply-To` lu chez les deux fournisseurs, séparateurs français de transfert | Les trois cas (deux noms sur une adresse, `Reply-To`, transfert en français) passent dans `email-ingestion.test.ts` | ✅ **livré le 2026-12-16** (`b87e34b`, `0529be1`, `7bed451`) — reste le message réel du cas remonté, à lire avec l'accord du dirigeant concerné |
| M49.3 | **Les contacts en double.** Vérifier que le correctif du 2026-12-16 (`b7fa86b`) couvre les cas remontés ; mesurer ce qui reste, en agrégats | Aucun doublon créé sur le jeu de test ; le compte de doublons restants est connu | ✅ **livré le 2026-12-16** (`cb7c830`, `b7fa86b`) — vingt-quatre fiches fondues, six paires laissées au dirigeant |
| M49.4 | **La recherche améliorée.** Le parcours de mise à jour l'annonce : préciser avec le dirigeant ce qui a été amélioré ou doit l'être (recherche d'un message, d'un contact, d'un sujet par Relvo) | La phrase du parcours décrit un comportement livré et testé | ✅ **tranché le 2026-12-19** — la phrase dit la recherche de chaque liste (M39.5, M41.3, M44.5) et les messages que Relvo retrouve dans l'échange (M43.5) ; rien de plus à construire (`ecarts`, « Ce qui change » annonce ce qui est livré) |
| M49.5 | **La lecture améliorée.** Même exigence pour « Je comprends mieux vos messages » : rattacher la phrase à ce qui est livré (M31, M34) | Idem | ✅ **tranché le 2026-12-19** — la phrase dit la lecture en cinq questions et celle des groupes (M31, M34) |
| M49.6 | **Le tableau d'ordre du backlog.** `product-backlog.md` affichait M30 à M33 « à construire » alors qu'elles sont en production. **Livré** à l'enregistrement de la refonte : le tableau, et les cinq lignes de M30 et M31 restées « posé, éteint » alors que tous les comptes ont basculé | Le tableau dit l'état réel | ✅ |
| M49.7 | **La console Google.** Remplacer l'ancien logo (l'éclat à quatre branches) par le logo retenu sur l'écran de consentement ; suivre la vérification de l'application (M24.7). Le geste se fait dans la console de Google, par le dirigeant | L'écran de Google montre le nouveau logo | ⬜ — dépend du logo retenu (M35.6) |
| M49.8 | **Retirer du sujet ce que plus rien ne lit** : les colonnes `situation_where`, `situation_next_step`, `situation_deadline` et `situation_updated_at`, et le vecteur plein texte des sujets avec son déclencheur — aucune requête ne l'interroge. Une migration à part, **après** la mise en production de la refonte : dans la même livraison, l'application d'avant lirait des colonnes disparues pendant le déploiement. **Avec elles, la colonne `welcome_seen_at` du compte**, que l'état des parcours a reprise (M46.1) | La migration passe ; `02` ne décrit plus le déclencheur | 🟡 — **le code ne les lit plus** (2026-12-27) : la situation ne porte plus que l'attente, l'échéance que rien n'écrivait a quitté le contexte de l'IA ; les colonnes sont ignorées du client. **La migration qui les retire, avec le vecteur et son déclencheur, part après cette version**, dans celle du retrait de l'ancien arbre (M37.10) |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Le document « Relvo — Correctifs à mener dans Claude Code » n'est pas au dépôt.** Le
  dirigeant a précisé le 2026-12-17 que ses correctifs avaient été appliqués la veille ;
  l'historique a été relu contre cette indication.
- **M49.2 y est** : `b87e34b` pose une seule source pour le nom et l'adresse
  (`lib/repondre-a.ts`), lit `Reply-To` chez les deux fournisseurs et reconnaît les séparateurs
  français de transfert ; `0529be1` et `7bed451` corrigent la cause d'un nom faux — Relvo
  rebaptisait la fiche. Les trois cas sont tenus par des tests, qui passent : deux noms sur une
  adresse et `Reply-To` dans `email-ingestion.test.ts`, le transfert en français dans
  `apps/web/test/gmail-courrier.test.ts`. Reste ce que le commit dit lui-même : « la cause du cas
  remonté n'est pas confirmée : le message réel reste à lire ».
- **M49.3 y est** : `cb7c830` (un numéro se compare par ses chiffres) et `b7fa86b` (les fiches en
  double se fondent), tenus par `telephone.test.ts` et `fiches-doubles.test.ts`. La mesure est
  dans `ecarts`, « Les fiches contact en double sont fondues ».
- **M49.1 n'y est pas.** Aucun commit ne touche au résumé répété, et le code le produit
  toujours : la lecture écrit le résumé dans `situationWhere` à la naissance du sujet et quand
  elle le rejoint (`domain/lecture-ecriture.ts`), un test l'exige (`lecture-ecriture.test.ts`,
  « le résumé tient lieu de où on en est »), et la fiche affiche les deux lignes sans garde
  (`informations-pane.tsx` : « Description » puis « Où on en est »). Le contexte donné au modèle
  porte lui aussi la phrase deux fois (`server/ia/contexte/fiches.ts`) : le corriger change ce
  que Relvo lit, et se mesure. **Tranché par le dirigeant le 2026-12-17** : ce correctif n'a pas
  été appliqué à dessein, il se fait avec la refonte — M40.2 réduit Résumé, Où on en est et
  Prochaine étape à un seul texte. D'ici là, la répétition reste en production.
