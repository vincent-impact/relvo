# M43 — L'échange avec Relvo : le portail et l'historique

**Objectif** — un seul portail pour parler à Relvo, et la trace de tout ce qui s'y est dit.
**Dépendances** : M35. **Débloque** M46.

**Pourquoi.** Deux onglets séparaient ce que Relvo demande de ce qu'on lui demande ; les
échanges terminés ne se relisaient nulle part. Décision : `ecarts`, « L'échange avec Relvo : un
portail unique, un historique qui garde tout ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.7.
Planches : `R-*`.

**Ce qui ne change pas.** L'échange est plein écran, ouvert par le bouton central. Les outils
sont symétriques à l'interface et appellent la même fonction métier (M10.8, invariant n° 25).
Une réponse préparée ne part jamais seule. Un échange de Relvo se nomme par son origine
(`domain/echanges-relvo.ts`, `/relvo/echanges/[cle]`). La dictée : maintenir, relâcher envoie.

**Ce qu'elle étend.** M10, livrée : le stockage local des échanges (M10.2) et l'historique des
dix derniers sur l'appareil (M10.4) passent côté serveur ; les actions en blocs et leur
annulation (M10.9, M10.10) restent ; l'échange scripté (M10.16) garde la lecture du courrier, sa
prise en main devient des parcours (M46). Les échanges de Relvo séparés du fil (recette R17,
2026-11-01) sont déjà en production : M43.1 et M43.2 les redessinent, ils ne les inventent pas.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M43.1 | **Le portail unique, sans onglets** : « Relvo vous demande » en tête, une ligne par échange qui attend, une ligne vivante pour ce qu'il fait ; repliées en une seule dès qu'on lui parle, jamais dans le fil | `R-Nouveau`, `R-Calme`, `R-Fil` | 🟡 sur la branche — `relvo-chat/relvo-chat-shell.tsx`, règles dans `lib/relvo-portail.ts` ; l'en-tête sans ciel (`portail-entete.tsx`), les lignes et leur repli (`relvo-demande.tsx`, matière par `demandesDuPortail`), l'échange vide (`portail-accueil.tsx`), la saisie (`saisie-relvo.tsx`) ; le fil : bulle violette, Relvo à nu sous son étiquette |
| M43.2 | **Un échange de Relvo, à part et nommé** : sa question en formulaire, son terme | `R-Echange`, `R-Echange-Fin`, `R-Lecture` | 🟡 sur la branche — `relvo-chat/echange-relvo.tsx`, règles dans `lib/echange-relvo.ts` ; l'en-tête des écrans poussés depuis Relvo (`echange-entete.tsx`), la question en formulaire (`question-de-relvo.tsx`), la lecture en carte vivante (`lecture-vivante.tsx`), les pièces communes d'un fil (`tour.tsx`) ; l'ancien composer, la ligne d'attente et le formulaire à cocher d'avant sont retirés |
| M43.3 | **L'historique tenu côté serveur** : tout échange, avec ce qu'il a produit. Invariant n° 23 réécrit | Un échange d'un autre appareil se retrouve ; ses résultats sont enregistrés | 🟡 sur la branche — table `relvo_exchanges`, `domain/echanges.ts` ; chaque tour s'enregistre à la fin du flux (`server/ia/echange/tour.ts`, `server/echanges.ts`) ; ce qui en est sorti et son résumé (`lib/echange-resultats.ts`) ; l'épuration de ce qui a été effacé depuis (`lib/echange-epuration.ts`) ; le stockage sur l'appareil et le titre demandé au modèle sont retirés ; invariants n° 23, 24 et 36 récrits |
| M43.4 | **Relire un échange** : ses résultats d'abord | `R-Historique`, `R-Relu`, `R-Relu-Lecture` | 🟡 sur la branche — l'historique fond les échanges du dirigeant et ceux de Relvo terminés (`echangesTerminesDeRelvo`, `historiqueDeRelvo`, `historiqueFondu`) ; la page `/relvo/historique` redessinée, « Nouvel échange » en première ligne ; un échange relu est un écran poussé qui montre d'abord « Ce qui en est sorti » (`ce-qui-en-est-sorti.tsx`) — `?reprendre=<id>` pour un échange du dirigeant, son adresse pour un échange de Relvo terminé |
| M43.5 | **Relvo agit** : ce qu'il a fait, à voir ou à annuler ; il retrouve un message | `R-Action`, `R-Messages` | 🟡 sur la branche — un geste est un bloc violet cerné, sa phrase écrite une fois (`gesteDeLaSortie`), « Voir » et « Annuler » en pilules ; ce que les gestes ont touché se montre une fois sous leurs blocs (`objetsDesGestes`) ; ce que Relvo fait tient en une ligne sous un anneau (`phraseEnCours`), ses recherches en une ligne qui les compte ; un message désigné est une carte de verre qui nomme ses pièces jointes (`message-retrouve.tsx`) ; le fil n'a plus rien de l'ancien rendu |
| M43.6 | **Le bouton du dock** : pastille rouge (échanges qui attendent), ondes (travail en cours), cumulables ; le prochain parcours à faire ne compte pas dans la pastille | `R-Dock` | 🟡 sur la branche — le disque était déjà celui de la planche (pastille, ondes, cumul : le dock de M35) ; M43.6 tient ce qui restait : la pastille et la ligne repliée du portail comptent la même chose et le disent des mêmes mots (`motDeLAttente`), un test du domaine tient l'accord, et ce où Relvo travaille sans rien attendre fait partir les ondes, pas la pastille |
| M43.7 | **Les instructions qui valent partout**, sur cette page | `R-Instructions` | 🟡 sur la branche — la page (`/relvo/instructions`) : une phrase qui dit ce qu'elles sont, « Ajouter une instruction » en première ligne, une ligne de verre par instruction et son crayon ; la feuille à un seul champ, où l'on désactive et où l'on supprime (`shared/instructions.tsx`, règles dans `lib/instructions.ts`). **Elles n'ont ni dossier ni activité** (décision du 2026-12-18) : la base l'accepte (`knowledge_documents_partout_instruction`), le domaine les lit par un seul filtre (`INSTRUCTIONS_PARTOUT`, `listerInstructionsPartout`) — la page, la lecture, la fiche d'un sujet, la prise en main —, et **le passage d'un compte garde celles de « Général »** (`instructionsPartout` dans le plan, comptées dans le relevé) |
| M43.8 | **La dictée** : toute la page écoute (existant, à reporter dans le nouveau rendu) | `R-Ecoute` | 🟡 sur la branche — l'écran d'écoute de la planche (`shared/voile-ecoute.tsx`) : un violet profond par-dessus tout, le micro au trait dans un disque blanc, deux anneaux qui respirent, « Je vous écoute », « Relâchez pour envoyer » ; le même depuis la saisie et depuis le disque du dock ; ses mots sont purs (`motsDeLEcoute`) ; l'ancien voile, ses ondes et son point de chute sont retirés |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **L'historique côté serveur garde le texte des échanges** : c'est une donnée nouvelle du
  compte. Sa durée de conservation et sa suppression avec le compte se posent dans `04` §11 et
  dans `02` avec M43.3 — l'étude ne les dit pas. **À demander en ouvrant M43.3.** → **Tranché le
  2026-12-18** : gardé tant que le compte existe, sans effacement à la main (`ecarts`,
  « L'historique des échanges »).
- **Les invariants n° 24** (sessions implicites : reprise de l'échange en cours en deçà d'un
  court délai) et **n° 36** (« le dialogue reste éphémère ; les questions et leurs réponses
  persistent ») bougent avec le n° 23, que l'étude est seule à citer.
- **Les instructions qui valent partout** sont celles du dossier « Général » (`/relvo/instructions`,
  M28.1) : leur page existe, leur support change avec M36.8. → **Tranché le 2026-12-18** :
  elles n'ont ni dossier ni activité, et celles de « Général » restent au passage (`ecarts`,
  « Les instructions qui valent partout »).

**Écarts de construction** :

- **L'intitulé d'un échange, ce sont les premiers mots du dirigeant** (M43.3), comme sur
  `R-Historique` et `R-Relu` : le titre demandé au modèle à la fin du premier tour (M10.4) est
  retiré, et son appel avec lui.
- **Un geste annulé depuis le fil se retient dans l'échange** (M43.3) : relu, il ne compte plus
  dans ce qui en est sorti. L'étude ne le dit pas ; sans cela un échange relu dirait « fait » ce
  qui a été défait.
- **Ce qu'un appareil gardait de ses anciens échanges est effacé** à sa première ouverture
  (M43.3) : ils ne sont pas repris côté serveur.
- **Les gestes de Relvo sur un sujet se disent en une phrase** (M43.3) — « Ouverture Nîmes est
  maintenant urgent. » — comme sur `R-Action`, au lieu de « « Ouverture Nîmes » : marquée
  urgente. ».
- **La puce de contexte reste** (M43.1), en pilule de verre, quand l'échange s'ouvre depuis la
  page Sujets ou la fiche d'un sujet : les planches montrent un échange ouvert hors de toute
  page, et la conscience de la page est l'invariant n° 26.
- **« Nouvel échange » quitte l'en-tête** (M43.1), comme sur les planches : il se commence depuis
  l'historique (`R-Historique`, M43.4). D'ici là, l'échange du moment se rouvre en deçà du court
  délai, et un échange neuf s'ouvre au-delà.
- **Une suggestion nomme un sujet du compte** (M43.1) — « Où en est … ? », celui qui a bougé en
  dernier — comme sur `R-Calme` ; les autres sont fixes.
- **Une ligne vivante compte des fils** (M43.1) — « 128 fils lus sur 212 » —, pas des messages
  comme sur la planche : c'est ce que la lecture compte une fois la boîte synchronisée. Avant,
  elle n'a pas de total, donc pas de barre.
- **L'échange d'un sujet porte le nom du sujet** (M43.1), et dit « 1 question sur ce sujet »,
  comme sur `R-Nouveau` ; il portait sa question.
- **L'invitation aux notifications reste dans l'échange vide** (M43.1), tant que le parcours qui
  la remplace (M46) n'est pas construit.
- **La saisie d'un échange de Relvo est toujours là** (M43.2), comme sur les trois planches. Tant
  qu'une question attend une réponse qui s'écrit, ce qu'on y écrit est la réponse ; sinon — une
  lecture qui tourne, des cases à cocher, un échange terminé — c'est à Relvo qu'on parle : un
  échange du dirigeant s'ouvre sur ces mots. L'étude ne dit pas ce que fait la saisie dans ce cas.
- **« Je vous l'écris » amène le curseur dans cette saisie** (M43.2) : le second champ, dans le
  bloc de la question, est retiré. Une question à cases n'a pas ce lien : le domaine n'y prend
  pas de réponse libre.
- **Ce que Relvo fait d'une réponse n'a pas de « Voir » ni d'« Annuler »** (M43.2), contrairement à
  `R-Echange-Fin` : une réponse à une question ne porte pas de quoi la défaire, et un bouton sans
  effet se retire. Le bloc dit ce qui est fait.
- **La carte d'une lecture compte les sujets, les messages et les ignorées** (M43.2) ; la planche
  montre « tâches relevées », que la lecture ne compte pas.
- **Les deux phrases qui expliquaient un sujet et une tâche pendant la lecture sont retirées**
  (M43.2) : la planche annonce seulement « Voici les premiers sujets que j'ai ouverts ». Cette
  pédagogie revient aux parcours (M46).
- **L'échange d'un sujet y mène par « Voir le sujet »** (M43.2) : son nom est déjà en tête.
- **L'invitation aux notifications prend la forme d'une question de Relvo** (M43.2), dans le même
  bloc violet ; elle reste dans l'échange vide jusqu'à M46.
- **Rien n'est gardé de plus pour les échanges de Relvo** (M43.4) : terminés, ils se lisent des
  questions et des lectures que la base garde déjà. Ce qui en est sorti est donc ce que ces
  lignes savent dire — pour une lecture, les sujets ouverts et les conversations ignorées ; pour
  des questions, le nombre de réponses notées. « 2 dossiers créés, 6 sujets rangés », sur
  `R-Historique`, demanderait de garder sur la question ce que sa réponse a fait.
- **Une lecture finie reste en tête du portail le temps de sa question** (l'existant), puis
  rejoint l'historique (M43.4) : elle n'est jamais aux deux endroits.
- **Un échange relu se reprend** (M43.4) : la saisie y est, comme sur `R-Relu`, et ce qu'on y
  écrit continue cet échange. Relu, un échange de Relvo n'a plus de question : ce qu'on y écrit
  ouvre un échange à soi.
- **L'historique relit les questions les plus récentes du compte**, bornées en nombre (M43.4) :
  au-delà, un très vieil échange de Relvo n'y remonte plus. Les échanges du dirigeant, eux, sont
  listés jusqu'à deux cents.
- **« Annuler » disparaît au lieu de se griser** (M43.5) quand sa fenêtre est passée : un bouton
  sans effet ne reste pas. La planche ne montre que le geste tout juste fait.
- **Deux gestes de suite montrent leurs deux sujets** (M43.5), chacun une fois, sous les deux
  blocs — `R-Action` n'en montre qu'un. Un geste annulé retire sa carte.
- **« Je regarde le sujet … » ne nomme le sujet que si l'échange l'a déjà montré** (M43.5) :
  l'outil ne reçoit qu'un bout de titre, qui n'est pas un nom. Sinon, « Je lis la fiche… ».
- **La ligne des recherches ne dit plus ce qui a été cherché** (M43.5), seulement combien, comme
  sur `R-Messages`.
- **La pilule d'une réponse préparée dit « Relire la réponse »** (M43.5), pas « Voir » : c'est
  le geste attendu.
- **Une conversation que Relvo liste est la ligne de la page Conversations** (M43.5), sans sa
  tâche ni la couleur de ses sujets, que l'outil ne porte pas. Contacts, indicateurs, dossiers et
  instructions trouvées tiennent dans une carte de verre : leurs pages ne sont pas reconstruites.
- **La carte d'un message nomme au plus trois pièces jointes** (M43.5), et ne les ouvre pas :
  l'appui ouvre le message.
- **Le prochain parcours n'existe pas encore** (M43.6) : les parcours sont M46. La règle est
  tenue par construction — la pastille ne compte que des questions ouvertes — et la ligne du
  prochain parcours, quand M46.2 la posera dans « Relvo vous demande », y entrera sans attendre
  (`attend: false`), donc sans compter.
- **La durée ne se montre plus que dans les dix dernières secondes** (M43.8) : `R-Ecoute` n'a
  pas de compteur, mais une dictée s'arrête à une minute — « Relâchez pour envoyer · encore 8 s »
  prévient avant la coupure.
- **Relâché, l'écran reste le temps de la transcription** (M43.8) et dit « Un instant… J'écris
  ce que vous avez dit », les anneaux posés. La planche ne montre que le maintien.
- **L'écran d'écoute recouvre aussi le disque qu'on tient** (M43.8), comme sur la planche :
  l'ancien voile passait sous le dock pour le laisser net.
- **Le micro est au trait** (M43.8), dans la saisie et sur l'écran d'écoute, comme sur les
  planches ; il était plein depuis M43.1.
- **La saisie ne montre plus de compteur dans son champ** pendant qu'on dicte (M43.8) : l'écran
  d'écoute le recouvre et dit le geste.
- **Une instruction est une phrase** (M43.7), comme sur `R-Instructions` : la feuille n'a qu'un
  champ. Le modèle garde un nom : ce sont ses premiers mots, qui suivent le texte — sauf un titre
  écrit à part autrefois, ou par Relvo dans un échange, que l'on garde.
- **On désactive et on supprime dans la feuille** (M43.7), pas sur la ligne : la planche ne
  montre que le crayon. Désactivée, une instruction reste écrite, s'éteint et le dit d'une puce.
- **Une instruction neuve s'écrit toujours hors de tout dossier** (M43.7), même sur un compte
  qui a encore « Général » : un seul chemin d'écriture ; ce que « Général » porte déjà se lit et
  se modifie sur la même page.
- **Une réponse libre à une question de Relvo suit la même règle** (M43.7) : elle devient une
  instruction de l'activité de son sujet, sinon — sans « Général » — une instruction qui vaut
  partout ; elle était seulement notée quand le compte n'avait plus de « Général ».
- **Relvo écrit une instruction qui vaut partout quand le dirigeant le dit** (M43.7) : l'outil
  prend « partout » à la place d'une activité. Sans cela, à plusieurs activités, il demande
  toujours laquelle. La Mémoire qu'il cherche rend aussi ce qui vaut partout. Son geste se dit
  « J'ai ajouté l'instruction « … », qui vaut partout. », et « Voir » mène à la page.
- **Le relevé d'un passage compte les instructions de « Général » à part** (M43.7) — « Ce qui
  vaut partout » —, et le dossier d'analyse d'un compte dit qu'elles restent.
