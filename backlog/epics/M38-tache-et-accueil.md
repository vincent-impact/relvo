# M38 — La tâche et l'accueil

**Objectif** — que l'accueil dise ce qu'il y a à faire, et que la tâche se lise d'un coup d'œil
partout. **Dépendances** : M35, M36. **Débloque** M39, M40, M42, M47.

**Pourquoi.** Retours clients : trop d'écrans, des boutons trop gros, des options redondantes
sur la tâche. Décisions : `ecarts`, « L'accueil en trois cases, le calendrier sous
« Aujourd'hui » », « Une tâche a toujours une activité, et une seule action ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.2, §5.
Planches : `V-*`.

**Ce qui ne change pas.** Une tâche peut n'avoir aucun sujet (invariant n° 32). « En retard »
se dérive de la date. Le déplacement d'une tâche d'un jour à l'autre. Aucune suggestion générée
par le modèle sur l'accueil : il reste un calcul (M18). Le brief du matin et sa notification.

**Ce qu'elle reprend.** **M33, livrée et en production depuis le 2026-12-04** — l'étude la
croyait « conçue, non construite ». M38 redessine donc du livré, item par item :

- M33.1, la feuille d'une tâche → **M38.3** : elle perd son en-tête ciel et ses deux tuiles, et
  « Décider et répondre » devient l'une des trois actions de M38.2.
- M33.2, les trois indicateurs du Calendrier → **M38.5** : les mêmes trois, sur l'accueil.
- M33.3, « À faire » en liste → **M38.7**.
- M33.4, la tâche sans sujet située par sa conversation → **M38.1** : la ligne montre le contact
  en texte, plus le nom de la conversation ni son canal.
- M33.5, le brief et l'échange → **M38.12**.

Elle remplace aussi l'accueil en quatre zones de M18.4 (invariant n° 34) et le Calendrier de
M18.5 (invariants n° 14 et 15) : la page Calendrier disparaît.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M38.1  | **La ligne d'une tâche** : liseré à la couleur de l'activité ; intitulé avec la date ou l'heure à sa droite ; dessous le sujet en badge (teinte de l'activité, icône du dossier) ou le contact en texte, l'ancienneté, et le lien « Répondre › » ou « Décider › ». Un seul composant pour toutes les pages (invariant n° 31) | `V-Tache-Formes` est reproduite ; la zone de toucher du lien fait 44 px | 🟡 sur la branche — `TaskItem` récrit, ses sept usages, les règles d'échéance et d'ancienneté ; rendu vérifié contre la planche sur le Calendrier d'aujourd'hui, que M38.5 et M38.6 remplacent ; voir « Écarts » |
| M38.2  | **Une tâche, une action** : dérivée de son état — ouvrir le message, décider, répondre ; aucune pour une tâche ajoutée à la main. Après le choix dans la conversation, elle devient « Répondre » | La règle est une fonction pure, testée sur les quatre cas | 🟡 sur la branche — la règle (`domain/tache-action.ts`), la tâche enrichie qui la porte ; la ligne la montre avec M38.1, la feuille avec M38.3 |
| M38.3  | **La feuille d'une tâche** : activité et dossier, sujet, phrase de Relvo, provenance, un seul bouton ; date et heure sur deux lignes avec leur corbeille ; calendrier et molettes ; supprimer la date retire l'heure | Les huit planches `V-Tache-Feuille*` sont couvertes | 🟡 sur la branche — `TaskSheet` récrit en feuille du bas, le bloc date et heure (`tache-date-heure.tsx`) avec son calendrier et ses molettes, l'hôte unique de la feuille ; vérifié à l'écran contre les planches de la feuille (ouverte, date, heure, sans date, supprimée) ; « Nouvelle » est M38.4 ; voir « Écarts » |
| M38.4  | **« Nouvelle tâche » propose l'activité** : dernière utilisée pré-choisie, celle du sujet si l'on en choisit un, rangée masquée avec une seule activité | Les trois règles sont testées | 🟡 sur la branche — la feuille « Nouvelle tâche » (`nouvelle-tache.tsx`) d'après `V-Tache-Feuille-Nouvelle`, la règle (`lib/tache-nouvelle.ts`) et ce que le domaine propose (`activitesPourUneTache`) ; les trois règles testées et vérifiées à l'écran sur un compte à trois activités, puis à une seule ; voir « Écarts » |
| M38.5  | **L'accueil en trois cases** : Aujourd'hui · À faire · En retard, une liste à la fois ; « Bonjour Prénom » ; « Ajouter une tâche » en première ligne. Invariant n° 34 réécrit | Les compteurs et les listes viennent des mêmes fonctions | 🟡 |
| M38.6  | **Le calendrier sous « Aujourd'hui »** : semaine à faire glisser, ou mois ; en mois, les tâches du jour choisi ; au défilement, le mois se replie en semaine. Invariants n° 14 et 15 réécrits | `V-Jour-Mois*` couvertes ; la page Calendrier n'existe plus | 🟡 |
| M38.7  | **« À faire » et « En retard »** : tâches sans date, les plus récentes d'abord ; date dépassée en rouge | Une tâche sans date est visible quelque part | 🟡 |
| M38.8  | **Le défilement** : le bonjour sort, les cases se réduisent en pastilles collées, le dock reste | `V-Jour-Charge-Defile`, `V-AFaire-Beaucoup` | 🟡 |
| M38.9  | **Glisser une tâche** sur un jour ; depuis « À faire », la semaine apparaît le temps du geste ; bandeau « Annuler » | `V-Glisser*` | 🟡 |
| M38.10 | **La progression de la semaine** sous les cases ; elle ouvre le Bilan (M47). Masquée sans boîte reliée | Le chiffre est celui du Bilan | 🟡 sur la branche — construite avec M47.8 : `home/progression-de-la-semaine.tsx`, `cachedSemaine` (le chiffre du Bilan, `efficaciteDeLaSemaine`) ; absente tant qu'aucune messagerie n'est reliée — boîte e-mail ou WhatsApp |
| M38.11 | **La première ouverture** : cases à zéro, une carte « Reliez votre première boîte » qui lance les parcours | `V-Premiere`, `B-Plus-Tard` | 🟡 sur la branche — construite avec M46.11 : `home/premiere-boite.tsx`, règle `premiereOuverture` (rien de relié ET rien à faire) |
| M38.12 | **Le brief du matin et l'échange connaissent la nouvelle tâche** (activité, action unique, tâche sans sujet) | La notification et les outils de l'échange disent la même chose que l'écran | 🟡 sur la branche — un seul compte des tâches (`compterLesTaches`) pour la notification et l'échange, testé contre les listes de l'accueil ; `list_tasks` cherche par action et par activité ; la consigne de l'échange dit la tâche avec les mots de l'écran ; voir « Écarts » |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Ce que l'accueil en quatre zones portait et que les trois cases ne portent plus** :
  « dernières nouvelles » (le résumé calculé depuis le dernier passage), « activité » sur sept
  jours, et « en attente de vous » — une carte par sujet ou par conversation qui attend. L'étude
  les retire sans dire où va « en attente de vous ». L'**invariant n° 36** donne à une question
  de Relvo « la ligne de l'accueil » : avec M38.5 elle n'y est plus (seul le bouton du dock la
  porte, M43.6) — à récrire avec le n° 34.
- **L'enregistrement immédiat** de la feuille (M33.1 : chaque changement s'enregistre aussitôt,
  sans bouton) n'est pas dit par l'étude : gardé, sauf si une planche `V-Tache-Feuille*` montre
  le contraire.
- **La liste « À faire »** est longue en production (63 tâches sans date par compte en médiane,
  320 au plus, le 2026-12-01) : M33.3 en montrait trente puis dépliait. `V-AFaire-Beaucoup` fait
  foi sur ce que devient ce repli.

**Écarts de construction** :

- **L'ancienneté ne se lit que sur une tâche sans date** (M38.1). Les spécifications disent
  « puis l'ancienneté » ; les planches ne la montrent que dans « À faire » (`V-AFaire`,
  `V-AFaire-Beaucoup`) et sur les deux tâches sans date de `V-Tache-Formes`, jamais sur une
  tâche datée. Construit ainsi : « 12 min », « 2 h » le jour même, « hier », puis « 4 j ».
- **Un rendez-vous lu hors de son jour** (M38.1) — dans la liste d'un sujet, par exemple —
  n'est sur aucune planche : il écrit son jour et son heure (« ven. 18 · 14:00 »), au format
  d'un jour. Le jour se dit en un mot quand il est proche (hier, aujourd'hui, demain, « ven. 18 »
  dans la semaine), sinon « 12 déc. ».
- **Le badge du sujet reste un lien vers sa fiche** (M38.1), comme l'était le titre du sujet
  sous l'ancienne ligne ; la planche ne dit pas ce qu'il fait au toucher.
- **Les icônes de dossier sont celles du registre, pleines** (M38.1) ; la planche les dessine
  au trait. Un dossier sans icône choisie montre le dossier par défaut — les icônes des
  dossiers types viennent avec M36.12.
- **Une tâche sans sujet ni conversation n'écrit rien sous son intitulé**, sinon son
  ancienneté (M38.1).
- **La feuille est unique, dans la coquille** (M38.3) : une ligne ne porte plus sa feuille.
  La planche `V-Tache-Feuille-Supprimee` montre la feuille ouverte sous son bandeau alors que la
  tâche vient de quitter sa liste ; portée par sa ligne, elle se fermait avec elle.
- **Ce que les planches de la feuille ne montrent pas** (M38.3), construit ainsi : l'intitulé se
  modifie en place, sous le crayon ; une date passée s'écrit en rouge ; dans le calendrier,
  aujourd'hui est cerclé quand il n'est pas le jour choisi ; l'heure proposée est la prochaine
  demi-heure, et une minute posée entre deux pas de cinq reste sur la molette ; retirer une
  date sans heure dit « Date supprimée » ; retirer l'heure seule ne dit rien ; une tâche faite
  n'a plus de bouton d'action.
- **La ligne « D'après … » reste sous la phrase de Relvo** (M38.3) quand la tâche en porte une
  (M7.20) ; les planches ne montrent que la phrase et la provenance.
- **Sans phrase de Relvo, la provenance se lit seule**, hors du bloc violet (M38.3) : ce bloc est
  sa voix, il ne s'ouvre pas pour un nom.
- **« Décider » mène à la conversation où l'on répond** (M38.3), comme le lien de la ligne : le
  choix s'y fait, puis la tâche devient « Répondre ».
- **Une tâche posée à la main choisit son sujet par sa pastille** (M38.3), comme depuis M33.1 ;
  la planche `V-Tache-Feuille-Nouvelle` le montre pour la création, pas pour une tâche qui existe.
- **« La dernière activité utilisée » est celle de la dernière tâche posée à la main** (M38.4),
  avec ou sans sujet ; une tâche que Relvo a posée ne compte pas — le dirigeant n'y a rien
  choisi. Elle se lit des tâches, rien ne s'écrit ; sans elle, la première activité du compte.
- **Un sujet choisi fige la rangée** (M38.4) : son activité est prise, les autres pastilles
  s'estompent et ne se touchent pas. Les spécifications disent l'activité choisie, pas ce que
  devient la rangée ; le domaine refuse de toute façon une tâche d'une autre activité que son
  sujet. Le sujet retiré, on retrouve son choix.
- **La date proposée est celle de la liste d'où l'on ajoute** (M38.4) : le jour choisi sur le
  Calendrier ; aucune depuis la fiche d'un sujet, où la tâche naît « à faire ». La planche
  montre « Aujourd'hui », ouverte depuis la liste du jour.
- **Pas de mise au point d'office sur l'intitulé** (M38.4) : dans une feuille du bas, le clavier
  d'un téléphone la recouvre en s'ouvrant. La planche dessine le champ cerclé de violet ; il
  l'est, au repos comme au toucher.
- **L'accueil ne montre plus que les tâches** (M38.5), comme l'étude et les planches `V-*` :
  les dernières nouvelles, l'activité sur sept jours, « en attente de vous », la carte de la
  lecture du courrier et l'invitation aux notifications en sortent. Les notifications se règlent
  dans la page Assistant ; l'avancement d'une lecture se lit dans son échange, par le bouton de
  Relvo. L'**invariant n° 34** est périmé, le **n° 43** le remplace ; le **n° 36** est corrigé
  en place — une question de Relvo porte le badge du bouton et la notification, plus « la ligne
  de l'accueil » : l'étude ne le listait pas parmi les invariants touchés.
- **Ce que le domaine calcule encore sans que rien ne le lise** (M38.5) : les dernières
  nouvelles, l'activité sur sept jours, les suggestions, les sujets en attente et le dernier
  passage sur l'accueil (`domain/brief.ts`, la colonne du compte). Ils ne sont ni retirés ni
  remis ailleurs : l'étude ne dit pas où va « en attente de vous », et c'est au dirigeant de le
  dire. Seuls les compteurs du matin gardent un lecteur, la notification.
- **Le salut connaît l'heure** (M38.5) : « Bonsoir » à partir de dix-huit heures, comme avant ;
  l'item et les planches écrivent « Bonjour ».
- **La semaine et le mois ne sont pas encore ceux des planches** (M38.5) : sous « Aujourd'hui »,
  la semaine reste le rail d'avant et un lien « Mois » mène à la page Calendrier, qui montre en
  semaine la pièce même de l'accueil — jusqu'à M38.6, qui porte le calendrier sur l'accueil et
  retire la page.
- **« À faire » et « En retard » gardent leurs listes d'avant** (M38.5) : trente tâches puis
  « N autres tâches… », cinquante retards au plus — la case « En retard » compte donc ces
  cinquante-là, ce que sa liste montre. Les sous-titres, l'ordre et le plafond sont M38.7.
- **La progression de la semaine et la carte « Reliez votre première boîte »** n'étaient pas
  sur l'accueil à M38.5 : elles sont venues avec M47.8 (M38.10) et M46.11 (M38.11).
- **M38.10 — « Sans boîte reliée » se lit « sans messagerie reliée »** : WhatsApp seul suffit à
  montrer la progression, comme il suffit à quitter la première ouverture (`premiereOuverture`).
  Sans rien à faire, la ligne montre des zéros et une barre vide. L'invariant n° 43 est
  complété : il nomme la progression, que l'étude avait décidée (spéc. §4.2).
- **L'invariant n° 14 n'est pas récrit** (M38.6) : l'item le cite avec le n° 15, mais il parle
  des quatre champs de date d'une tâche, que le schéma porte toujours et que le calendrier de
  l'accueil ne change pas. Le n° 15 est périmé, le **n° 44** le remplace.
- **Aujourd'hui est plein, un autre jour choisi est cerclé — en mois comme en semaine**
  (M38.6). `V-Jour-Autre` le montre pour la semaine ; les planches du mois ne montrent
  qu'aujourd'hui choisi. Le calendrier de la feuille d'une tâche garde sa règle à lui : le jour
  choisi plein, aujourd'hui cerclé fin.
- **Faire glisser la semaine choisit le même jour de la semaine voisine** (M38.6) ; changer de
  mois par un chevron choisit aujourd'hui s'il y est, sinon le premier du mois. Les planches
  ne le disent pas.
- **L'adresse garde le mois regardé** (`?m=AAAA-MM`), pas la vue ni le jour (M38.6) : revenir
  sur l'accueil ramène à la semaine d'aujourd'hui.
- **Le mois replié par le défilement le reste**, même revenu en haut de la page (M38.6) : seule
  sa poignée le rouvre, comme l'étude l'écrit — et elle ramène en haut, où le mois tient
  l'écran. La poignée replie aussi le mois sans défiler.
- **La semaine reste collée en haut dès M38.6**, sur sa bande de verre, comme le montre
  `V-Jour-Charge-Defile` ; les trois cases réduites en pastilles au-dessus d'elle sont M38.8.
- **La miniature d'une tâche qu'on glisse** suit déjà `V-Glisser` (M38.6) ; le reste du geste —
  la place laissée en pointillé, la semaine qui apparaît depuis « À faire », le bandeau qui
  annule — est M38.9.
- **« En retard » se replie comme « À faire »** (M38.7) : trente tâches, puis « N autres
  tâches… ». `V-AFaire-Beaucoup` le montre pour « À faire » (quarante-sept tâches, dix-sept
  derrière le lien) ; aucune planche ne montre une longue liste de retards.
- **La coupe à cinquante des retards est levée** (M38.7) : la case comptait cinquante quand il
  y en avait davantage. Les deux listes partagent un seul garde-fou, très au-delà de ce qu'un
  compte porte.
- **Changer de liste depuis les pastilles ramène au début de cette liste** (M38.8), juste sous
  elles ; si elle est courte, la page remonte et les cases reviennent. Les planches ne montrent
  pas ce geste.
- **Les pastilles n'écrivent pas le retard en rouge** (M38.8) : les planches les montrent à
  l'encre, la case ouverte seule en violet.
- **Ce qui défile sous les bandes collées se devine** (M38.8), comme sous le dock : c'est le
  verre des planches, tel quel. À juger sur le téléphone ; un verre plus dense pour une bande
  collée serait un token de plus.
- **Avant qu'un jour soit sous le doigt, la consigne dit quoi faire** (M38.9) : « Glissez sur
  un jour pour déplacer », « … pour dater ». Les planches ne montrent que le jour survolé.
- **Depuis « À faire », la semaine qui apparaît est celle d'aujourd'hui** (M38.9), comme sur
  `V-Glisser-AFaire`, jours passés compris ; elle ne glisse pas pendant le geste. Dater plus
  loin se fait par la feuille de la tâche.
- **« Annuler » d'une tâche datée lui retire sa date** (M38.9) : elle revient dans « À faire ».
- **Le glisser prend les capteurs de la page Sujets** (M38.9), éprouvés au doigt : un maintien
  un peu plus long qu'avant, et le téléphone vibre quand la tâche se soulève. La page ne
  défile pas pendant le geste.
- **Les tâches en retard ne se prennent pas dans leur liste** (M38.9) : aucune planche ne le
  montre. Elles se déplacent depuis leur jour, sur le calendrier.
- **Le geste a été joué à la souris**, dans un navigateur (M38.9) ; au doigt, il reste à
  essayer sur le téléphone.
- **« Réponses attendues » et « décisions à prendre » se comptent par tâche, plus par sujet**
  (M38.12) : la notification du matin en annonçait une par sujet, d'après le type de la tâche —
  une tâche posée à la main de type « répondre » y comptait, alors que sa ligne ne propose rien.
  Elle compte maintenant les tâches dont la ligne propose « Répondre › » ou « Décider › ». Le
  chiffre du matin peut donc monter sur un sujet qui porte plusieurs réponses.
- **« À faire » ne se dit pas dans la notification du matin** (M38.12) : elle garde ses
  compteurs du jour — aujourd'hui, en retard —, ceux des cases. Les tâches sans date sont un
  stock : les annoncer ferait sonner chaque matin un compte qui n'a rien de daté. L'échange,
  lui, donne les trois cases. À ajouter d'un mot si le dirigeant le veut.
- **« Une urgence » reste dans la notification** (M38.12) alors que l'accueil ne montre plus
  les sujets urgents : `01` la cite, la page Sujets les met en tête.
- **La consigne de l'échange a grossi d'un bloc** (M38.12) — la tâche de l'écran —, et son
  budget de jetons avec. **Le banc `eval:echange` n'a pas été rejoué** : il appelle le modèle,
  et reste à passer avant la mise en production.
- **Deux phrases de `05` étaient restées de l'ancien accueil** (M38.12) : « l'accueil dit la
  lecture du courrier en premier » — retirée, il ne la montre plus depuis M38.5.
