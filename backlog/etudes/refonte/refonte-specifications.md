# Relvo — Refonte : spécifications pour Claude Code

Conçu du 15 au 17 décembre 2026, après trois mois de retours clients. Ce document dit **ce qu'il faut construire**. Le découpage du travail est dans `refonte-backlog.md`. L'historique des décisions, daté, est dans `refonte-decisions-actees.md`.

## 0. Mode d'emploi

### Les quatre sources, et qui a raison

| Source | Fait foi sur | Où |
|---|---|---|
| Les maquettes | **Le rendu** : disposition, libellés, états, couleurs | Canevas « Relvo — Maquettes de la refonte » : https://claude.ai/artifact/CYp1RLfADbeA3U7qpLPc4Q — et, dans le dossier de passage, `maquettes/*.dc.html` (une planche par fichier, HTML et styles en ligne) |
| Ce document | **Le comportement** : règles, modèle, vocabulaire | `refonte-specifications.md` |
| Le backlog | **L'ordre et le découpage** | `refonte-backlog.md` |
| Les décisions | **Le pourquoi et l'historique**, datés | `refonte-decisions-actees.md` |

En cas de désaccord entre une maquette et ce document : la maquette pour ce qui se voit, ce document pour ce qui se passe. Un désaccord est un défaut à signaler, pas un rang à trancher.

Une planche se cite par son nom de fichier sans extension (`V-Jour`, `B-Email-3`). Son adresse : `https://claude.ai/artifact/CYp1RLfADbeA3U7qpLPc4Q#artboard-<nom>`. L'inventaire complet des planches et le texte des notes du canevas sont dans `ecrans.md` du dossier de passage.

### Où ranger tout cela dans le dépôt

Au sens du dépôt, ce document est une **étude** : un modèle conçu avant d'être construit. Il ne fait pas foi tant que rien n'est livré.

- Ce document et les maquettes → `backlog/etudes/refonte/` (README + `maquettes/`).
- Les décisions datées → `backlog/ecarts-et-propositions.md`, sous un titre par décision.
- Chaque épique → `backlog/epics/M<n>-….md`, au format des épiques existantes ; l'ordre → `backlog/product-backlog.md`.
- Ce qui est **livré** passe dans `conception/` (`01` invariants, `02` modèle, `04` comportement, `05` IA, `design-system/`), écrit au présent, sans date ni historique, dans le commit qui le livre.

### Les règles du dépôt à tenir

Lire avant d'écrire : `CLAUDE.md`, `conception/00-sources.md`, les invariants de `conception/01-principes.md` §14, `PITFALLS.md`, `backlog/definition-of-done.md`.

- `conception/` décrit l'état actuel : une erreur se corrige, elle ne se surcharge pas ; aucun concept mort, aucune date, aucun chiffre.
- Un identifiant d'épique ou d'invariant n'est jamais réattribué. Un invariant remplacé est marqué « Périmé » et le nouveau reçoit un numéro neuf.
- Une migration met à jour `conception/02-modele-donnees.md` dans le même commit.
- Tout composant graphique passe par le registre avant d'être écrit.
- Commits `feat` et `fix` : pied `Client:` obligatoire, une phrase d'effet observable.
- Un test qui touche la base vit dans les tests d'intégration.
- Données de production en lecture seule ; le détail des messages d'un testeur demande l'accord du dirigeant concerné.
- Aucune ressource du projet sur un compte personnel.

### Ce qui a été vérifié, et ce qui ne l'a pas été

- Le dépôt a été lu, en lecture seule, jusqu'au commit `b7fa86b` (16 décembre 2026). **Une autre session le modifie** : revérifier l'état des épiques M30 à M34 et le premier numéro libre avant d'enregistrer quoi que ce soit.
- Le tableau de `backlog/product-backlog.md` affichait M30 à M33 « à construire » alors que des items sont livrés : à remettre à jour.
- Tous les chiffres des maquettes sont inventés. Les noms (« Le Comptoir des Arènes », « VM Coaching », « Vincent Morin ») sont de démonstration.
- Les étiquettes de ce document : **[décidé]** par le dirigeant ; **[proposé]** dessiné ou écrit par le concepteur, sans objection mais sans validation explicite ; **[ouvert]** à trancher avant de construire.

## 1. Cap et vocabulaire

### Le cap [décidé]

- Mot d'ordre : **concis**. Retirer ce qui n'informe pas.
- Relvo « lit vos messages et vous dit ce que vous avez à faire » : **la tâche d'abord**, le sujet ensuite (ouvert par Relvo), la conversation pour répondre.
- Le principe ne change pas : une conversation crée des tâches, les tâches d'une même affaire ouvrent un sujet.
- Le concept nouveau : **l'activité**, un rang au-dessus des dossiers.
- **Téléphone en portrait seulement.** Le mode paysage reste bloqué (`manifest.ts`, `LandscapeGuard`).
- De l'ancien rendu, seul le violet de Relvo est gardé.

### Les mots qui changent

| Avant | Maintenant | Note |
|---|---|---|
| Dossier de premier niveau | **Activité** | Entreprise, magasin, association, « Personnel » |
| Sous-dossier | **Dossier** | Un seul niveau, dans une activité |
| Ouvert / Validé / Fermé | **En cours / Terminé / Corbeille** | Invariant n° 7 à réécrire |
| Valider, Fermer un sujet | **Terminer**, **Mettre à la corbeille** | |
| Canaux | **Messageries** d'une activité | La page Canaux disparaît |
| Menu latéral, « Plus » | **Paramètres** | Une page du dock, roue dentée |
| Préférences | **Assistant** | |
| Usage | **Espace**, dans Assistant | En pourcentage, jamais en euros |
| Calendrier (onglet) | Sous **« Aujourd'hui »**, sur l'accueil | Plus d'onglet |
| Rechercher (menu) | Une recherche **par page** | |
| Brouillon | **Réponse préparée** | |
| Sources en sourdine | **Conversations ignorées** | |
| Prise en main, diapositives de bienvenue | **Parcours** | |
| Résumé, Où on en est, Prochaine étape | **Un seul texte de Relvo** | Sur la fiche d'un sujet |

### Les invariants touchés (`conception/01-principes.md` §14)

À réécrire quand le comportement correspondant est livré. Numéros relevés au commit `b7fa86b`.

| N° | Aujourd'hui | Ce que la refonte en fait |
|---|---|---|
| 7 | Statut à trois valeurs ouvert / validé / fermé | En cours / Terminé / Corbeille ; la corbeille s'efface à trente jours |
| 14, 15 | Deux surfaces calendaires : la semaine sur la page des actions, le mois sur une page | Une seule : sous « Aujourd'hui », semaine ou mois |
| 16 | Un `Folder` a un père, arbre libre | Activité › Dossier, deux niveaux fixes |
| 17 | Le dossier « Général » porte les instructions qui valent partout | Ces instructions restent, hors de tout dossier, sur la page de Relvo |
| 20 | Seul l'utilisateur édite les instructions | Inchangé ; elles sont portées par l'activité |
| 23 | Les échanges sont éphémères, côté client | L'historique garde tout échange, avec ce qu'il a produit, côté serveur |
| 31 | Présentation unique des tâches partout | Inchangé, avec la nouvelle ligne (§5) ; une exception notée : la fiche d'un sujet montre le contact, pas le badge |
| 32 | Une tâche peut n'avoir aucun sujet | Inchangé ; mais **toute tâche a une activité** |
| 34 | L'accueil est un brief en quatre zones | Trois cases chiffrées, une liste à la fois |
| 35 | Cinq places : Accueil, Calendrier, Relvo, Sujets, Conversations | Accueil, Sujets, Relvo, Conversations, Paramètres |
| 37 | Deux familles de chiffres, jamais mêlées | Inchangé : le Bilan les sépare toujours |
| 38 | L'usage en pourcentage, jamais en euros | Inchangé ; l'espace est dans Assistant, le plafond mensuel n'est pas repris |
| (code) | La fiche d'un contact est « purement informative » (cité dans `contacts/[id]/page.tsx`) | La fiche montre sa conversation et ses sujets en cours : **à trancher avec l'invariant** [ouvert] |

## 2. Le modèle : ce qui change

Tout ce qui suit est nouveau par rapport à `conception/02-modele-donnees.md`. Les noms de champs sont des propositions ; les règles sont les décisions.

### L'activité [décidé]

- Rang au-dessus des dossiers : **Activité › Dossier › Sujet**, deux niveaux fixes.
- Une activité peut être une entreprise, une association ou « Personnel ». Un particulier peut en créer sans avoir d'entreprise.
- Elle porte : un **nom**, une **couleur**, un **métier** s'il y en a un, ses **instructions**, ses **messageries**, ses **dossiers**.
- **L'activité porte la couleur, le dossier porte l'icône.** Un dossier n'a plus de couleur.
- Un compte a au moins une activité. Avec une seule, son rang ne se montre pas (pas de pastilles, pas de bande).
- Supprimer une activité n'efface rien : ses dossiers et ses sujets en rejoignent une autre [proposé].
- Une activité sans messagerie porte « À relier » sans être bloquée [proposé].

### Le dossier [décidé]

- Appartient à une activité. **Un seul niveau** : un dossier ne contient que des sujets.
- Porte un nom et une icône. Il est **facultatif** : « Sans dossier » est un état normal, dans chaque activité.
- Se glisse d'une activité à l'autre ; se change d'activité sans glisser, par une feuille.

### Le sujet

- **Tout sujet a une activité** ; le dossier reste facultatif [proposé].
- Trois rangs : **En cours · Terminés · Corbeille** [décidé]. Un sujet terminé se garde. À la corbeille, il reste trente jours puis s'efface ; la ligne dit combien de jours il reste.
- États affichés à droite de la ligne : **Urgent** (rouge), **Nouveau** (violet), **En attente** (orange), **À terminer ?** (vert) [décidé].
- Relvo écrit **un seul texte** sur le sujet, à la place de Résumé, Où on en est et Prochaine étape [décidé]. L'utilisateur peut le remplacer par le sien.

### La tâche [décidé]

- **Une tâche a toujours une activité**, même sans sujet.
- Elle ne dit plus qu'il y a une ou plusieurs décisions à prendre. Elle porte **une seule action**, selon le cas : **Ouvrir le message**, **Décider** ou **Répondre**. Une tâche ajoutée à la main n'en a aucune.
- La décision se prend dans la conversation, jamais dans la tâche. Une fois le choix fait, l'action devient « Répondre ».
- Date et heure : supprimer la date retire l'heure.

### Les messageries et les activités [décidé]

- Une activité a, dans l'idéal, au moins un point d'accès : une boîte e-mail ou WhatsApp.
- **Une boîte e-mail peut servir plusieurs activités**, comme WhatsApp : « dans la vraie vie, on donne parfois la même adresse pour gérer plusieurs activités ». Le lien boîte ↔ activité est donc à plusieurs des deux côtés.
- **La règle de rangement** : une boîte qui sert une seule activité y range tout ce qui arrive. Une boîte qui en sert plusieurs : Relvo range chaque message d'après ce qu'il concerne.
- WhatsApp : un seul par compte ; un interrupteur par activité. Débranché d'une activité, il n'y range plus rien.
- Changer les activités d'une boîte ne déplace pas ce qui est déjà rangé [proposé].
- Retirer une boîte efface ses messages et ses pièces et ne se défait pas (comportement actuel, gardé).

### Les contacts et les activités

- Un contact est, la plupart du temps, associé à une activité : il faut le rappeler [décidé]. Il peut en servir plusieurs.
- Relvo pose l'activité d'après la messagerie où le contact écrit ; on peut la corriger [proposé].
- Aujourd'hui `Contact` ne porte que `defaultFolderId` : le lien est à créer.

### Les instructions [décidé]

- **Portées par l'activité**, plus par les dossiers. Elles s'écrivent dans la fiche de l'activité, onglet Instructions.
- Les instructions qui valent partout restent sur la page de Relvo.
- Présentées à l'utilisateur comme « ses instructions IA, que vous pouvez commander selon vos process ».

### Les parcours

- Chaque parcours a un état par compte : **à faire** ou **fait**. Un parcours fait se rejoue.
- Tant qu'ils ne sont pas tous joués, ils restent proposés.
- **Toute mise à jour se présente sous la forme d'un parcours** [décidé].

### Les échanges de Relvo [décidé]

- L'historique garde **tout échange**, ouvert par l'utilisateur ou par Relvo, sous la même forme, **avec ce qui en est sorti** (sujet modifié, instruction ajoutée, réponse envoyée…). Il est donc tenu côté serveur.
- Aujourd'hui : les échanges terminés ne s'affichent plus nulle part (`packages/db/src/domain/echanges-relvo.ts`), et l'historique ne garde que les dix derniers échanges libres, sur l'appareil.

### Les mesures du Bilan

Voir §4.10. Aucune n'existe aujourd'hui : le Bilan est retiré de l'application tant qu'il n'est pas relié au journal (épique M26, « un chiffre vrai est un chiffre testé »).

### Ce que le modèle ne dit pas encore [ouvert]

- **Les connaissances** (documents déposés sur un dossier) : le nouveau modèle n'a pas d'onglet Connaissances. Sur l'activité ? Abandonnées ?
- **Les instructions des sous-dossiers** : elles n'ont plus de domicile. Fondues dans celles de l'activité ?
- **Un sujet sans dossier venu de WhatsApp** : quelle activité quand WhatsApp en sert plusieurs et que rien ne le dit ?

## 3. Navigation et composants communs

### Le dock [décidé]

- Cinq places : **Accueil · Sujets · Relvo (centre) · Conversations · Paramètres**. Barre fixe, en verre.
- Icônes fines (24 px, trait 1,8 ; 2,2 sur l'onglet ouvert) et **libellés dessous**, en entier, à 10,5 px. Colonnes en miroir autour du bouton central : 63 · 78 · 64 · 78 · 63 px. À revérifier sur un téléphone réglé en grands caractères ; repli prévu : « Conv. » et « Params. ».
- Bouton central : le logo de Relvo, disque de 52 px. **Pastille rouge** = nombre d'échanges qui attendent une réponse. **Ondes** = Relvo travaille. Les deux se cumulent. Maintenir le bouton dicte (existant, gardé).
- Plus de menu latéral, plus de burger. La flèche retour reste aux écrans poussés.
- Sans dock : la page d'une conversation, tout parcours. L'échange avec Relvo est plein écran.
- Planches : tout écran de liste ; `R-Dock`, `G-D1-Accueil`.

### Le logo [décidé]

Un R dessiné, entier, et une étoile à cinq branches centrée sur son coin supérieur gauche. L'étoile a la couleur de la lettre et un liseré de la couleur du fond. Partout où Relvo se montre : dock, en-têtes de l'échange, parcours, page d'entrée, icône du téléphone. À changer aussi sur l'écran de consentement de Google (console Google). Planche : `G-D1`.

### Les composants qui reviennent partout

- **Carte en verre** : blanc à 55 %, liseré blanc, flou d'arrière-plan.
- **Feuille du bas**, blanche, coins de 28 px : le détail d'une tâche, une création, une confirmation, des filtres.
- **Bandeau sombre** en haut de l'écran après un geste, avec « Annuler ».
- **Case carrée** à coins arrondis, sur tous les écrans. Cochée : violet plein.
- **Onglets soulignés**, pour qu'ils ne ressemblent pas à des boutons. Le violet plein reste aux actions. Un seul style de bouton principal.
- **« Ajouter … » en première ligne** de chaque liste.
- **Recherche et filtres** en tête de page ; un filtre posé s'affiche sous la recherche et se retire d'un toucher.
- **Fond à motifs** : l'icône de l'onglet ouvert, en grand, répétée en gris très clair, presque absente en haut. Sur la fiche d'un sujet et la page d'une conversation seulement.
- **Balayages** : toujours annulables par le bandeau ; une confirmation seulement quand le geste coûte.
- La zone de toucher d'un lien dépasse son texte (44 px).

## 4. Les écrans

Pour chaque page : son rôle, ses règles, ses planches. Le détail visuel est dans les maquettes.

### 4.1 Entrer dans Relvo — `E-*` (12 planches) [proposé, validé en bloc]

- Connexion et inscription tiennent chacune sur un écran : Google d'abord, puis e-mail et mot de passe.
- Après l'inscription : « Votre demande est notée ». L'accès s'ouvre quand un administrateur valide ; se connecter trop tôt le redit.
- Mot de passe oublié : e-mail, lien, nouveau mot de passe, lien expiré. Le message ne dit jamais si l'adresse a un compte.
- Depuis le Profil : changer son mot de passe en donnant l'actuel.
- Libellés et messages d'erreur repris du code (« Email ou mot de passe incorrect. », « Un compte existe déjà avec cette adresse email. », « Votre accès n'est pas encore ouvert. Vous recevrez un e-mail dès qu'il le sera. », huit caractères au minimum).
- Le bouton Google prendra la forme officielle de Google.
- Non dessiné : l'écran « E-mail vérifié ».

### 4.2 Accueil — `V-*` (27 planches) [décidé]

- « Bonjour Prénom », la date au-dessus. Le coin haut droit reste libre.
- Trois cases chiffrées, **une seule liste à la fois** : **Aujourd'hui · À faire · En retard**.
- Sous les cases, la progression de la semaine (« 9 tâches faites · 5 restantes ») : elle ouvre le Bilan.
- **Le calendrier n'existe que sous « Aujourd'hui »** : semaine à faire glisser, ou mois. En mois, la liste montre les tâches du jour choisi ; au défilement, le mois se replie en une semaine, celle du jour choisi.
- « À faire » : les tâches sans date, les plus récentes d'abord.
- « En retard » : point et date rouges.
- Défilement : le dock reste fixe, le bonjour sort de l'écran, les trois cases se réduisent en pastilles collées en haut.
- **Glisser une tâche** sur un jour la déplace. Depuis « À faire », la semaine apparaît le temps du geste, pour dater.
- **Sans boîte reliée** : cases à zéro, progression masquée, une carte « Reliez votre première boîte » dont les boutons lancent les parcours (`V-Premiere`, `B-Plus-Tard`).
- Un travail en cours de Relvo ne se montre **pas** sur l'accueil : le bouton Relvo s'anime (`B-Accueil-Lecture`).

### 4.3 Sujets, l'espace de travail — `S-*`, `W-*` (25 planches) [décidé]

- **Une seule vue, la liste.** Plus de vue Dossiers : elle fait doublon avec les Activités. Rien ne se construit ici.
- De haut en bas : les **pastilles d'activité** (masquées s'il n'y en a qu'une), les trois cases **En cours · Terminés · Corbeille**, la recherche « Contact, sujet ou dossier », les filtres (contact, dossier, état).
- Une pastille choisit l'activité : la liste et les trois compteurs suivent.
- Le filtre **Dossier** n'existe que lorsqu'une activité est choisie ; sur « Toutes », la feuille le dit. La recherche, elle, trouve un dossier depuis n'importe où, avec son activité.
- **La ligne d'un sujet** : la tranche gauche porte la couleur de l'activité et l'icône du dossier (rien sans dossier). À droite, les états. Dessous, la barre des tâches et la date d'ouverture. Plus de compteur de messages.
- **Gestes** : à droite, terminer ; à gauche, la corbeille. Annulables. Confirmation seulement s'il reste des tâches : elle dit combien.
- **Terminés** : à droite, remettre en cours ; à gauche, supprimer pour de bon — seul geste qui demande toujours confirmation.
- **Créer un sujet** : un intitulé, son activité, puis au choix un dossier de cette activité, un interlocuteur, l'urgence.

### 4.4 La fiche d'un sujet — `F-*` (14 planches) [décidé]

- En tête : le dossier (un appui le change), l'intitulé, les interlocuteurs et leurs boîtes, puis Urgent et l'état.
- **Un seul texte de Relvo.** Le crayon le remplace par celui de l'utilisateur.
- Trois **onglets soulignés** : Tâches · Conversations · Documents. L'onglet Journal disparaît.
- Dans la fiche, une tâche montre son contact, sans badge de sujet.
- Relvo propose de **terminer** quand tout est fait ; signale un **sujet proche** (fusionner, ou « ce n'est pas lié »).
- Terminé ou à la corbeille : la fiche le dit en tête et permet de remettre en cours.
- Menu des trois points : **Renommer, Fusionner, Terminer le sujet, Mettre à la corbeille**.
- Une conversation se **retire du sujet** d'un balayage vers la gauche : rien n'est effacé, fond gris, annulable.
- Fond à motifs par onglet.

### 4.5 Conversations — `C-*` (16 planches) [décidé]

- **Pas de cases** À traiter · À classer · Ignorées. Une seule liste : toutes les conversations sauf les ignorées.
- Sous le titre : une recherche par contact, sujet ou dossier, et le bouton des filtres. Ils restent en haut au défilement.
- **Filtres** : Afficher (Tout, sans les ignorées ; À traiter ; Ignorées), **Boîte** (toutes les boîtes e-mail reliées, et WhatsApp), Nature, Sujet.
- Les ignorées ne se voient que par leur filtre ; un balayage vers la gauche les réactive.
- Gestes : à gauche, ignorer (confirmation seulement si un sujet s'en nourrit) ; à droite, classer.
- **La ligne** : à qui l'on parle, par quelle boîte, le dernier message ; puis, s'il y en a, la tâche qui attend et les sujets nourris, en puces à la couleur de l'activité.
- À développer : le filtre **par boîte** (le code ne filtre que par canal), et la recherche propre à la page.

### 4.6 La page d'une conversation — `P-*` (12 planches) [décidé]

- En tête : à qui l'on parle, la boîte où c'est arrivé (« Reçu sur contact@ »), la **nature** posée par Relvo, puis un mot de Relvo. Le rang n'y est plus. Pas de dock.
- Trois onglets soulignés, **centrés** sur trois colonnes égales : Fil · Tâches · Sujets.
- Dans le fil, la tâche est **un seul composant, toujours violet** : son intitulé, sa décision, le bouton « Rédiger la réponse ». C'est ici, et ici seulement, que la tâche montre « une décision à prendre » et ses choix.
- La réponse préparée par Relvo arrive dans la zone de réponse, jamais dans le fil.
- La zone de réponse d'un e-mail dit toujours « De … · À … » ; dans un fil à plusieurs, on choisit « Répondre à tous » ou un seul destinataire.
- Une étiquette nomme le sujet, un trait à sa couleur longe ses messages.
- Onglet Sujets : le seul endroit où l'on range. « Ajouter à un sujet » fait cocher les messages ; un balayage délie.
- **Conversation ignorée** : pas de zone de réponse, qui l'a ignorée et pourquoi, un bouton « Réactiver ».

### 4.7 L'échange avec Relvo — `R-*` (14 planches) [décidé]

- **Un portail unique, sans onglets.** Le bouton central du dock l'ouvre, en plein écran.
- En tête, « Relvo vous demande » : une ligne par échange qui attend, une ligne vivante pour ce qu'il fait. Dès qu'on lui parle, ces lignes se replient en une seule, épinglée sous l'en-tête ; elles n'entrent jamais dans le fil.
- Chaque ligne ouvre un échange à part, nommé, qui dit où on en est. Terminé, il rejoint l'historique.
- **Historique** : tout échange, avec ce qui en est sorti. Relu, un échange montre d'abord ses résultats.
- Relvo agit : ce qu'il a fait se voit, s'ouvre ou s'annule.
- La dictée : toute la page écoute (existant).
- Les instructions qui valent partout s'écrivent ici.
- Une lecture de boîte en cours est un échange ; sa fin s'annonce comme un échange, pas comme une étape de parcours.

### 4.8 Paramètres, Assistant, Profil — `M-Menu*`, `M-Assistant*`, `M-Profil` [décidé]

- **Paramètres est une page du dock**, pas un volet. En tête, la carte du compte, qui ouvre le Profil. Cinq entrées : **Activités, Contacts, Bilan, Parcours, Assistant**. En pied, « Se déconnecter ».
- Une entrée dit quand elle demande l'attention (« 1 boîte à reconnecter », le nombre de parcours à faire).
- Disparaissent : **Canaux** (les messageries sont dans chaque activité), **Usage** (l'espace est dans Assistant), **Rechercher** (chaque page a sa recherche). Le Backoffice des administrateurs n'est pas dessiné : son entrée reste à poser.
- **Assistant** : l'assistant (coupé, les messages arrivent quand même et l'on trie à la main), les notifications sur ce téléphone (le brief du matin et les questions, pas d'alerte à chaque message), l'espace en pourcentage. Sur iPhone sans l'application installée, la carte des notifications propose le parcours « Installer Relvo ». Espace plein : Relvo reçoit tout mais ne garde plus les nouvelles pièces.
- **Profil** : prénom, nom, e-mail, une ligne « Mot de passe ».

### 4.9 Contacts — `M-Contact*` (7 planches) [validé en bloc]

- Recherche « Nom ou entreprise », deux onglets soulignés **Contacts · Groupes**, « Ajouter un contact » en première ligne, annuaire par lettre. L'annuaire se remplit tout seul.
- Au bout de la ligne, **un point à la couleur de l'activité** ; deux points si le contact en sert deux.
- Un groupe WhatsApp s'ouvre sur sa conversation ; un groupe ignoré le dit.
- **Fiche** : nom, entreprise, rôle et **puce d'activité** ; le mot de Relvo ; sa conversation ; ses coordonnées, avec l'adresse d'où il écrit ; ses sujets en cours ; une note.
- Le crayon ouvre la modification : prénom, nom, entreprise, rôle parmi cinq (fournisseur, client, employé, administration, partenaire), e-mails, téléphones, **activités**. On y supprime aussi le contact. Nouveau contact : une feuille du bas.

### 4.10 Le Bilan — `M-Bilan*`, `V-Bilan` (7 planches) [décidé, « on affinera avec le temps »]

De haut en bas :

1. **Efficacité** — le travail achevé. Un anneau : la part des tâches à faire **jusqu'à maintenant** qui sont faites. Les tâches prévues plus tard ne comptent pas : à jour, on est à 100 %, même avec des tâches demain.
2. **Performance** — un demi-cadran : le rythme face à la moyenne. L'arc part à droite si l'on va plus vite, à gauche (orangé) sinon. « 4,4 tâches par jour, d'habitude 3,6 ».
3. **Votre élan** — les tâches résolues sur six semaines, le trait de la moyenne, une étoile sur chaque semaine finie sans retard.
4. **La pression, et votre réponse** — un seul panneau à faire glisser : **Tâches**, puis **Sujets**. Sur quatorze jours, deux courbes : ce qui arrive (orangé), ce qui est résolu (violet). L'écart se teinte : orangé quand la pression passe devant, vert quand on la devance. Une étiquette donne le verdict : « Vous suivez », « Vous prenez de l'avance », « La pression monte », « La pression vous dépasse ». Dessous : arrivées, résolues, solde en attente.
5. **Ce que Relvo a fait pour vous** — messages lus à votre place, ceux qui ne demandaient rien, réponses préparées ; « Ce mois » ou « Tout ».

Règles : jamais de « temps gagné » ; jamais de liste de sujets (des comptes ont plus de 600 sujets actifs) ; les deux familles de chiffres restent séparées ; un chiffre vrai est un chiffre testé.

Hypothèses de calcul **[ouvert]**, prises par le concepteur :
- « À faire jusqu'à maintenant » compte les tâches en retard, celles du jour **et celles sans date** ; seules les tâches datées dans le futur sont exclues. Les « faites » sont celles de la semaine.
- « La moyenne » est celle de l'utilisateur lui-même, pas celle des autres comptes.
- La performance compare les sept derniers jours à cette moyenne.
- La pression porte sur quatorze jours glissants.
- À définir : l'étoile d'une semaine (« finie sans retard »), les seuils des quatre verdicts, ce qui compte comme « message qui ne demandait rien ».

### 4.11 Activités, l'espace de construction — `A-*` (18 planches) [décidé pour la structure]

- Dans Paramètres. **L'arborescence activités › dossiers**, sans les trois cases. Toucher un dossier ouvre Sujets, filtré sur lui. Un dossier se glisse d'une activité à l'autre.
- **La fiche d'une activité** : trois onglets, **Messageries · Dossiers · Instructions**.
- **Messageries** : ce que faisait la page Canaux. Une boîte à reconnecter le dit dans la liste ; une boîte partagée aussi (« sert aussi à … »). Toucher une boîte ouvre une feuille : son état, **« Elle sert à »** et « Modifier » (un interrupteur par activité, comme WhatsApp), « Retirer cette boîte ». WhatsApp : une feuille avec un interrupteur par activité.
- **Dossiers** : l'activité en bande à sa couleur, ses dossiers ; créer un dossier (son activité, son icône) ; le changer d'activité.
- **« Ajouter une activité »** lance le parcours de création : il n'y a pas de feuille pour cela.
- Non dessiné : la migration d'une boîte de l'agrégateur vers le relais Google (« Relier avec Google »).

## 5. La tâche, partout la même

### La ligne (forme finale, dite B1) — `V-Tache-Formes` [décidé]

- Un **liseré** fin à la couleur de l'activité, à gauche.
- L'intitulé, avec **la date ou l'heure à sa droite**, sur la même ligne.
- Dessous : **le sujet dans un badge** teinté à la couleur de l'activité, avec l'icône du dossier ; sans sujet, le contact en texte simple. Puis l'ancienneté.
- Au bout de cette ligne, le lien violet **« Répondre › »** ou **« Décider › »**. « Ouvrir le message » n'est que dans la feuille. Plus de bouton sous la tâche.
- La boîte e-mail et WhatsApp ne sont plus sur la ligne.

### La feuille — `V-Tache-Feuille*` [décidé]

- En tête : l'activité et le dossier, puis le sujet. La phrase de Relvo. La provenance en petit (contact et boîte). **Un seul bouton** parmi les trois ; aucun pour une tâche ajoutée à la main.
- Date et heure sur deux lignes, corbeille à droite de chacune ; calendrier sous la date, molettes sous l'heure.
- **Nouvelle tâche** : sous l'intitulé, une rangée « Activité », une pastille par activité, une seule choisie. La dernière activité utilisée est pré-choisie ; l'activité du sujet si l'on en choisit un ; la rangée est masquée avec une seule activité.

## 6. Les parcours — `B-*` (48 planches)

### Le principe [décidé]

- Un parcours ressemble à une conversation mais a sa propre présentation : **plein écran, sans dock, une idée par écran, une seule action en bas**. En haut, son nom et où l'on en est.
- Le dernier écran propose toujours le parcours suivant.
- Relvo s'en sert pour demander quelque chose, pour expliquer, et **pour toute mise à jour**.
- Où les retrouver [proposé] : **Paramètres › Parcours** (faits, à faire, « Rejouer ») ; chez Relvo, une seule ligne pour le prochain parcours à faire, qui ne compte pas dans la pastille rouge ; dans un échange, Relvo propose le parcours quand on lui demande comment faire.
- La chaîne [proposé] : Découvrir Relvo › Créer une activité › Relier les messageries notées › Installer Relvo.

### Les illustrations à main levée [décidé]

Trait d'encre un peu tremblé, aplats décalés du trait, flèches arrondies, comme dessiné au feutre. Elles sont en SVG dans les planches ; le tremblé vient d'une graine fixe. Les mêmes objets reviennent : la bulle de messagerie, la tâche posée de travers, **le carton** (un sujet), **la chemise à onglet** (un dossier), **la boutique** (une activité), l'enveloppe (une boîte), la feuille et le crayon (les instructions).

### 1. Découvrir Relvo — `B-Decouvrir-1` à `-6` [décidé]

1. « Bonjour Vincent. » — des messages entrent, Relvo les lit, des tâches sortent.
2. « Je range vos tâches dans des sujets. » — conversation, tâches, carton du sujet.
3. « Et je classe ces sujets dans vos dossiers. » — la boutique, ses chemises, ses cartons ; une flèche « Votre activité » désigne l'enseigne.
4. « Une activité est connectée. » — ses boîtes, ses instructions IA.
5. « Je prépare vos réponses. » — rien ne part sans votre accord.
6. « Et vous me parlez quand vous voulez. » — puis le parcours suivant.

### 2. Créer une activité — `B-Activite-*` [décidé]

Une question par écran : son nom ; sa couleur, avec un aperçu ; son métier si c'en est un ; sa messagerie ; ses dossiers ; puis la fin.

- À l'étape de la messagerie, **on note** l'adresse e-mail ou le numéro WhatsApp, sans lancer la connexion. Ce qui est déjà relié est reconnu ; le reste se relie ensuite.
- Les dossiers proposés se retirent, s'ajoutent, changent d'icône.
- À la fin : créer une autre activité, ou passer à la suite.
- Il vient juste après « Découvrir Relvo » et se rejoue pour chaque activité depuis « Ajouter une activité ».
- Beaucoup de métiers à proposer : l'application s'adresse aussi aux auto-entrepreneurs (coach, sport, développeur, business developer). Chaque métier demande ses dossiers types.

### 3. Relier une boîte e-mail — `B-Email-*` [décidé]

1. Ce que Relvo fera : une adresse Gmail ou une adresse pro lue dans Gmail ; il lit les deux dernières semaines ; rien ne part sans accord.
2. à 5. **Quatre captures de Google**, retouchées pour désigner le geste : l'adresse ; l'avertissement « Google n'a pas validé cette appli » ; « Continuer » ; les autorisations.
6. La boîte est reliée : **quelles activités sert-elle ?** Cases à cocher, une seule cochée au départ.
7. Relvo lit ; le parcours suivant.

**Deux pas à ne pas manquer** : toucher **« Accéder à Relvo (non sécurisée) »** sur l'avertissement, et cocher **« Tout sélectionner »** sur les autorisations. Une case manquante mène à l'écran « Il manque une case » (`B-Email-5-Echec`).

À vérifier : si Google masque le lien derrière « Paramètres avancés », il faut une capture de plus. Les captures sont des images déposées sur le canevas (`captures-google/` dans le dossier de passage). L'avertissement disparaîtra quand Google aura validé l'application (M24).

### 4. Relier WhatsApp — `B-WhatsApp-*` [proposé]

Par **un code à saisir**, pas par un QR code. Sous le code, trois captures de WhatsApp restent à faire. Le code d'association par numéro existe chez l'agrégateur (`pairing_phone_number`, ou `allow_methods` en connexion hébergée) : à brancher.

### 5. Installer Relvo — `B-Installer-*` [décidé, « très bien »]

Sur iPhone, trois gestes dans Safari ; sur Android, un écran. **Les notifications se demandent à la fin de ce parcours.** Rien ne propose l'installation aujourd'hui.

### 6. Ce qui change, le parcours de la mise à jour — `B-Change-*` [décidé]

Pour un compte qui existait avant la refonte, à la première connexion après la mise à jour. La migration est déjà faite.

1. « Relvo a changé. » — un design plus simple et épuré.
2. « Le principe reste le même. » — le dessin conversation, tâches, sujet.
3. « Le nouveau : l'activité. » — son arbre ; sur la bande, le nombre de boîtes et l'étincelle des instructions.
4. « Une activité est connectée. »
5. « Voici vos activités. » — reprises de ses dossiers. Une boîte partagée se vérifie : cases cochées, on en décoche une si elle ne sert pas cette activité.
6. « Nouveau : votre Bilan. »
7. « Vos repères ont bougé. » — Calendrier, dossiers, Canaux, valider et fermer, Préférences.
8. « Et beaucoup de corrections. » — contacts en double réunis, messages mieux compris, bon expéditeur sur chaque e-mail, recherche améliorée.

Les écrans 5 (vérification) et 7 (repères) sont des ajouts du concepteur [proposé].

## 7. Ce que Relvo fait autrement (`conception/05-ia.md`)

- Il range **par activité, puis par dossier** : d'après la boîte quand elle sert une seule activité, d'après le contenu quand elle en sert plusieurs.
- Il suit les **instructions de l'activité** concernée, en plus de celles qui valent partout.
- Il pose l'activité d'un contact d'après la messagerie où il écrit.
- Il propose des **dossiers types** selon le métier de l'activité.
- Il écrit **un seul texte** sur un sujet.
- Il crée des tâches qui portent **une action** : ouvrir le message, décider, répondre.
- Il parle en chemins « Activité › Dossier ».
- La première lecture d'une boîte porte sur les deux dernières semaines ; elle continue, Relvo fermé.
- Son historique dit ce que chaque échange a produit.
- Le principe posé en `05` §11.11, « la prise en main est le premier échange », est à réécrire : la prise en main devient des parcours. Les six diapositives de `/bienvenue` et le script (`packages/db/src/domain/questions.ts`, `SCRIPT_PRISE_EN_MAIN`) deviennent des parcours.

## 8. Le design system (`DESIGN.md`, `conception/design-system/`)

`DESIGN.md` décrit encore l'ancienne direction (« Instrument ») : à réécrire depuis les maquettes.

- **Modèle « Verre »**. Police **Manrope**. Violet de Relvo `#4A3FB5`. Encre `#1B1A24`, texte secondaire `#4D4F60`, rouge `#B3261E`.
- Fond : trois halos pastel (violet, bleu, pêche) sur `#F4F2FA`.
- Cartes et dock en verre : blanc à 55 %, liseré blanc, flou d'arrière-plan.
- Couleurs d'activité des maquettes : sarcelle `#0F9F8F`, rose `#C2417A`, bleu `#2F6FDE`. La palette complète proposée à l'utilisateur est à fixer.
- Bilan : la pression en orangé `#D9822B`, l'avance en vert `#2A9D6A`, l'étoile en or `#E0A100`.
- Le rouge sert à « en retard » et aux gestes qui effacent ; il ne sert pas à dire « arrivé ».
- Contraste : texte à 4,5:1 au moins. Zones de toucher de 44 px.
- Illustrations à main levée : encre `#1B1A24`, trait 2,2, aplats décalés de 2,5 px ; lilas `#CFC8FF`, sable `#F2D2B0`, papier `#FFFDF4`.

## 9. La migration des comptes existants

### Le terrain [décrit par le dirigeant]

Une dizaine d'utilisateurs, qui ont **tous plusieurs adresses e-mail et plusieurs entreprises**. L'un gère plusieurs magasins : un dossier par magasin et, dessous, des sous-dossiers (RH, compta, recette…). Un autre a relié sept adresses pour sept entreprises, avec un dossier par entreprise. Des comptes ont plus de 600 sujets actifs.

### Le plan [décidé]

1. Un **instantané** de l'organisation de l'utilisateur, avant tout.
2. Une **migration technique, tout automatisée**, qui met tout au bon format.
3. Un **rangement automatique** de ses dossiers dans la nouvelle organisation, au plus près de ce qu'il a voulu faire.
4. À sa prochaine connexion, **le parcours « Ce qui change »**.

### La règle de rangement [proposée, tirée des deux exemples]

- Un dossier de premier niveau → une **activité**, qui garde sa couleur.
- Ses sous-dossiers → ses **dossiers**. Les niveaux plus profonds remontent dans leur dossier de second niveau.
- Les instructions d'un dossier de premier niveau → celles de l'activité.
- Une boîte → l'activité où ses sujets étaient rangés. **Des sujets dans deux dossiers principaux → une boîte partagée**, que l'utilisateur vérifie dans le parcours.
- Un sujet sans dossier → l'activité de la boîte où est arrivée sa conversation.
- Un contact → l'activité de son dossier par défaut, ou de sa boîte.

### Les garde-fous [proposés]

- Une commande qui **simule avant d'exécuter**, dans la manière du dépôt (`reprise:simuler`, `nettoyage:simuler`), et sort par compte le rangement prévu, en agrégats. Relire les dix rapports avant d'exécuter.
- L'instantané est gardé : le rangement se rejoue si la règle évolue.
- Le compte migre **à sa première ouverture, un à la fois**, comme la bascule déjà en place (`basculerSiBesoin`) : un échec est journalisé et se reprend.
- L'utilisateur ne voit jamais l'état intermédiaire.
- **Les boîtes restent reliées** : personne ne repasse par Google.

### Les cas que la règle ne tranche pas [ouvert]

- Un dossier principal qui n'est pas une entreprise (« Personnel », « Fournisseurs ») devient quand même une activité : à corriger à la main, dans Activités ?
- Les sujets sans dossier venus de WhatsApp, quand il sert plusieurs activités.
- Les instructions et les connaissances des sous-dossiers.
- Le dossier « Général » et ses instructions.
- Les seuils : à partir de quelle part de sujets une boîte est-elle dite partagée ?

## 10. Hors périmètre et points ouverts

### Non dessiné

- Le **Backoffice** (`/admin`) : non prioritaire. Son entrée dans Paramètres pour les administrateurs reste à poser.
- L'écran « **E-mail vérifié** ».
- La migration d'une boîte vers le relais Google (« **Relier avec Google** »).
- Les **animations** (le bouton Relvo qui travaille, les transitions, une animation à la place d'un dessin).
- Les **captures de WhatsApp** (trois emplacements vides).
- La carte de première ouverture de l'accueil n'est pas à main levée.
- La tablette, l'ordinateur, le paysage.

### À trancher avant de construire

1. Les hypothèses de calcul du Bilan (§4.10).
2. Les cas de migration (§9).
3. Les connaissances et les instructions des sous-dossiers (§2).
4. La fiche d'un contact et l'invariant « purement informative » (§1).
5. Dans le parcours de mise à jour, l'écran 3 garde l'arbre ; la boutique n'est que dans « Découvrir Relvo ».
6. Sur les captures de Google, l'adresse et la photo du dirigeant sont floutées : à confirmer.
7. Le nom « Efficacité » : gardé, avec un doute exprimé ; « Avancement » avait été proposé.
8. La palette des couleurs d'activité, et la liste des métiers avec leurs dossiers types.

### Décidé depuis

- **La livraison se fait en une fois** (17 décembre 2026) : une branche longue, une seule mise en production, la migration compte par compte à la première ouverture.

### Hors de la refonte, mais à faire

- Les deux correctifs du document « Relvo — Correctifs à mener dans Claude Code » : le résumé du sujet qui se répète ; le mauvais nom d'expéditeur et « Répondre à ».
- La vérification de l'application par Google (M24), qui retirera l'avertissement.
- Le logo de Relvo sur l'écran de consentement de Google.
