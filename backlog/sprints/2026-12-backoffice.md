# Chantier « Le backoffice » — M52, 28 décembre 2026

## Démarrage à froid — à lire en premier

> ▶ **Où on en est (2026-12-28).** **M52 est construite et poussée en production**, sur la
> décision du dirigeant. Il a tranché le contenu le matin sur sept planches
> (`backlog/etudes/backoffice/`), les neuf items ont été construits dans la journée, et le tout
> a été vu en local sur le compte administrateur d'essai avant de partir. La poussée a joué
> **une migration** (`cron_runs`, une table de plus, rien de retiré).
>
> ▶ **Ce qui attend le dirigeant.** (1) **Regarder le backoffice en production**, sur ses vrais
> comptes : les trois graphiques dans le temps — la courbe du stockage, les deux semainiers —
> **commencent vides** et se remplissent au fil des passages des crons. Les ajustements de la
> construction par rapport aux planches sont **validés** (`ecarts`, « Le backoffice passe
> devant »).
>
> ▶ **Le mot de l'écran.** Le backoffice dit **« IA »**, jamais « inférence » — tranché le même
> jour, tenu par un test. « Inférence » reste le mot du code, de la conception et des commandes.
>
> ▶ **Ce qui tient.** Le backoffice lit les fonctions du produit et n'a aucun compteur à lui :
> une matière (`matiereDuBackoffice`), des règles pures. Un bouton y est un choix à faire. Il
> reste dans le cadre du téléphone : un outil dédié viendra plus tard, hors de l'application.

## Ce qui a été construit

| Item | Ce qui est fait | Où |
|---|---|---|
| M52.1 | Le rendu au verre, des graphiques en SVG sans bibliothèque, leur géométrie et leurs mots purs | `components/admin/cadre.tsx`, `graphiques.tsx`, `lib/backoffice.ts` |
| M52.2 | L'accueil en cinq widgets, chacun derrière sa propre attente | `admin/page.tsx`, `components/admin/widgets.tsx` |
| M52.3 | L'usage, « À regarder », les demandes, les comptes et leur charge, le tri | `admin/usage/page.tsx`, `ligne-de-compte.tsx` |
| M52.4 | La fiche d'un compte, ses gestes dans un menu | `admin/comptes/[id]/page.tsx`, `menu-du-compte.tsx` |
| M52.5 | L'inférence | `admin/inference/page.tsx` |
| M52.6 | Le stockage, redessiné | `admin/stockage/page.tsx` |
| M52.7 | Le serveur | `admin/serveur/page.tsx` |
| M52.8 | Le serveur WhatsApp, et le passage | `admin/whatsapp/page.tsx` |
| M52.9 | Le journal des crons, et les trois graphiques qui le lisent | `CronRun`, `domain/passages-des-crons.ts`, les deux routes de cron |

Le domaine : `domain/backoffice.ts` (la matière et ses règles) et
`domain/passages-des-crons.ts`, tenus par `test/backoffice.test.ts` et
`test/passages-des-crons.test.ts` ; l'application : `test/backoffice.test.ts`.

**Ce qui est parti** : la vue d'ensemble, la liste et le journal de M21 (composants et lectures
du domaine), l'ancien en-tête en dégradé et les pièces de l'ancien rendu que seul le backoffice
lisait encore — le plafond du test de l'ancien rendu descend d'autant.

## Journal

- **2026-12-28** — Le contenu est proposé sur sept planches, tranché (« c'est parfait »), avec
  un ajout : chaque compte dit sa charge. L'épique et l'étude sont enregistrées, les neuf items
  construits, puis poussés le soir même sur sa décision. Un piège remonte au registre (#101 : une migration ancienne retouchée fait
  refuser `prisma migrate dev`).
- **2026-12-28, ensuite** — Le dirigeant valide les sept ajustements, et demande que l'écran
  dise « IA » plutôt qu'« inférence » : le widget, sa page (`/admin/ia`) et la charge d'un
  compte changent de mot.
