# M13 — Onboarding et bêta

**Objectif** — préparer le produit à accueillir ses premiers utilisateurs.
**Dépendances** : M2, M5, M6, M7 (M7.19), M10, M11.

**Cible** : bêta privée gratuite, quelques comptes provisionnés à la main. Pas de facturation à
ce stade.

| #     | Item                                                                                                                                                                                                                                |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M13.1 | Provisionnement d'un compte, en ligne de commande ou page protégée                                                                                                                                                                  |
| M13.2 | ✅ **Livré par la tranche 10 de M7** (sprint `2026-10-m7-tranche10-rattrapage.md`). Prise en main par le **premier échange avec Relvo** (`05` §11.11) : scripté, pendant que Relvo lit le courrier récent (M7.19) ; carte vivante d'avancement ; questions sous forme de formulaires, réponses vers les objets du compte ou les instructions ; secteurs, domaines proposés par le courrier (M17.10), première instruction, fin de lecture — jamais un formulaire vide, jamais bloquant. **Précisé en recette** (`ecarts`, « La prise en main commence à la sortie des diapositives ») : l'échange s'ouvre depuis la dernière diapositive, « un autre métier » s'écrit, la boîte se demande en dernier et la lecture se voit d'où qu'on soit |
| M13.3 | Pages d'erreur et de maintenance                                                                                                                                                                                                    |
| M13.4 | Documentation utilisateur courte                                                                                                                                                                                                    |
| M13.5 | Retour d'expérience depuis l'application                                                                                                                                                                                            |
| M13.6 | **Relvo dit ce qui a changé** : à l'ouverture de l'échange, si le journal client (généré au build par M15.7, les lignes `Client:` des commits) porte des entrées depuis le dernier passage, Relvo les dit en **un** message, en langage client, puis s'en souvient (horodatage sur le compte) ; jamais plus d'une fois, jamais pendant la prise en main. Relvo évolue chaque semaine : c'est l'échange qui tient les testeurs informés, pas un e-mail. ⚠️ **Sa source n'existe plus** : le journal client et le pied `Client:` ont été retirés avec le suivi de projet (2026-12-15) — à redéfinir avant de construire. ⏩ **Repris par M46.9 et M46.10** (2026-12-17) : ce qui a changé se dit par un parcours |

⚠️ **M13.2 conditionne la valeur de tout le reste.** Un dirigeant qui n'a connecté aucun canal
et déposé aucune instruction verra un produit vide et le jugera sur ce vide.

⚠️ **Le provisionnement d'un premier compte passe par une migration ou par le build, jamais
depuis un poste.** Aucun secret de production ne descend sur une machine de développement.

**La refonte reprend la prise en main** (2026-12-17, `ecarts`, « Les parcours, un nouveau type
d'interaction ») : le script de M13.2 devient les parcours « Créer une activité » et « Relier
une boîte e-mail », M13.6 le parcours « Ce qui change » — [M46](M46-parcours.md). M13.1 et
M13.3 à M13.5 ne sont pas touchés.
