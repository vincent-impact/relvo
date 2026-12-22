# M36 — Les activités

**Objectif** — que tout ce que Relvo range ait une activité, et que boîtes, contacts et
instructions s'y rattachent. **Dépendances** : M35. **Débloque** M37, et M38 à M45.

> **M36 est le verrou de la refonte** : toute page montre la couleur d'une activité.

**Pourquoi.** Les utilisateurs gèrent tous plusieurs entreprises et plusieurs adresses ; ils
bricolent aujourd'hui une activité avec un dossier de premier niveau. Décisions : `ecarts`,
« Les activités, un rang au-dessus des dossiers », « Une boîte e-mail peut servir plusieurs
activités », « Une tâche a toujours une activité, et une seule action ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §2, §7.
Planches : `A-Couleur`, `A-Arbre`.

**Ce qui ne change pas.** Le rangement déterministe d'un message dans sa conversation ;
« ignorer, c'est ne plus importer » ; les règles de conservation (`04` §11) ; jusqu'à dix
boîtes, un WhatsApp ; seul l'utilisateur édite les instructions (invariant n° 20) ; Relvo
propose un dossier, il ne le crée jamais seul (M23.5).

**Ce qu'elle remplace.** Le modèle de M23 : l'arbre libre de `Folder` (un père, trois niveaux,
la couleur au dossier, la portée par la chaîne des pères — M23.1, M23.2), les chemins « Clients ›
Franchises » (M23.5, M23.7), la couleur du premier niveau partout (M23.4, invariants n° 15 et
31). L'ancien arbre vit jusqu'au passage de tous les comptes : son retrait est M37.8.

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M36.1  | **L'entité Activité** : nom, couleur, métier facultatif, ordre. Un compte en a au moins une. `02-modele-donnees.md` mis à jour | Créer, renommer, recolorer une activité ; contraintes testées | 🟡 sur la branche — l'entité, son domaine et ses tests ; « un compte en a au moins une » se tient à la suppression (M36.9) et à la création du compte (M46.4, M37), voir « Écarts » |
| M36.2  | **Le dossier à un niveau** : il appartient à une activité, porte un nom et une icône, plus de couleur, plus de père. Invariant n° 16 réécrit | Un dossier dans un dossier est impossible ; « Sans dossier » existe dans chaque activité | 🟡 sur la branche — le dossier d'activité, ses refus en base, l'invariant n° 41 ; « sans dossier » se lit de l'arbre des activités depuis M36.3 |
| M36.3  | **Le sujet porte son activité** ; le dossier est facultatif et appartient à la même activité | Un sujet sans activité est impossible ; changer de dossier garde la cohérence d'activité | 🟡 sur la branche — la colonne, trois garde-fous en base, le domaine qui résout ; rien n'appelle encore la création avec une activité (M36.6, M36.10, M40), voir « Écarts » |
| M36.4  | **La tâche porte son activité**, même sans sujet (celle de son sujet, sinon celle choisie ou déduite) | Toute tâche créée par Relvo ou à la main a une activité | 🟡 sur la branche — la colonne, trois garde-fous en base, le domaine qui résout ; « déduite » est la règle de rangement de M36.6, voir « Écarts » |
| M36.5  | **Boîte ↔ activités, à plusieurs** : une boîte e-mail sert une ou plusieurs activités ; WhatsApp aussi | Les deux sens se lisent du domaine ; une boîte sans activité est signalée | 🟡 sur la branche — le lien, ses deux lectures, le signal ; l'écran qui le montre est M45.4, la réception qui le lit M36.6 |
| M36.6  | **La règle de rangement à la réception** : une boîte à une activité y range tout ; une boîte partagée laisse Relvo choisir d'après le contenu, parmi ses activités. `04-design-domaine.md` et `05-ia.md` mis à jour | Banc d'essai : sur une boîte partagée, la part de messages rangés dans la bonne activité est mesurée avant le passage | 🟡 sur la branche — la règle et ses preuves (réponse du dirigeant du 2026-12-17), la lecture qui nomme l'activité sur une boîte partagée, le contact qui apprend du rangement ; **banc : 7 cas sur 7 rangés dans la bonne activité, sur trois passes**, et les douze cas de la lecture inchangés ; non vu sur un compte réel avant M37, voir « Écarts » |
| M36.7  | **Contact ↔ activités** : posées par Relvo d'après la messagerie où le contact écrit, corrigibles | Un contact vu sur deux boîtes d'activités différentes porte les deux | 🟡 sur la branche — le lien, la pose à la réception, la correction ; l'écran est M43, voir « Écarts » |
| M36.8  | **Les instructions sur l'activité.** Relvo lit celles de l'activité concernée et celles qui valent partout. Invariant n° 17 réécrit | Une instruction d'une activité n'influence pas une autre (test du contexte) | 🟡 sur la branche — le domicile, le contexte d'un sujet, l'invariant n° 42 ; la lecture à la réception les lit depuis M36.6, l'échange les lit depuis M36.10, voir « Écarts » |
| M36.9  | **Supprimer une activité n'efface rien** : ses dossiers et ses sujets en rejoignent une autre, au choix | Après suppression, aucun sujet orphelin | 🟡 sur la branche [proposé] — le domaine et ses tests ; la feuille `A-Supprimer` est M45.8, voir « Écarts » |
| M36.10 | **Relvo parle et agit en « Activité › Dossier »** : les outils de l'échange listent, créent, déplacent une activité ou un dossier, rangent un sujet | Chaque opération de l'interface a son outil (invariant n° 25) | 🟡 sur la branche — la palette de l'échange dans les deux mondes, deux outils neufs (`create_activity`, `move_activity`), le contexte qui décrit le compte par ses activités, chaque geste qui se défait ; essayé contre le modèle sur le jeu de démonstration passé aux activités ; les écrans de l'activité viennent après (M45), voir « Écarts » |
| M36.11 | **Les couleurs suivent l'activité** partout : point d'une tâche, tranche d'un sujet, puce sur une conversation | Aucune couleur de dossier ne subsiste | 🟡 sur la branche — la projection commune, les listes qui la lisent, la palette du rendu ; la couleur des dossiers de l'ancien arbre part avec lui (M37.8), voir « Écarts » |
| M36.12 | **Les dossiers types par métier** : une liste large de métiers (restauration, bâtiment, coach, sport, développeur, business developer…), chacun avec ses dossiers proposés | Choisir un métier propose ses dossiers ; « autre » n'en propose pas | 🟡 — **la palette est tranchée** (2026-12-17 : les huit couleurs de `B-Activite-2`, construites en M36.1 et M36.11) ; **les douze métiers et leurs dossiers types sont tranchés** (2026-12-19, `ecarts`, « Les dossiers types par métier ») ; 🟡 sur la branche — construits avec M46.4 (`domain/metiers.ts`, tenus par `activity-creation.test.ts`) ; les icônes sont choisies à la construction |
| M36.13 | **Les connaissances et les instructions de sous-dossier.** Trancher leur domicile avant M37 | La décision est écrite dans `ecarts` | ✅ 2026-12-17 — elles rejoignent l'activité ; seules les instructions comptent dans cette mise à jour |

**À trancher avant de construire.**

- Rien : M36.12 est tranché (la palette le 2026-12-17, les métiers et leurs dossiers types le
  2026-12-19).

**Écarts relevés à la construction** :

- **La première activité adopte ce que le compte portait sans activité** (M36.3, M36.4 —
  2026-12-22, `ecarts`, « La première activité d'un compte adopte ses sujets et ses tâches »).
  Relevé en répétant le déploiement : un compte qui relie une boîte avant de créer sa première
  activité gardait des sujets et des tâches sans activité, que rien ne rattrapait — la
  contrainte ne regarde que ce qui naît ou change d'activité. La création de la première
  activité les prend, dans sa transaction ; un sujet qui était dans un dossier de l'ancien
  arbre en sort. La règle est écrite une fois, et le filet du passage (M37.5) la lit.
- **La règle de rangement, telle qu'elle est construite** (M36.6). L'étude disait « d'après le
  contenu » ; le dirigeant y a ajouté le contact et les sujets précédents de la conversation.
  Ce que sa réponse ne dit pas, et qui est fait ainsi : **l'ordre** — le contenu, puis le
  contact, puis le dernier sujet de la conversation, puis la première activité de la boîte ;
  **une boîte sans activité** range parmi toutes celles du compte ; **un contact de deux
  activités de la boîte** ne prouve rien ; le contact et le dernier sujet sont donnés au
  modèle comme des faits, si bien que « contenu », au journal, veut dire « Relvo l'a nommée »
  — les faits sont gardés à côté.
- **Le contact apprend du rangement** (M36.6, précise M36.7). « Une boîte partagée ne donne
  pas d'activité à un contact » reste vrai de la boîte ; mais pour qu'un contact soit un
  indice sur un compte qui n'a qu'une boîte, il prend l'activité du sujet où Relvo range son
  message, sur preuve — jamais d'après un rangement par défaut.
- **La consigne commune de la lecture n'a pas bougé** (M36.6). Le champ « activité » et sa
  consigne ne s'ajoutent que pour une boîte partagée, comme ceux d'un groupe : un compte sans
  activité, ou une boîte à une activité, lit exactement ce qu'il lisait. La consigne commune
  parle encore de « dossiers du compte » et d'« instructions d'un dossier » : à relire quand
  l'ancien arbre part (M37.8).
- **Mesuré sur des cas écrits, pas sur du courrier réel** (M36.6). Aucun compte n'a d'activité
  avant M37 : la part rangée dans la bonne activité est celle de sept cas de démonstration.
  Une passe sur le compte d'un administrateur, une fois migré, reste à faire (M37).

- **La palette et les métiers sont sur les planches du parcours** (M36.1, M36.12).
  L'enregistrement de l'épique disait que les planches ne montrent que trois couleurs : c'est
  vrai de `A-*`, pas de `B-Activite-2`, qui en propose **huit**, nommées — vert d'eau, bleu,
  ocre, rose, ardoise, brun, cyan, olive. `B-Activite-3` liste **douze métiers**, « Un autre
  métier… » et « Ce n'est pas un métier ». M36.1 prend ces huit couleurs pour palette (les clés
  `teal`, `blue`, `ochre`, `pink`, `slate`, `brown`, `cyan`, `olive`) et garde le métier en
  texte libre. **Reste ouvert dans M36.12** : les dossiers types de chaque métier, et ce que
  devient à la migration une couleur de dossier que la palette n'a pas — rouge, vert, prune,
  ambre (M37 : « une activité garde sa couleur »).
- **Deux mondes de dossiers, sans mélange, jusqu'à M37.8** (M36.2). Un dossier est soit dans
  l'ancien arbre (un père), soit dans une activité (pas de père) : la base refuse tout le
  reste, et rien ne se range d'un monde dans l'autre. Le domaine des activités a ses fonctions
  (`domain/activity-folders.ts`) ; celles de l'arbre (`domain/folders.ts`) ne changent pas.
- **Dans une activité, un dossier ne porte rien** (M36.2, M36.13). Une instruction ne s'y
  écrit pas ; ce qu'un dossier porterait encore — venu de l'ancien arbre — rejoint son
  activité quand on le supprime. Ses sujets redeviennent « sans dossier ». La **description**
  d'un dossier n'est pas reprise : son nom guide le rangement.
- **« Un compte a au moins une activité » ne se pose pas en base** (M36.1). Un compte neuf n'en
  a aucune entre son inscription et le parcours « Créer une activité » (M46.4), un compte
  existant aucune avant sa migration (M37). La règle se tient donc à deux endroits : on ne
  supprime pas la dernière (M36.9), et rien ne se range sans activité (M36.3, M36.4).
- **« Un sujet sans activité est impossible » vaut pour un compte qui a une activité**
  (M36.3). La base le refuse à partir de là, à la fin de la transaction — c'est ce qui laisse
  la migration (M37) créer les activités puis y ranger les sujets d'un seul tenant. Un compte
  d'avant garde ses sujets sans activité jusqu'à son passage.
- **Créer un sujet sans dire son activité ne passe que si le compte n'en a qu'une** (M36.3).
  À plusieurs, le domaine refuse de deviner : la lecture du courrier la tranche (M36.6),
  l'échange (M36.10) et l'écran de création (M40) devront la nommer. Tant qu'aucun compte n'a
  d'activité, rien ne change pour eux.
- **Changer un sujet d'activité le sort de son dossier** (M36.3) — l'étude dit que le dossier
  est de la même activité, pas ce que devient le dossier au changement. Il arrive « sans
  dossier » dans la nouvelle ; le journal dit les deux mouvements.
- **Annuler une fusion rend au sujet son activité** (M36.3), et son dossier seulement s'il est
  toujours de cette activité ; si elle a disparu entre-temps, il prend celle du sujet gardé.
- **L'activité d'une tâche sans sujet ne se déduit pas encore** (M36.4). Elle se nomme, ou
  c'est la seule du compte ; à plusieurs, le domaine refuse. La déduction — la tâche née d'un
  message prend l'activité de la boîte qui l'a reçu — attend le lien boîte ↔ activités
  (M36.5) et la règle de rangement (M36.6).
- **Une tâche détachée de son sujet garde son activité** (M36.4) ; rendue après une
  suppression, elle retrouve la sienne — celle de son sujet d'aujourd'hui si elle en a un, et
  la première du compte si la sienne a disparu entre-temps.
- **Changer les activités d'une boîte ne déplace rien** (M36.5) — [proposé] dans les
  spécifications, écrit sur la planche `A-Boite-Changer` (« Ce qui est déjà rangé ne bouge
  pas ») : construit ainsi. Une boîte peut rester sans activité ; elle est alors signalée.
- **Les dossiers qu'un canal « oriente » (`folder_ids`) ne sont pas repris** (M36.5) : le lien
  aux activités les remplace. La colonne reste tant que l'ancien arbre vit ; son retrait
  n'est inscrit nulle part — à ajouter à M37.8, qui retire cet arbre.
- **Les instructions qui valent partout restent sur « Général »** (M36.8). L'étude les dit
  « hors de tout dossier, sur la page de Relvo » : c'est ce que voit le dirigeant depuis M28.
  En base, elles gardent « Général » pour domicile — ce que devient ce dossier est un des cas
  ouverts de la migration (spéc. §9).
- **La lecture à la réception et l'échange ne lisent pas encore les instructions d'une
  activité** (M36.8). La fiche d'un sujet, la réponse préparée et l'échange ouvert sur un
  sujet, oui. La lecture les prendra avec la règle de rangement (M36.6) — elle doit savoir
  quelle activité est concernée —, les outils de l'échange avec M36.10.
- **Ce que la planche `A-Supprimer` ne dit pas, à confirmer** (M36.9). Elle nomme les
  dossiers, les sujets et les instructions ; construit en plus : les **tâches sans sujet**
  suivent, et les **boîtes** de l'activité supprimée servent l'activité d'arrivée — sinon
  elles resteraient sans activité, et rien ne dirait où ranger ce qu'elles reçoivent. Un
  **dossier du même nom** qu'un dossier de l'arrivée ne s'y fond pas : il arrive renommé
  « Clients (Coaching) ». La suppression ne se défait pas : la planche la confirme, elle ne
  propose pas de bandeau qui annule.
- **Une boîte partagée ne donne pas d'activité à un contact** (M36.7). « D'après la
  messagerie où le contact écrit » lui donnerait toutes les activités de la boîte, alors
  qu'un contact est « la plupart du temps » d'une seule : rien n'est posé d'après elle. Ce
  contact prendra l'activité du sujet où Relvo range son message — avec la règle de
  rangement (M36.6).
- **La correction du dirigeant l'emporte pour de bon** (M36.7) : après elle, Relvo ne pose
  plus rien sur ce contact, même une activité nouvelle. `Contact.default_folder_id` reste en
  place pour l'ancien arbre ; M37 le lit pour ranger.
- **« Aucune couleur de dossier ne subsiste » se tient en deux temps** (M36.11). Dès
  maintenant, tout ce qui a une activité en porte la couleur — sujets, tâches, puces et fil
  d'une conversation, Calendrier, brief. La couleur d'un dossier ne sert plus qu'aux comptes
  sans activité ; sa colonne et sa palette partent avec l'ancien arbre (M37.8). Rien n'a pu
  être vu à l'écran : aucun compte local n'a d'activité avant la migration (M37).
- **Trois clés sont communes aux deux palettes, pas leurs teintes** (M36.11, corrigé pendant
  M38.1). « pink », « blue » et « teal » existent pour un dossier de l'ancien arbre et pour une
  activité ; le rendu lisait d'abord la palette des dossiers, et une activité rose sortait du
  rose des dossiers, son nom écrit à cette couleur. La projection du domaine marque désormais
  la clé d'une activité (`activite:pink`), et le rendu lit la bonne palette ; un test tient les
  deux côtés. Le marquage part avec l'ancien arbre (M37.8).
- **La palette du rendu complète celle du design system** (M36.11) : les trois teintes
  posées avec le rendu Verre deviennent huit, celles de la planche `B-Activite-2`, sous leurs
  noms du design system (sarcelle, bleu, ocre, rose, ardoise, brun, cyan, olive). Elle reste
  à confirmer avec M36.12. Une couleur d'activité n'est jamais un texte : les écrans d'avant,
  qui écrivaient le nom d'un dossier à sa couleur, l'écrivent à l'encre pour une activité.
- **« Chaque opération de l'interface a son outil » se tient à ce que l'interface sait
  faire** (M36.10). L'échange liste, crée, ordonne les activités, crée un dossier dans une
  activité et le change d'activité, range un sujet. Il ne **renomme** ni ne **supprime** une
  activité ou un dossier — l'échange ne le faisait pas dans l'ancien arbre, et la
  suppression d'une activité se confirme sur sa feuille (`A-Supprimer`, M45.8). Les liens
  **boîte ↔ activités** et **contact ↔ activités** n'ont pas d'outil non plus : leurs écrans
  (M45.4, M43) ne sont pas construits. À reprendre avec M45.
- **Relvo demande l'activité plutôt que de la deviner** (M36.10). Dans un compte à plusieurs
  activités, « crée une tâche : rappeler le plombier » ou « retiens que… », dits hors d'un
  sujet, ne se rangent pas d'eux-mêmes : Relvo demande dans quelle activité. Une instruction
  n'a plus de domicile « partout » depuis la disparition de « Général » (M37) — ce que
  deviennent les instructions qui valent partout reste à trancher avec M42.
- **Une activité ne mène nulle part depuis l'échange** (M36.10) : dans le fil, sa ligne et
  une instruction d'activité ne sont pas des liens — la page d'une activité est M45.
- **Le jeu d'évaluation de l'échange a deux fichiers** (M36.10) : le jeu d'origine, écrit pour
  l'arbre des dossiers, et `jeu/echange/activites.jsonl` pour un compte passé aux activités.
  Sur un compte à deux activités, deux cas du premier (une tâche, une instruction sans
  activité dite) rendent une question au lieu d'un outil : c'est la règle du dessus.
- **Deux activités ne portent pas le même nom** (M36.1) — l'étude ne le dit pas. Repris de la
  règle des dossiers (M23.1) : Relvo et l'utilisateur désignent une activité par son nom.

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **La description d'un dossier n'a pas de suite dans l'étude.** Aujourd'hui un dossier
  s'ouvre sur sa description, « celle que Relvo lit pour ranger » (invariant n° 16, M27.3), et
  sa fiche `/memoire/[id]` porte quatre onglets. La refonte n'a ni fiche de dossier ni
  description : ce qui guide alors le rangement dans un dossier est à dire avec M36.13.
- **Le modèle porte déjà des liens que l'étude ne nomme pas** : `ChannelConfig.folder_ids` (les
  dossiers d'une boîte) et `Contact.default_folder_id`. M36.5 et M36.7 les remplacent ; M37 les
  lit pour ranger.
- **Le sujet sans dossier venu de WhatsApp**, quand WhatsApp sert plusieurs activités et que
  rien ne dit laquelle (spéc. §2, « Ce que le modèle ne dit pas encore ») : même question à la
  réception (M36.6) qu'à la migration (M37.4).
