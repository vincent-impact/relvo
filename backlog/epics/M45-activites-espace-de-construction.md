# M45 — Activités, l'espace de construction

**Objectif** — construire et relier : activités, dossiers, messageries, instructions.
**Dépendances** : M36, M44. **Débloque** M46.

**Pourquoi.** Sujets est l'espace de travail ; il faut un espace à part pour structurer.
Décision : `ecarts`, « Sujets pour travailler, Activités pour construire ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §4.11.
Planches : `A-*`.

**Ce qui ne change pas.** Toute nouvelle boîte e-mail passe par le relais Gmail ; jusqu'à dix
boîtes, un WhatsApp. Retirer une boîte efface ses messages et ses pièces, et ne se défait pas.
Les fournisseurs restent derrière une seule frontière (`server/courrier/`).

**Ce qu'elle remplace.** La page Canaux (M24.8), la vue Dossiers et la fiche d'un dossier
`/memoire/[id]` avec ses quatre onglets (M27.2, M27.3, M28), le glisser d'un dossier dans un
autre (M28.3). L'onglet Instructions de la fiche d'une activité porte ce que M11.4 appelait
« rédaction et modification des instructions ».

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M45.1  | **L'arborescence activités › dossiers**, sans cases ; toucher un dossier ouvre Sujets filtré ; tout replier | `A-Arbre`, `A-Arbre-Plie` | 🟡 sur la branche — la page `/activites`, sa lecture (`arbreDesActivites`), ses règles (`lib/construction.ts`) ; la ligne Activités dans Paramètres. La poignée d'un dossier et « Ajouter un dossier » viennent avec M45.7, « Ajouter une activité » avec M45.9 |
| M45.2  | **Une activité sans messagerie** : « À relier », sans blocage | `A-Arbre-Relier`, `A-Fiche-Relier` | 🟡 sur la branche [proposé, construit tel quel] — l'étiquette ambre « À relier » sur la bande de l'arbre, la carte « Aucune messagerie » et son bouton en tête de l'onglet Messageries ; les deux autres onglets restent ouverts (`sansMessagerie`) |
| M45.3  | **La fiche d'une activité**, trois onglets : Messageries · Dossiers · Instructions | `A-Fiche-Messageries`, `A-Fiche-Dossiers`, `A-Fiche-Instructions` | 🟡 sur la branche — la fiche `/activites/[id]`, sa lecture (`ouvrirLActivite`), ses trois onglets ; « Relier une boîte e-mail » part chez Google et la boîte sert l'activité. Voir « Écarts de construction » |
| M45.4  | **Une boîte** : son état, « Elle sert à » et ses interrupteurs par activité, « Retirer cette boîte » (efface ses messages, ne se défait pas). Une boîte partagée le dit dans la liste | `A-Boite`, `A-Boite-Changer`, `A-Boite-Retirer` | 🟡 sur la branche — la feuille d'une boîte (`activites/feuille-de-boite.tsx`) : état, « Elle sert à · Modifier », un interrupteur par activité (`servirLesActivitesAction`), le retrait confirmé. La règle « ne déplace pas ce qui est déjà rangé » est posée dans `04` |
| M45.5  | **Une boîte à reconnecter** : le dit dans la liste et dans Paramètres ; « Reconnecter avec Google » | `A-Boite-Alerte`, `A-Boite-Reconnecter` | 🟡 sur la branche — la ligne « À reconnecter · plus rien depuis … », la feuille et son bouton (`reconnecterUneBoiteAction`, retour à la fiche) ; Paramètres le dit sur la ligne Activités (M44.1), et la bande de l'activité porte « À reconnecter » dans l'arborescence. Une boîte de l'agrégateur dit « Reconnecter », sans nommer Google |
| M45.6  | **WhatsApp** : un interrupteur par activité | `A-WhatsApp` | 🟡 sur la branche — l'interrupteur sur sa ligne, sa feuille (`activites/feuille-whatsapp.tsx`) : état, un interrupteur par activité qui agit tout de suite (`brancherWhatsAppAction`), « Retirer WhatsApp ». Sans WhatsApp relié, « Relier WhatsApp » garde le geste d'aujourd'hui, depuis la fiche (M46.7 le reprendra) |
| M45.7  | **Créer un dossier** (son activité, son icône), **le changer d'activité** par une feuille ou en le glissant | `A-Creer-Dossier`, `A-Deplacer`, `A-Glisser` | 🟡 sur la branche — « Ajouter un dossier » et la feuille « Nouveau dossier », la poignée et la feuille « Changer d'activité », le glisser dans l'arbre (`activites/dossiers.tsx`, `arbre.tsx`) ; le bandeau annule. Sur la fiche, la ligne maintenue ouvre la feuille |
| M45.8  | **Supprimer une activité** : rien n'est effacé (M36.9) | `A-Supprimer` | 🟡 sur la branche — le menu de la fiche (`activites/menu-d-activite.tsx`) : Renommer, Supprimer l'activité ; la feuille dit ce qu'elle porte, demande où cela va, et l'on revient à l'arborescence. Changer la couleur ou le métier d'une activité n'a pas de planche : voir « Écarts de construction » |
| M45.9  | **« Ajouter une activité »** lance le parcours de création (M46.4) | Pas de feuille de création | 🟡 sur la branche — la ligne « Ajouter une activité », en tête de `/activites`, lance le parcours et y ramène (`AJOUTER_UNE_ACTIVITE`, `lib/construction.ts`) ; un compte sans activité y est mené par « Créer ma première activité » |
| M45.10 | **Relier à nouveau, avec Google, une boîte que l'agrégateur lit encore** (« Relier avec Google ») | `R-Echange-Google`, `A-Boite-Google-Liste`, `A-Boite-Google`, `B-Email-Google-1`, `B-Email-Google-2`, `B-Email-Google-Fin`, `B-Email-Google-Echec` | 🟡 sur la branche — **tranché le 2026-12-22** (`ecarts`) : le geste n'existe que pour une boîte que Relvo a proposé de relier (`boites:migrer`, `boiteAPasserAuRelais`) ; sa ligne le dit en violet (`direDeLaBoite`), sa feuille porte le bloc et le bouton (`activites/feuille-de-boite.tsx`), la question de Relvo et la feuille ouvrent le même parcours, raccourci (`parcours/relier-a-nouveau.tsx`, règles dans `lib/parcours-relais.ts`, matière dans le domaine — `boiteAuRelais`) ; voir « Écarts de construction » |
| M45.11 | **Le menu d'un dossier** : maintenu, il ouvre sa feuille — le modifier (son nom, son icône), le changer d'activité, le supprimer ; ses sujets restent dans l'activité, sans dossier | Non dessiné — composé avec la feuille de menu | 🟡 sur la branche — **tranché le 2026-12-21** (`ecarts`) : le menu (`activites/menu-de-dossier.tsx`, `gestesDuDossier`), « Modifier le dossier » et la suppression confirmée (`modifierLeDossierAction`, `supprimerLeDossierAction`) ; voir « Écarts de construction » |
| M45.12 | **Modifier une activité** : son nom, sa couleur, son métier, depuis son menu — « Renommer » devient « Modifier l'activité » | Non dessiné — les pièces du parcours « Créer une activité » | 🟡 sur la branche — **tranché le 2026-12-21** (`ecarts`) : la feuille « Modifier l'activité » dans son menu (`activites/menu-d-activite.tsx`, règles `activiteModifiee`, `activitePrete`, `metierSaisi`), la palette écrite une fois (`activites/choix-de-couleur.tsx`) ; voir « Écarts de construction » |

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Six boîtes passent encore par l'agrégateur** (comptage du 2026-12-15). Leur migration
  existe aujourd'hui comme une question que Relvo pose (`boites:migrer`, M24.9, l'échange
  `boite:<canal>`) : M45.10 la garde, et lui donne son geste sur la fiche et son parcours.
- **« Changer les activités d'une boîte ne déplace pas ce qui est déjà rangé »** est une règle
  [proposée] de l'étude (spéc. §2) : elle se pose dans `04` avec M45.4.
- **La description et les connaissances d'un dossier** n'ont pas d'onglet dans la fiche d'une
  activité : voir M36.13.

**Écarts de construction** (branche `refonte`) :

- **Relier à nouveau une boîte avec Google, tel que c'est construit** (M45.10, sept planches
  validées le 2026-12-22). Ce qui s'écarte du dessin, parce que le dépôt disait autre chose :
  - **la ligne dit « dernier message … »**, pas « lue ce matin », et la feuille « Dernier
    message … » : la règle de M45.3, le dépôt ne garde pas de date de lecture ;
  - **le parcours annonce « 5 étapes »**, pas six : six écrans, dont le dernier ne demande
    rien — la règle de comptage des autres parcours ;
  - **« c'est fait » porte la croix**, pas la flèche : la boîte est reliée, on ne recule pas
    vers Google, et la croix termine — comme l'écran de la lecture ;
  - **la question de Relvo garde la forme de toutes ses questions** : son texte entier dans
    le bloc, « Plus tard » et « Ne plus me le demander », l'adresse entière en titre. Écartée,
    elle ne se repose plus ; la ligne et la feuille de la boîte gardent le geste ;
  - **une boîte à relier que l'agrégateur ne lit plus** dit d'abord « À reconnecter » et
    garde le geste de M45.5 : ce qui presse passe devant. À revoir si le cas se présente ;
  - **parti d'une question de Relvo**, le dernier écran mène à l'accueil — la question est
    close, il n'y a plus d'échange où revenir ; parti d'une fiche, il y ramène.
- **« lue ce matin » devient « dernier message … »** (M45.3). La planche dit quand une boîte a
  été lue ; le dépôt ne garde pas cette date (`lastSyncAt` est celle de la connexion). La ligne
  dit ce qui est vrai : quand la boîte a reçu son dernier message, les mots de la planche pour
  WhatsApp. Pendant la lecture du courrier récent, elle dit « lecture en cours ».
- **Une boîte qui ne sert aucune activité** se montre sur chaque fiche, en ambre (M45.3) : le
  domaine permet cet état (M36.5), aucune planche ne le dessine, et la cacher la rendrait
  introuvable.
- **Le dock reste** sous la fiche d'une activité, comme sous les autres écrans ouverts depuis
  Paramètres : les spécifications ne le retirent que d'une conversation et des parcours (§3).
- **« Relier une boîte e-mail »** lance le parcours du même nom depuis M46.5 : la feuille
  posée par M45.3 est retirée.
- **« Relier WhatsApp »** lance son parcours depuis M46.7 : l'action de M45.6 qui partait
  directement chez l'agrégateur est retirée.
- **Renommer un dossier, changer son icône, le supprimer** n'ont pas de planche (M45.7) : le
  domaine sait le faire (`updateFolderInActivity`, `deleteFolderInActivity`) et l'échange avec
  Relvo aussi, mais aucun écran de l'espace de construction ne le propose. À trancher avec le
  dirigeant avant que l'ancienne fiche d'un dossier (`/memoire/[id]`) ne parte (M37.8).
- **Le menu d'un dossier, tel qu'il est construit** (M45.11, non dessiné). Trois lignes, pas
  quatre : **« Modifier le dossier »** tient le nom et l'icône dans une seule feuille — les
  pièces de « Nouveau dossier » —, comme « Modifier l'activité » tient son nom, sa couleur et
  son métier. **Dans l'arborescence**, où un dossier maintenu se glisse dès qu'il y a une autre
  activité, le menu s'ouvre quand on le lâche sans avoir bougé ; sur la fiche, il s'ouvre sous
  le doigt. **La poignée** garde son geste : elle ouvre directement « Changer d'activité ».
  **La souris** ouvre le menu au clic droit. **La suppression ne s'annule pas** : elle se
  confirme toujours, même pour un dossier vide. La phrase de l'onglet Dossiers devient
  « Maintenez un dossier pour le modifier. », dite même avec une seule activité.
- **Le doigt qui se lève après un maintien ne clique sur rien** (M45.11). Une feuille ouverte
  sous un doigt encore posé se refermait à son lâcher — le clic tombait sur son voile. Le
  défaut valait déjà pour « Changer d'activité » sur la fiche (M45.7), jamais essayé au doigt.
- **« Modifier l'activité », telle qu'elle est construite** (M45.12, non dessiné). Dans la
  feuille, **la palette tient sur une ligne**, en ronds plus petits que sur l'écran du
  parcours, et **les métiers n'ont pas de recherche** — son clavier recouvrirait la feuille ;
  « Ce n'est pas un métier », l'autre bouton de l'écran du parcours, y devient une puce.
  **Une activité sans métier ne montre aucune puce prise** : ne pas avoir dit son métier n'est
  pas avoir dit qu'elle n'en a pas, et l'enregistrer ne change rien. **Deux activités peuvent
  porter la même couleur** : le parcours propose la première libre, la feuille ne l'impose pas.
  Changer le métier ne touche pas aux dossiers : les dossiers types ne se posent qu'à la
  création.
- **Le menu d'une activité** (M45.8) : les planches dessinent le bouton aux trois points et la
  feuille « Supprimer … ? », pas le menu lui-même. Il propose **Renommer** — le geste de toutes
  les fiches — et **Supprimer l'activité**. **Changer sa couleur ou son métier**, tranché le
  2026-12-21, est M45.12 : « Renommer » est devenu « Modifier l'activité ».
- **La page Canaux est partie** (M44.9) : `/canaux` mène à Activités, la ligne Messageries a
  quitté Paramètres, et la ligne Activités porte le compte de la planche `M-Menu` et l'alerte
  de `M-Menu-Alerte`. Trois choses que les planches ne dessinent pas :
  - **la bande d'une activité porte « À reconnecter »** quand une de ses messageries ne se lit
    plus — sans elle, l'alerte de Paramètres mène à une arborescence qui ne dit pas où aller ;
  - **le bouton de migration d'une boîte de l'agrégateur** est revenu avec M45.10, dans la
    feuille de la boîte, pour les seules boîtes que Relvo a proposé de relier ;
  - **les listes vides qui disaient « Relier une boîte »** (Sujets, Conversations, Contacts)
    mènent à la page Activités, où l'activité à relier le dit.
  Un canal resté sans compte (`PITFALLS.md` #70) ne se montre plus : le geste qui relie le
  reprend.
- **« Voir », dans l'échange, ouvre les instructions de l'activité** (M45.3) : une instruction
  que Relvo écrit, modifie ou retire pour une activité mène à sa fiche, onglet Instructions.
  Un échange d'avant, qui ne gardait pas l'activité, n'a pas de « Voir ».
