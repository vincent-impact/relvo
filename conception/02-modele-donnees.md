# 2. Modèle de données

> **Fait foi sur le PERSISTÉ** : entités, champs, relations, contraintes. Quand le schéma et ce
> document divergent, **c'est le document qui a raison et le schéma qui rattrape**.
>
> Ce document décrit **ce qui est stocké et pourquoi**. Il ne décrit **pas** ce que le produit
> _fait_ de ces données : les cycles de vie, les règles de rattachement et les transitions font
> foi dans [`04-design-domaine.md`](04-design-domaine.md). Il ne décrit pas non plus le rendu :
> cela vit dans [`design-system/`](design-system/).
>
> ⚠️ **Aucun décompte ici.** Ni nombre d'entités, ni nombre de contraintes, ni nombre de tests :
> un décompte est juste le jour où on l'écrit et faux à la migration suivante, et **rien
> n'échoue quand il est faux**. Ce qui doit rester vérifié l'est par un test (voir la dernière
> section).

---

## Conventions

### Le tenant

`Account` est l'entité racine. **Toute** ressource métier porte un `account_id`, et cet
identifiant est **toujours dérivé de la session**, jamais d'un paramètre client. C'est le filtre
d'isolation systématique de toutes les requêtes.

Il n'y a **aucune clé étrangère utilisateur** sur les ressources : en V1 un compte correspond à
un seul humain, et l'introduire prématurément coûterait une migration pour rien.

### Le type partagé `Actor`

```
Actor = enum(user, ai, contact, system)
```

Il désigne **qui porte la donnée** — création, exécution, complétion, action dans le journal.

| Valeur    | UI          | Est-ce une entité ?                                    |
| --------- | ----------- | ------------------------------------------------------ |
| `user`    | **Moi**     | non — l'humain est implicite via `account_id`          |
| `ai`      | **Relvo**   | non — c'est un mécanisme du compte                     |
| `contact` | **Externe** | **oui** — l'entité `Contact`                           |
| `system`  | —           | non — événements techniques, généralement non affichés |

**Convention de nommage** : tout attribut typé `Actor` porte le suffixe `_actor`
(`source_actor`, `created_by_actor`, `completed_by_actor`, `executed_by_actor`), pour rendre le
typage évident à la lecture. Sur `EventLog`, l'entité n'en portant qu'un, on écrit `actor` sans
suffixe redondant.

Quand un événement doit pointer vers le contact concret, un champ `contact_id` **explicite** le
porte — renseigné **uniquement** quand `actor = contact`.

### Nommage

Les colonnes sont en `snake_case` en base, exposées en `camelCase` par le client. Les
identifiants sont des UUID opaques : aucun identifiant séquentiel ne fuit vers le client.

### Les index des cascades

Effacer une ligne fait relire à la base tout ce qui la pointe, pour l'effacer avec elle ou
s'en détacher ; un index composé qui commence par le compte ne sert pas à cette lecture.
**Toute colonne qui pointe une table dont les lignes partent en nombre — conversations,
messages, pièces, sujets, tâches, actions, contacts — a donc un index qui commence par elle.**
L'inventaire n'est pas écrit ici : `index-des-cascades.test.ts` le lit du catalogue de la base,
et une clé de plus sans index le fait échouer (`PITFALLS.md` #96).

---

## Account

Entité racine et tenant : porteur de l'authentification et propriétaire des ressources.

Porte l'identité de connexion (adresse, empreinte de mot de passe **nullable** — un compte lié à
un fournisseur externe n'en a pas), l'identité affichée (prénom, nom), un rôle, un indicateur
d'activité, et les marqueurs de vérification d'adresse.

Le **rôle** distingue l'administrateur du dirigeant. Un administrateur voit tous les comptes dans
le backoffice et agit dessus ; le rôle ne change que par une méthode du domaine, journalisée sur
le compte, jamais par la base.

Il porte la **date d'ouverture de l'accès** : l'inscription est libre, mais un compte qui en
naît **attend qu'un administrateur valide la demande** — tant que la date est nulle, il ne se
connecte pas et voit une page d'attente. L'ouverture est une méthode du domaine, journalisée ;
un compte provisionné par le produit lui-même (la démonstration) naît ouvert.

Il porte une **marque « test »**, posée par un administrateur pour distinguer les comptes
d'essai des vrais dans les listes et les coûts. Elle ne change rien au comportement du produit.
Journalisée.

Il porte une **marque « attend son passage »** : vraie pour un compte construit dans l'arbre
des dossiers qui n'est pas encore passé aux activités (cf. `04`, « Le passage d'un compte aux
activités »). Elle se pose une fois, quand les activités arrivent en base, sur **tous** les comptes
qui existent alors, vides ou non ; **seul le passage la lève**. C'est elle qui dit les comptes
qui restent à passer. Tant
qu'elle tient, le compte ne crée pas d'activité lui-même. Un compte né avec les activités ne la
porte jamais, et elle part avec l'ancien arbre.

**Un compte = un humain en V1.** Le partage d'un compte entre plusieurs personnes est reporté et
impliquera une entité `User` distincte.

Il porte aussi des **secteurs** d'activité — food, bâtiment, autre — en **tableau**. Personne
ne les déclare : les socles métier chargés dans la couche Produit du contexte (cf. `05 §10`)
se choisissent d'après **le métier des activités** du compte (`secteursDuCompte`), et ce que le
compte porte ici s'y ajoute — c'est ce qui garde son socle à un compte qui n'a pas d'activité.
Il porte enfin les **préférences
observées** : un texte court, régénéré par agrégation du journal, qui dit ce que l'utilisateur
garde et ce qu'il écarte. Ce texte n'est jamais saisi ni édité par personne — il est
**recalculé**. C'est le seul endroit où l'apprentissage se matérialise sur le compte.

Il porte un **interrupteur de l'assistant**, vrai par défaut : il gouverne tout ce que Relvo
fait de lui-même sur le compte — la lecture du courrier à l'arrivée (cf. `05 §1`), le
brouillon et l'échange. Un compte qui démarre a son assistant, et l'ouverture de l'accès par un
administrateur le rallume : personne n'a d'interrupteur à trouver pour que Relvo travaille.
L'utilisateur le règle dans ses préférences ; un administrateur peut le couper à tout moment,
et l'état ne change jamais que par la méthode du domaine qui le journalise.

## Activité (`Activity`)

Ce que le dirigeant **mène** : une entreprise, un magasin, une association, sa vie
personnelle. C'est le rang au-dessus des dossiers, et c'est lui qui porte la **couleur**.

Porte un nom, un identifiant lisible dérivé du nom, une couleur, un métier **nullable** et un
rang.

**Un nom par compte.** L'identifiant lisible est unique dans le compte : deux activités ne
portent pas le même nom, à la casse et aux accents près. Relvo et l'utilisateur désignent une
activité par son nom ; deux homonymes ne se désigneraient plus.

**La couleur est une clé de la palette des activités**, que le domaine tient
(`domain/activities.ts`) ; les valeurs vivent avec le rendu. Aucune n'est violette : le violet
est à Relvo. Là où elle se choisit, **une couleur qu'une autre activité du compte porte se
voit et ne se prend pas** — deux activités ne se confondent pas ; la palette épuisée, plus rien
n'est retenu. Le passage d'un compte aux activités, lui, ne range que dans les couleurs qu'il
a montrées (`COULEURS_DU_PASSAGE`). **Tout ce qui a une activité en porte la couleur** : ce qu'on montre d'un sujet
ou d'une tâche — rangé dans un dossier ou non, avec ou sans sujet — prend la couleur de son
activité, son chemin se lit « Activité › Dossier », et son icône est celle du dossier. La
couleur d'un dossier ne sert plus qu'à ce qui n'a pas d'activité. Une seule projection le
porte (`presentationDe`), et les listes la lisent toutes.

**L'icône d'un dossier se lit de son titre** tant qu'on ne lui en a pas choisi une : la règle
est pure, écrite une fois dans le domaine (`iconeDuNom`, `domain/icone-de-dossier.ts`) — le
premier mot reconnu décide. Elle est posée à la naissance du dossier, d'où qu'il naisse (le
dirigeant, Relvo, le passage d'un compte aux activités), et suit un nouveau nom tant que
personne n'y a touché. Une icône choisie reste ; retirée, elle reste retirée ; un titre qui
n'en appelle aucune laisse le dossier nu. La clé est stockée, le rendu la dessine, et un test
garde les deux jeux d'accord.

**Le métier** tient en quelques mots, séparés d'une virgule (`motsDuMetier`). Nul, il dit que
l'activité n'est pas un métier — une association, la vie personnelle —, pas qu'on ne le connaît
pas. Le domaine tient la liste des métiers que Relvo **connaît** (`domain/metiers.ts`) : chacun
propose ses **dossiers types** à la création de l'activité, et ceux qui relèvent d'un secteur
en chargent le socle — chaque mot compte, une activité peut en dire plusieurs. Un mot écrit par
le dirigeant vaut autant qu'un autre : il ne propose rien, et Relvo le lit tel quel.

**Une activité se crée d'un geste, en entier** (`fonderLActivite`) : elle, ses dossiers, les
boîtes déjà reliées qui la servent, et les messageries qu'elle note. Tout, ou rien.

**Le rang** est l'ordre que l'utilisateur donne à ses activités : de zéro en montant, sans
trou. Une activité créée se pose à la fin ; un nouvel ordre se donne en entier.

**Supprimer une activité efface tout ce qu'elle porte** (`supprimerLActivite`), sans
exception : ses dossiers, ses sujets — rangés ou non, en cours, terminés, à la corbeille —,
leurs tâches et celles qui n'ont pas de sujet, ses instructions, les conversations qui lui
tiennent, ses contacts, et les messageries qui ne servent qu'elle. C'est un geste rare, et il
ne trie pas : **qui veut garder un sujet, un dossier, un contact le déplace avant, à la main.**
**Ce qu'une autre activité partage lui reste** — c'est la seule limite : une messagerie qui en
sert une autre reste reliée, et l'on n'y efface que les conversations qui tiennent à l'activité
supprimée et à aucune autre ; un contact d'une autre activité aussi lui reste. Une messagerie
qui ne servait qu'elle est retirée comme on retire une boîte — déconnectée chez son
fournisseur, ses conversations effacées. **La dernière activité d'un compte se supprime** : il
revient à aucune, comme un compte neuf. Les clés étrangères refusent toute autre voie : une
activité ne part jamais en emportant un sujet, une tâche, un dossier ou une instruction — le
domaine les efface avant elle, dans le même geste. Défaire une activité que Relvo vient de
créer dans l'échange est un autre geste, qui n'efface rien : ce qu'elle porte rejoint une autre
activité (`verserLActivite`).

Toute écriture — créer, renommer, recolorer, réordonner, supprimer — est une méthode du
domaine, journalisée.

## Folder

Un **dossier** : ce qui regroupe des sujets à l'intérieur d'une activité.

**Un dossier appartient à une activité, à un seul niveau.** Il porte son **activité**, un nom,
un identifiant lisible — unique **par activité** : deux activités peuvent avoir chacune leur
« Clients » — et une **icône**, nullable. Il n'a **pas de couleur** : elle est à l'activité. Il
n'a **ni père ni fils** — il ne contient que des sujets —, et c'est la base qui le garantit,
par une vérification et un trigger (dernière section). Une activité ne se supprime pas en
emportant ses dossiers : la clé le refuse, le domaine les efface avant elle.

**L'ancien arbre vit à côté, le temps que chaque compte passe aux activités.** Un dossier sans
activité est un dossier de cet arbre : il porte un **père** — seul « Général », la racine,
n'en a pas —, une description, une couleur et une icône nullables, et son identifiant lisible
est unique **par père**. La profondeur de l'arbre est bornée par un test du domaine. La
**chaîne** d'un dossier — de la racine à lui — est ce que lit la couche Domaine du contexte
(`05 §10.1`) ; son **premier niveau** sous Général est ce que lisent les couleurs d'une tâche et
d'une ligne. La **portée** d'un dossier est lui et ses fils, jamais un frère. Un dossier est
donc **soit dans l'arbre, soit dans une activité**, jamais les deux, et rien ne se range d'un
monde dans l'autre. Le comportement de la suppression fait foi dans `04 §10`.

`is_default` marque le dossier **« Général »**, auto-créé à la création du compte.

**Invariant structurel :** aucun `Subject.folder_id` ne pointe vers le dossier « Général ».
Quand Relvo ne sait pas classer un sujet, `folder_id` reste **nul** — le sujet apparaît « sans
dossier » plutôt que d'atterrir dans Général. Cela préserve le rôle de mémoire transversale de
celui-ci au lieu d'en faire un dépotoir. Le comportement associé fait foi dans `04`.

## Contact

Une personne, **indépendamment du canal** par lequel elle communique. Le contact n'est jamais
dupliqué par canal.

Porte un prénom **nullable** (nul pour une raison sociale) et un nom — ce dernier servant de clé
de tri et de sectionnement de l'annuaire —, une entreprise, un dossier d'affinité **nullable**
qui oriente la qualification de ses messages, un statut, la source de sa création, et des notes.

**Un contact est, le plus souvent, d'une activité ; il peut en servir plusieurs**
(`ContactActivity`). **Relvo pose** le lien d'après la boîte où le contact écrit : une boîte qui
sert une seule activité la lui donne, et un contact vu sur deux boîtes d'activités différentes
porte les deux. Une boîte partagée ne dit pas laquelle : rien n'est posé d'après elle — c'est
alors **le rangement** qui le dit : le contact dont Relvo range le message dans un sujet, sur
preuve, prend l'activité de ce sujet (`04-design-domaine.md` §6). Relvo ajoute, il ne retire
jamais. **Le dirigeant corrige** — il donne le jeu entier —, et dès lors sa
version l'emporte : la fiche garde l'instant de la correction, et Relvo n'y touche plus. Chaque
lien dit qui l'a posé. Le lien part avec le contact ; deux fiches fondues gardent les activités
des deux.

**Le canal par lequel il nous joint** n'est pas un champ : c'est celui du **dernier message
reçu** de lui — déduit, jamais saisi, donc jamais faux. La fiche le dit sur la coordonnée
d'où ce message est parti — « il vous écrit d'ici » —, et c'est la boîte qui lui écrit la
première quand le compte en a plusieurs ; une autre se choisit à ce moment-là.

**Coordonnées primaires et secondaires.** L'adresse et le téléphone **primaires** sont des
champs simples ; les **secondaires** sont des tableaux. L'auto-rattachement des messages entrants
consulte **les deux**.

**Un numéro se compare par ses chiffres, jamais par son écriture.** « 06 12 34 56 78 »,
« 06.12.34.56.78 » et « +33612345678 » sont le même numéro : la fiche le garde tel que
l'utilisateur l'a saisi, et toute comparaison passe par sa **clé** — sa forme internationale en
chiffres seuls (`domain/telephone.ts`).

⚠️ **Les adresses secondaires sont stockées en minuscules.** La recherche d'appartenance dans un
tableau est **exacte** — il n'existe pas d'option d'insensibilité à la casse sur les tableaux —,
donc la normalisation doit se faire à l'écriture. Des helpers dédiés portent cette comparaison ;
aucun appelant ne compare deux adresses à la main.

**Deux statuts, et ils suivent la source :**

| Statut     | Ce que ça veut dire                                                                | `source_actor` |
| ---------- | ---------------------------------------------------------------------------------- | -------------- |
| `auto`     | fiche déduite d'un message (signature, nom d'expéditeur) — partielle, non vérifiée | `ai`           |
| `complete` | l'utilisateur a vérifié et complété                                                | `user`         |

**Ce que Relvo écrit sur la fiche.** Un **rôle** — fournisseur, client, salarié, administration,
partenaire, autre — et une **note de Relvo** d'une ligne : le ton employé, les habitudes de
l'interlocuteur. Les deux sont rédigés par Relvo et corrigeables par l'utilisateur ; la
correction l'emporte toujours : un rôle qu'il a posé, Relvo ne le récrit plus, et lâcher le
rôle posé, c'est dire « aucun de ceux-là » — autre —, pas rendre la main. **La note du dirigeant** est un autre champ : il l'écrit sur la
fiche, à côté de celle de Relvo, jamais à sa place. Le délai de réponse constaté et les antécédents de tri d'un
expéditeur ne sont **pas stockés** : ils se dérivent des messages et des conversations.

**Le nom d'une fiche n'est jamais remplacé par Relvo.** Sur une fiche automatique, il pose un nom
là où une adresse, un numéro ou un signe seul en tenait lieu, ou le prolonge — un prénom devient un prénom et
un nom — ; il ne l'échange pas contre un autre. Ce qu'il lit dans un message est le nom dont le
message parle, pas forcément celui de qui écrit. L'entreprise ne s'écrit que si elle manque.

Un champ « fonction » subsiste en base mais n'est plus éditable dans l'interface. Il n'est pas
supprimé : une colonne retirée ne se récupère pas, et rien ne coûte à la garder.

## Channel et ChannelConfig

Un **`Channel`** est un point d'entrée de communication **côté utilisateur** — sa boîte mail, son
numéro. Il porte un nom, un type, l'identifiant public correspondant, et les dossiers qu'il
oriente.

⚠️ **Le canal n'est pas le contact.** Un canal est « ma boîte fournisseurs » ; un contact est une
personne extérieure qui peut écrire sur n'importe lequel de ces canaux.

**Une boîte sert une ou plusieurs activités** (`ChannelActivity`) — une adresse e-mail comme
WhatsApp : on donne parfois la même adresse pour mener plusieurs activités. Le lien est à
plusieurs des deux côtés et se lit dans les deux sens : les activités d'une boîte, les boîtes
d'une activité et ce qu'elles servent aussi. Une boîte qui en sert plusieurs est **partagée** ;
une boîte qui n'en sert aucune, dans un compte qui a des activités, est **signalée** — ce
qu'elle reçoit se range parmi toutes les activités du compte, sur preuve
(`04-design-domaine.md` §6). Une activité sans boîte n'est pas bloquée. Le lien n'est que le
lien : **changer les activités d'une boîte ne déplace rien de ce qui est déjà rangé**. Il part
avec la boîte, et avec l'activité.

**Une messagerie se note avant de se relier** (`NotedInbox`). En créant une activité, le
dirigeant dit où elle reçoit ses messages — des adresses e-mail, un numéro WhatsApp — sans rien
relier : ce qui l'est déjà la sert aussitôt, le reste est **noté** sur elle. Une note porte son
activité, son type, sa valeur — l'adresse en minuscules, le numéro mis en forme — et son rang.
**Elle n'est pas un canal** : elle ne reçoit rien, ne se lit pas, ne compte dans aucune liste de
boîtes. Le jour où la boîte de cette adresse est reliée, elle sert les activités qui l'avaient
notée et leurs notes s'effacent ; WhatsApp, unique sur un compte, honore toute note de numéro,
quel que soit celui qui est écrit. Une note part avec son activité.

**`ChannelConfig`** porte la configuration technique — le **fournisseur** derrière le canal,
données de connexion opaques, statut de connexion, date de dernière synchronisation, et
l'identifiant du compte chez le fournisseur. Elle est séparée pour ne pas alourdir `Channel` de
secrets et d'état de connexion.

**Le fournisseur** est l'**agrégateur** (`unipile`) — WhatsApp, et les boîtes e-mail reliées
avant le relais —, le **relais Gmail** de Relvo (`gmail`), qui lit et envoie par l'API Google,
ou le **serveur WhatsApp** que l'organisation héberge (`waha`), qui ne porte que la messagerie ;
**toute nouvelle boîte e-mail est une boîte Gmail**, reliée par le relais. Le domaine ne connaît
que ce nom ; l'application tient un contrat par nature de canal — le courrier, la messagerie —,
avec une implémentation par fournisseur. L'identifiant du compte chez le fournisseur est
**unique**, tous comptes confondus : c'est lui qui résout le compte d'un webhook — l'identifiant
opaque de l'agrégateur, l'adresse de la boîte pour Gmail, et pour le serveur WhatsApp la
**session**, qui porte le nom du canal et ne devient son compte qu'à la liaison. Les données de
connexion d'une messagerie gardent deux choses, l'une à côté de l'autre : **d'où elle vient**,
quand elle est passée de l'agrégateur à ce serveur — le compte qu'elle y avait, et s'il y a été
retiré —, et le **blocage** de son numéro par WhatsApp, avec son échéance quand elle est connue.
**Au passage, le canal garde son identité** — ses conversations, ses sujets, son nom — et ses
fils prennent les identifiants de WhatsApp : celui d'un groupe, celui d'une personne d'après
son numéro ; rien ne se relit. Une messagerie bloquée ne lit plus rien, mais **n'est
pas à reconnecter** — la relier à nouveau ne lève pas le blocage — ; il se lève dès qu'elle
redevient reliée, ou qu'un message arrive. Le statut d'une messagerie que ce serveur sert suit
ce qu'il dit de sa session : il prévient, et une veille corrige ce qu'un avis perdu a laissé
faux ; **un serveur qui se tait ne change aucun statut** — le service est interrompu, la
messagerie n'est pas à reconnecter. Pour une boîte
Gmail, les données de connexion portent les **jetons OAuth chiffrés** (AES-256-GCM, la clé hors
de la base), l'échéance du jeton d'accès et les périmètres accordés — jamais un jeton en clair,
jamais dans le journal —, puis ce que la réception par notification retient : le **dernier numéro
d'historique** relu et l'**échéance de l'abonnement** aux changements. Ces deux-là sont de
l'infrastructure, écrits au passage sans journal ; une reconnexion les garde. Une boîte se **connecte** en deux temps : le canal est préparé « en
attente » avant la page du fournisseur, puis **finalisé** quand le fournisseur a dit oui — le
retour du consentement pour le relais, le webhook pour l'agrégateur — avec son adresse pour nom
et pour identifiant ; une boîte déjà reliée, à ce compte ou à un autre, est un conflit, et
reconnecter un canal exige la même boîte. Une boîte reliée par l'agrégateur **migre** vers le
relais au retour du même consentement, sur le même canal — ses conversations et ses sujets
restent, seule sa configuration change : le fournisseur, le compte externe, les données de
connexion, et la trace de sa migration (`migreDe`), qui dit qu'aucune lecture du courrier récent
ne doit être demandée pour elle. La migration se **propose** par une question de Relvo, elle ne
s'impose pas — et **seule une boîte proposée part chez le fournisseur** : sa ligne et sa
feuille le disent, et sa question ouvre le parcours qui y mène (`05`, « Une boîte que
l'agrégateur lit encore »). Une proposition retirée n'a plus de question : rien ne la
distingue d'une boîte qu'on n'a jamais proposée.

**Dix boîtes e-mail par compte, un seul WhatsApp.** Le domaine refuse la onzième boîte et le
second WhatsApp. Motif : l'exigence des testeurs pour l'e-mail — toutes leurs boîtes, sans qu'une
seule coûte un abonnement chez l'agrégateur —, la simplicité pour la messagerie.

**`ChannelCatchup`** porte le **rattrapage du courrier récent** d'un canal (cf. `05-ia.md`
§9.6) : la fenêtre lue, l'état — demandé, en cours, terminé, arrêté au garde-fou, en échec —,
l'avancement de l'import et du tri, ce que Relvo en a fait (messages lus, sujets ouverts,
conversations mises en sourdine), le coût en euros, la raison de l'arrêt, et ce que la lecture par
tranches exige : le **verrou** de la tranche en cours (une seule à la fois, pris par une mise à
jour conditionnelle, expiré quand une tranche meurt), la fin de la dernière tranche, le compte
des passes d'import vides, le total des candidats quand l'import se ferme (l'avancement en
fraction), le niveau de service du tri — standard en direct, en lot au passage quotidien — et le
nombre de ces reprises. Une ligne par rattrapage demandé ; la demande naît à la connexion d'un canal,
l'exécution commence aussitôt, par tranches, et reprend tant que la ligne n'est pas close. C'est
ce que le premier échange avec Relvo raconte pendant qu'il lit, et ce que la fiche d'une
activité dit ensuite de la boîte. Elle garde aussi **ce que Relvo a compris de l'activité en lisant** (`analyse`, `domain/analyse-de-lecture.ts`) : une phrase de constat et ce qu'il propose — des dossiers à ajouter, chacun avec les sujets qu'il désigne pour lui et le dossier où chacun était alors, des dossiers à retirer, des mots à ajouter ou à retirer à son métier —, posé une fois, à la fin de la lecture, et nul quand il n'avait rien à en dire. Ce qui s'en montre se relit de l'état du compte : la ligne ne retient pas ce qui a été pris.

## Conversation

Couche de **transport et d'identité** : le regroupement déterministe des messages, calculé à la
réception, sans IA. Une conversation est **durable** — elle ne se supprime pas et ne se termine
jamais.

Elle a **deux sous-types**, qui partagent la même base et divergent sur deux attributs :

|                | **E-mail**                            | **Messagerie**                         |
| -------------- | ------------------------------------- | -------------------------------------- |
| A un objet     | **oui**                               | non                                    |
| Interlocuteurs | un **set** (1 = direct, ≥ 2 = groupe) | **un seul** : un contact, ou un groupe |

Le comportement qui en découle fait foi dans `04`.

### Ce que porte l'entité

- Le **canal** par lequel elle transite.
- Le **sous-type** et la **forme** (direct / groupe), portés par deux énumérés distincts : le
  premier discrimine la nature, le second la cardinalité.
- La **clé canonique**, unique par compte, qui matérialise le discriminant.
- Un **titre** : l'objet, le nom du groupe, ou le nom du contact.
- **Le contact unique** (messagerie directe) **ou le set de contacts** (e-mail) — deux champs
  distincts, et c'est le point structurant du sous-typage.
- L'**interlocuteur brut** — adresses ou numéro — tant qu'aucun contact n'est enregistré.
- L'**identifiant de fil externe**, qui sert aussi de cible d'envoi en messagerie.
- L'**objet normalisé**, e-mail uniquement.
- Un **statut** : active, ou ignorée.
- Le **compte de ce qu'elle n'a pas importé** pendant qu'elle était ignorée : combien de
  messages, depuis quand, la date du dernier, et l'identifiant externe du dernier — jamais un
  contenu.
- La **date et la référence du dernier message**, qui pilotent le tri de la liste.
- Sa **nature tenue** et son **actualité** — ce qu'elle garde en tête (voir plus bas).

### Les clés

| Sous-type / forme      | Discriminant                                                             | Clé                                    |
| ---------------------- | ------------------------------------------------------------------------ | -------------------------------------- |
| e-mail / une personne  | **son adresse**, tous objets confondus, toutes les boîtes du compte      | `email-personne:<adresse>`             |
| e-mail / à plusieurs   | **le fil** que le fournisseur identifie, dans sa boîte                   | `email-fil:<boîte>:fil:<identifiant>`  |
| e-mail / à plusieurs   | sans identifiant de fil : l'objet normalisé et les premiers participants | `email-fil:<boîte>:objet:<objet>:<…>`  |
| messagerie / direct    | l'interlocuteur                                                          | `wa-direct:<numéro>`                   |
| messagerie / groupe    | le fil de groupe                                                         | `wa-group:<identifiant de fil>`        |

La clé est calculée à la réception : on cherche la conversation correspondante, sinon on la crée.
**C'est tout l'algorithme de rangement** — déterministe, et il ne peut pas échouer
(`domain/identite-email.ts` pour l'e-mail).

⚠️ **Avec une personne, la conversation n'est pas un fil** : elle porte tout ce qui s'échange
avec elle, quel que soit l'objet, et « vous » désigne toutes les boîtes e-mail du compte — elle
porte la boîte de son dernier message reçu, celle d'où l'on répond. **À plusieurs, le fil
décide** : une réponse à une seule personne reste dans le fil ; un échange commencé avec une
personne devient un fil au premier message qui ajoute des destinataires, et les messages d'avant
restent dans la conversation de la personne. Les participants d'un fil peuvent changer ; sa clé,
non. Une boîte reliée par l'agrégateur ne donne pas d'identifiant de fil : l'objet en tient lieu.

L'**objet normalisé** retire les préfixes de réponse et de transfert répétés et multilingues,
écrase les espaces et passe en minuscules, afin qu'une réponse rejoigne le fil de départ.

⚠️ **Les clés ne fusionnent jamais.** Ce qui réunit deux conversations est l'**sujet**, jamais
la clé.

### Le statut `ignoré`

`ignoré` signifie qu'on sait cette conversation **hors du travail** : Relvo cesse de la lire, et
**ses messages ne sont plus importés** — ni leur texte, ni leur mise en forme, ni leurs pièces,
qu'ils soient reçus ou écrits par l'utilisateur depuis son téléphone ou son client de
messagerie. La règle vaut pour l'e-mail comme pour la messagerie, et ne dépend pas de qui a
ignoré. La conversation ne garde que le **compte** de ce qu'elle a laissé passer ; son fil, dans
Relvo, n'est plus à jour avec la source. Elle redevient active par le seul utilisateur — en la
réactivant, ou en la rattachant à un sujet.

Redevenue active, elle porte encore ce compte : c'est son **trou**, ce qui reste à relire chez
le fournisseur. Il ne s'efface que lorsqu'il a été relu, et le journal garde alors ce qui était
attendu et ce qui a été retrouvé. Une conversation active qui porte un compte est donc une
conversation dont le fil n'est pas encore complet — et l'écran le dit.

Ignorer la conversation d'une personne écarte tout ce qu'elle écrit au seul dirigeant ; un
**fil à plusieurs** où elle écrit est une autre conversation, et s'importe.

L'ignorance porte une **raison** — publicité, prospection, notification automatique, personnel,
indésirable, pas mon rôle, déjà traité ailleurs, autre —, une note libre optionnelle, et l'**acteur** qui l'a posée :
l'utilisateur, en un appui, ou Relvo, sur un avis « rien à faire » sûr (cf. `05 §9.5`), auquel cas
la nature de l'avis donne la raison et sa phrase la note. La raison est ce qui rend le geste
exploitable par Relvo (cf. `05 §9`) : sans elle, une conversation ignorée dit qu'on n'en veut pas,
jamais pourquoi. L'acteur est ce qui permet à la liste de dire qui a ignoré. Réactiver
efface la raison et l'acteur ; le verdict de tri, lui, reste.

### La nature tenue et l'actualité

La conversation garde en tête deux choses, à côté de ce qu'elle est.

**Sa nature tenue** : de quoi elle relève — professionnel, publicité, automatique, personnel,
indésirable. **Relvo la pose, seul** : l'utilisateur ne la règle pas. Elle **tient** : un avis
qui ne porte pas de nature ne l'efface pas, la conversation reste ce qu'elle était. C'est ce qui
la distingue de la nature de l'avis de tri, qui est celle du **dernier** avis et peut être vide.
Chaque avis de tri qui porte une nature la tient à jour.

**Son actualité**, sa mémoire courte : de quoi parlent ses derniers échanges. Elle porte un
**titre** et un **résumé**, courts — leurs bornes sont tenues par le domaine
(`fiche-conversation.ts`), qui coupe au mot entier plutôt que de refuser —, le **sujet** auquel
elle se rattache quand il y en a un, sa **date**, et son **début** — l'arrivée du premier
message qui l'a ouverte. Une conversation peut n'avoir aucune actualité, et une actualité aucun
sujet. Un sujet effacé laisse l'actualité sans sujet : le titre et le résumé restent.

Le début sert à une chose : un sujet qui **reprend une actualité sans sujet** emporte les
messages arrivés depuis. Ce que devient l'actualité après une lecture est une règle pure du
domaine (`actualiteApresLecture`) : elle n'est récrite que si elle change, et un message creux
ne la touche pas.

La conversation garde aussi **jusqu'où la lecture a lu** : la date d'entrée du dernier message
que la lecture en cinq questions a lu. Sur la messagerie, c'est ce qui fait qu'une salve se lit
une fois — les messages entrés après sont ceux de la lecture suivante.

Elle retient enfin **les sujets dont le dirigeant l'a déliée** (`sujets_delies`) : elle n'y
revient plus d'elle-même — la lecture ne les lui propose plus, et le domaine refuserait d'y
ranger ses messages. Un sujet sort de cette liste quand le dirigeant y attache de nouveau des
messages de la conversation. La liste n'a pas de clé étrangère : un sujet effacé y laisse un
identifiant que plus rien ne désigne.

⚠️ **L'actualité vit sur la conversation, jamais sur la fiche du contact.** Un contact a une
conversation par canal, chacune avec sa nature et son actualité.

### L'avis de tri

La conversation tient aussi la **série** de ses avis « rien à faire » sûrs : combien, d'affilée,
concluent qu'il n'y a rien à faire en confiance haute. Tout autre avis, et la réactivation, la
remettent à zéro (cf. `05 §9.5`).

Un **groupe** de messagerie se lit depuis son **repère de lecture** (`lecture_until`) :
jusqu'où la lecture l'a lu — la date de création du dernier message qu'elle a montré à
Relvo, pas l'heure de la lecture, pour qu'un message arrivé pendant l'appel ne soit pas sauté.
Ce qui est arrivé après est à lire à la lecture suivante. Vide tant qu'aucune lecture n'a eu
lieu : la première prend le fil depuis son début, sans ce qu'un sujet porte déjà. Sur un groupe, l'avis est celui du
**groupe** : une lecture qui ne trouve rien à faire ne l'écrase pas, elle se note au journal
(cf. `05 §1.2`).

**Le rang d'une conversation se déduit**, il n'est stocké nulle part : « à traiter » dès qu'une
tâche ouverte tient à elle, « à classer » sinon, « ignorée » à part. La liste de Conversations
réunit les deux premiers — tout ce qui n'est pas ignoré — et se restreint à ce qui est à
traiter ; les ignorées ne se voient qu'à part. Ce qu'elle compte est un total : regarder n'est
pas traiter, un compte ne tombe pas à la visite.

Sur une conversation orpheline, Relvo dépose son **avis de tri** en deux parts — l'**action** :
à traiter, à considérer, rien à faire ; la **nature**, toujours posée : professionnel, publicité,
automatique, personnel, indésirable —, une **confiance** à trois niveaux — haute, moyenne, basse —, une
**raison** en une phrase, et l'horodatage (cf. `05 §1.1`). Ces champs portent le **dernier** avis
et sont visibles dans la liste à trier comme en tête du fil, dans les mots de l'utilisateur :
il confirme ou contredit d'un geste, et l'accord comme le désaccord sont journalisés.

⚠️ **L'avis ne conditionne rien.** La conversation est rangée et lisible quel qu'il soit ; il
dit seulement ce que Relvo en pense, et pourquoi.

## SubjectConversation

Table de liaison entre un sujet et une conversation. **Chaque ligne est un inventaire** : elle
dit que le sujet **tient** à cette conversation — la fiche du sujet liste ses conversations par
elle, la page d'une conversation ses sujets. Elle ne porte **aucune borne** et ne fait entrer
**aucun message** : l'appartenance vit sur le message (`subject_id`), posée par la lecture ou par
le dirigeant.

Un sujet est **en cours** sur une conversation tant qu'il est **ouvert** : c'est son statut qui
le dit, rien sur le lien.

Contrainte d'unicité sur le couple (sujet, conversation).

> ⚠️ **Aucune contrainte d'unicité sur `subject_id` seul**, ni sur `conversation_id` seul : un
> sujet tient à plusieurs conversations, une conversation porte plusieurs sujets — cf. `04 §13`.

## Sujet (`Subject`)

Entité centrale du produit.

Porte une **référence** lisible générée automatiquement, un **titre**, un **résumé** et une
**description**, son **activité**, un **dossier** nullable, un **set de contacts**, un **statut**
de cycle de vie à trois valeurs, une **priorité** à deux valeurs, un marqueur d'attente de
réponse, le canal d'origine, et l'acteur qui l'a créée.

**Un sujet porte son activité ; son dossier, s'il en a un, est de la même.** Le dossier est
facultatif — « sans dossier » est un état normal, dans chaque activité — et l'activité ne l'est
pas : dès que le compte a une activité, un sujet sans activité est refusé. Les deux bougent
ensemble : ranger un sujet dans un dossier d'une autre activité l'y emmène, le passer dans une
autre activité le sort de son dossier, et un dossier qui change d'activité emmène ses sujets.
La base tient ces règles (dernière section) ; le domaine résout avant elle — l'activité
du dossier, sinon celle qu'on nomme, sinon la seule du compte — et refuse de deviner entre
plusieurs. Une activité ne se supprime pas en emportant ses sujets : la clé le refuse. Un compte
qui n'a encore aucune activité garde des sujets sans activité ; **la première qu'il crée les
adopte**, avec ses tâches sans sujet (cf. `04`, « La première activité adopte »).

**Un sujet n'a qu'un texte à montrer, et deux colonnes pour le tenir.** Le résumé est ce que
Relvo rédige à la lecture — une phrase, deux au plus, qui dit de quoi il s'agit et jamais ce
qu'il y a à faire — et récrit quand le sujet change. La description est ce que l'utilisateur
écrit : elle **remplace** le résumé partout où le sujet se dit — sur sa fiche, et dans ce que
Relvo en relit — sans l'effacer. La lecture ne touche jamais à la description, et continue de
tenir son résumé dessous : le jour où l'utilisateur vide la sienne, c'est lui qui revient. La
règle est une fonction du domaine (`texteDuSujet`), la seule à choisir entre les deux.

Il porte aussi **ce qu'on attend d'un tiers** — de qui, quoi —, écrit par la lecture quand le
sujet attend et effacé quand il n'attend plus : c'est ce qui dit de quoi un sujet est « en
attente ». Ce qu'il reste à faire ne s'écrit pas sur le sujet : ce sont ses tâches.

Le **dossier proposé** est un nom libre, renseigné quand aucun dossier existant ne
convient : c'est de l'accumulation de ces propositions, dans une même activité, que naît un
dossier nouveau de cette activité (cf. `04 §10`).

**« Proche de »** désigne le sujet dont celui-ci est **voisin** : à son ouverture, la lecture a
trouvé un lien faible avec lui — le thème est le même, rien ne dit que c'est la même chose. Un
lien faible ne rattache pas : les deux sujets restent distincts, et Relvo ne les fusionne jamais
seul. Le sujet voisin effacé, la mention disparaît.

Elle porte enfin une série d'horodatages, chacun répondant à une question distincte :

| Champ                     | Question à laquelle il répond                                        |
| ------------------------- | -------------------------------------------------------------------- |
| `opened_at`               | quand le sujet a-t-elle commencé ?                                  |
| `last_activity_at`        | quand s'est-il passé quelque chose ? — pilote le tri                 |
| `last_opened_at`          | l'utilisateur a-t-il déjà regardé ? — **nul, sur un sujet frais ⇒ marqueur « Nouveau »** ; borne de ce qui « a bougé » depuis |
| `resolution_suggested_at` | Relvo a-t-il suggéré que c'était fini ?                              |
| `resolved_at`             | quand a-t-elle été validée ?                                         |
| `closed_at`               | quand a-t-elle été close ?                                           |

⚠️ **`closed_at` est une simple date de clôture. Il ne borne rien.** L'appartenance est portée
**exclusivement** par le `subject_id` de chaque message. Les confondre ampute silencieusement le
périmètre d'un sujet quand on le valide — cf. `04 §5`.

⚠️ **Les marqueurs ne sont pas stockés.** « Nouveau », « À faire », « En retard » sont **dérivés**
au calcul. Seuls `priority` et `waiting_for_reply` sont des champs.

## Message

Événement brut, reçu ou envoyé. **Immuable une fois reçu.**

- **`conversation_id` — non nullable.** Tout message appartient à une conversation, déterminée à
  la réception. C'est ce qui fait qu'il **n'existe pas de message orphelin**.
- **`subject_id` — nullable.** C'est l'**appartenance sémantique**, décidée **message par
  message**. Nul signifie « aucun sujet ne porte ce message », et non « Relvo n'a pas su traiter ».
  C'est la granularité fine du modèle : elle sépare des sujets **entrelacés** dans une même
  conversation, et le fil le montre — cf. `04 §13`.

Le message porte aussi : l'expéditeur (contact **nullable**, plus l'adresse brute et le nom
affiché conservés quand aucun contact n'existe encore), le destinataire, le **sens**, les
identifiants externes de message et de fil, un indicateur de groupe, la ligne d'objet, le
contenu **en texte et en HTML**, l'**origine du contenu** — saisi, ou transcrit d'un message
vocal —, les horodatages de réception et d'envoi, un statut, et `read_at`.

**Un message vocal est un message.** Sa transcription est son contenu ; l'audio reste une pièce
jointe. Le rangement n'attend pas la transcription, et un message dont la transcription a échoué
est un message au contenu vide et à l'audio lisible.

⚠️ **`read_at` se pose à l'ouverture de la CONVERSATION**, pas du sujet. C'est là que les
messages arrivent.

⚠️ **`triage_hint` n'est plus alimenté.** Il expliquait pourquoi Relvo n'avait pas su rattacher
un message. Le rangement étant devenu déterministe et infaillible, il n'y a plus d'échec à
justifier. Le champ et ses valeurs sont **conservés pour l'historique** — supprimer une colonne
qui porte des données passées ne se récupère pas.

**`mentions_self`** dit qu'un message de messagerie **mentionne le dirigeant**. Il se pose à la
réception, sans modèle, d'après l'annuaire des identifiants (ci-dessous) ; la liste des
conversations s'en sert pour marquer un fil où l'on interpelle le dirigeant sans qu'il l'ait lu.

**`recipients_raw`** garde, pour un e-mail, **à qui il est parti** : ses destinataires tels que
le fournisseur les donne, en minuscules et sans doublon. Vide pour la messagerie, et pour les
e-mails entrés avant la colonne — leur conversation porte l'ensemble de leurs destinataires.

**`reply_to_raw`** et **`reply_to_name`** gardent, pour un e-mail reçu, **où il demande qu'on lui
réponde** et le nom que cette adresse porte — seulement quand ce n'est pas l'adresse de
l'expéditeur. Nuls partout ailleurs : la réponse va alors à l'expéditeur. Ils ne changent rien
au rangement, qui se fait d'après l'expéditeur et les destinataires.

**`rattachement_chemin`** et **`rattachement_preuve`** gardent **la preuve du rattachement** :
par quel chemin la lecture a fait entrer le message dans son sujet — il continue l'actualité, il
reprend un sujet précédent de la conversation, son fil d'e-mails y est déjà, il parle de la même
chose qu'un sujet ouvert ailleurs, il a fait ouvrir le sujet, ou il était dans l'actualité que
le sujet a reprise — et ce qui le justifie : le lien cité, ou la chose commune nommée. Les deux
sont nuls sur un message sans sujet, et sur un message qu'un geste a rangé. Ils **suivent le
sujet du message** : dès que celui-ci change sans qu'ils soient récrits — message délié, rangé à
la main, sujet effacé —, un trigger les efface.

**`quoted_self_text`** dit qu'un message de groupe **répond au dirigeant** : c'est l'extrait du
message du dirigeant qu'il cite — vide quand ce message n'avait pas de texte —, nul partout
ailleurs. Répondre au dirigeant vaut mention : le champ ne se pose jamais sans `mentions_self`.
Il se pose à la réception, sans modèle : le message cité est un envoi que Relvo a vu partir, ou
son auteur est le dirigeant dans l'annuaire. Le texte du message, lui, ne change pas : la
citation s'écrit à la lecture.

## MessagingIdentity

**L'annuaire des identifiants de messagerie.** Dans un groupe, une mention s'écrit « @ » suivi
d'un identifiant interne du réseau — une suite de chiffres qui n'est ni un nom ni, le plus
souvent, un numéro. L'annuaire dit, **par canal**, à qui chaque identifiant appartient : son
numéro, son nom de profil, et si c'est **le dirigeant lui-même**. Identifiant et numéro y sont
tenus en chiffres seuls, tels que le texte d'une mention les porte ; un identifiant est unique
par canal.

Il se nourrit de l'expéditeur de chaque message reçu, de l'auteur des messages que le dirigeant
envoie — c'est ainsi qu'il apprend qui est « moi » —, et de la liste des participants d'un fil
quand une mention désigne quelqu'un d'inconnu. Trois règles :

- **Le texte d'un message n'est jamais réécrit.** La mention se résout à la lecture : un message
  reçu avant que l'annuaire connaisse son auteur s'affiche juste dès qu'il le connaît.
- **L'annuaire ne désapprend rien.** Une source qui ne porte pas un nom n'efface pas celui qu'on
  connaît, et « c'est le dirigeant » reste vrai.
- **Un identifiant cherché et introuvable y figure sans nom** : on ne le redemande pas au
  fournisseur à chaque message.

« C'est moi » se juge sur le canal où le message arrive ; un nom, lui, vaut pour tout le compte.

## Attachment

Pièce jointe rattachée à un message, et à le sujet quand il y en a une. Porte un nom, un type MIME,
une taille, et la **clé d'objet** dans le stockage — quand elle est stockée.

⚠️ **`storage_key` est une clé d'objet, pas une URL.** Le bucket est privé ; l'URL de lecture est
signée à la demande et expire. Stocker une URL reviendrait à stocker quelque chose qui devient
faux.

**Une pièce n'est pas toujours stockée** (`04 §11`). Son état se lit de trois colonnes, jamais
d'un énuméré qui pourrait les contredire :

| État | `storage_key` | `external_id` | Ce que c'est |
| --- | --- | --- | --- |
| Stockée | renseignée | indifférent | le fichier est dans le stockage |
| Référence | nulle | renseigné | le fichier est resté chez le fournisseur du canal ; `external_id` — avec l'identifiant du message — permet d'aller l'y relire |
| Indisponible | nulle | renseigné, `unavailable_at` posé | une référence que le fournisseur ne sert plus |
| Trace | nulle | nul | un autocollant, un GIF : rien à aller chercher, la ligne dit seulement qu'il y en avait un |

`thumbnail` porte la **vignette** que le réseau joint au message (un JPEG de quelques
kilo-octets, en base64) : c'est ce que le fil montre d'une image ou d'une vidéo non stockée.
Pour une référence, `file_size` est le poids **annoncé** par le fournisseur ; il devient le
poids réel quand le fichier est stocké.

⚠️ **Une clé d'objet n'appartient pas à une seule pièce.** `content_hash` porte l'empreinte du
contenu stocké — celle que le stockage calcule lui-même pour chaque objet — : deux pièces d'un
même compte de même empreinte et de même poids **partagent** leur `storage_key`, et le fichier
n'est stocké qu'une fois (`04 §11`). Jamais d'un compte à l'autre. Le fichier part avec sa
**dernière** pièce : la file de suppression épargne une clé qu'une autre ligne référence encore.

**Trois niveaux d'analyse, chacun avec son horodatage** — et l'horodatage **est** le drapeau de
cache : s'il est renseigné, l'analyse a déjà été faite, et le modèle n'est jamais sollicité deux
fois pour le même document au même niveau.

| Niveau    | Quand                             | Ce que c'est                                                            |
| --------- | --------------------------------- | ----------------------------------------------------------------------- |
| Étiquette | à la réception, automatique       | une catégorie courte, utile quand le nom du fichier n'est pas explicite |
| Résumé    | au premier accès de l'utilisateur | quelques lignes                                                         |
| Analyse   | à la demande explicite            | extraction détaillée                                                    |

## Task

Unité de travail **du sujet**, pas de l'utilisateur.

- **`subject_id` — nullable.** Une tâche peut exister sans sujet : créée à la volée, ou détachée.
  La clé étrangère reste en cascade — supprimer un sujet supprime ses tâches rattachées.
- **`activity_id` — l'activité de la tâche, même sans sujet.** Dans un sujet, c'est celle du
  sujet : la base la pose elle-même et la fait suivre quand le sujet change d'activité, quand
  la tâche change de sujet — personne ne la recopie. Sans sujet, c'est celle qu'on lui donne,
  sinon la seule du compte ; à plusieurs, le domaine refuse de deviner. Une tâche détachée de
  son sujet garde son activité. Comme pour un sujet, elle est requise dès que le compte a une
  activité, et une activité ne se supprime pas en emportant ses tâches.
- **`message_id` — nullable.** Le message qui a fait naître la tâche. Il se vide quand le message
  est effacé : la tâche reste.
- **`conversation_id` — nullable.** **Une tâche née d'un message porte sa conversation** : celle
  de ce message, déduite par le domaine à la création, jamais donnée par l'appelant. La tâche la
  **garde** quand son message disparaît ; elle se vide seulement si la conversation elle-même
  disparaît, et la tâche reste. Une tâche créée à la main, sans message, n'en a pas. Quand des
  messages changent de conversation, leurs tâches les suivent.
- **`source_actor`** — qui a créé ou proposé la tâche. C'est un **attribut historique permanent**.
  C'est aussi ce qui autorise Relvo à **retirer** une tâche devenue sans objet (statut `deleted`,
  journalisé — cf. `05-ia.md` §4.2) : seulement une tâche qu'il avait lui-même proposée.
- **`kind`** — conservé pour deux usages **techniques** : l'auto-complétion d'une tâche de
  réponse à l'envoi d'un message, et le filtrage. Il n'est **pas affiché** : les libellés sont
  trop spécifiques pour apporter une lecture rapide, et le titre suffit.
- **`completion_mode`** — comment la tâche a été terminée : manuellement, par correspondance avec
  un message, ou avec une action.
- **`completed_by_actor`** — qui l'a cochée.
- **`metadata`** — porte la **provenance d'une déduction** — la référence du sujet précédent ou
  du document de connaissance sur lequel Relvo s'est appuyé —, la **raison** en une phrase, et,
  sur une tâche qui se répond, les **décisions** que le message demande (question, précision,
  options, réponse du dirigeant et son horodatage — cf. `05-ia.md` §3.1).
  C'est ce qui rend la tâche auditable : « d'après _Ouverture magasin Béziers_ », « le
  fournisseur demande un retour avant jeudi ».

⚠️ **La valeur `deleted` du statut subsiste dans l'énuméré mais n'est plus posée** : la
suppression est un vrai effacement. Les références depuis le journal et les actions sont en
`SET NULL` — la ligne disparaît sans casser l'historique. L'entrée de journal de la suppression
garde la tâche **entière** (cf. `EventLog`) : c'est d'elle qu'une suppression annulée la fait
revenir telle qu'elle était.

### Sémantique des quatre champs de date

Elle est **simple et asymétrique**, et c'est cette asymétrie qu'il faut retenir :

- **Les champs de début portent la deadline.** C'est le moment où la tâche **doit** être
  effectuée. Si l'utilisateur ne renseigne qu'un champ, c'est celui-là.
- **Les champs de fin n'ajoutent jamais de deadline.** Ils expriment une **durée** : un
  déplacement de plusieurs jours, un créneau horaire.

| Configuration                                | Sens                                              |
| -------------------------------------------- | ------------------------------------------------- |
| tous nuls                                    | tâche sans deadline                               |
| date de début seule                          | deadline au jour près                             |
| début + heure                                | deadline horodatée                                |
| début + date de fin                          | deadline au jour près, étalée sur plusieurs jours |
| début + heures de début et de fin, même jour | créneau dans la journée                           |
| les quatre                                   | plage multi-jours avec horaires                   |

⚠️ **Ces quatre champs portent une heure de CALENDRIER, pas un instant.** Ils disent ce que le
dirigeant écrirait sur son agenda — « le 21 à 20:00 » — et sont stockés **nus**, sans fuseau.
Cette heure nue est, par convention, **l'heure française** : c'est celle que le dirigeant lit,
celle qu'il dicte, et celle que Relvo reçoit et rend. Un instant, lui — un message reçu, une
tâche terminée — est un point sur la ligne du temps, stocké en UTC, et ne se lit qu'à travers
le fuseau du produit.

⚠️ **« Date de fin seule » n'est pas une configuration valide.** La deadline vit dans le début.

⚠️ **La taxonomie des tâches — rendez-vous, tâche datée, flottante — est DÉRIVÉE de ces champs.**
Aucune colonne ne la porte, et c'est délibéré : elle a été introduite sans aucune migration.

## Action

Exécution concrète déclenchée depuis l'interface — en V1, essentiellement l'envoi d'un message.

Rattachée à le sujet, optionnellement à une tâche et à un message. Porte un type, un titre, un
**payload** opaque, un statut, et qui l'a exécutée, quand.

**Le brouillon de Relvo vit dans le payload** — destinataire, canal, contenu, et la raison et la
provenance, comme une tâche. Il est présenté dans la zone de rédaction, clairement identifié
comme une suggestion modifiable. **Ce n'est pas un message tant qu'il n'a pas été envoyé.**

**Un brouillon de réponse n'exige pas de sujet** : l'action qui le garde porte le sujet de sa
tâche quand elle en a un, et aucun sinon.

## EventLog

Journal de bord. **Immuable**, écrit dans la **transaction** de chaque mutation — via un helper
explicite, et non une extension générique : c'est ce qui rend le journal lisible plutôt
qu'exhaustif.

Porte les références de l'entité concernée, un type d'entité, un type d'événement, un titre, une
description, l'**acteur**, le contact concret quand l'acteur est externe, et des métadonnées
libres.

Les métadonnées portent notamment la **provenance** d'une opération, ce qui permet de distinguer
une tâche créée depuis l'échange avec Relvo d'une tâche créée par suggestion automatique ou par
un clic.

Deux familles d'entrées portent la **boucle d'apprentissage** et la **maîtrise du coût** :

- **Tout geste sur un objet proposé par Relvo conserve la proposition d'origine.** Une tâche
  supprimée ou modifiée, un dossier reclassé, un verdict de tri confirmé ou contredit, un
  brouillon envoyé après retouche : l'entrée porte ce que Relvo avait proposé **et** ce que
  l'utilisateur en a fait. La suppression d'une tâche étant un vrai effacement, c'est **ici, et
  nulle part ailleurs**, que l'original survit — et il y survit **entier** : l'entrée porte
  l'instantané de la ligne et de ce que l'effacement en détache (ses actions, ses entrées de
  journal). Une suppression annulée relit cet instantané ; il ne quitte jamais la base. Le
  journal d'un sujet part avec le sujet, cet instantané compris.
- **Chaque sollicitation du modèle est une entrée** : la sollicitation, le tier, le niveau de
  raisonnement, les jetons d'entrée, de sortie, de cache et de raisonnement, et le coût converti
  en euros par une table de tarifs versionnée (cf. `05 §10`). C'est ce compteur qui alimente le
  disjoncteur, pas la facture. **Un appel qui échoue** avant ou pendant sa réponse est une entrée
  à part — sollicitation, motif, détail — ; sa mesure, quand il a coûté, reste une sollicitation.

Le backoffice lit ces entrées **par compte**, avec les mêmes fonctions que les rapports : il n'a
aucun compteur à lui.

## KnowledgeDocument

Document de référence chargé par l'utilisateur pour enrichir le contexte de Relvo.

**Son domicile dit où il vaut : un dossier, une activité — jamais les deux —, ou aucun.**
**Sans domicile, c'est une instruction qui vaut partout** : elle est chargée pour **tous** les
sujets ; seule une instruction peut n'en avoir aucun, une connaissance déposée garde le sien.
Tant qu'un compte a l'arbre de ses dossiers, ce que porte son dossier « Général » vaut partout
aussi. Sur une **activité**, il est chargé pour les sujets de cette activité, rangés ou non dans un
dossier, et jamais pour ceux d'une autre. **Dans une activité, un dossier ne porte rien** :
instructions et connaissances sont sur l'activité, et ce qu'un dossier porterait encore la
rejoint quand il est supprimé. Sur un dossier de l'ancien arbre, il vaut pour les sujets de ce
dossier et de ses fils, tant que ces sujets n'ont pas d'activité. Une activité ne se supprime
pas en emportant ce qu'elle porte : la clé le refuse. La base tient le domicile par deux
vérifications (dernière section).

Deux natures, portées par un énuméré :

|            | Document                                                  | Instruction                   |
| ---------- | --------------------------------------------------------- | ----------------------------- |
| Source     | fichier déposé                                            | texte rédigé dans l'app       |
| Modifiable | non (suppression seule)                                   | oui                           |
| Stockage   | **stockage objet** (source de vérité) + copie d'inférence | contenu en ligne              |
| Nature     | une **référence** à laquelle on se fie                    | une **mémoire** qu'on façonne |

⚠️ **La copie d'inférence n'est pas un stockage.** Un fichier déposé chez le fournisseur
d'inférence est en **écriture seule** et n'est jamais relisible. L'affichage à l'utilisateur
passe **toujours** par la clé d'objet. Si l'identifiant d'inférence est perdu, on ré-uploade
depuis le stockage objet ; l'inverse est **impossible**.

L'**état d'absorption** — à lire, lu ou écarté — décide de l'inclusion dans les prompts : seul
« lu » y entre. Une connaissance déposée par le dirigeant naît **à lire** ; lu ou écarté est
décidé par Relvo et modifiable par l'utilisateur. Il sert aussi, sur une instruction, d'interrupteur
d'activation.

**La portée « sujet » n'existe pas.** Un document spécifique à un sujet ponctuelle reste une
pièce jointe du message qui l'a apporté.

Une instruction peut naître d'une **correction** : quand l'utilisateur reclasse un sujet ou
écarte une tâche et dit pourquoi, son explication devient une instruction du dossier. Elle garde
alors la référence de l'**sujet qui l'a provoquée** — nullable, la plupart des instructions étant
écrites directement.

## RelvoQuestion

Une **question de Relvo** : ce qu'il aurait besoin de savoir pour mieux faire, formulé à
l'ouverture d'un sujet — « Narbonne est-il une franchise ? » —, ou posé par une étape du
rattrapage (`05 §11.11`). C'est l'objet par lequel **Relvo parle en
premier** (`05 §11.12`).

Une question peut n'être qu'une **annonce** : la fin d'une lecture dit ce qu'il y a à faire et
n'attend aucune réponse — elle porte le badge comme une question, et se clôt quand le
dirigeant l'ouvre.

Elle porte une **portée** — un contact, un dossier, un sujet ou le compte —, un texte, les
**réponses proposées** quand elle se pose en formulaire, un statut — ouverte, répondue,
écartée —, la réponse, ce qui l'a fait naître — un sujet, ou l'étape d'un script —, et les
horodatages de question et de réponse.

⚠️ **Une question n'est jamais une tâche.** Elle vit sur la fiche où on y répond et dans
l'échange, où Relvo la pose en formulaire ; jamais dans l'agenda, où elle serait exactement la
tâche artificielle que le produit refuse. Tant qu'une question est ouverte, elle porte le badge
du bouton Relvo. La réponse devient un champ de la fiche, un objet du
compte ou une instruction ; la question elle-même n'est jamais injectée dans les prompts.

## Échange (`RelvoExchange`)

Un **échange du dirigeant avec Relvo** (`05 §11.3`) : ce qu'il a demandé, ce que Relvo a
répondu, et ce qui en est sorti. Il est tenu côté serveur pour se retrouver d'un appareil à
l'autre et se relire.

Il porte son **identifiant**, posé par l'appareil qui l'ouvre ; son **intitulé** — les premiers
mots du dirigeant —, la **page** d'où il est parti et son début, qui ne bougent plus après le
premier tour ; ses **messages**, tels que l'écran les rejoue ; **ce qui en est sorti**, prêt à
lire — une ligne par geste, avec où le voir — et résumé en une phrase ; les **gestes annulés**
depuis le fil ; et la date de son dernier tour.

Il n'a **aucune relation** vers ce qu'il a touché : une tâche créée dans un échange est une
tâche comme une autre, et l'échange n'en garde que la trace. Il part avec le compte.

Les **échanges de Relvo** — une question, une lecture de boîte — n'ont pas de ligne ici : leur
état est la `RelvoQuestion` et le rattrapage du canal.

## Parcours (`AccountParcours`)

**L'état d'un parcours pour un compte** (`05 §11.11`). Un parcours est une suite d'écrans par
laquelle Relvo explique, demande ou annonce ; ses écrans vivent dans l'application, et la base
n'en garde que ce qui doit survivre à l'écran qu'on ferme et au téléphone qu'on change.

Une ligne par compte et par parcours, nommée par la **clé** du parcours. Elle porte **l'écran
où l'on s'est arrêté** — on y reprend —, **ce qui a été saisi en route**, que le parcours seul
sait lire, la date où **Relvo l'a ouvert de lui-même** — il ne s'impose qu'une fois — et la
date où il a été **joué jusqu'au bout**. Sans ligne, le parcours n'a jamais été ouvert.

Un parcours fait le reste : le rejouer ne l'efface pas. La base ne connaît pas la liste des
parcours — en écrire un nouveau ne la touche pas. Rien n'est journalisé : une vue n'est pas une
décision, et ce qu'un parcours fait — une activité créée, une boîte reliée — l'est par les
fonctions qu'il appelle. La ligne part avec le compte.

## Relevé quotidien (`DailyTally`)

**Ce que le Bilan compte, par compte et par jour de Paris** (`04 §15`). Des **nombres seuls** :
les tâches arrivées et faites, les sujets ouverts et terminés, les messages que Relvo a lus,
ceux qui ne demandaient rien, les réponses qu'il a préparées. Aucun contenu, aucun identifiant
de ce qui a été compté. Sans ligne, le jour n'a rien compté.

**Il existe parce que le nettoyage efface.** Un sujet fermé part avec ses tâches et son journal,
un message sans sujet expire : rien de ce qui se recompterait depuis ces tables ne tient au-delà
de la conservation. Le relevé, lui, reste — le nettoyage n'y touche pas — et c'est ce qui laisse
lire plusieurs semaines, et « depuis toujours ». La ligne part avec le compte.

**Les tâches et les sujets y sont tenus par la base**, à chaque écriture, par deux triggers :
aucun des gestes qui créent, cochent, rouvrent, retirent ou fusionnent ne peut l'oublier, et
aucun ne s'en occupe. Une tâche arrive le jour où elle naît et se fait le jour où on la coche.
**Une tâche ouverte qui disparaît n'est pas arrivée ; une tâche faite qui s'efface reste faite.**
La règle est la même pour un sujet : mis à la corbeille ou absorbé par un autre, il n'est pas
arrivé ; terminé, il le reste, même effacé.

**Ce que Relvo fait est noté par son geste** — la lecture qui s'applique, la réponse qu'il
prépare.

Le **dimanche** porte en plus ce qui était encore en retard à la fin de la semaine : nul tant
que la semaine n'est pas jugée, jugé une fois par le cron du matin, et gardé. C'est l'étoile
d'une semaine.

## PushSubscription

Un **abonnement push** : un appareil qui a accepté de recevoir les notifications de Relvo — le
brief du matin, une question qui s'ouvre et un sujet né du tri à réception, rien d'autre
(`05 §11.12`, invariant 36). Il porte le
compte, l'adresse donnée par le service de push du navigateur (unique : elle désigne un appareil,
jamais un compte), les deux clés de chiffrement, l'agent utilisateur, et la date du dernier envoi.

**L'abonnement est le réglage.** L'enregistrer, c'est activer les notifications sur cet appareil ;
le retirer, c'est les couper. Il n'y a pas d'interrupteur par nature de notification. Il tombe
avec le compte, quand l'utilisateur coupe, ou quand le service de push répond que l'appareil
n'existe plus. Un appareil qui change d'utilisateur change de propriétaire : l'ancienne ligne
tombe. Les envois sont journalisés avec leur nature ; c'est le journal qui tient « un brief par
jour », pas une colonne.

## VerificationToken

Jeton à usage unique pour la vérification d'adresse et la réinitialisation de mot de passe. Porte
l'identifiant visé, le jeton (unique), un type et une expiration.

**Émettre un jeton invalide le précédent du même type pour la même adresse.** Sans cette règle,
deux liens de réinitialisation coexistent et le plus ancien reste exploitable.

## OrganisationSnapshot

**L'instantané de l'organisation d'un compte**, pris avant son passage aux activités : l'arbre
de ses dossiers — nom, couleur, père, description —, les instructions et les connaissances que
chacun porte, ses boîtes, et le rattachement de chaque sujet, de chaque tâche sans sujet et de
chaque contact. **Aucun message** : des dossiers, ce que le dirigeant a écrit pour eux, et des
identifiants.

Il existe pour trois raisons. **Rejouer le rangement** : la règle qui range un compte dans ses
activités est pure et ne lit que lui, si bien que la simulation et le passage calculent le même
plan. **Garder ce qui ne passe pas** : les descriptions des dossiers et ce qu'on avait déposé
dans « Général » disparaissent avec l'arbre, et se relisent ici. **Dire d'où l'on vient**, si un
rangement est contesté. La ligne garde aussi les **ajustements** décidés par le dirigeant pour
ce compte, et le **bilan** du passage une fois appliqué. Une ligne par prise, jamais récrite ;
elle part avec le compte.

## PendingFileDeletion

**Outbox de suppression de fichiers.** Porte une clé d'objet en attente d'effacement dans le
stockage.

⚠️ **Elle est alimentée par un TRIGGER, jamais par du code applicatif.** Le domaine ignore le
stockage : le trigger pousse la clé **dans la transaction** qui supprime la ligne, et un
processus périodique draine la file **hors transaction**. Le drainage travaille dans un
**budget de temps** et enchaîne les lots : la file se vide à la mesure de ce qui y arrive, et
une entrée qui a déjà échoué passe après les autres.

**C'est le seul mécanisme qui capte les cascades**, dont l'ORM est aveugle par conception : une
suppression en cascade exécutée par la base ne passe par aucun code applicatif.

⚠️ **Toute nouvelle table portant une clé d'objet reçoit son trigger dans la MÊME migration.**

---

## Les contraintes que l'ORM ne sait pas exprimer

Certaines règles n'ont aucune traduction dans le schéma déclaratif et **s'écrivent à la main dans
la migration** : contraintes de vérification, unicité partielle, exclusions, triggers.

**Pourquoi elles descendent en base plutôt que de rester dans le code.** Une règle qui ne vit que
dans une fonction applicative est contournée par le premier script d'import venu — et un import
est exactement le moment où l'on est le moins vigilant.

⚠️ **Une clé étrangère composite écrite à la main DÉRIVE ; un trigger, non.** L'ORM ignore les
contraintes de vérification et les triggers — il les laisse tranquilles. Mais il **modélise** les
clés étrangères et les index : une clé composite ajoutée à la main lui apparaît comme une
**dérive**, et la migration suivante proposera de la **supprimer**. Le garde-fou disparaît alors
dans un changement qui semble sans rapport. Pour une règle qui croise deux tables, l'outil est
donc un **trigger de contrainte**, jamais une clé composite.

**Ce qui est posé en base, hors ORM.** La première colonne est le nom exact de l'objet, celui
que le test lit.

| Objet | Table | Ce qu'il garantit |
| --- | --- | --- |
| `attachments_enqueue_file_deletion` | `attachments` | trigger : toute suppression, cascade comprise, enfile la clé d'objet dans l'outbox de suppression de fichiers |
| `knowledge_documents_enqueue_file_deletion` | `knowledge_documents` | trigger : même garantie pour les documents de connaissance |
| `subjects_search_vector` | `subjects` | trigger : le vecteur plein texte (titre pondéré A, situation structurée pondérée B, dictionnaire français) est tenu à chaque écriture — le code ne l'écrit jamais |
| `messages_search_vector` | `messages` | trigger : le vecteur plein texte d'un message (objet, nom de l'expéditeur, texte brut borné ; dictionnaire français, chaque texte indexé tel quel **et** sans accents) est tenu à chaque écriture — le code ne l'écrit jamais ; c'est lui que lit la recherche de l'échange |
| `messages_rattachement` | `messages` | trigger : la preuve d'un rattachement (chemin, lien cité ou chose commune) suit le sujet du message — toute écriture qui change ce sujet sans la récrire l'efface, y compris l'effacement du sujet |
| `relvo_questions_scope_target_check` | `relvo_questions` | vérification : une question a exactement une cible, celle de sa portée |
| `knowledge_documents_un_domicile` | `knowledge_documents` | vérification : un dossier, une activité, ou aucun — jamais les deux |
| `knowledge_documents_partout_instruction` | `knowledge_documents` | vérification : sans dossier ni activité, c'est une instruction — une connaissance déposée a toujours un domicile |
| `folders_parent_requis` | `folders` | vérification : un dossier est rangé quelque part — il a un père, ou une activité ; seul « Général » n'a ni l'un ni l'autre |
| `folders_un_niveau` | `folders` | vérification : un dossier d'une activité n'a pas de père, et n'est pas « Général » |
| `folders_un_niveau_dans_l_arbre` | `folders` | trigger : un dossier d'une activité n'a pas de fils — on ne range rien sous lui, et un dossier qui a des fils n'entre pas dans une activité |
| `folders_sujets_suivent_l_activite` | `folders` | trigger : un dossier qui change d'activité emmène ses sujets |
| `subjects_dossier_de_l_activite` | `subjects` | trigger : le dossier d'un sujet appartient à l'activité du sujet — un sujet sans activité ne se range que dans l'ancien arbre |
| `subjects_activite_requise` | `subjects` | trigger de contrainte, vérifié à la fin de la transaction : un sujet a une activité dès que son compte en a une |
| `subjects_taches_suivent_l_activite` | `subjects` | trigger : un sujet qui change d'activité emmène ses tâches |
| `tasks_activite_du_sujet` | `tasks` | trigger : la tâche d'un sujet a l'activité de ce sujet — la base la pose, quoi qu'on écrive |
| `tasks_activite_requise` | `tasks` | trigger de contrainte, vérifié à la fin de la transaction : une tâche a une activité dès que son compte en a une |
| `tasks_releve` | `tasks` | trigger : le relevé quotidien suit chaque tâche — arrivée le jour où elle naît, faite le jour où on la coche ; ouverte, sa disparition la retire ; faite, elle reste comptée |
| `subjects_releve` | `subjects` | trigger : le relevé quotidien suit chaque sujet — ouvert le jour où il s'ouvre, terminé le jour où on le termine ; à la corbeille ou absorbé, il n'est pas arrivé ; terminé, il le reste |
| `channel_configs_provider_check` | `channel_configs` | vérification : le fournisseur derrière un canal est l'agrégateur, le relais Gmail ou le serveur WhatsApp de l'organisation — rien d'autre ne sait lire une boîte ni une messagerie |
| `account_parcours_step_positif` | `account_parcours` | vérification : l'écran où l'on s'est arrêté dans un parcours ne se compte pas en négatif |

### Comment cette liste reste vraie

Elle ne reste pas vraie par la vigilance : **elle est tenue par un test.**

Un test d'intégration confronte ce document au catalogue de la base, **dans les deux sens** :

- toute contrainte **citée** ici existe en base ;
- toute contrainte **posée** en base est citée ici.

Le second sens est le plus utile — c'est celui qu'aucune relecture n'attrape. Sans ce test,
oublier de mettre à jour ce document **ne coûte rien** et se découvre trois semaines plus tard,
quand quelqu'un code contre une contrainte fantôme. Avec lui, ça coûte trente secondes et ça se
découvre avant le commit.

⚠️ **Ne pas aller plus loin.** Un test qui traquerait les décomptes écrits en toutes lettres dans
un texte français produit des faux positifs à chaque phrase. Un décompte se **retire** du
document ; il ne se surveille pas.
