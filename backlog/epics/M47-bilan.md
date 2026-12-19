# M47 — Le Bilan

**Objectif** — donner envie d'avancer, avec des chiffres vrais. **Dépendances** : M36, M38.

**Pourquoi.** Le Bilan a été retiré de l'application tant qu'il n'est pas relié au journal :
« un chiffre vrai est un chiffre testé ». Décision : `ecarts`, « Le Bilan : efficacité,
performance, élan, pression ». Étude : [`etudes/refonte/`](../etudes/refonte/README.md) —
`refonte-specifications.md` §4.10. Planches : `M-Bilan*`, `V-Bilan`.

**Ce qui ne change pas.** Deux familles de chiffres, jamais mêlées, et jamais de « temps
gagné » (invariant n° 37). Le Bilan et le backoffice lisent les mêmes fonctions du domaine,
aucun compteur à lui. Chaque compteur a un test d'intégration qui fabrique le journal et relit
le chiffre. **Un écran n'affiche pas un chiffre qui n'est pas testé.**

**Ce qu'elle reprend.** M26, jamais construite, item par item :

- M26.1, « Ce que Relvo a fait pour vous » → **M47.6**, resserré à trois mesures (messages lus,
  ceux qui ne demandaient rien, réponses préparées). Le « tap qui ouvre la liste derrière »
  n'est pas repris : jamais de liste de sujets.
- M26.2, « Où en êtes-vous », le flux sur sept jours → **M47.2 à M47.5**, avec d'autres mesures.
- M26.3, l'Usage → **non repris** : l'espace passe dans Assistant (M44.3), le plafond mensuel
  n'a plus d'écran.
- M26.4, les fonctions partagées → gardé, ci-dessus. `lib/demo-bilan.ts`, que M26 devait
  supprimer, a déjà quitté le dépôt.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M47.1 | **Trancher les définitions** : « à faire jusqu'à maintenant » (tâches sans date comprises ?), la moyenne (celle de l'utilisateur), la fenêtre de la performance (sept jours), l'étoile d'une semaine, les seuils des quatre verdicts, « message qui ne demandait rien » | Chaque mesure a une définition écrite dans `04` | 🟡 sur la branche — tranché le 2026-12-19 par sept réponses du dirigeant (`ecarts`, « Le Bilan : ce que chaque chiffre mesure ») ; les définitions sont dans `04` §15, et le **relevé quotidien** qui les rend lisibles est posé (`DailyTally`, `domain/releve.ts`) |
| M47.2 | **L'efficacité** : part des tâches à faire jusqu'à maintenant qui sont faites ; les tâches datées dans le futur ne comptent pas | À jour avec des tâches demain : 100 % (test) | 🟡 sur la branche — `efficaciteDeLaSemaine` (`domain/bilan.ts`) : les faites depuis lundi, lues du relevé, sur ce qui était à faire jusqu'à maintenant ; ce qui reste se compte comme les trois listes de l'accueil ; testé — à jour avec des tâches demain : cent pour cent |
| M47.3 | **La performance** : le rythme récent face à la moyenne propre de l'utilisateur | Testée sur un journal construit | 🟡 sur la branche — `rythmeFaceALHabitude`, `performanceDuCompte` : les tâches faites par jour sur sept jours, face aux six semaines d'avant ; un compte plus jeune se compare à ce qu'il a ; rien avant deux semaines de relevé ni sans habitude ; testé sur un journal construit |
| M47.4 | **L'élan** : tâches résolues par semaine sur six semaines, la moyenne, l'étoile | Idem | 🟡 sur la branche — `elanDesSemaines`, `elanDuCompte` : six semaines du lundi au dimanche, la moyenne des semaines finies que le compte a vécues, l'étoile lue du jugement gardé — la dernière semaine finie se lit à l'instant tant que le cron ne l'a pas jugée ; testé, étoiles comprises |
| M47.5 | **La pression et la réponse**, tâches puis sujets, par jour sur quatorze jours ; le solde ; le verdict | Les quatre verdicts sont atteints par quatre jeux de test | 🟡 sur la branche — `pressionEtReponse`, `verdictDeLaPression`, `pressionDuCompte` : quatorze jours du relevé, un point par jour, le solde, le verdict par les seuils de `SEUILS_DE_PRESSION` ; les quatre verdicts atteints pour les tâches et pour les sujets, par les chiffres des planches |
| M47.6 | **Ce que Relvo a fait** : messages lus, ceux qui ne demandaient rien, réponses préparées ; ce mois, ou tout | Chiffres lus du relevé quotidien, testés | 🟡 sur la branche — `ceQueRelvoAFait` : les messages reçus qu'il a lus, ceux dont sa lecture n'a tiré aucune tâche, les réponses qu'il a préparées — depuis le premier du mois, et depuis toujours ; lus du relevé, que le nettoyage n'efface pas ; testé |
| M47.7 | **L'écran** : deux indicateurs, l'élan, le panneau Tâches / Sujets à faire glisser, la zone de Relvo | Les sept planches ; états courant, à jour, dépassé | 🟡 sur la branche — `/bilan`, `lireLeBilan`, `lib/bilan.ts`, `components/bilan/` ; les états courant, à jour, dépassé et compte neuf rendus contre leurs planches ; l'accès depuis Paramètres et l'accueil est M47.8 |
| M47.8 | **Les accès** : Paramètres › Bilan, et la progression de la semaine sur l'accueil | Les deux ouvrent le même écran | 🟡 sur la branche — la ligne « Bilan » de Paramètres (la semaine en cours), la progression de la semaine sur l'accueil (M38.10), la flèche qui ramène d'où l'on vient ; le rappel de `parcours-change.test.ts` levé, les miniatures du parcours accordées |
| M47.9 | **Le compte neuf** : que montre le Bilan sans historique ? | Un état vide existe | 🟡 sur la branche — `matiereDuBilan` : l'écran s'ouvre toujours, chaque carte sans matière dit ce qui lui manque, sans chiffre — la zone de Relvo comprise ; tranché le 2026-12-19 |

**À trancher avant de construire.**

- **M47.1** et **M47.9** sont tranchés (2026-12-19) : rien ne reste ouvert dans l'épique. Le
  nom « Efficacité » est gardé avec un doute exprimé (« Avancement » avait été proposé).

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Le nettoyage borne ce que le journal peut dire.** Un message qu'aucun sujet ne porte expire
  à trente jours et une tâche sans date jamais faite se retire à deux mois (`04` §11). « Tout »
  (M47.6) et les six semaines de l'élan (M47.4) ne se lisent donc que du journal
  (`EventLog`), jamais des lignes vivantes : à vérifier mesure par mesure en écrivant M47.1.
  **Vérifié : le journal ne suffit pas non plus** — un sujet effacé emporte ses tâches et ses
  entrées de journal. D'où le relevé quotidien, tranché le 2026-12-19.
- **« Message qui ne demandait rien »** n'a pas d'équivalent nommé dans le domaine : conversation
  ignorée par Relvo, message lu sans tâche ni sujet, filtre de bruit — trois réalités
  différentes, à choisir.

**Écarts de construction** (2026-12-19) :

- **M47.1 — Le relevé est tenu par la base pour les tâches et les sujets**, par deux triggers,
  et non par chaque geste du domaine. Une quinzaine de fonctions créent, cochent, rouvrent,
  retirent, fusionnent ou effacent : un compteur noté geste par geste en aurait oublié un. Ce
  que Relvo fait — lire, préparer une réponse — passe par deux fonctions seulement, et se note
  là (`noterAuReleve`).
- **M47.1 — « Écarté n'est pas arrivé », « fait reste fait ».** Une tâche ouverte supprimée,
  retirée par Relvo ou par le nettoyage sort des arrivées du jour où elle était née ; une
  tâche faite qu'on supprime, ou qui part avec son sujet, reste faite. Même règle pour un
  sujet : la corbeille et la fusion le retirent des arrivées, l'effacement d'un sujet terminé
  ne retire rien. Le solde reste ainsi ce qui est arrivé moins ce qui est résolu.
- **M47.1 — La reprise de l'existant est une estimation pour ce que Relvo a lu.** Les tâches
  et les sujets repartent de ce que la base tient encore, par les mêmes règles. Les messages
  lus repartent du journal des lectures : chaque lecture compte ses messages — ceux qu'on a
  écrits soi-même écartés tant qu'ils existent encore —, et ceux qui ne demandaient rien sont
  ce nombre moins les tâches nées de la lecture. Ce qui a été lu avant la lecture en cinq
  questions n'est pas repris.
- **M47.1 — Un message lu se compte le jour où Relvo le lit**, pas le jour où il est arrivé :
  le courrier lu à la connexion d'une boîte compte ce jour-là.
- **M47.4 — L'étoile se juge au cron du matin, avant le nettoyage**, pour les semaines finies
  depuis moins de quatre semaines : un passage manqué se rattrape, et un compte existant a ses
  étoiles récentes dès la livraison. Une semaine où rien n'a été fait ne se juge pas.
- **M47.7 — Le titre de l'écran est plus grand que celui des autres pages poussées**, comme sur
  ses planches : `EnteteDEcran` prend pour cela `grand`, et lui seul s'en sert.
- **M47.7 — La pression se montre dès qu'elle a de la matière**, même sans messagerie reliée :
  des tâches posées à la main arrivent et se résolvent aussi. Sans messagerie et sans rien
  d'arrivé, la carte dit de relier une boîte et mène au parcours.
- **M47.7 — La jauge de la performance s'arrête à ±55 %** : au-delà, l'aiguille reste en bout
  de course et le chiffre, lui, dit l'écart entier.
- **M47.7 — Les phrases d'une carte sans matière sont de la construction** (M47.9 tranchait le
  principe, pas les mots) : « Dès qu'une tâche sera à faire, vous verrez ici ce qui est
  achevé. », « Après deux semaines de tâches, vous verrez ici votre rythme face à votre
  moyenne. », « Après deux semaines, vos semaines s'aligneront ici, avec leur moyenne. »,
  « Reliez une messagerie : vous verrez ici ce qui arrive, et ce que vous résolvez. » — à relire.
- **M47.8 — La flèche du Bilan ramène d'où l'on vient** : à Paramètres, ou à l'accueil quand on
  l'a ouvert par « Cette semaine » (`?de=accueil`, planche `V-Bilan`). Dans les deux cas le
  dock allume Paramètres, comme sur les planches.
- **M47.8 — Sous « Bilan », dans Paramètres, une semaine sans rien de fait se dit « Cette
  semaine : rien de fait encore »** — la planche ne montre que la phrase avec un chiffre.
- **M47.8 — Les miniatures du parcours « Ce qui change » ne sont plus des dessins à part** :
  elles rendent les cartes du Bilan et la ligne de l'accueil elles-mêmes, sur des chiffres
  d'exemple — ce que le parcours annonce est ce que l'écran montre.
- **M47.9 — La zone de Relvo dit aussi ce qui lui manque** : tant qu'il n'a rien lu ni rien
  préparé, elle montre une phrase — « Dès que Relvo aura lu votre courrier, vous verrez ici ce
  qu'il a fait pour vous. » —, sans segment ni zéro. Dès qu'il a une histoire, un mois sans
  rien montre ses zéros : ils sont vrais.
