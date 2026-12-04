# Journal des versions

<!-- Généré par scripts/generate-changelog.mjs (`pnpm changelog`).
     Ne pas éditer à la main. Depuis la reprise, une entrée s'écrit dans le
     pied « Client: » du commit ; avant elle, dans backlog/journal-client.md. -->

## 2026-12-04

- **Nouveau** — La fiche d'une tâche est redessinée : un en-tête violet avec le titre en grand, et deux grandes tuiles pour poser la date et l'heure d'un seul geste.
- **Nouveau** — Dans Conversations, vous filtrez aussi par sujet (avec ou sans), une ligne de couleur suit chaque sujet le long du fil, un e-mail déplié se replie, et la zone de réponse ne recouvre plus les messages. La fiche d'une tâche tient de nouveau dans l'écran.

## 2026-12-03

- **Nouveau** — Tous vos échanges avec une même personne se regroupent d'eux-mêmes en une seule conversation, sans rien avoir à faire de votre côté.
- **Nouveau** — Deux sujets qui parlent de la même chose se fusionnent d'un geste depuis la fiche, et Relvo vous signale ceux qui lui semblent proches.
- **Nouveau** — Quand vous répondez par e-mail, vous choisissez dans quel objet — ou vous en ouvrez un nouveau — et, dans un échange à plusieurs, si vous répondez à tous ou à une seule personne.
- **Nouveau** — Dans une conversation, chaque tâche se lit sous le message qui l'a fait naître, les sujets découpent le fil, et vos anciens e-mails se replient pour laisser voir le dernier.
- **Nouveau** — La page d'une conversation se lit comme la fiche d'un sujet : le fil, ses tâches, ses sujets. Vous y répondez toujours, et vous corrigez le rangement d'un message à un seul endroit, l'onglet Sujets.
- **Nouveau** — La liste de vos conversations dit maintenant ce qui attend une action de vous (« à traiter ») et ce qui reste à classer, et chaque ligne montre les sujets en cours.
- **Nouveau** — Le calendrier montre enfin vos tâches sans date, dans « À faire », et la feuille d'une tâche va à l'essentiel : le titre, la date et l'heure se changent d'un geste, tout s'enregistre seul.
- **Nouveau** — Quand vous détachez une conversation d'un sujet, ses tâches la suivent, et Relvo ne l'y rangera plus de lui-même.
- **Nouveau** — Un message qui porte une tâche encore à faire n'est plus effacé au bout de trente jours, et une tâche sans date que vous n'avez pas faite se retire d'elle-même au bout de deux mois.

## 2026-12-02

- **Nouveau** — Supprimer une boîte e-mail n'efface plus les messages qu'une autre de vos boîtes a reçus dans la même conversation.
- **Nouveau** — Dans l'échange avec Relvo, annuler la suppression d'une tâche la fait revenir exactement comme elle était.

## 2026-11-25

- **Nouveau** — Dans un groupe WhatsApp, quand quelqu'un répond à l'un de vos messages, Relvo le traite comme une mention : il lit l'échange et vous pose la tâche s'il y en a une.
- **Nouveau** — Un fichier que vous recevez plusieurs fois n'occupe plus qu'une seule place, et la page Usage vous montre la part de votre espace utilisée.
- **Corrigé** — Le badge « Automatique » devient « E-mail automatique » sur un e-mail, et « Message automatique » sur une conversation WhatsApp.
- **Corrigé** — Dans un groupe WhatsApp, les messages que vous écrivez depuis votre téléphone apparaissent désormais dans Relvo, comme ceux des autres.
- **Nouveau** — Les photos, vidéos et documents reçus par WhatsApp ne sont plus copiés d'office dans Relvo. Hors d'un sujet, une photo s'affiche en aperçu et se charge quand vous la touchez ; dès qu'un sujet prend le message, tout est gardé en entier.
- **Nouveau** — Relvo fait maintenant le ménage tout seul : un message que vous n'avez rangé dans aucun sujet s'efface de Relvo au bout de trente jours, un sujet fermé trente jours après sa fermeture. Ce qu'un sujet porte reste, et rien ne bouge dans votre boîte ni sur votre téléphone.

## 2026-11-24

- **Nouveau** — Relvo lit maintenant vos groupes WhatsApp deux fois par jour, le matin et à la mi-journée : quand une décision ou une demande vous y attend, il ouvre un sujet et vous prévient.
- **Nouveau** — Relvo regarde maintenant chaque groupe WhatsApp une fois : ceux qui n'ont rien de professionnel (famille, amis, loisirs) sont mis de côté d'eux-mêmes, les autres restent dans vos conversations.
- **Nouveau** — Quand on vous mentionne dans un groupe WhatsApp, Relvo lit aussitôt ce qui précède : si l'on vous demande quelque chose de professionnel, il ouvre un sujet et vous pose la tâche.
- **Nouveau** — Dans un groupe WhatsApp, une mention affiche maintenant le nom de la personne au lieu d'un numéro, et « @vous » quand c'est vous. Une arobase signale dans la liste les conversations où l'on vous interpelle.
- **Nouveau** — Dans Conversations, le conseil de Relvo se lit d'abord et en couleur — « À traiter » en vert, « À ignorer » en rouge — avant la nature. Relvo reconnaît maintenant les messages indésirables (spam, tentatives de fraude), et une conversation que vous avez ignorée le dit.
- **Nouveau** — Dans Conversations, chaque ligne porte maintenant deux badges : de quoi il s'agit, et ce que Relvo vous conseille (à considérer, à ignorer). La rangée de filtres par raison des conversations ignorées est retirée.
- **Nouveau** — Relvo ne met plus de côté une conversation WhatsApp sur un seul message, vous dit chaque lundi ce qu'il a ignoré dans la semaine, et la liste des conversations ignorées se filtre par raison.
- **Nouveau** — Une conversation ignorée indique désormais combien de messages elle n'a pas importés ; quand vous la réactivez ou la rattachez à un sujet, Relvo va rechercher ces messages et vous dit combien il en a retrouvé.
- **Nouveau** — Une conversation que vous ignorez, ou que Relvo écarte, ne reçoit plus ses nouveaux messages ni leurs photos : la réactiver ou la rattacher à un sujet la remet à jour à partir de ce moment.
- **Corrigé** — Relvo attend désormais une minute de silence avant de lire une série de messages WhatsApp, pour la lire en entier.

## 2026-11-15

- **Corrigé** — La fiche d'un sujet ou d'un dossier glisse plus posément : vous la voyez entrer, et repartir au retour.
- **Nouveau** — Quand vous ouvrez un sujet ou un dossier depuis la page Sujets, sa fiche arrive en glissant de la droite, et le bouton retour la fait repartir dans l'autre sens.
- **Corrigé** — Quand vous maintenez une ligne pour la déplacer, elle se soulève nettement — un peu plus grande, ombrée et cerclée de violet — pour vous montrer qu'elle est prête à être déplacée.
- **Corrigé** — Dans l'arborescence des sujets, la ligne que vous déplacez reste sous votre doigt, y compris quand la page défile, et vous pouvez de nouveau valider ou fermer un sujet d'un balayage.
- **Nouveau** — Dans l'arborescence de la page Sujets, vous pouvez déplacer un sujet ou un dossier en le glissant sur un autre dossier : maintenez la ligne un instant, puis déposez-la. Un bouton Annuler apparaît juste après.
- **Corrigé** — Dans l'arborescence des sujets, « Ajouter dans… » est maintenant en violet et bien visible, et le clavier ne recouvre plus la fenêtre d'ajout à son ouverture.
- **Nouveau** — Dans l'arborescence de la page Sujets, chaque dossier déplié se termine par « Ajouter dans… » : vous y créez un sujet ou un dossier en lui donnant simplement un nom.
- **Nouveau** — La page Sujets vous montre maintenant vos dossiers en arborescence, avec leurs sujets dedans : une pastille sur un dossier vous dit combien de ses sujets ont bougé. Vos instructions générales se donnent directement à Relvo, depuis l'échange.

## 2026-11-11

- **Corrigé** — Quand Relvo retrouve un message, toucher sa carte ouvre la conversation directement sur ce message, mis en évidence.
- **Nouveau** — Quand vous demandez à Relvo de retrouver un message, il cherche d'abord chez la personne que vous nommez, sans se laisser arrêter par un accent ou un pluriel, et ne vous montre que le message qu'il retient.
- **Corrigé** — L'onglet Documents d'un sujet montre maintenant toutes les pièces jointes reçues dans ses conversations, y compris celles déjà arrivées.
- **Corrigé** — Un e-mail reçu avec plusieurs pièces jointes les affiche maintenant toutes, et chaque fichier se reconnaît à son icône : PDF en rouge, Excel en vert, Word en bleu.
- **Nouveau** — Un fichier Excel reçu s'ouvre maintenant dans Relvo, en tableau, avec ses onglets ; tout autre fichier vous propose « Ouvrir avec… » et « Télécharger ».

## 2026-11-01

- **Corrigé** — Votre réponse WhatsApp envoyée depuis Relvo apparaît dans la conversation, même sur un fil où une réponse plus ancienne s'était perdue.
- **Corrigé** — Dans la liste des sujets, le titre est un peu plus petit, pour voir à l'usage.
- **Corrigé** — Dans Relvo, l'historique ne liste plus que vos échanges, sans pastille ; et quand Relvo lit encore une boîte, sa ligne en tête de l'échange respire pour le dire.
- **Nouveau** — Relvo ne mélange plus ce qu'il a à vous dire avec votre discussion : la prise en main, la lecture d'une boîte, une question sur un sujet sont chacune un échange à part, listées en tête quand vous ouvrez Relvo, et la notification vous y mène directement.
- **Nouveau** — Quand vous maintenez le disque Relvo pour parler, des ondes violettes partent de votre pouce et traversent l'écran : on voit que Relvo écoute.
- **Nouveau** — Quand vous maintenez le disque Relvo pour parler, tout l'écran se met à l'écoute et votre téléphone vibre, dans l'application comme depuis le dock.
- **Nouveau** — Quand Relvo ouvre un nouveau sujet à partir d'un message reçu, votre téléphone vous prévient ; un appui ouvre le sujet. Pendant la lecture d'une boîte qu'on vient de relier, rien ne sonne.
- **Nouveau** — Vous pouvez parler à Relvo depuis n'importe quelle page : maintenez le disque violet du bas, dites ce que vous voulez, relâchez. Relvo reçoit votre demande et vous répond dans un nouvel échange.
- **Corrigé** — Dans la liste des sujets, les titres restent gros et sur deux lignes, mais un cran plus petits, pour un meilleur équilibre.
- **Corrigé** — Une tâche s'ouvre directement sur son contenu : son titre en tête, un crayon pour le récrire, la date et l'heure qui se changent d'un appui.
- **Nouveau** — La liste des sujets est plus lisible en voiture ou debout : les titres sont plus gros, tiennent sur deux lignes et ne sont plus coupés.
- **Nouveau** — Un appui sur une tâche l'ouvre pour la lire, avec un bouton « Voir le message d'origine » qui vous amène au message dont elle vient ; « Modifier » reste à portée.
- **Corrigé** — Quand vous répondez à un message WhatsApp depuis Relvo, votre réponse apparaît maintenant dans la conversation, comme celle que vous écrivez depuis votre téléphone.
- **Corrigé** — Dans Safari sur iPhone, sans installer Relvo sur l'écran d'accueil, la barre du bas (Accueil, Calendrier, Relvo, Sujets, Conversations) est de nouveau visible.

## 2026-10-29

- **Nouveau** — Si votre boîte était reliée par l'intermédiaire, Relvo vous propose de la relier à nouveau avec Google, quand vous voulez : vos conversations et vos sujets restent, rien ne se perd.
- **Nouveau** — Quand vous écrivez le premier à un contact depuis un sujet, Relvo propose d'office la boîte par laquelle il vous joint, et vous pouvez en choisir une autre. Sa fiche le dit aussi. Après votre première boîte, Relvo vous demande une fois si vous en avez une autre à lui confier.
- **Nouveau** — Depuis une boîte reliée par Google, votre réponse part de votre adresse et arrive chez votre interlocuteur dans le fil de son e-mail, comme si vous aviez répondu depuis Gmail. La conversation ne la montre qu'une fois.

## 2026-10-28

- **Nouveau** — Dès qu'une boîte Gmail est reliée, Relvo lit le courrier des deux dernières semaines et ouvre vos premiers sujets, comme avant. Une boîte reliée ces derniers jours démarre sa lecture à votre prochaine visite de la page Canaux.
- **Nouveau** — Un e-mail qui arrive dans une boîte reliée par Google entre dans Relvo en quelques secondes, avec ses pièces jointes, et un e-mail que vous envoyez depuis Gmail rejoint le sujet comme une réponse. En attendant la lecture des deux dernières semaines, la carte de la boîte vous le dit clairement.
- **Nouveau** — Relier une boîte e-mail se fait désormais par Google : un bouton, un rappel que la boîte doit se lire dans Gmail (votre adresse professionnelle aussi), puis l'autorisation Google. Outlook et les autres boîtes ne sont plus proposés ; vos boîtes déjà reliées continuent comme avant.
- **Nouveau** — Vous pouvez relier plusieurs boîtes e-mail à votre compte, jusqu'à dix : le bouton « Relier une autre boîte e-mail » reste sur la page Canaux tant qu'il y a de la place.
- **Nouveau** — Relvo a son adresse : l'application est sur app.relvo.net, et relvo.net présente Relvo avec sa politique de confidentialité et ses conditions d'utilisation. L'ancienne adresse vous y conduit ; réinstallez l'application depuis la nouvelle adresse et réactivez les notifications.

## 2026-10-27

- **Corrigé** — Dans un dossier, chaque sujet n'affiche plus le nom du dossier en double, et si un dossier ne peut pas être déplacé, Relvo vous dit pourquoi.
- **Nouveau** — Dans un dossier, l'onglet Connaissances vous laisse déposer un PDF, une image ou un texte ; il apparaît « à lire », et Relvo le lira pour ce dossier.
- **Nouveau** — Pour ranger un sujet, glissez sa ligne vers la droite dans un dossier, ou tapez son dossier en haut de sa fiche : la même feuille montre vos dossiers en arbre, un tap suffit, et vous pouvez annuler.
- **Nouveau** — Un dossier s'ouvre sur sa description, que Relvo lit pour y ranger vos sujets, puis sur quatre onglets, Dossiers, Sujets, Instructions, Connaissances, chacun avec son bouton d'ajout.
- **Nouveau** — La page Dossiers montre tous vos dossiers en arbre, Général en tête ; le triangle à gauche replie une branche, la ligne ouvre le dossier.
- **Nouveau** — Vos affaires s'appellent désormais vos sujets, rangés dans vos dossiers ; la page Mémoire s'appelle Dossiers, et les fichiers d'un dossier, ses connaissances.
- **Nouveau** — Relvo parle de dossiers, range vos affaires au bon endroit dans vos dossiers, et vous pouvez lui demander de lister, créer ou déplacer un dossier et d'y ranger une affaire.
- **Nouveau** — Vous rangez vos affaires dans des domaines, et des domaines dans des domaines : la Mémoire s'ouvre en arborescence, chaque affaire affiche son chemin, et le filtre des Affaires montre un domaine avec tout ce qu'il contient.
- **Nouveau** — Vos domaines peuvent maintenant contenir d'autres domaines, sur trois niveaux ; une consigne ou un document donnés à un domaine valent pour tout ce qu'il contient.

## 2026-10-21

- **Corrigé** — Les pièces jointes d'un e-mail reçu sont retrouvées même quand l'agrégateur ne les détaillait pas dans la liste du courrier, et celles qui manquaient peuvent être rattrapées sur une conversation.
- **Corrigé** — Depuis le backoffice, la suppression d'un compte qui a déjà lu beaucoup de courrier aboutit, et si quelque chose échoue vous le lisez à l'écran au lieu d'un silence.
- **Nouveau** — Relvo travaille dès l'ouverture de votre compte sans rien avoir à activer, et il vous propose lui-même d'activer les notifications sur votre téléphone à la fin de la prise en main — vous retrouvez la proposition sur l'accueil tant qu'elles ne sont pas activées.
- **Nouveau** — Après les diapositives de bienvenue, Relvo vous pose directement ses questions — votre métier, vos domaines, une première règle — avant de vous demander la boîte à lire, et si votre métier n'est pas dans la liste il vous demande lequel.
- **Corrigé** — Si vous quittez la page de connexion de votre boîte avant la fin, le canal n'est plus bloqué — un bouton « Connecter » vous permet de reprendre —, et pendant que Relvo lit votre courrier vous le voyez travailler depuis l'accueil, la page des canaux et le bouton Relvo.
- **Corrigé** — Un e-mail que vous êtes en train d'écrire dans Gmail n'apparaît plus dans Relvo en plusieurs morceaux ; seul l'e-mail envoyé compte.
- **Corrigé** — Quand vous répondez depuis Gmail, Outlook ou WhatsApp plutôt que depuis Relvo, votre réponse rejoint l'affaire, et le rendez-vous que vous proposez ou la décision que vous prenez sont pris en compte.
- **Corrigé** — Quand vous répondez à un contact directement depuis WhatsApp, Relvo le voit : la tâche de réponse se coche, et quand votre interlocuteur confirme, le rendez-vous se pose dans votre calendrier.
- **Corrigé** — Un long message WhatsApp s'affiche désormais en entier dans la conversation, plus rien n'est coupé.

## 2026-10-20

- **Nouveau** — Relvo lit vos conversations WhatsApp directes comme vos e-mails : une affaire s'ouvre à réception, avec ses tâches. Les groupes restent à votre main.
- **Nouveau** — Pendant que Relvo lit votre courrier, il vous propose les domaines habituels de votre métier à garder d'une coche, et dès que plusieurs affaires parlent de la même chose, il vous propose d'en faire un domaine et de les y ranger.
- **Nouveau** — Pendant que Relvo lit votre courrier, l'échange vous montre les affaires qu'il ouvre et vous explique en deux phrases ce qu'est une affaire et une tâche ; quand il a fini, il vous le dit et vous demande si cela ressemble à votre activité. Vous pouvez aussi lui demander où il en est.
- **Nouveau** — Dès que vous reliez une boîte, Relvo lit le courrier des deux dernières semaines tout de suite et en entier : vous voyez les affaires s'ouvrir à mesure, dans l'échange comme dans Canaux.

## 2026-10-19

- **Nouveau** — Dans l'échange, Relvo répond désormais à « qu'est-ce que j'ai lundi prochain ? », « mes affaires avec Karim », « qu'est-ce que je t'ai dit sur les livraisons ? », « qu'est-ce qui est à trier ? » ou « qu'est-ce que Karim m'a envoyé sur WhatsApp ? » : il cherche par jour, par personne, par domaine, par canal, et il vous demande de préciser quand un nom désigne plusieurs contacts.
- **Corrigé** — Dans l'échange, Relvo retrouve vos messages par jour (« ai-je reçu un e-mail aujourd'hui ? »), par expéditeur ou sans critère, et il vous donne l'heure de réception à l'heure française.
- **Nouveau** — Dans l'échange avec Relvo, maintenez le micro, parlez, relâchez : votre demande part aussitôt, sans étape de relecture. Dès que vous tapez, le micro laisse la place au bouton d'envoi.
- **Nouveau** — Dans l'échange avec Relvo, vous pouvez dicter votre demande : un appui sur le micro, vous parlez, le texte s'écrit dans le champ, et vous le relisez ou le corrigez avant d'envoyer.
- **Corrigé** — Sur iPhone, la zone claire qui apparaissait ou scintillait parfois sous la barre du bas a disparu.
- **Nouveau** — L'inscription à Relvo reste libre, mais votre accès s'ouvre quand nous validons votre demande : vous recevez alors un e-mail pour vous connecter.
- **Nouveau** — Dans Préférences, activez les notifications sur votre téléphone : vous recevez le brief du matin — réponses attendues, urgences, tâches du jour — et les questions de Relvo, même application fermée.

## 2026-10-15

- **Corrigé** — L'échange avec Relvo ne se bloque plus après quelques messages : vous pouvez enchaîner les questions et les demandes dans un même échange.
- **Nouveau** — Relvo vous dit quand il s'arrête avant la fin et quoi faire si quelque chose ne passe pas — session expirée, pas de réseau — sans jamais perdre ce que vous aviez écrit. Les questions simples lui coûtent moins cher.
- **Nouveau** — Relvo vous pose désormais ses questions : un badge sur son bouton, la question dans l'échange avec des réponses à choisir, et ce qu'il retient de votre réponse. À la première ouverture, il vous demande votre métier et une règle à toujours suivre.
- **Nouveau** — Relvo se souvient de votre échange en cours : si vous revenez dans les cinq minutes, vous le retrouvez où vous l'aviez laissé. Vos dix derniers échanges, titrés, sont dans l'historique, sur votre appareil.
- **Nouveau** — Relvo peut maintenant agir pour vous dans l'échange : ouvrir ou régler une affaire, la marquer urgente, modifier ou cocher une tâche, préparer un brouillon de réponse, retenir une instruction, retrouver un message. Chaque geste s'annule d'un appui pendant quelques minutes.
- **Nouveau** — Dans l'échange, Relvo vous montre vos affaires et vos tâches telles qu'elles apparaissent ailleurs dans l'application, et vous dit en une phrase ce qu'il a trouvé ou fait.
- **Nouveau** — Relvo vous répond dans l'échange : il lit vos affaires, vos tâches et vos contacts, résume une affaire, et crée une tâche ou un rendez-vous quand vous le lui demandez.
- **Nouveau** — Relvo ne parle plus de « sujets » mais d'« affaires » : l'onglet, les listes, les messages et les écrans de bienvenue emploient le mot que vous utilisez.
- **Nouveau** — Les écrans de bienvenue parlent avec vos mots : ce que Relvo fait d'un e-mail, ce qu'il retient de ce que vous lui dites.
- **Nouveau** — À votre première connexion, Relvo se présente en quelques écrans à faire glisser, puis vous invite à relier votre boîte e-mail. Tant qu'aucune boîte n'est reliée, chaque page vide vous dit par où commencer, et la page Canaux montre où en est la lecture de votre courrier.
- **Nouveau** — Les écrans s'ouvrent et les listes apparaissent avec un mouvement court et net ; un bouton répond sous le doigt ; si votre téléphone est réglé en « réduire les animations », Relvo le respecte.
- **Corrigé** — Créer un sujet à la main fonctionne de nouveau sur tous les comptes, un titre très long ne remplit plus l'écran, et un compte qui n'a encore rien reçu est guidé vers la connexion de sa boîte depuis Conversations.
- **Nouveau** — Le violet du haut de chaque écran fond vers le blanc plus loin, sous les premières cartes, comme sur les planches validées ; la fiche d'un contact s'ouvre sur son portrait, son nom et son rôle, avec ce que Relvo a retenu de lui, puis toutes ses coordonnées.
- **Corrigé** — Les écrans poussés (conversation, sujet, contact) prennent moins de hauteur en tête, le violet du haut fond plus doucement vers le blanc, les compteurs des onglets d'un sujet sont posés sur leurs icônes, une tâche créée depuis le Calendrier se propose au jour sélectionné, et la fiche d'un contact affiche de nouveau tous ses champs.
- **Nouveau** — Les pages Canaux, Profil, Préférences, Usage et l'écran de connexion sont plus simples : un seul bouton pour relier votre boîte, des champs plus faciles à toucher, et plus de réglages qui ne font rien.
- **Nouveau** — Dans le Calendrier, les couleurs des domaines sont les mêmes que partout, les trois chiffres du haut correspondent aux listes, et une tâche se coche plus facilement ; l'écran Relvo s'ouvre sur sa parole et ne vous propose plus de sujets qui ne sont pas les vôtres.
- **Nouveau** — Dans la Mémoire et les Contacts, les écrans sont plus légers et rien n'y est dit deux fois ; sur la fiche d'un contact, vous retrouvez la barre du bas avec Relvo, et un numéro de téléphone s'appelle d'un appui.
- **Nouveau** — Dans Sujets, chaque ligne est plus lisible et rien n'y est dit deux fois ; sur la fiche d'un sujet, le domaine se change depuis le haut de l'écran, les onglets portent leur nom, une tâche en retard apparaît barrée en rouge, et le journal ne se remplit plus d'une ligne à chaque fois que vous ouvrez la fiche.
- **Nouveau** — Dans Conversations, la liste est plus lisible et rien n'y est dit deux fois ; dans un fil, le bouton d'envoi ne promet plus une dictée qui n'existe pas, le sujet suivi s'affiche avec son domaine, et détacher un fil vous demande confirmation.
- **Nouveau** — La page d'accueil est plus légère : les chiffres d'activité ne dominent plus ce qui attend votre décision, rien n'y est dit deux fois, et Relvo vous dit « Bonsoir » après 18 h.

## 2026-10-14

- **Corrigé** — Sur la fiche d'un sujet, le R de la pastille Relvo est bien centré dans sa bulle.
- **Corrigé** — Dans la Mémoire, les documents d'un domaine et la mention « Désactivée » suivent la nouvelle apparence.
- **Corrigé** — Sur le Calendrier, les jours de la semaine et les tâches du mois sont écrits un peu plus grand.
- **Corrigé** — Dans une conversation, les initiales des interlocuteurs et les petites mentions sont un peu plus grandes et plus lisibles.
- **Nouveau** — Sur la fiche d'un sujet, les titres « Résumé » et « Tâches » ont la même forme que sur l'accueil, et le brouillon préparé par Relvo s'affiche dans un bloc violet pâle.
- **Nouveau** — La liste des contacts tient dans une seule carte, les lettres de l'alphabet en lignes grises entre les noms.
- **Corrigé** — Le haut des écrans reste bien violet derrière les textes blancs ; sur la fiche d'un sujet, la référence et l'état se lisent à nouveau.
- **Nouveau** — Les icônes du menu, des canaux, des contacts et de la fiche d'un sujet sont désormais pleines, comme celles de la barre du bas ; les suggestions de l'échange avec Relvo deviennent des boutons blancs.
- **Nouveau** — Sur la page Sujets, la liste redevient une seule carte aux lignes séparées d'un filet, sans reflet vert ou rouge entre deux sujets ; sur l'accueil, un chiffre d'activité à zéro s'efface en gris ; la suggestion « Ce sujet est-il réglé ? » prend la couleur de Relvo.
- **Corrigé** — La barre du bas s'arrondit en douceur autour du bouton Relvo, qui en fait partie.
- **Corrigé** — Le bouton Relvo, au centre de la barre du bas, est plus grand et fait corps avec elle.
- **Corrigé** — Le haut de chaque écran respire sous la barre d'état de votre téléphone, le titre et les boutons tiennent sur une ligne, et le bouton Relvo est posé dans la barre du bas, plus basse.
- **Nouveau** — Le Bilan, la Mémoire, les Contacts, les Canaux, les Préférences, l'Usage, la Recherche et l'écran de connexion ont leur nouveau visage : l'application entière est désormais dans sa nouvelle direction.
- **Nouveau** — Dans une conversation, vos messages sont bleus, ceux de vos interlocuteurs ambre clair, et la zone de réponse est blanche avec le bouton violet pour dicter ou envoyer.
- **Nouveau** — Le menu, la fiche d'un sujet et l'échange avec Relvo ont leur nouveau visage, dans la continuité de l'accueil.
- **Nouveau** — Sujets, Calendrier et Conversations ont leur nouveau visage : les compteurs du haut se choisissent d'un tap, le compteur actif est cerclé, chaque sujet porte la couleur et le nom de son domaine sur sa tranche.
- **Nouveau** — L'accueil a son nouveau visage : un ciel étoilé en haut, vos nouvelles dans un bloc violet, les sujets qui vous attendent en cartes à faire défiler, et la barre de navigation noire qui flotte en bas avec le bouton Relvo au centre.
- **Nouveau** — L'application change de peau : fond blanc, police plus fine, violet de Relvo partout. Les écrans sont redessinés un par un dans les jours qui viennent.

## 2026-09-21

- **Corrigé** — Quand un message dit « j'arrive dans 1h » ou « demain matin », Relvo cale désormais le rendez-vous sur l'heure française, à la bonne heure.
- **Corrigé** — Le badge de vos canaux n'affiche plus « En attente » sur une boîte qui reçoit bien son courrier, et le bouton Reconnecter ne s'affiche que quand il sert.

## 2026-09-20

- **Corrigé** — Sur le Calendrier, Semaine / Mois tient sur la ligne du titre, et la page Conversations s'ouvre sur le menu comme les autres.
- **Nouveau** — Toutes les pages du menu s'ouvrent depuis le même bouton en haut à gauche. Canaux, Profil, Préférences et Usage sont désormais quatre pages distinctes, sans page Réglages intermédiaire.
- **Nouveau** — Votre accueil vous dit ce que Relvo a fait depuis votre dernière visite et ce qui vous attend. Le Calendrier réunit la semaine et le mois. Le menu ouvre le Bilan, la Mémoire et votre Usage — ces deux derniers chiffres sont pour l'instant des exemples, la page le précise.
- **Nouveau** — Relvo est désormais au centre de la barre du bas, sous votre pouce, sur toutes les pages. Contacts et Réglages passent dans un menu à gauche de l'en-tête.
- **Nouveau** — Quand vous connectez votre boîte e-mail, Relvo lit le courrier des trente derniers jours pendant la nuit : au matin, vos affaires en cours sont déjà ouvertes et les sources sans intérêt mises en sourdine.
- **Nouveau** — Sous un brouillon préparé par Relvo, une ligne « Basé sur » vous dit sur quelles instructions ou documents il s'appuie.

## 2026-09-18

- **Corrigé** — Sur la fiche d'un sujet, le panneau s'appelle « Résumé » et sa première ligne « Description ».
- **Corrigé** — Dans une conversation de groupe, l'en-tête ne liste plus les membres : un appui sur « WhatsApp · N membres » les affiche, avec la possibilité d'enregistrer chacun.
- **Corrigé** — Dans une conversation, ce que vous avez décidé reste affiché comme le formulaire d'origine, avec le choix retenu. Quand vous cochez la dernière tâche d'un sujet, il sort de l'attente et Relvo vous propose de le clore.
- **Corrigé** — L'en-tête d'une conversation prend deux fois moins de place. Quand vous écrivez qu'une livraison est reçue ou qu'une intervention est faite, Relvo coche la tâche correspondante et peut vous proposer de clore le sujet.
- **Corrigé** — Sur un téléphone en mode sombre, le message qui s'affiche après la fermeture d'un sujet est de nouveau lisible.
- **Corrigé** — La conversation s'ouvre sur le dernier message, son en-tête reste visible quand vous faites défiler, et les membres d'un groupe se replient. Les questions de Relvo sont en violet, distinctes des messages, et ce que vous avez décidé reste lisible dans le fil après l'envoi. Quand votre réponse rend des tâches inutiles — une intervention annulée, une pièce qu'on ne commande plus —, Relvo les retire et le note dans le journal. Un contact reçu sans nom est complété depuis sa signature, avec son téléphone et son e-mail. La fenêtre de confirmation de fermeture d'un sujet est de nouveau lisible.

## 2026-09-16

- **Corrigé** — Dans le formulaire de décisions, cocher la dernière réponse ne lance plus la rédaction : Relvo n'écrit qu'à votre appui sur « Rédiger la réponse ».
- **Nouveau** — Quand un message vous demande une décision — valider un devis, choisir une option, donner un créneau —, Relvo vous la pose en questions à cocher dans la conversation, juste au-dessus de la zone de réponse. Une fois répondu, il rédige la réponse ; vos décisions restent lisibles sur la tâche. Vous pouvez toujours ignorer les questions et écrire vous-même.
- **Nouveau** — Sur la fiche d'un sujet, la description est un bloc à part entière — le résumé, où on en est, la prochaine étape — et quand vous répondez depuis Relvo, elle se met à jour d'elle-même. Dans une réponse préparée par Relvo, les choix se voient comme des boutons, une phrase conditionnelle se garde ou se retire d'un appui, et le fil reste lisible pendant que vous rédigez.
- **Nouveau** — Dans une réponse préparée par Relvo, un choix laissé entre crochets se tranche d'un appui : touchez-le, ses options apparaissent, ou choisissez « Réécrire ». La fiche d'un sujet montre où on en est, la prochaine étape et ce qu'on attend, et ses tâches se lisent de la plus récente à la plus ancienne.
- **Corrigé** — Sur la fiche d'un sujet, « Résumé » et « Tâches » sont clairement nommés, et l'avancement des tâches s'affiche de nouveau dès la première.
- **Nouveau** — Quand un sujet semble réglé, Relvo propose de le valider depuis sa fiche — et le résumé, l'urgence et les tâches s'y lisent d'un coup d'œil.
- **Corrigé** — La fiche d'un sujet est plus lisible : le titre et son état en tête, le contexte (domaine, interlocuteur, urgence) en petites puces, puis le résumé et les tâches, qui sont ce que vous venez lire.
- **Corrigé** — Quand un contact vous annonce une intervention, une livraison ou un rendez-vous à une date, Relvo crée la tâche à cette date et cette heure, même s'il n'y a rien à répondre. La fiche du sujet montre maintenant ses marqueurs (En attente, À valider ?) et avec qui vous dialoguez.
- **Nouveau** — Quand un contact vous répond sur une affaire suivie, Relvo la relit : il met à jour où vous en êtes, ajoute ce qu'il y a à faire, vous signale quand vous attendez un tiers et vous propose de valider l'affaire quand tout est réglé.

## 2026-09-15

- **Corrigé** — Votre réponse envoyée depuis une conversation apparaît maintenant dans cette conversation, même quand le sujet ne porte pas le même titre que l'e-mail.
- **Corrigé** — Sur la fiche d'un sujet, le résumé et les tâches sont alignés et titrés de la même façon. Quand Relvo rédige votre réponse, la zone s'élargit, l'attente est animée, et les choix qu'il vous laisse entre crochets sont surlignés : l'envoi attend que vous les ayez tranchés.
- **Nouveau** — Sur une tâche qui appelle une réponse, un bouton « Répondre » ouvre la conversation avec un brouillon rédigé par Relvo, que vous modifiez et envoyez ; l'envoi coche la tâche tout seul.
- **Nouveau** — La page d'un sujet montre directement ses tâches sous le résumé ; le journal passe en dernier onglet ; une conversation suivie par un sujet n'affiche plus l'avis de tri en tête, et le contact créé par Relvo prend le nom et l'entreprise lus dans la signature.
- **Corrigé** — Sur la fiche d'un sujet, le résumé de Relvo tient en une phrase et la prochaine étape s'affiche en dessous ; le domaine et l'urgence sont en tête de fiche.
- **Nouveau** — Quand Relvo ouvre un sujet, il vous dit où on en est, ce qu'il reste à faire et pour quand ; chaque tâche qu'il propose explique pourquoi, et d'après quel précédent ou quelle consigne.
- **Nouveau** — Relvo reconnaît vos expéditeurs : une adresse déjà écartée plusieurs fois est ignorée d'office, et la réponse d'un contact que vous attendiez sur un sujet rejoint ce sujet sans passer par l'analyse.
- **Nouveau** — Sous chaque conversation lue, Relvo dit maintenant « À traiter », « À considérer » ou « Rien à faire », et de quoi il s'agit : professionnel, publicité, automatique ou personnel. Un accusé de réception attendu rejoint son sujet au lieu d'être ignoré, et un e-mail reçu d'une adresse portant votre nom n'est plus pris pour un message que vous auriez envoyé.

## 2026-09-14

- **Nouveau** — Dans Conversations, chaque onglet porte une pastille : le nombre de conversations à trier, et ce que Relvo a rangé dans Suivies et Ignorées depuis votre dernier passage.
- **Nouveau** — Relvo range désormais de lui-même les messages qu'il juge sans suite (publicité, automatiques…) dans vos conversations ignorées, vous dit sur chaque fil ce qu'il en pense et pourquoi, et l'onglet Conversations résume ce qu'il a fait ces sept derniers jours.
- **Nouveau** — Les filtres et les compteurs cliquables ont désormais la même allure quand ils sont sélectionnés : violet plein, lisible d'un coup d'œil.
- **Nouveau** — Dans vos Réglages, onglet Préférences, un interrupteur « Assistant Relvo » vous laisse activer ou couper le travail de Relvo sur vos messages reçus.
- **Nouveau** — L'application adopte une allure plus sobre et plus lisible : violet profond, barres translucides, une seule police, et une page de connexion qui dit ce que Relvo est.
- **Nouveau** — Une fois le tri automatique activé sur votre compte, un e-mail qui mérite un suivi devient de lui-même un sujet titré et classé, et les envois automatiques ou publicitaires sont marqués comme tels.

## 2026-09-11

- **Corrigé** — Sur mobile, la page de suivi défile de nouveau jusqu'en bas.

## 2026-09-07

- **Nouveau** — Une conversation se classe ou s'ignore d'un simple glissement de doigt, directement depuis la liste.
- **Corrigé** — Sur Android, le clavier ne recouvre plus la zone de saisie d'un message.
- **Corrigé** — Au glissement, la couleur et le mot affichés correspondent enfin à l'action qui va se produire.

## 2026-07-29

- **Nouveau** — Une conversation e-mail suit désormais le groupe de personnes qui y participent : ajouter quelqu'un en copie ne crée plus un second fil en double.

## 2026-07-28

- **Nouveau** — La fiche d'un contact s'ouvre en plein écran, avec tous ses numéros et toutes ses adresses e-mail visibles d'un coup.
- **Nouveau** — Un message entrant reconnaît son expéditeur même s'il arrive d'un numéro ou d'une adresse secondaire.
- **Nouveau** — Les contacts prennent leur place dans le menu du bas, à côté des conversations.
- **Corrigé** — Un contact enregistré après coup est reconnu dans les conversations déjà ouvertes.
- **Corrigé** — Le fil de citation d'un e-mail n'apparaît plus au milieu du message reçu.

## 2026-07-27

- **Nouveau** — Un canal déconnecté se reconnecte sans perdre les messages déjà reçus.
- **Corrigé** — Un envoi ou une connexion qui échoue vous le dit clairement, au lieu d'échouer en silence.

## 2026-07-24

- **Nouveau** — Un sujet réunit ses conversations, ses documents et ses informations dans des onglets séparés.
- **Nouveau** — Vos sujets se trient par état : ouverts, validés, fermés.
- **Nouveau** — Votre journée s'ouvre sur trois vues : l'agenda, ce qui est en retard, ce qui reste à trier.

## 2026-07-22

- **Nouveau** — Un fil e-mail devient un sujet d'un seul geste.
- **Nouveau** — Un échange WhatsApp se suit à partir du message que vous désignez, et se referme quand l'affaire est close — le reste de la discussion ne vient pas s'y mêler.
- **Nouveau** — Les e-mails s'affichent avec leur mise en forme d'origine, images comprises.

## 2026-07-20

- **Nouveau** — Chaque message est rangé à son arrivée dans la conversation qui lui revient : par objet pour un e-mail, par interlocuteur pour WhatsApp.
- **Nouveau** — Les groupes WhatsApp sont reconnus comme tels, et affichés sous le nom du groupe.

## 2026-07-18

- **Nouveau** — WhatsApp entre dans Relvo par le même chemin que l'e-mail : vos messages, vos photos et vos documents y arrivent, et vous répondez sans changer d'application.
- **Nouveau** — Les photos reçues s'affichent directement dans le fil de la conversation.

## 2026-07-17

- **Nouveau** — Votre boîte e-mail entre dans Relvo, et vous y répondez depuis votre vraie adresse : vos interlocuteurs ne voient aucune différence, et vos réponses se retrouvent dans vos messages envoyés.
- **Nouveau** — Un e-mail entrant rejoint tout seul le sujet auquel il se rapporte, d'après son objet et son expéditeur.
- **Nouveau** — Les pièces jointes s'ouvrent sans quitter l'application : une image en plein écran, un PDF page à page.
- **Nouveau** — Un canal de messagerie se retire des réglages quand vous n'en voulez plus.

## 2026-07-15

- **Nouveau** — Les documents reçus — factures, devis, bons de livraison — sont conservés durablement et restent consultables depuis leur sujet, y compris après sa clôture. Ils sont stockés en Europe.

## 2026-06-28

- **Nouveau** — L'accueil devient votre page de tâches : ce qui est prévu, ce qui est en retard, ce qui reste à trier.
- **Nouveau** — Votre semaine s'affiche en agenda, et une tâche se déplace d'un jour à l'autre en la faisant glisser.
- **Nouveau** — Un sujet montre ses échanges séparés par interlocuteur, et vous répondez à la bonne personne depuis le sujet.
- **Corrigé** — Sur iPhone, l'application garde sa hauteur au démarrage, reste en portrait et ne se dézoome plus par accident.

## 2026-06-27

- **Nouveau** — Relvo s'ouvre depuis un bouton en haut de l'écran, présent sur toutes les pages.
- **Nouveau** — Votre fil se filtre d'un geste : urgents, nouveaux, ou par domaine d'activité.
- **Corrigé** — Sur iPhone, l'écran ne rebondit plus et ne laisse plus de bande blanche sous la barre du bas.

## 2026-06-26

- **Nouveau** — Vos contacts ont leur annuaire : recherche, classement alphabétique, création d'une fiche.
- **Nouveau** — Chaque domaine d'activité porte son logo et ses consignes, que vous modifiez vous-même.
- **Nouveau** — Une tâche se crée et se modifie sans quitter l'écran où vous êtes.

## 2026-06-24

- **Nouveau** — Relvo s'installe sur votre téléphone comme une véritable application, avec son icône sur l'écran d'accueil et son plein écran.
- **Nouveau** — Les écrans du quotidien sont en place : vos actions du jour, vos sujets, vos conversations, vos contacts.

## 2026-06-17

- **Nouveau** — La structure de votre espace de travail est posée : un sujet regroupe une affaire, ses échanges, ses tâches et les décisions prises.

## 2026-06-11

- **Nouveau** — Votre compte est protégé par un mot de passe, et vos données ne sont accessibles qu'à vous.
