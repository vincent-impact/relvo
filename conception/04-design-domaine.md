# 4. Design du domaine

> **Fait foi sur le COMPORTEMENT** : agrégats, cycles de vie, règles métier, périmètre. Avec
> [`uml.mermaid`](uml.mermaid), qui en est la vue de structure — les deux se corrigent dans le
> même commit.
>
> Le *persisté* fait foi dans [`02-modele-donnees.md`](02-modele-donnees.md), les *invariants*
> dans [`01-principes.md`](01-principes.md). Un désaccord entre ces trois documents est un bug à
> corriger, pas un rang à départager — cf. [`00-sources.md`](00-sources.md).

---

## 1. L'entité centrale

**Le sujet (`Subject`) est l'entité centrale du produit, pas le message.**

Un sujet est un **espace de travail** ouvert sur une situation métier en cours. Elle agrège, en un
seul endroit : les conversations qui l'alimentent, les tâches qui la font avancer, les pièces
jointes qui s'y rapportent, et le journal des décisions qui s'y sont prises.

C'est le seul agrégat du produit qui possède un cycle de vie complet. Tout le reste — messages,
conversations, contacts — existe avant elle, à côté d'elle, et après elle.

### La chaîne

> **Message → Conversation → Subject → Task → Action → LogEvent**

| Maillon | Rôle | Cycle de vie |
|---|---|---|
| `Message` | Révèle une situation | Immuable une fois reçu |
| `Conversation` | **Range** le message à la réception, par une règle déterministe propre au canal | **Durable** : ne se crée pas à la main, ne se termine jamais, ne se supprime pas |
| `Subject` | Donne un **sens métier** à un ensemble de messages | S'**ouvre**, s'utilise, se **termine** ou part à la **corbeille** — jamais « se crée » |
| `Task` | Formalise ce qu'il faut faire | Ouverte → faite, réversible |
| `Action` | Exécute concrètement (en V1 : envoyer un message) | Ouverte → faite / annulée / échouée |
| `LogEvent` | Trace ce qui s'est passé | Immuable, écrit dans la transaction de chaque mutation |

**La granularité sémantique est plus fine que la granularité de transport.** Un sujet est plus
fine qu'une conversation. C'est pourquoi le rattachement se décide, **dans le modèle**, message
par message (`Message.subject_id`) et non conversation par conversation — même quand l'interface
ne l'expose pas.

---

## 2. Le rangement déterministe

Un message entrant ou sortant est **immédiatement rangé dans une conversation**, à la réception,
par une règle propre à son canal. Ce rangement **ne peut pas échouer** : un message a une place
dès la première seconde, sans qu'aucune IA n'ait à comprendre quoi que ce soit.

| Sous-type | Discriminant (clé) | Titre |
|---|---|---|
| E-mail | objet normalisé + **set** de destinataires | l'objet |
| Messagerie directe | l'interlocuteur | le nom du contact |
| Messagerie de groupe | le fil de groupe | le nom du groupe |

Nos propres messages **sortants** rejoignent la conversation de leur set de destinataires — et,
pour l'e-mail, de leur objet. Une conversation contient donc les deux sens de l'échange.

**Il n'existe pas de message orphelin.** Ce qui peut rester à classer, c'est une
**conversation** : celle dont les derniers messages ne sont portés par aucun sujet.

### Ce qu'une conversation n'est jamais

**Elle n'est pas découpée par thème.** Découper un fil par sujet exigerait d'**inférer** à la
réception. On y perdrait deux choses :

- le **déterminisme** — un message n'aurait plus de place garantie ;
- la **stabilité de l'identité** — une erreur d'inférence rangerait durablement un message au
  mauvais endroit, et le corriger reviendrait à déplacer des messages un à un.

La conversation est la couche **transport et identité**. Le sujet est la couche **sémantique**.

---

## 3. Une conversation est un flux, un sujet y prend ses messages

C'est la règle dont tout le reste découle. Quand une décision paraît arbitraire, c'est ici qu'il
faut revenir.

> ## 🔑 L'énoncé central
>
> **Aucune conversation n'est un sujet.** Une conversation porte tout ce qui s'échange avec une
> personne, dans un fil à plusieurs ou dans un groupe : les sujets s'y **entrelacent**.
>
> **Un sujet y prend SES messages, un par un** — ceux que la lecture lui désigne, sur preuve, ou
> ceux que le dirigeant lui attache. Rien n'entre dans un sujet parce que sa conversation y est
> liée.

**Pourquoi.** Rien de ce que le transport donne ne délimite un sujet. Avec une même personne,
deux affaires se mènent de front, par e-mail comme sur la messagerie ; un objet d'e-mail survit
au sujet qu'il annonçait ; un groupe parle de tout. Faire entrer d'office dans un sujet ce qui
arrive dans sa conversation y verse du bruit, et c'est au dirigeant de le retirer. Désigner
coûte une lecture ; ne pas désigner coûte sa confiance.

> **Le nom d'un groupe n'est pas un sujet.** La tentation est d'y voir l'équivalent d'un objet —
> « Chantier Narbonne », « Équipe Marne-la-Vallée ». C'est faux : un nom de groupe désigne un
> **collectif**, pas une **affaire**. Il parlera successivement d'une livraison en retard, d'un
> planning de congés et d'un congélateur en panne.

**Dans un groupe, une mention se lit par un nom.** Le réseau écrit « @ » suivi d'un identifiant
en chiffres ; Relvo écrit « @Dahmani Eya », et « @vous » quand c'est le dirigeant qu'on
interpelle (`02`, MessagingIdentity). La traduction se fait à la lecture, partout où le texte
d'un message s'affiche — le fil, l'aperçu d'une ligne —, jamais dans ce qui est stocké. Un
message sait dès sa réception s'il mentionne le dirigeant, sans modèle ; la liste des
conversations marque d'une arobase le fil où il est interpellé tant qu'il ne l'a pas lu.

**Répondre au dirigeant, c'est le mentionner.** Dans un groupe, un message qui cite un message
du dirigeant pour y répondre s'adresse à lui, même sans « @ » : il vaut mention, et tout ce
qu'une mention déclenche suit. Le fil le dit en tête de la bulle — « En réponse à @vous », et
ce qui est cité. Citer quelqu'un d'autre ne déclenche rien.

**Un groupe se lit à son rythme, selon ce qu'il porte.** Relvo le lit **le matin et à la
mi-journée**, d'un coup, depuis son repère de lecture ; et **à la fin de la salve** quand le
dirigeant y est mentionné, ou quand le groupe porte un sujet en cours ou une tâche ouverte. Un
message de groupe entre **sans sujet**, comme les autres : seuls ceux que Relvo désigne
rejoignent un sujet, et chaque tâche suit son message. Un groupe ignoré n'est ni importé ni lu,
mention ou pas (`05 §1.2`).

### Plusieurs sujets par conversation, plusieurs conversations par sujet

| Sens de lecture | Cardinalité | Énoncé |
|---|---|---|
| **conversation → sujets** | **0, 1 ou n** | elle porte autant de sujets qu'il s'y mène d'affaires, en cours ou passées |
| **sujet → conversations** | **0, 1 ou n** | il tient à autant de conversations qu'il a d'interlocuteurs et de canaux |

- **0 conversation** — un sujet sans échange, purement personnel : une liste de tâches.
- **1** — le cas courant.
- **n** — le sujet s'étend : parti d'un fil de messagerie, le dirigeant écrit **par e-mail** à un
  fournisseur pour la même affaire. C'est au niveau du sujet que se fait la réunification entre
  canaux.

La table de liaison (`SubjectConversation`) tient cet **inventaire** : la fiche d'un sujet liste
ses conversations par elle, la page d'une conversation ses sujets. Elle ne porte aucune borne et
ne fait entrer aucun message.

> ⚠️ **Aucune contrainte d'unicité sur `subject_id` ni sur `conversation_id` dans la table de
> liaison.** La poser interdirait l'extension à un second canal d'un côté, deux affaires avec la
> même personne de l'autre.

---

## 4. Comment un message entre dans un sujet

Par **trois** voies, et elles seules :

| Voie | Qui désigne | Ce qui entre |
|---|---|---|
| **La lecture** (`05 §1.2`) | Relvo, sur preuve, après l'arrivée du message | les messages qu'elle a lus et qu'elle rattache — dans un groupe, ceux qu'elle **désigne** |
| **Attacher** (§7) | le dirigeant | les messages qu'il **choisit** dans le fil |
| **Répondre à une tâche** | le dirigeant | le message qu'il envoie : il porte le sujet de la tâche |

La lecture rattache à un sujet en cours ou terminé, ou **ouvre** un sujet : elle pose alors son
dossier, et l'interlocuteur y gagne sa fiche (invariant n°12). Attacher fait la même chose à la
main : un sujet existant, ou un sujet ouvert pour l'occasion — **à parité**.

> ⚠️ **La logique métier ne teste jamais le canal.** Attacher prend des messages ; qu'ils soient
> des e-mails ou des messages de groupe ne change pas la fonction appelée. Un
> `if (channel === 'email')` dans le domaine est le premier pas vers deux produits.

**Tous les messages ne deviennent pas des sujets.** Une newsletter, un accusé de réception, un
démarchage n'ont pas à en ouvrir un : la lecture peut ne rien ouvrir, et c'est une issue comme
une autre.

**Une ligne de conversation porte un geste de CLASSEMENT**, sur tout canal. Il n'ouvre rien
lui-même : il **transmet l'intention à l'écran de conversation**, seul endroit où le fil est
lisible, qui s'ouvre sur son onglet Sujets. Là, le fil passe en sélection — les derniers messages
sans sujet cochés d'avance —, puis le dirigeant choisit un nouveau sujet ou un sujet existant.

**Pourquoi ce relais plutôt qu'un geste qui tranche depuis la liste.** Le tri se fait au pouce,
en rafale : refuser tout geste d'entrée sur la liste obligeait à ouvrir chaque conversation, à
agir, puis à revenir. Mais décider **sans avoir lu** reste exclu. Le relais réconcilie les deux :
le geste est disponible là où le pouce est, la décision se prend là où le fil est visible.

### Écrire à quelqu'un d'autre à propos d'un sujet

Depuis la fiche d'un sujet **ouvert**, « Ajouter une conversation » lie le sujet à la
conversation d'un autre interlocuteur : par e-mail, ou par le fil de messagerie qui existe déjà
avec un contact. Le geste pose le lien et rien d'autre — aucun message n'entre ; le dirigeant y
écrit, et ce qu'il envoie se lit comme le reste. Un **groupe** ne s'ajoute pas ainsi : on attache
ses messages, choisis, depuis sa page.

---

## 5. Appartenance, statut, « en cours »

**L'appartenance vit sur le message** (`Message.subject_id`), et nulle part ailleurs. Le lien
d'un sujet à une conversation n'a ni début ni fin.

### Appartenance et statut sont deux axes indépendants

C'est l'erreur qu'il ne faut pas refaire, et elle a été commise une fois.

| | Question posée | Ce qui y répond |
|---|---|---|
| **Appartenance** | *quels messages sont dans ce sujet ?* | le `subject_id` de chaque message — jamais le statut |
| **Statut** | *où en est ce sujet ?* | `Subject.status` |

Les confondre produit des effets absurdes : terminer un sujet amputerait silencieusement son
périmètre, et un sujet ne pourrait plus être remis en cours sans réécrire son appartenance.
Terminer un sujet ou le mettre à la corbeille ne lui retire donc **aucun message** et ne touche
à **aucun lien**.

`Subject.closed_at` est **une simple date de clôture**, pas une borne d'appartenance.

### Un sujet est « en cours » sur une conversation tant qu'il l'est lui-même

C'est le **statut** du sujet qui le dit, pas le lien. Les sujets en cours d'une conversation
sont ce que sa ligne montre en badges, ce que le sélecteur de la liste croise, ce qui fait lire
un groupe à la fin de la salve (§3), et ce que la confirmation nomme avant d'ignorer (§7). Un
sujet terminé ou à la corbeille reste dans l'inventaire de la conversation ; il n'y est plus en
cours.

### Le modèle porte des RÉFÉRENCES, jamais des copies

Un `Message` porte son `conversation_id` **et** son `subject_id`. Lu depuis la conversation ou
depuis le sujet, **c'est la même ligne**.

⚠️ Ne jamais « optimiser » en dupliquant les messages dans le sujet.

---

## 6. À la réception : rien n'entre d'office

Un message entre **sans sujet**, sur tout canal, quel que soit l'état des sujets auxquels sa
conversation tient. C'est la lecture qui dit ensuite où il va, et l'état du sujet qu'elle
retient décide de la suite :

| Le sujet que la lecture retient est… | Ce qui se passe |
|---|---|
| en cours | le message le rejoint |
| terminé | le message le rejoint ; le sujet **se remet en cours** si une tâche y naît |
| à la corbeille | jamais : la lecture ne cherche pas dans la corbeille |

**Pourquoi un sujet terminé se remet en cours.** De l'activité sur un sujet signifie qu'il est
**vivant**. Un fournisseur relance sur un sujet terminé il y a trois jours : soit son message y fait naître
une tâche et le sujet remonte, soit il s'y range **en silence** — et l'utilisateur rate
exactement le message qu'il ne fallait pas rater. Le statut dit ce que l'utilisateur *croyait*
en le posant ; le message entrant dit ce qui *est*. Quand les deux se contredisent, c'est le
message qui a raison.

**Pourquoi un sujet à la corbeille n'en sort pas seul.** L'y mettre, c'est l'écarter : le
dirigeant a dit qu'il ne voulait pas de ce sujet. Ce qui arrive ensuite se lit sans lui.

**Faire taire une source, c'est ignorer la conversation** (§7) — et rien d'autre. Le statut d'un
sujet ne fait taire personne.

### L'activité de ce qui naît d'un message

Un message qui rejoint un sujet prend l'activité de ce sujet : rien n'est à décider. Ce qui
**naît** d'une lecture — un sujet qui s'ouvre, une tâche sans sujet — naît dans une activité, et
c'est **la boîte du message** qui la dit d'abord :

| La boîte du message… | Où naît ce qui naît |
|---|---|
| sert **une** activité | dans celle-là, quoi que dise le message |
| est **partagée**, ou n'en sert **aucune** — on range alors parmi toutes celles du compte | dans celle que les preuves désignent |

**Les preuves, dans l'ordre.** Le **contenu** : l'activité que Relvo nomme en lisant les
messages. Le **contact** : celui qui écrit relève d'une activité de la boîte — et d'une seule,
sans quoi il ne prouve rien. Les **sujets précédents** de la conversation : le plus récent
décide. Le contact et les sujets précédents sont donnés à Relvo comme des faits, pour
départager un contenu qui ne suffit pas ; ils tranchent seuls quand il ne nomme rien. **Sans
aucune preuve, la première activité de la boîte**, dans l'ordre du dirigeant.

**Pourquoi la boîte passe avant le contenu.** Le dirigeant a dit ce que sert chaque boîte : une
boîte qui sert une activité n'a rien à faire deviner, et Relvo n'y est pas interrogé. **Pourquoi
rien ne naît sans activité.** Un sujet rangé dans la mauvaise activité se voit et se corrige
d'un geste ; un sujet sans domicile n'apparaît nulle part.

**Ce que sert une boîte se dit depuis l'activité.** Une boîte e-mail se relie depuis la fiche
d'une activité, et **sert celle-là** : c'est le geste qui le dit, personne n'a à le répéter.
Une boîte qui ne sert aucune activité n'est pas cachée pour autant : chaque fiche la montre,
et dit qu'il reste à la brancher. **WhatsApp est unique** : un seul par compte, et un interrupteur par
activité — débranché d'une activité, il n'y range plus rien ; relié depuis la fiche d'une
activité, il la sert. **Changer ce que sert une boîte ne déplace rien** : ses
activités se donnent en entier, d'un geste, et seule la réception à venir les suit — ce qui est
déjà rangé reste où il est, parce qu'un sujet rangé a été vu là où il est. **Retirer une boîte
efface** ses messages et ses pièces, et ne se défait pas : c'est le seul geste de construction
qui efface, et il se confirme. **Une activité sans messagerie n'est pas bloquée** : rien n'y
arrive seul, et elle le dit (« À relier ») ; on y range à la main, on y écrit ses dossiers et
ses instructions.

**La première activité adopte.** Un compte peut relier une boîte et noter des tâches avant
d'avoir créé une activité : ce qu'il reçoit et note alors n'en porte pas. **La première
activité qu'il crée prend tout** — ses sujets, en cours comme terminés, leurs tâches, et ses
tâches sans sujet —, d'un seul geste avec sa création, quel que soit le chemin : le parcours,
ou Relvo à qui on le demande. Sans cela ils n'en auraient jamais : rien ne naît sans activité,
mais rien ne rattrapait ce qui était né avant elle. Les activités suivantes n'adoptent rien ;
le dirigeant déplace ce qui relève d'une autre, d'un geste, depuis la fiche du sujet. Le
journal de l'activité dit ce qu'elle a pris (`adopterCeQuiEstSansActivite`,
`domain/activities.ts` — le filet du passage d'un compte aux activités lit la même règle).

**Le contact apprend du rangement.** Sur une boîte qui ne dit pas l'activité à elle seule, le
contact dont Relvo range le message dans un sujet prend l'activité de ce sujet — sur preuve
seulement : un rangement par défaut n'apprend rien. C'est ce qui fait de lui un indice à la
lecture suivante. Le dirigeant corrige, et sa version l'emporte (`02-modele-donnees.md`).

Le dossier se cherche **dans** l'activité retenue : un nom qui ne désigne aucun de ses dossiers
laisse le sujet sans dossier. La règle vit dans le domaine (`domain/rangement-activite.ts`) ; le
journal de la lecture garde l'activité, la preuve qui a tranché et les faits qu'elle avait en
main. Un compte sans activité n'est pas concerné : l'arbre de ses dossiers range.

---

## 7. Terminer, jeter, délier, ignorer — des gestes distincts

| Geste | Ce qui change | Ce qui ne change pas |
|---|---|---|
| **Terminer le sujet** | son statut ; il n'est plus en cours sur ses conversations | ses messages, ses liens |
| **Mettre le sujet à la corbeille** | son statut ; il ne reçoit plus rien et s'efface à trente jours (§9) | ses messages, ses liens, d'ici là |
| **Délier une conversation** | ses messages sortent du sujet, pièces et tâches avec eux ; le lien est supprimé | la conversation |
| **Ignorer la conversation** | ses messages ne sont plus importés : elle n'alimente plus **aucun** sujet | ce que les sujets portent déjà |

**Délier et attacher déplacent des messages** (`domain/affectation.ts`) : ce sont les deux
gestes par lesquels le dirigeant corrige un **rangement erroné**, sur tout canal. L'appartenance
vit sur le message ; pièces et tâches suivent le leur.

- **Délier** sort d'un sujet les messages d'une conversation. Ce qui sort n'ouvre un sujet que
  s'il est vivant — l'actualité de la conversation portait le sujet quitté, ou une tâche est
  encore ouverte : le sujet naît alors dans le dossier de l'ancien, et la lecture le corrigera.
  Sinon les messages restent sans sujet. **Une conversation déliée d'un sujet n'y revient plus
  d'elle-même** : seul le dirigeant l'y ramène. Le geste se défait.
- **Attacher** fait entrer des messages **choisis** dans un sujet, existant ou ouvert pour
  l'occasion ; un message qui portait un autre sujet le quitte. Un sujet à la corbeille ne
  reçoit rien ; un sujet terminé se remet en cours si une tâche ouverte y entre.

Chaque geste est journalisé sur le sujet, avec le nombre de messages et de tâches déplacés.

**Deux sujets proches se fusionnent, sur un geste du dirigeant** (`domain/fusion.ts`). Quand la
lecture trouve un lien faible entre un message et un sujet ouvert, elle ne rattache pas : elle
ouvre un sujet et le marque « proche de » l'autre. La fiche le dit en une ligne, avec deux
gestes : « ce n'est pas lié », qui retire la marque, et « fusionner ». Fusionner fait passer les
messages, les tâches et les pièces du plus récent dans le plus ancien, qui garde son titre et son
dossier ; le récent disparaît, et le journal garde de quoi le faire renaître — le geste se
défait. Deux sujets que rien ne rapprochait se fusionnent de la même façon. Un sujet à la corbeille
ne se fusionne pas ; un sujet terminé qui en absorbe un en cours s'y remet. **Relvo ne fusionne jamais
seul.**

**On affecte depuis la conversation** : l'onglet Sujets de sa page liste les sujets que ses
messages portent, ce qui n'a pas de sujet, et porte les deux gestes — délier, attacher. La fiche
d'un sujet n'attache rien : elle ajoute une conversation où écrire (§4), et **retire** une
conversation du sujet — le geste « délier », pris par l'autre bout : ses messages en sortent,
rien n'est effacé, et il s'annule de la même façon. Un sujet fini ne se défait pas.

**Le fil se lit dans l'ordre du temps.** Les étiquettes de sujet le découpent ; une tâche se
lit sous le message qui l'a créée, avec sa date en un mot. Dans la conversation d'une personne,
l'objet coiffe chaque e-mail, et seuls le dernier et les non lus s'ouvrent dépliés. Quand Relvo
suggère une réponse, elle se déplie sous la tâche : la décision à prendre, puis « Rédiger la
réponse » — le brouillon ne s'écrit qu'à la demande, à partir de la fiche du sujet, ou de
l'actualité et des derniers messages de la conversation quand la tâche n'a pas de sujet.

**Répondre par e-mail, c'est dire dans quel objet.** Avec une personne, plusieurs objets
s'enchaînent dans la conversation : la réponse part dans l'un des objets en cours — ceux qui ont
reçu un e-mail récemment, le dernier reçu choisi d'avance — ou ouvre un nouvel objet, qui reste
dans la même conversation. Dans un fil à plusieurs, l'objet est celui du fil : on choisit
seulement de répondre à tous ou à celui qui vient d'écrire, et la réponse reste dans le fil.
« Celui qui vient d'écrire » se lit du dernier e-mail reçu, et de lui seul : le nom que cet
e-mail porte, son adresse écrite dessous — jamais le nom d'une fiche contact, qu'une adresse
partagée ferait mentir. Quand l'e-mail demande qu'on lui réponde ailleurs — une liste de
diffusion, un formulaire de contact —, c'est à cette adresse que la réponse part.

**On répond d'une conversation, qu'un sujet la porte ou non.** Un envoi parti sans sujet reste
sans sujet ; la lecture le range comme tout message. Une conversation
ignorée ne reçoit ni n'envoie.

**Ignorer, c'est ne plus importer.** Tant qu'une conversation est ignorée, rien de ce qui y
arrive n'entre dans Relvo ; elle en tient seulement le compte. Deux gestes la rendent au travail,
et eux seuls : la **réactiver**, ou l'**ajouter à un sujet** (§4) — un sujet ne peut pas tenir à
une conversation dont plus rien n'est importé. Le même geste **relit le trou** chez le fournisseur du canal :
le texte de ce qui s'est dit pendant l'ignorance revient dans le fil, et le geste répond par ce
qu'il a retrouvé. Ce qui ne revient pas — une photo, un vocal, un message supprimé à la
source — est dit, jamais passé sous silence. Tant que la relecture n'a pas abouti, le trou
reste écrit sur la conversation, et son fil propose de recommencer.

**Ce qu'une conversation ignorée avait déjà reçu peut être allégé.** Ses pièces et la mise en
forme de ses e-mails se retirent, par un geste d'exploitation, simulé avant d'être fait et
journalisé conversation par conversation. Trois choses restent toujours : le **texte** de chaque
message, ce qu'un **sujet** porte — un message qu'il couvre, une pièce qui y est rangée —, et la
mise en forme d'un message qui n'a pas de texte. Ce retrait ne se défait pas dans Relvo : les
originaux sont dans la boîte ou sur le téléphone, et réactiver la conversation ne les ramène
pas.

**Ignorer est une PAUSE, pas une FIN.** L'ignorance est réversible : la réactiver fait
**reprendre** l'import, et les sujets qui tenaient à la conversation y tiennent toujours.

**Ignorer se fait avec une raison.** Le geste propose une raison en un appui, et c'est elle qui
rend l'ignorance exploitable : un expéditeur ignoré plusieurs fois pour publicité n'est plus
soumis au tri. Sans raison, une conversation ignorée est un fait ; avec, c'est une leçon.

⚠️ **Ignorer une conversation où des sujets sont en cours exige une confirmation qui les NOMME.**
Jamais « une ou plusieurs sujets » : le nom. On ne demande pas à quelqu'un de confirmer un risque
sans lui dire lequel — une confirmation sans information se clique sans être lue.

---

## 8. Où se range un e-mail : la personne, ou le fil

Un e-mail se range par ce qu'il **est**, d'après un test exact, jamais d'après ce qu'il semble
dire (`02`, « Les clés ») :

| | **Avec une personne** | **À plusieurs** |
|---|---|---|
| Où va le message | dans la conversation de **cette personne**, quel que soit l'objet | dans **le fil** |
| Une réponse à un seul des participants | — | **reste dans le fil** : le fil décide |
| Une adresse jamais vue | ouvre **sa** conversation | rejoint le fil si le fournisseur l'y donne, sinon ouvre la sienne |

**Une conversation est arrivée par chaque boîte où un de ses messages est passé.** Avec une
personne, elle traverse les boîtes du compte : elle **porte** celle de son dernier message —
c'est elle que sa ligne nomme —, et elle **répond** à toutes quand on filtre par boîte. La
messagerie se filtre d'un bloc, sans distinguer les numéros.

**Une conversation se cherche par ce qu'elle touche** : le contact à qui l'on parle — le sien,
ou l'un des participants d'un fil —, un sujet en cours qu'elle nourrit, le dossier de ce sujet.
Ce qu'on tape se compare sans casse ni accent, et ce que la recherche reconnaît se choisit :
le choix est exact, là où le texte ne fait que rapprocher. Un sujet terminé ou à la corbeille
ne se propose pas.

**Le rangement ne donne pas de sujet.** Un message entre sans sujet ; c'est la lecture qui dit,
sur preuve, où il va (`05`) — par e-mail, avec une personne sur la messagerie, dans un groupe.

**Pourquoi rien ne se devine à la réception.** Rapprocher « même objet, adresse **inconnue** »
exigerait d'inférer avant d'avoir lu. On y perdrait le déterminisme (une clé qui se devine peut
se tromper) et la stabilité de l'identité (une fusion à tort ne se défait qu'en déplaçant des
messages un à un).

---

## 9. Le cycle de vie d'un sujet

Le vocabulaire est délibéré : on ne « crée » pas un sujet — on l'**ouvre** ; puis on le
**termine**, ou on le met à la **corbeille**.

### Trois états exclusifs

| État | Dans le code | Sens | Reçoit des messages ? | Récupérable ? |
|---|---|---|---|---|
| **en cours** | `open` | le travail se fait | oui | — |
| **terminé** | `validated` | le travail est **fait** | oui, et il se remet en cours si une tâche y naît (§6) | oui, toujours |
| **à la corbeille** | `closed` | le sujet est **écarté** — jamais traité, abandonné | non | oui, trente jours |

« En cours » est l'état par défaut et il ne se dit pas : un état porté par la quasi-totalité des
sujets n'informe pas. La page Sujets range les trois dans trois listes, une case chacune.

**Un sujet ouvert à la main ne demande que son intitulé.** Le reste se propose, sans rien
imposer : **son activité** — celle qu'on regarde, à défaut la première du compte —, puis au
choix un dossier **de cette activité**, un interlocuteur, l'urgence. L'activité et le dossier ne
se choisissent jamais l'un sans l'autre : changer d'activité retire le dossier, parce qu'un
dossier ne suit pas son sujet ailleurs. Un sujet que le dirigeant ouvre lui-même n'est pas
« nouveau » : on ne l'avertit pas de son propre geste, et sa fiche s'ouvre aussitôt.

**La distinction entre terminé et corbeille compte.** Terminé dit « c'est fait » ; la corbeille
dit « on ne l'a pas fait, et on ne le fera pas ». Les confondre reviendrait à ne plus pouvoir
répondre à « qu'est-ce que j'ai réellement traité ce mois-ci ? ».

### La corbeille est une suppression douce, et elle dit son délai

**Mettre à la corbeille pose un statut, ce n'est pas une destruction sur le moment.** Le sujet
sort de la vue, ne reçoit plus rien, et se **remet en cours** pendant trente jours. Le mot dit
ce qui arrive : une corbeille se vide.

**Un sujet est le SEUL endroit où vivent les tâches et le journal des décisions.** Un message
supprimé par erreur existe encore dans la boîte ; une **tâche** supprimée par erreur n'existe
**nulle part ailleurs**. Le coût d'une fausse manœuvre n'est pas symétrique — d'où le délai, et
d'où la confirmation quand des tâches restent à faire.

⚠️ **Remettre en cours ne rattrape rien.** Ce qui est arrivé dans ses conversations pendant
qu'il était à la corbeille a été lu sans lui. Remettre dit « je reprends ce sujet », pas
« rattrape tout ce que j'ai manqué » : le dirigeant y attache ce qu'il veut y voir.

⚠️ **Un sujet à la corbeille s'efface au bout de trente jours — et il le dit.** Le garder pour
toujours ferait de Relvo l'archive de ce qu'on a écarté. Mais une destruction différée derrière
un geste annoncé comme réversible serait le pire des deux mondes : le geste dit donc l'échéance
au moment où il est fait, la corbeille la rappelle en tête de sa liste, la ligne du sujet dit
ce qu'il lui reste, et sa fiche porte sa date d'effacement — la date que le nettoyage
appliquera, jamais un calcul de l'écran. Ces phrases descendent toutes de la borne du
nettoyage, et un test tient leur accord ; si le nettoyage ne passait plus, l'écran ne
promettrait plus rien. Le remettre
en cours d'ici là annule le compte à rebours. Un sujet **terminé** ne s'efface jamais (§11).

Quand un sujet part à la corbeille en portant encore une conversation active, Relvo propose
d'**ignorer aussi la conversation** — c'est le geste qui empêche un fil bavard de reproposer
indéfiniment de nouveaux sujets, et le seul qui fasse taire une source. L'ignorance vit sur la
**conversation** : ce n'est pas un sujet qu'on veut faire taire, c'est une **source**.

### Où vivent ces transitions

**Toutes dans le balayage d'une ligne de sujet sur la page Sujets, aucune dans la fiche.** Un
sujet en cours se **termine** d'un balayage vers la droite et part à la **corbeille** d'un
balayage vers la gauche. Le geste part aussitôt, et **le bandeau l'annule** : il dit ce qui
vient d'être fait, sur quel sujet. **Une confirmation ne s'ouvre que si le geste coûte** —
quand des tâches restent à faire dans le sujet : elle dit **combien**, parce qu'une
confirmation sans information se clique sans être lue. Un sujet terminé ou à la corbeille se
**remet en cours** au balayage droite, et se **supprime** au balayage gauche — cette dernière
étant la seule destruction définitive, et la seule à toujours demander une confirmation.

**La fiche d'un sujet fini fait exception, d'un seul geste** : elle dit en tête qu'il est
terminé, ou à la corbeille et pour combien de jours encore, et permet de le **remettre en
cours** — on vient de le lire, on ne retourne pas à la liste pour le reprendre. Le bandeau
annule : le sujet retourne d'où il vient.

**Pourquoi la fiche n'en porte aucune.** Des boutons de statut y doublaient les balayages : deux
chemins pour un même geste, dont un affiché en grand sous le contenu. Le résultat n'était pas
« deux fois plus accessible » mais **ambigu** — l'utilisateur y lisait deux mécanismes distincts
et n'osait plus ni l'un ni l'autre.

⚠️ **Un geste retiré d'une surface doit exister sur l'autre AVANT de disparaître.** Retirer
d'une surface l'unique chemin par lequel un sujet terminé se remet en cours, avant que l'autre
ne le porte, l'enfermerait pour de bon.

### Un sujet n'a qu'un texte

Relvo en rédige un à la lecture et le récrit quand le sujet change ; l'utilisateur peut écrire
le sien, qui **remplace** celui de Relvo sur ce sujet — à l'écran et dans ce que Relvo en
relit. Une lecture qui repasse ne l'écrase pas : elle tient le sien dessous, et il revient
quand l'utilisateur vide son texte. Le texte de Relvo ne s'écrit qu'à un endroit, pour ne
jamais se lire deux fois (`02`, « Un sujet n'a qu'un texte à montrer » ; `texteDuSujet`).

### Les marqueurs : cumulables, indépendants du statut

Ce ne sont pas des étapes de vie mais des **états instantanés**, qui coexistent. Aucun n'est
stocké comme statut ; tous sont **dérivés** :

| Marqueur | Dérivé de |
|---|---|
| **Nouveau** | `last_opened_at == null` sur un sujet ouvert **et frais** (la date est posée dès la création quand c'est le dirigeant qui crée : il n'est jamais nouveau pour lui) — ouvrir la fiche l'éteint ; passé le délai de fraîcheur, un sujet que personne n'a ouvert n'est plus une nouvelle, c'est un sujet ouvert |
| **A bougé** | le sujet est nouveau, **ou** une de ses tâches a été ajoutée, modifiée ou retirée **par un autre que le dirigeant** depuis qu'il a ouvert la fiche — lu dans le journal, qui porte l'acteur. Ouvrir la fiche l'éteint |
| **Urgent** | `priority = urgent` |
| **À faire** | il reste au moins une tâche ouverte |
| **En attente** | `waiting_for_reply` — posé après un envoi quand il ne reste aucune tâche ouverte, levé par tout message entrant **ou quand l'utilisateur coche la dernière tâche ouverte** (§10). **Mécanique, sans IA** ; Relvo ne le pose lui-même qu'en relecture, quand un sujet attend un tiers sans qu'aucun envoi ne l'ait dit |

Un sujet **ouverte** peut afficher en même temps Urgent et « À faire » — impossible à représenter
dans un énuméré exclusif. C'est la preuve que les deux axes devaient être séparés.

**Un message reçu ne fait pas bouger un sujet.** S'il change ce qu'il y a à faire, la lecture
touche aux tâches, et ce sont elles qui allument ; s'il ne change rien, il n'y a rien à revoir.
Une tâche que le dirigeant ajoute ou coche lui-même n'allume rien non plus : on ne l'avertit pas
de son propre geste.

**Le non-lu appartient à la conversation, pas à le sujet.** C'est là que les messages arrivent, et
c'est l'ouverture de la **conversation** — non celle du sujet — qui marque un message comme lu.

---

## 10. Les autres cycles de vie

### Task

Une tâche est rattachée **à le sujet, pas à un utilisateur** : elle matérialise une action
nécessaire, indépendamment de qui l'exécutera. En V1, un compte = un humain.

Une tâche peut n'avoir **aucun sujet** : créée à la volée, ou détachée. La suppression d'un sujet
supprime en cascade les tâches qui lui sont rattachées.

**Une tâche née d'un message porte sa conversation.** C'est celle de son message, et elle ne se
choisit pas : le domaine la déduit à la création. Elle la garde quand le message s'efface, et
suit ses messages quand ils changent de conversation. Une tâche créée à la main, sans message,
n'en porte pas. Une conversation **nomme la tâche qui l'attend** : parmi ses tâches ouvertes, la
plus tôt datée, sinon la plus ancienne.

**Taxonomie dérivée de la date**, sans champ dédié : **rendez-vous** (date + heure), **tâche
datée** (date sans heure), **flottante** (sans date). Le marqueur **En retard** est dérivé —
tâche ouverte à échéance passée, à la granularité du jour ; une flottante n'est jamais en retard.

**Une tâche sans date a sa place.** L'accueil lit les tâches par trois listes —
aujourd'hui, à faire, en retard. « À faire » liste toutes les tâches ouvertes sans date, les plus
récentes d'abord ; poser une date en fait sortir la tâche. « En retard » liste toutes celles
dont la date est passée, de la plus récente à la plus ancienne. Aucune des deux ne s'arrête à
une coupe : la case de l'accueil compte sa liste. Glisser une tâche sur un jour change sa date,
et elle seule : son heure, son sujet et son état restent ; depuis « À faire », c'est lui donner
une date. Un rendez-vous du jour se lit dans
« aujourd'hui », à son heure.

**Une tâche sans sujet se situe par la personne de sa conversation** : là où une tâche nomme son
sujet, elle nomme son contact — sa fiche, sinon le nom de la conversation. Rien ne la signale
comme incomplète. L'accueil la compte et la montre comme les autres, et ce qui attend une
réponse sans sujet attend dans sa conversation.

**Sa feuille ne modifie que le titre, la date et l'heure**, et chaque changement s'enregistre
aussitôt. Le reste se lit : où elle se range — l'activité, le dossier, le sujet —, ce que Relvo
en dit, par qui et par où elle est arrivée. Une tâche née d'un message ne change pas de sujet
dans sa feuille — c'est l'affectation de ses messages qui la déplace (§7) ; une tâche posée à la
main garde ce choix. **Une heure ne tient pas sans son jour** : retirer la date retire l'heure,
et poser une heure sur une tâche sans date la pose aujourd'hui. Une tâche sans date est « à
faire ». **Sa provenance est la conversation de son message d'origine**, sinon la sienne : la
personne de cette conversation — le nom du fil quand ils sont plusieurs — et sa boîte ; la
conversation où l'on répond n'en dit rien, et une tâche posée à la main n'en a pas.

**Une tâche posée à la main choisit son activité, et on la lui propose** : la dernière que le
dirigeant a utilisée pour une tâche posée à la main est pré-choisie — à défaut, la première du
compte ; s'il choisit un sujet, la tâche prend l'activité du sujet et ne la choisit plus ; un
compte à une seule activité n'a rien à choisir, on ne lui demande rien (`activitesPourUneTache`,
`lib/tache-nouvelle.ts`).

**Une tâche porte une seule action, dérivée de son état** (`domain/tache-action.ts`) : **ouvrir
le message** quand elle est née d'un message et que rien d'autre n'est attendu ; **décider**
quand un choix est demandé au dirigeant ; **répondre** quand une réponse est attendue — et c'est
ce que devient « décider » une fois le choix fait. Le choix se prend dans la conversation, jamais
dans la tâche. Une tâche ajoutée à la main n'a aucune action, une tâche faite non plus. La règle
est pure : l'écran, le brief et l'échange la lisent au même endroit.

**Ce qui attend le dirigeant se compte par cette action, une fois par tâche.** La notification
du matin et l'échange annoncent autant de réponses attendues et de décisions à prendre que les
listes montrent de liens « Répondre › » et « Décider › » ; leurs compteurs de tâches sont ceux
des trois cases de l'accueil. Un seul calcul les sert (`compterLesTaches`) : une tâche posée à
la main n'y attend rien, quel que soit son type, et une tâche sans sujet y compte comme les
autres.

La **source** (`Relvo` ou `Moi`) est un attribut historique permanent : elle reste lisible pour
toute la vie de la tâche.

**Une tâche de réponse se coche seule, sans IA.** Quand un message sortant part vers un contact
du sujet alors qu'une tâche de réponse y est ouverte, elle est terminée par correspondance. Un
jugement du modèle n'y apporterait rien et coûterait un appel par message envoyé.

**La dernière tâche cochée à la main règle le sujet, sans IA.** Quand l'utilisateur coche la
dernière tâche ouverte d'un sujet ouvert, plus rien ne reste à faire : ce qu'on attendait d'un
tiers est arrivé — c'est le plus souvent cette tâche même, une livraison, une intervention. Le
marqueur « En attente » se lève et Relvo propose la clôture, le journal le dit. Rouvrir une tâche
retire la suggestion. Relvo, lui, ne déclenche pas cette mécanique quand il coche : sa lecture
décide de la clôture avec toute la situation sous les yeux (`05 §5.5`). La limite est assumée :
si la tâche cochée n'avait rien à voir avec l'attente, la suggestion est de trop, et « pas
encore » la retire d'un tap.

**La relance se dérive de la situation, sans IA.** Quand la situation structurée d'un sujet dit
qu'on attend un tiers et que l'échéance passe sans message entrant, une tâche « Relancer » naît,
portée par Relvo, datée du jour. Une seule par échéance : si l'utilisateur la supprime, elle n'est
pas recréée pour la même attente. C'est le premier bénéfice concret d'une situation structurée.

**Une tâche proposée par Relvo ne s'efface jamais sans trace.** Sa suppression est un vrai
effacement, mais le journal conserve la tâche telle qu'elle avait été proposée, avec le geste :
c'est la matière première de l'apprentissage (cf. `05 §9`).

**Annuler la suppression d'une tâche lui rend son état exact.** Elle revient avec le même
identifiant, son sujet, son message et sa conversation, son état — une tâche cochée revient
cochée —, ses dates, sa source, sa raison et sa provenance, et retrouve ce que l'effacement
avait détaché d'elle : son brouillon de réponse, ses entrées de journal. L'instantané est relu
du journal, jamais d'un écran. Deux limites, assumées : un message effacé entre-temps ne se
réinvente pas, la tâche revient sans lui ; et un sujet effacé a emporté ses tâches, supprimées
comprises — rien ne revient.

### Contact

Un contact naît **complet** quand l'utilisateur le crée, **automatique** quand Relvo le déduit.
⚠️ **Relvo ne crée jamais un contact « dans le vide »** : uniquement à la création d'un sujet. Un
expéditeur inconnu reste une chaîne brute jusqu'à ce qu'un sujet existe.

Un contact porte une adresse et un téléphone **primaires**, plus des **secondaires**.
L'auto-rattachement des messages entrants consulte **les deux**. **Un numéro s'y reconnaît
quelle que soit son écriture** — à la réception, à l'affichage d'un fil, dans la recherche de
l'échange, à l'ouverture d'un fil depuis un sujet. Et Relvo n'ouvre jamais une seconde fiche pour
une personne dont une fiche porte déjà l'adresse ou le numéro : il reprend celle-là, la fiche
vérifiée d'abord.

Relvo écrit sur la fiche un **rôle** et une **note** d'une ligne ; l'utilisateur corrige, et la
correction l'emporte. Un contact automatique reste « à compléter » tant que l'utilisateur ne l'a
pas vérifié. **Compléter n'est jamais remplacer** : Relvo pose un nom là où la fiche n'en a pas,
ou le prolonge ; il ne change pas le nom d'une personne pour celui d'une autre, et n'écrit une
entreprise que si elle manque.

### Folder

Un `Folder` est un **dossier de la mémoire de Relvo** : il regroupe les sujets d'un périmètre
**et** les connaissances qui servent à les traiter.

Le folder **« Général »** est auto-créé, **purement documentaire**, et **non supprimable** : il
ne contient jamais de sujet. Il accueille les connaissances transversales, chargées dans le
contexte de tous les sujets. Un sujet que Relvo ne sait pas ranger reste **sans dossier** — il
n'atterrit **pas** dans Général.

**Les dossiers s'emboîtent**, comme sur un ordinateur : « Général » est la racine,
tout autre dossier a un père, un sujet se range à n'importe quelle profondeur. **Une
instruction ou un document donnés à un père s'appliquent à tous ses fils et à leurs
sujets** — ce n'est pas une option, c'est ce qu'un dossier veut dire ; la chaîne se lit du
plus général au plus précis, et le plus précis précise les autres sans les effacer. Un dossier
se **déplace** avec tout ce qu'il contient ; jamais la racine, jamais dans lui-même ni dans un
de ses fils, jamais au-delà de la profondeur bornée. Un dossier se **supprime en remontant**
ce qu'il contenait chez son père — ses dossiers, ses instructions, ses documents, ses sujets,
ses messages classés, les contacts et canaux qui le citaient — ; rien n'est perdu. Quand le
père est « Général », les sujets et les contacts redeviennent **sans dossier** plutôt que d'y
entrer. Les questions de Relvo sur ce dossier tombent avec lui.

**Un dossier n'est jamais créé par Relvo.** Quand aucun dossier ne convient, Relvo pose sur
le sujet un **dossier proposé** ; quand il range, il parle en **chemins** (« Clients › Franchises »),
le plus précis qui convient. Dès que plusieurs sujets portent la même proposition, l'interface
suggère de créer le dossier et d'y ranger ces sujets — un geste, réversible. Une activité se
crée par ailleurs avec les dossiers types de son métier, que le dirigeant retouche avant de la
créer. Les dossiers **émergent du courrier** ; ils ne s'inventent pas devant un formulaire vide.
Dans l'échange, Relvo liste, crée, déplace un dossier et range un sujet **à la demande du
dirigeant**, par les fonctions de l'interface.

**L'arbre des dossiers n'a plus d'écran.** Tant qu'un compte n'est pas passé aux activités, ses
dossiers emboîtés restent ce qu'ils sont — Relvo y range ce qu'il lit, les lignes d'un sujet
disent son chemin, l'échange les liste, en crée et en déplace à la demande — ; mais rien, à
l'écran, ne les ouvre, ne les modifie ni n'y range un sujet. C'est son passage qui les range
(« Le passage d'un compte aux activités »).

**Un sujet se range depuis sa fiche.** La pastille de tête dit où il est et ouvre la feuille
« Ranger dans… » : les dossiers de **son** activité, « Sans dossier », et le chemin vers une
autre activité. Un toucher range ; un bandeau annule. **Un dossier se construit dans
Activités** : il s'y crée, s'y modifie — son nom, son icône —, change d'activité avec ses
sujets, et se supprime sans rien effacer : ses sujets restent dans l'activité, sans dossier.

**La page Sujets est une liste, et une seule.** On y travaille, on n'y construit rien : les
dossiers n'y forment pas un arbre, et rien ne s'y range en le déposant. Une activité choisie
restreint la liste et ses trois compteurs à ses sujets ; ce qu'on regarde — l'activité, l'état,
les filtres posés — tient dans l'adresse, pour qu'on y revienne en quittant une fiche, et pour
qu'un autre écran puisse y mener tout filtré. **On y cherche un contact, un sujet ou un
dossier, et on y filtre par contact, par dossier, par état.** Un dossier appartient à une
activité : **le filtre Dossier n'existe que lorsqu'une activité est regardée** — ou qu'il n'y
en a qu'une —, et changer d'activité le retire ; la recherche, elle, trouve un dossier depuis
n'importe où, et le choisir pose son activité avec lui. Les contacts qu'on propose sont ceux
que les sujets regardés nomment. **Les trois compteurs ne suivent que l'activité** : ce que
les filtres et la recherche laissent se lit au-dessus de la liste. Un sujet se range
depuis sa fiche ; un dossier se construit dans Activités. **Un sujet que le dirigeant crée
lui-même, il l'a vu** : il n'est ni nouveau, ni allumé.

**Les instructions qui valent partout se donnent à Relvo, chez lui.** Elles n'ont ni dossier
ni activité, et tout sujet les hérite ; elles se lisent et s'écrivent depuis l'échange, à côté
de l'historique — une phrase par instruction, qu'on modifie, qu'on désactive sans l'effacer,
qu'on supprime. Tant qu'un compte a l'arbre de ses dossiers, celles de « Général » s'y lisent
avec elles. « Général » ne se montre pas dans l'arbre : il ne range aucun sujet.

### Le passage d'un compte aux activités

Un compte construit dans l'arbre des dossiers passe au modèle « Activité › Dossier » par un
**rangement** : une règle le propose, le dirigeant l'ajuste, et rien ne s'y devine.

**Ce que la règle propose.** Un dossier **principal** — sous « Général » — devient une
**activité**, à la couleur de la palette la plus proche de la sienne, la plus proche encore
libre quand deux dossiers avaient la même. Ses sous-dossiers deviennent les **dossiers** de
l'activité ; ce qui est plus profond **remonte** dans son dossier de second niveau. Les
instructions et les connaissances d'un dossier, à tout niveau, rejoignent **l'activité**. Une
boîte sert les activités de ses sujets rangés — à deux, elle est **partagée**, sans seuil ; à
défaut, celles des dossiers que le dirigeant lui avait donnés. Un contact prend l'activité de
son dossier habituel, sinon celle des boîtes où il a écrit, quand elles la disent seules,
sinon celles des sujets où on l'a vu. Un
sujet **sans dossier** suit sa boîte ; si elle ne dit pas l'activité, son contact ; sinon il se
range **par défaut** — là où sa boîte a le plus de sujets, sinon dans la première activité —,
et le relevé du rangement le compte : c'est ce que le dirigeant regarde avant de valider.

**Ce qui vaut partout reste.** **« Général » disparaît, ses instructions lui survivent** : elles
sortent de tout dossier, et valent partout comme avant — sur la page de Relvo.

**Ce qui ne passe pas.** Ce qu'on avait déposé dans « Général » part avec lui ; un dossier qui
disparaît — devenu activité, ou remonté dans un autre — perd sa description, et les questions de
Relvo qui tenaient à lui tombent avec lui. L'instantané du compte les garde
(`02-modele-donnees.md`).

**La carte d'un compte : ce que la règle ne décide pas.** La règle reprend l'ancien arbre ; ce
que l'organisation devrait être s'écrit, compte par compte, dans ses **ajustements** — sa
carte. Elle dit :

- **quelles sont les activités.** Un dossier principal qui n'est pas une entreprise —
  « Personnel », « Fournisseurs » — **entre dans une activité** au lieu d'en devenir une : il y
  devient un dossier, et ses sous-dossiers y remontent. Une activité prend **un autre nom**,
  celui de l'entreprise. Une activité **naît** sans qu'aucun dossier ne la porte. Chacune dit
  son **métier** ;
- **quels dossiers elles ont.** Un dossier que l'activité n'avait pas est **créé**, même vide ;
- **où va chaque sujet**, et chaque tâche sans sujet : dans telle activité, dans tel dossier ou
  hors de tout dossier. La carte prime sur ce que la règle en aurait dit ;
- **quelles activités sert une boîte**, quoi que disent ses sujets. Sans cela, une boîte sert
  les activités où la carte a mis ses sujets.

Ce que la carte ne place pas suit la règle : entre l'analyse et le passage, du courrier arrive.
Un **nom** qui ne désigne rien est refusé, et un sujet placé deux fois aussi — rien ne se
devine. Un sujet que la carte désigne et que le compte n'a plus, parce que le nettoyage est
passé, n'empêche rien : il se compte, et le relevé le dit.

**Un doute se tranche, il ne se remonte pas.** Celui qui construit la carte décide de chaque
sujet : d'abord ce qui le prouve — qui y écrit, par quelle boîte il est arrivé — ; à défaut,
l'activité qui hérite du dossier où il était ; à défaut encore, celle où sa boîte a le plus de
sujets, hors de tout dossier. Aucun dossier ne se crée pour loger un doute. Le dirigeant du
compte déplacera ce qui est mal placé, d'un geste, depuis la fiche du sujet.

La règle est pure (`domain/migration-regle.ts`) : elle ne lit que l'instantané et les
ajustements, si bien que la simulation et le passage calculent le même plan.

**Un compte s'analyse avant de se passer, et sa carte se construit par jugement.** Une
**carte** dit ce à quoi son organisation devrait ressembler : ses activités, leurs dossiers, où
va chaque sujet. Elle ne sort pas de la règle, qui ne sait que reprendre l'ancien arbre — or
un dossier d'avant est une habitude de rangement, souvent un mot de fonction, pas une
entreprise. **Une activité est une entreprise**, ou un projet qui en tient lieu : ce qui la
nomme se lit dans ce que le compte reçoit — l'adresse de ses boîtes d'abord, puis l'enseigne
de ceux qui lui écrivent, ce que le dirigeant a écrit, ce dont parlent ses sujets. Dans chaque
activité, la carte propose des dossiers d'après ce dont on y parle, place les sujets un par
un, et dit ceux dont elle doute plutôt que de les laisser tomber par défaut.

L'analyse se fait compte par compte, hors du produit, par l'IA en session avec le dirigeant.
Elle ne lit aucun message. Les titres des sujets et des tâches, et l'enseigne de leurs
interlocuteurs — leur entreprise ou le domaine de leur adresse, jamais leur nom —, ne se lisent
que quand le dirigeant l'accorde ; sans eux, aucune carte ne se propose. Le dirigeant valide ou
corrige la carte : c'est elle qui se simule, puis s'applique.

**Puis le passage se simule.** La simulation lit le compte et rend le **relevé** du
rangement — les activités, leurs dossiers, la part des sujets de chaque boîte par activité, ce
qui se range par défaut, ce qui ne passe pas — sans rien écrire. Il nomme des dossiers et des
boîtes, jamais un sujet ni un contact. C'est en le lisant que le dirigeant décide des
ajustements du compte.

**L'analyse, la simulation et le relevé des comptes préparent le passage : ils lisent aussi une
base qui n'a pas encore les activités.** Une seule colonne les en sépare — celle qui distingue
un dossier de l'arbre d'un dossier d'activité ; quand la base ne l'a pas, tout dossier est de
l'arbre. C'est la base qui le dit, jamais celui qui lance la commande (`BaseLue`,
`baseDAvantLesActivites`). Le passage, lui, écrit : il ne se fait que sur une base qui les a.

**Tous les comptes d'avant passent, sans exception** — un compte vide comme un compte chargé.
Un compte né avec les activités n'a rien à déménager : il ne passe pas, et ne figure pas au
relevé de ce qui reste à passer.

**En attendant son passage, un compte ne crée pas d'activité.** Un compte qui aurait des
activités à lui et encore son ancien arbre ne peut plus être passé : sa carte nomme des
activités qui n'existent pas, et la règle refuse de deviner laquelle des siennes hérite de quoi.
Le compte porte donc une **marque** tant qu'il attend (`passageAttendu`,
`domain/passage-attendu.ts`) : le domaine **refuse** la création d'une activité, le parcours
« Créer une activité » ne lui est ni proposé ni ouvert, et la page Activités lui dit que ses
activités arrivent, sans geste. Tout le reste lui reste ouvert, comme avant : ses sujets, ses
tâches, ses messages, ses boîtes. **Ses messageries se montrent sur cette page**, faute de fiche
d'activité où les trouver : ce que Relvo sait de chacune, et de quoi reconnecter celle qu'il ne
peut plus lire — rien d'autre ne s'y règle. Le passage lève la marque ; il retrouve alors le
parcours, fait, et en crée d'autres.

**Le passage est d'un seul tenant, et il se décide.** Rien ne migre de lui-même, ni à
l'ouverture de l'application ni par un cron : un compte passe quand on le passe, après sa
simulation. L'instantané est pris et gardé, le plan calculé de lui, puis les activités naissent
et tout ce que le compte porte y entre, dans une même transaction — ou tout passe, ou rien n'a
bougé. Il est sans retour, et journalisé. Passer deux fois le même compte ne range rien de
nouveau : ce qui serait resté sans activité rejoint la première. Un compte qui a déjà des
activités et encore son arbre est refusé : ce mélange ne se range pas par règle
(`domain/migration-passage.ts`).

**Ce qui reste à passer se relève.** Un compte est à passer tant qu'il a un dossier de l'arbre ;
le cron du matin compte ces comptes, une commande les liste. Ni l'un ni l'autre ne migre.

**Un compte passé le sait, et Relvo le lui dit.** L'instantané appliqué date le passage
(`passageDuCompte`) : c'est ce qui ouvre, à la première connexion qui suit, le parcours « Ce
qui change » (`05-ia.md` §11.11) — une fois. Il montre les activités du compte telles qu'elles
sont, pas le plan : ce que le dirigeant a corrigé depuis s'y lit.

### RelvoQuestion

Une question naît **ouverte** à l'ouverture d'un sujet par la lecture, ou à une étape de la prise en
main et du rattrapage, avec pour portée le contact, le dossier, le sujet ou le compte qu'elle
concerne. Elle devient **répondue** quand l'utilisateur y répond — sur la fiche, ou dans
l'échange par le formulaire —, la réponse étant écrite dans la fiche, dans l'objet du compte ou
dans une instruction, dans la même transaction ; ou **écartée** d'un geste. Tant qu'une question
est ouverte, le bouton Relvo porte un badge. Une question écartée n'est
pas reposée. Une question n'entre jamais dans l'agenda.

### KnowledgeDocument

Deux natures, et la distinction n'est pas cosmétique : les **documents** (`file`) sont des
**références** auxquelles on se fie, non modifiables dans l'app ; les **instructions** (`note`)
sont une **mémoire** que l'utilisateur façonne. La sensation de contrôle vient des instructions.

Un document porte un état d'absorption décidé par Relvo : **à lire** quand il vient d'être
déposé, puis **lu** (injecté dans les prompts) ou **écarté**. **Aucun écran ne dépose ni ne
montre un document** : ceux qu'un compte a déposés restent, portés par leur activité, et Relvo
s'appuie sur ceux qu'il a lus. Les instructions, elles, se lisent et s'écrivent dans la fiche
d'une activité et chez Relvo.

⚠️ **Deux stockages, jamais un seul.** Le fichier vit dans le stockage objet — **source de
vérité et seule voie d'affichage**. Une copie part vers la Files API pour l'inférence : elle est
en **écriture seule** et n'est jamais relisible. Si l'identifiant d'inférence est perdu, on
ré-uploade depuis la source ; l'inverse est impossible.

---

## 11. Les règles de conservation

**Relvo garde ce qui sert à un sujet, et pas le reste.** Rattacher un message à un sujet, c'est
dire qu'il compte : c'est ce signal, que personne n'a à donner exprès, qui décide de ce qui
reste. Sans lui, un dirigeant qui n'ose rien ignorer de peur de manquer quelque chose ferait de
Relvo la copie de sa boîte.

**La même règle décide de ce que Relvo télécharge.** À la réception d'un message de
messagerie, Relvo lit ce que le fournisseur *dit* de ses pièces — leur type, leur poids — avant
d'en lire un octet, et décide pour chacune :

| Décision | Pour quoi | Ce qui en reste |
|---|---|---|
| **Stockée** | ce qu'un sujet porte déjà, sous le plafond de son type ; un message vocal, toujours | le fichier, en plein format |
| **Référence** | tout le reste — la photo, la vidéo, le document d'un message qu'aucun sujet ne porte ; ce qui dépasse le plafond | son nom, son type, son poids annoncé, la vignette que le réseau y joint ; le fichier reste à la source |
| **Trace** | un autocollant, un GIF | un mot dans le fil, rien à ouvrir |

Une référence **se complète** — devient un fichier stocké — dans deux cas, et deux seulement :
le dirigeant **l'ouvre**, ou **un sujet prend le message**. Le tri n'y perd rien : le modèle ne
lit pas les médias, il lit leur nom. Une pièce que le fournisseur ne sert plus le dit, et
renvoie au téléphone ; une référence qu'aucun sujet ne prend part avec son message, au
nettoyage, sans avoir rien pesé. Les plafonds sont une configuration de l'application.

**Un même fichier n'est stocké qu'une fois par compte.** La messagerie transfère beaucoup, et un
fil d'e-mail rejoint la même pièce à chaque réponse. Tout fichier reçu entre par un seul dépôt,
qui demande d'abord si le compte a déjà ce contenu — même empreinte, même poids : si oui, la
nouvelle pièce **partage** le fichier de l'ancienne. Chaque message garde sa pièce, avec son
nom ; seul le fichier est commun, et il part quand sa dernière pièce part. Deux exemplaires
arrivés au même instant peuvent se croiser à l'entrée : le passage du matin les rapproche,
d'après les empreintes, sans geste de personne. Jamais d'un compte à l'autre : un fichier commun
à deux comptes lierait leur sort.

**Chaque compte a un quota**, lu d'une configuration, large comme un filet : il borne le pire
cas, il ne rationne personne. Au quota, Relvo continue de tout recevoir ; il cesse seulement de
stocker **de lui-même** — les pièces de messagerie entrent en référence, sujet ou pas. Ce que
le dirigeant ouvre se stocke encore, et l'e-mail garde ses pièces. La part consommée se lit sur
la page Assistant, en pourcentage — jamais en octets ni en euros —, et au backoffice sur chaque compte.

**L'e-mail garde ses pièces** : une pièce d'e-mail est un document, elle se stocke à la
réception. Seules ses images **incorporées** au corps et légères — un logo de signature, un
pixel de suivi — ne sont pas des pièces, et ne sont jamais lues.

**Aucun geste courant ne détruit de données sur le coup** — le vocabulaire de l'interface le
reflète —, et c'est le **nettoyage**, lui, qui efface, selon cinq règles :

| Règle | Ce qu'elle fait |
|---|---|
| **La suppression** | Supprimer un canal ou un compte efface aussitôt tout ce qui en dépend, fichiers compris. Une conversation qui porte aussi des messages d'une autre boîte ne part pas avec le canal : elle garde ceux-là, et passe à la boîte de son dernier message restant. Supprimer un sujet ne supprime pas ses conversations : seule l'attache message-sujet et conversation-sujet disparaît. Supprimer un **dossier** ne détruit rien : son contenu remonte chez son père (§10) |
| **L'expiration** | Un message qu'aucun sujet ne porte est effacé trente jours après sa date, texte et pièces, que sa conversation soit active ou ignorée. Ce qu'un sujet porte reste tant que le sujet existe |
| **L'effacement de la corbeille** | Un sujet mis à la corbeille est effacé trente jours après, tâches et journal compris ; ses messages redeviennent ordinaires et expirent par la règle précédente. Un sujet terminé ne s'efface jamais |
| **L'ignorance** | N'efface rien : une conversation ignorée cesse d'accumuler (`05 §5.6`) |
| **Les tâches** | Une tâche ouverte retient le message dont elle est née, sujet ou non : il n'expire pas tant qu'elle attend. Une tâche sans date que personne n'a faite se retire d'elle-même deux mois après sa création — elle quitte les listes, rien n'est effacé, le journal le dit — et son message suit alors la règle de l'expiration |

Ce que les gestes font vraiment, en conséquence :

| Geste | Ce qu'il fait vraiment |
|---|---|
| « Mettre à la corbeille » un sujet | pose un statut, réversible **trente jours** ; passé ce délai le sujet s'efface |
| « Ignorer » une conversation | met la **source** en pause, réversible, sur les deux canaux — jamais « Supprimer » ; ce qu'elle portait sans sujet expire comme le reste |
| « Délier » une conversation d'un sujet | sort ses messages du sujet, réversible sur le coup ; rien n'est effacé |
| Cocher une tâche | pose un état, réversible |

**Une conversation e-mail vidée disparaît ; un fil de messagerie reste.** Un fil e-mail *est*
son objet (§4) : sans message, il ne veut plus rien dire, et il part avec eux. Une conversation
de messagerie est un fil continu, sans début ni fin : vidée, elle reste — c'est elle qui retient
qu'un fil est ignoré, ou comment un groupe a été jugé — et sort seulement des listes, jusqu'à
son prochain message. Une conversation e-mail **ignorée** qui refuse encore du courrier reste le
temps qu'elle en refuse : c'est sa sourdine qui travaille.

**Ce qui est expiré ne revient pas.** Un message daté de plus de trente jours ne s'importe plus :
sans sujet il expirerait aussitôt, et un fournisseur qui rejoue son historique ramènerait ce que
le nettoyage a effacé pour le faire trier une seconde fois. Relvo n'est pas l'archive : l'original
reste dans la boîte ou sur le téléphone, que le nettoyage ne touche jamais.

**Un échange avec Relvo se garde tant que le compte existe.** L'historique est une trace : le
nettoyage n'y touche pas, et rien ne s'y efface à la main. Mais il ne devient pas l'archive que
Relvo refuse d'être : un échange qui avait montré un message, et que l'on relit après que ce
message a expiré, n'en montre plus que la mention — sa copie est retirée de l'échange à ce
moment-là. Ce que Relvo y avait *dit* reste.

Le nettoyage passe **une fois par jour**, compte par compte, et sait dire d'avance ce qu'il
retirerait — par les mêmes filtres. Son passage est **armé par un interrupteur** de
l'application ; tant qu'il ne l'est pas, il simule, et rien à l'écran ne promet ce qui n'a pas
lieu.

⚠️ **La suppression d'un fichier ne passe JAMAIS par la fonction qui supprime la ligne.** Le
domaine ignore le stockage : un **trigger** pousse la clé d'objet dans une outbox **dans la
transaction**, un cron la draine **hors transaction**. C'est le seul mécanisme qui capte les
**cascades**, dont l'ORM est aveugle par conception. Supprimer en synchrone rouvrirait des
pertes de données. **Toute nouvelle table portant une clé d'objet reçoit son trigger dans la
même migration.**

**Ce mécanisme se prouve, il ne se suppose pas.** Le backoffice mesure le stockage par deux
lectures qu'il rapproche : ce que la **base** sait des pièces — leur poids par compte, par
canal, par type, et selon ce qui les tient (un sujet, rien, une conversation ignorée) — et ce
que le **bucket** porte réellement, listé chez le fournisseur par le paquet de stockage. Un
fichier stocké que la base ne connaît plus et que la file n'attend pas est **sans
propriétaire** : c'est ce qu'un effacement aurait laissé derrière lui, et il ne doit pas y en
avoir. Une pièce connue de la base et absente du bucket ne s'ouvrira pas : elle se compte
aussi. Les pièces gardées en **référence** se comptent à part, avec le poids que leur source
annonce : c'est ce que le stockage n'a pas eu à porter. Un fichier que plusieurs pièces
partagent ne pèse qu'**une** fois, dans la mesure comme dans le quota. Le poids du bucket se lit contre un **repère** de configuration, et alerte à son
approche, comme le plafond de l'inférence.

---

## 12. Le périmètre V1

### Ce qui est outillé

Multi-tenant par compte · triptyque d'acteurs · rangement déterministe en conversations ·
lecture du courrier à la réception · affectation à la main, message par message · tâches avec modèle de
date riche, semainier et vue mois avec replanification par glissement · domaines regroupant
sujets et connaissances · ingestion e-mail **et** messagerie · pièces jointes avec étiquetage
automatique de premier niveau · échange avec Relvo action-capable et conscient de la page,
**dicté** aussi bien que tapé — on maintient le micro, on relâche, la transcription part ·
citations activées avec un affichage minimal · **administration** : un rôle d'administrateur,
une inscription libre dont l'accès s'ouvre sur validation, et depuis un backoffice la lecture de
chaque compte (coût d'inférence compris), la coupure de son assistant et sa **suppression
définitive** — la seule destruction du produit, l'agrégateur déconnecté d'abord.

### Ce qui reste manuel en V1

**La correction du rangement.** Relvo range seul ce qui arrive ; défaire un rangement — délier,
attacher, fusionner — reste un geste du dirigeant, et Relvo ne fusionne jamais seul.

### Ce qui est reporté

Page d'activité autonome · niveaux 2 et 3 d'analyse des pièces jointes · édition des instructions
par Relvo · échange multi-appareils · affichage riche des citations · portée « sujet » pour un
document de connaissance · affectation d'une tâche à un utilisateur · temps réel par WebSocket
(V1 : rafraîchissement périodique) · facturation.

### Le réflexe d'arbitrage

> Cela simplifie l'usage pour un dirigeant food ou bâtiment ? → **V1.**
> Cela renforce Relvo comme surface d'action ? → **V1.**
> Cela peut attendre deux mois ? → **V2.**
> Cela ressemble à de l'outillage pour utilisateur avancé ou à de l'analytique ? → **V2.**

---

## 13. Ce qui tient le modèle ouvert

Trois choix de ce document ne sont pas des contraintes à durcir : ils sont ce qui laisse le
modèle suivre le produit sans migration.

**1. L'appartenance vit sur le message, jamais sur la conversation.** C'est ce qui permet à
plusieurs sujets de s'entrelacer dans une conversation, et à la lecture de décider message par
message.

**2. La table de liaison est plusieurs-à-plusieurs, sans unicité.** Une conversation porte
plusieurs sujets en cours, un sujet tient à plusieurs conversations. Aucune règle métier ne
limite l'un ou l'autre.

**3. L'entrelacement se lit dans le fil.** Une ligne de couleur longe les messages d'un même
sujet : deux affaires menées de front avec la même personne se distinguent sans ouvrir aucune
fiche, et un message sans sujet se voit comme tel.

---

## 14. La garde

> ⚠️ **Le domaine reste commun aux deux canaux.** Lecture, affectation, déliaison, ignorance,
> statuts : une seule implémentation.
>
> Ce qui diverge par canal est le **rendu** et le **geste** — jamais la fonction appelée. Un
> swipe peut changer de libellé et de couleur ; il ne doit **jamais** changer de fonction.
>
> **Le jour où l'on duplique la logique métier « parce que l'e-mail est différent », on aura deux
> produits à maintenir**, et Relvo perdra ce qui fait sa valeur : réunifier des canaux dans un
> même espace de travail.

---

## 15. Le Bilan : ce que chaque chiffre mesure

Le Bilan dit où en est le dirigeant, et ce que Relvo a fait pour lui — **deux familles de
chiffres, jamais mêlées** (`01-principes.md` §14, invariant n° 37). Il ne liste aucun sujet et
n'estime aucun temps gagné. **Un chiffre ne s'affiche que s'il est testé** : chaque mesure est
une fonction du domaine, lue aussi par le backoffice, et un test fabrique la matière puis relit
le chiffre. Les jours sont ceux de Paris ; une semaine va du lundi au dimanche.

**Ses chiffres se lisent du relevé quotidien** (`02-modele-donnees.md`), et de ce qui est
encore ouvert — jamais d'un recompte des tâches ou du journal, que le nettoyage entame. Ce qui
est fait reste fait : terminer un sujet puis l'effacer ne retire rien de ce qu'on y a accompli.

**L'efficacité — le travail achevé.** La part de ce qui était à faire **jusqu'à maintenant**
et qui est fait. Est « fait » ce qui a été coché depuis lundi. Reste « à faire jusqu'à
maintenant » ce qui est en retard, ce qui est daté d'aujourd'hui, **et ce qui n'a pas de
date**. Une tâche datée plus tard ne compte pas : elle se dit à part, sans peser. Une tâche
retirée — par le dirigeant, par Relvo, par le nettoyage — n'a jamais compté. C'est le chiffre
de « Cette semaine », sur l'accueil.

**La performance — le rythme, face à sa propre moyenne.** Les tâches faites par jour sur les
sept derniers jours, comparées à ce que le dirigeant fait d'habitude : les tâches faites par
jour sur les six semaines qui précèdent ces sept jours, tous les jours comptés — un compte
plus jeune se compare à ce qu'il a. L'écart se dit en part de l'habitude. La moyenne est la
sienne, jamais celle des autres comptes.

**L'élan — six semaines.** Les tâches faites par semaine, la semaine en cours comprise, et le
trait de la moyenne des semaines finies. **Une semaine a son étoile quand elle s'est finie sans retard** : le
dimanche soir, aucune tâche datée de cette semaine ou d'avant n'était encore ouverte, et au
moins une tâche y a été faite. Un retard rattrapé dans la semaine ne la retire pas. La semaine
en cours n'en a jamais : elle n'est pas finie. L'étoile se juge une fois, à la fin de la
semaine, et se garde.

**La pression, et la réponse — quatorze jours glissants**, par jour, pour les tâches puis pour
les sujets. La pression est ce qui arrive : les tâches nées, les sujets ouverts. La réponse est
ce qui est résolu : les tâches faites, les sujets terminés. Un sujet mis à la corbeille, une
tâche retirée ne sont ni l'un ni l'autre : ce qui est écarté n'est pas arrivé. **Le solde** est
ce qui est arrivé moins ce qui est résolu, sur la période. **Le verdict** se lit du solde
rapporté à ce qui est arrivé — « Vous prenez de l'avance » quand on résout plus qu'il n'arrive,
« Vous suivez » tant que l'écart est faible, « La pression monte », puis « La pression vous
dépasse ». Les sujets se terminent plus lentement qu'ils ne s'ouvrent : leurs seuils sont plus
larges que ceux des tâches. Les seuils vivent avec la règle, tenus par un test.

**Ce que Relvo a fait** — ce mois-ci, ou depuis toujours. **Les messages lus à la place du
dirigeant** : les messages reçus que Relvo a lus. **Ceux qui ne demandaient rien** : ceux dont
sa lecture n'a tiré aucune tâche — rangés dans un sujet pour information, laissés sans sujet,
ou d'une conversation qu'il a ignorée. **Les réponses préparées** : celles qu'il a écrites,
envoyées ou non.

**Sans matière, une carte le dit, et ne montre aucun chiffre.** L'efficacité attend la
première tâche ; la performance et l'élan, deux semaines d'historique ; la pression, une
messagerie reliée. L'écran s'ouvre toujours.
