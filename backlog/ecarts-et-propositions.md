# Écarts et propositions

> **Le seul endroit du dépôt où l'historique d'une décision est à sa place.** `conception/`
> décrit l'état actuel et n'a le droit de porter ni date, ni « décision du… », ni concept mort.
> Tout cela vit ici.
>
> Chaque entrée porte un **statut** : `tranché` · `proposé` · `bloqué`. Une entrée tranchée ne
> se supprime pas — c'est sa raison d'être.

---

## Décisions tranchées

### Pas de backend découplé

**`tranché`** · Le plan initial prévoyait un second déployable avec sa propre couche
d'authentification entre services. Écarté : pour un produit où un compte correspond à un humain,
sans besoin d'API publique ni de montée en charge indépendante, le découplage n'ajoute qu'un
runtime, un déploiement et de la plomberie d'authentification — sans bénéfice.

Toute mention d'un backend séparé ou d'une authentification entre services dans un document
ancien est caduque.

### Un agrégateur managé pour l'e-mail et la messagerie

**`tranché`** · Remplace à la fois un montage de redirection e-mail et un **processus permanent**
maison pour la messagerie.

Trois exigences ont porté la décision : l'envoi **depuis la vraie adresse de l'utilisateur**
(non négociable, et ce que ne permet pas une simple redirection), le **multi-fournisseur** sans
audit de sécurité lourd, et une **connexion en un clic**. Un seul fournisseur unifie les deux
canaux, ce qui fait partager l'intégration entre deux épiques.

**Conséquence structurante** : la messagerie devient un webhook serverless comme l'e-mail. **Le
processus permanent disparaît**, et avec lui le second déployable — d'où la suppression de
`apps/worker` et la perte de justification de `packages/`.

**Ce qui a été retenu contre l'alternative crédible** : elle ne couvrait pas la messagerie.

⚠️ **Ce que le fournisseur n'ôte pas** : le **risque lié aux conditions d'utilisation** de la
messagerie. Il ôte la charge opérationnelle, pas le risque de blocage d'un numéro. Documenté
dans l'interface.

**Reste contractuel** : c'est un sous-traitant à contractualiser (hébergement UE, engagement de
protection des données).

### Stockage objet compatible S3, en juridiction UE

**`tranché`** · Comparé à trois alternatives.

Ce qui a départagé : **l'API compatible S3** — un client générique, un outillage connu, et une
sortie possible sans réécrire les appelants —, une **offre gratuite permanente** qui couvre toute
la bêta sans imposer un abonnement, et une mise en place en un bucket et un jeton.

⚠️ **Le coût n'a pas départagé** : les trois options étaient sous quelques euros par mois à
l'échelle V1. C'est une remarque utile pour les décisions suivantes du même genre.

**Pas de cache en frontal** : les fichiers sont privés et cloisonnés par compte, consultés par
une poignée d'utilisateurs. Un cache n'apporte rien et, chez ce fournisseur, il est **mutuellement
exclusif** avec les URL pré-signées. À rouvrir seulement si un usage public apparaît.

### Une application installable, pas une application native

**`tranché`** · Le produit vise des utilisateurs qui vivent sur téléphone.

« Mobile d'abord » est une affaire de mise en page, pas de framework : une application web
installée tourne en plein écran, sans chrome de navigateur, avec un rendu quasi natif — et
**zéro réécriture**, puisque tout le serveur est réutilisé. La distribution se fait par un simple
lien.

**La seule vraie faiblesse** : la friction d'installation sur iOS, où le geste est manuel. Elle
s'atténue par un accompagnement des premiers utilisateurs.

**Porte de sortie** : si la présence en magasin d'applications ou les notifications deviennent
bloquantes, on emballe le frontend dans une coque native. **Le serveur ne bouge pas** — c'est
purement une question de coque.

### La refonte du modèle de conversation, en trois temps

**`tranché`** · La séquence mérite d'être relue, parce que chaque étape a corrigé la précédente.

1. **L'entité `Conversation`** — le tri quitte le moment « création de sujet » pour le moment
   « réception », et devient déterministe.
2. **La divergence par canal** — on cesse de forcer une interface unique sur deux canaux qui
   n'ont ni la même forme de message ni le même système d'objet. Le vocabulaire « fenêtre »
   devient « **écoute** » : une action du sujet, pas une plage subie. **Aucune colonne renommée.**
3. **Le sous-typage** — l'e-mail porte un _set_ de destinataires, la messagerie un interlocuteur.

**Ce qui a été supprimé en route, et pourquoi** : un dispositif visuel d'appartenance message par
message, une poignée de borne glissante, un défaut de borne calculé, et le menu contextuel sur
un message. Tous tombaient pour la même raison : une conversation est désormais **écoutée ou
pas** — un signal qui ne varie pas n'est pas un signal.

**L'erreur à ne pas refaire** : la réouverture d'un sujet e-mail à la réception a été **retirée
puis rétablie le même jour**, sur une lecture trop rapide d'une phrase écrite dans une section
« arrêt des écoutes » — laquelle ne concerne que la messagerie. La règle était écrite à deux
endroits ; c'est exactement ce que la règle « un fait, un domicile » existe pour empêcher.

### La fiche du sujet n'affiche plus les messages

**`tranché`** · Remplace les deux onglets par canal, livrés puis jugés flottants à l'usage.

La fiche liste les fils ; l'écran de conversation devient la **seule** surface d'affichage et de
réponse. On gagne un onglet, et on **cesse de dupliquer le rendu d'un fil** — deux endroits pour
lire un même échange, c'est deux rendus à maintenir et deux occasions de diverger.

### Une seule maquette de référence

**`tranché`** · Le dépôt portait **deux** références visuelles concurrentes : la maquette
statique, citée par la carte du projet et reproduite écran par écran par le code, et un bundle
de haute fidélité qui n'était **cité par aucun document**.

Retenue : la **maquette**, au rang 4. Les tokens du bundle rejoignent le design system —
vérifiés contre la feuille de styles réelle, ils étaient à jour. Ses écrans et son bundle
interactif sont **archivés hors dépôt** : ils précèdent plusieurs refontes et décrivent une
navigation qui n'existe plus.

### La liste des conversations n'est pas une entrée de navigation permanente

**`tranché`** · Exposer en permanence tous les fils reviendrait à réafficher une boîte de
réception que le dirigeant a déjà ailleurs — on lui _ajouterait_ du travail au lieu de lui en
retirer.

⚠️ **Cette décision a été partiellement renversée** : les conversations ont rejoint la barre
d'onglets, au motif qu'elles comptent **tant qu'aucune IA ne fait le tri**, et que la barre rend
visible la chaîne Actions ← Sujets ← Conversations. **C'est une décision à rouvrir quand M7
livrera** : le motif qui l'a justifiée disparaîtra avec le tri manuel.

### Aucune conservation de données requise sur les migrations de la refonte

**`tranché`** · Seul le compte de test existait en production. Cela a permis de réécrire des
migrations plutôt que d'écrire des reprises de données complexes.

⚠️ **Cette liberté disparaît au premier utilisateur réel.** Toute migration ultérieure devra être
rejouable et vérifiée sur une copie de la production.

### Une page de suivi client alimentée par le dépôt

**`tranché`** · Le client veut savoir où en est le projet et ce qui a changé dans son
application. Trois contraintes : aucune base de données, les fichiers du dépôt comme source, et
**aucun effort de rédaction récurrent**.

**Le piège identifié d'emblée** : brancher la page sur le backlog tel quel exposerait des risques
assumés, des décisions renversées, des périodes d'arrêt et des coûts de fournisseurs. La valeur
interne de ces documents et leur toxicité externe sont **la même propriété**. Pire : une fois le
backlog lu par le client, on commencerait à l'écrire pour lui — et le registre honnête mourrait.

**Solution retenue : une liste blanche par champ structuré.** Le générateur lit le frontmatter et
le journal des versions, jamais le corps d'un fichier. La garantie est **mécanique** : une phrase
écrite dans un corps ne peut pas fuir. Une liste noire à base de marqueurs aurait échoué au
premier oubli de balise.

**Le journal vient des commits**, filtrés sur `feat` et `fix`, avec un pied de message `Client:`
facultatif. **Rédigé par Claude Code**, donc à coût marginal nul — c'est ce qui rend le dispositif
réellement automatique.

> ⚠️ **Point de vigilance retenu contre le précédent le plus proche.** PostHog, dont tout le
> manuel interne est du markdown versionné et public, a **quand même** construit une application
> séparée pour son roadmap public. La séparation entre registre interne et vue client n'est pas
> une précaution excessive : c'est la pratique de ceux qui sont allés le plus loin en
> transparence.

### Aucune date au jour sur un chantier non commencé

**`tranché`** · La frise client positionne le futur **au mois**, jamais au jour, et le dit
explicitement au lecteur.

**Ce qui a tranché** : le calendrier de planification tenu dans un outil tiers plaçait le pipeline
IA en juin-juillet ; début septembre, il n'avait pas commencé. Une frise datée branchée dessus
aurait affiché un retard de deux mois en permanence. **Une roadmap datée devient un engagement
dans la tête du client**, et elle se paie au premier décalage.

Corollaire : la frise est alimentée par le **réel** — dates de clôture effectives — et non par la
planification.

### Deux systèmes d'identifiants pour les mêmes épiques

**`tranché`** · Le dépôt disait `M1…M14`, l'outil de suivi personnel disait `RVO-1…RVO-14`.
Le dépôt l'emporte : c'est la source la plus crédible, celle que le code cite. **Le client, lui,
ne voit aucun identifiant** — un chantier est identifié par son titre métier. Le `M-n` reste dans
le frontmatter comme clé de jointure.

---

### Le choix des modèles est un choix de gamme, pas de fournisseur

**`tranché`** · Le benchmark des fournisseurs IAG ([`benchmark-iag.md`](benchmark-iag.md))
concluait d'abord à un écart de 6 entre une pile Anthropic et une pile DeepSeek. C'était une
erreur de lecture : l'affectation par tiers de `conception/05-ia.md` §10.5 est une hiérarchie
**Anthropic**, et elle avait été transposée telle quelle chez OpenAI en prenant les modèles
moyens et hauts comme équivalents. Or le modèle d'entrée de gamme d'OpenAI n'a pas d'équivalent
dans la gamme Anthropic : il est moins cher que le plus petit Claude tout en obtenant un meilleur
index.

À gamme comparable, l'écart entre fournisseurs occidentaux et fournisseurs à bas coût se referme
presque entièrement. **La décision porte donc sur le tier, et le fournisseur se choisit ensuite
sur les caractéristiques techniques**, pas sur le prix.

**Retenu** : le tier d'entrée de gamme sur toute la chaîne, avec une seule exception —
l'analyse de document, où le PDF natif texte+image justifie un modèle supérieur.

### La sortie structurée ne tourne jamais sur un modèle sans schéma strict

**`tranché`** · A2–A6 et A7 écrivent en base sans revue humaine. Un fournisseur qui ne garantit
pas la conformité au schéma impose une boucle de validation et de reprise.

**Le chiffrage montre que cette boucle coûte plus cher que l'écart de prix avec un modèle qui
garantit le schéma** : une pile qui réserve l'extraction structurée à un modèle à schéma strict
est moins chère qu'une pile homogène à bas coût. Le résultat tient tant que le taux de reprise
dépasse environ 4 %.

Ce n'est donc pas un arbitrage entre qualité et prix : les deux vont dans le même sens.

### La conformité RGPD n'est pas un critère de sélection du fournisseur

**`tranché`** · Le prix et la qualité de service priment. Les fournisseurs ne sont plus écartés
sur ce motif ; l'analyse reste consignée dans [`benchmark-iag.md`](benchmark-iag.md) §1 et §9 à
titre d'information.

**Ce que la décision n'annule pas** : la couche d'abstraction par tier reste exigée, parce
qu'elle est ce qui rend la décision réversible sans refonte.

**Constaté à l'ouverture du compte (2026-09-14)** : la résidence européenne chez OpenAI n'est
**pas en libre-service**. Le sélecteur de région n'apparaît qu'aux organisations qu'OpenAI a
rendues éligibles après une demande commerciale, une approbation de surveillance des abus et un
avenant de rétention. Le projet Relvo est donc « Global », et c'est conforme à cette décision.
Le point d'entrée de l'API est en configuration : si l'éligibilité est accordée un jour, le
projet se recrée avec la région (elle ne s'ajoute pas après coup) et une variable change.

### Un disjoncteur de consommation par compte, avant la mise en production

**`tranché`** · Aucun compte ne doit pouvoir faire exploser la facture, ni par usage atypique, ni
par bug, ni par boucle d'outils dans l'échange avec Relvo.

Mesure en **euros** et non en tokens — une table de tarifs versionnée convertit les tokens à
l'enregistrement, ce qui survit à un changement de modèle. Trois seuils par compte et par mois :
alerte, dégradation de gamme, puis coupure des sollicitations automatiques. Plus une garde en
**vitesse** (consommation journalière anormale), des plafonds par appel et par tour, et un
plafond de dépense sur la clé du fournisseur — seul garde-fou qui tienne si le compteur
applicatif est lui-même en cause.

**Ce qui rend la coupure peu coûteuse à construire** : elle ne crée aucun mode de défaillance
nouveau. Le rangement d'un message entrant étant déterministe et sans IA, la coupure laisse
simplement les conversations orphelines — état déjà prévu, déjà compté dans le KPI « Sans sujet »,
déjà traitable à la main. **Le mode dégradé du disjoncteur est le mode nominal de la V1.**

**Conséquence commerciale** : suppose un forfait de messages inclus par siège, annoncé au client.

**Cadre arrêté pour la bêta** (dirigeant, 2026-09-20) : abonnement à 59 € TTC par mois et par
siège (49 € HT) ; l'agrégateur coûte environ 5 € par compte connecté (e-mail et messagerie) —
poste à remplacer un jour pour la marge, facile pour l'e-mail, bien plus difficile pour
WhatsApp ; **l'inférence est plafonnée à 20 € par mois et par compte**. C'est la valeur que
M14.5 posera en seuil de coupure, avec l'alerte et la dégradation en deçà. Le plafond de
dépense sur la clé du fournisseur est posé à 100 € par mois pour toute l'organisation. À
l'usage mesuré (`benchmark-iag.md` §6), un compte ordinaire reste très loin des 20 € : le
seuil protège contre l'anormal, pas contre l'usage.

### Pile IAG : un seul fournisseur, son entrée de gamme

**`tranché`** · GPT-5.6 Luna sur la classification, l'extraction structurée et la rédaction ;
GPT-5.6 Terra sur l'échange avec Relvo complexe et l'analyse de document. **Un seul fournisseur.**

**Ce qui a porté la décision** : une seule API, un seul format d'outils, un seul SDK à apprendre
sur une V1 développée seul — et un modèle d'entrée de gamme qui garantit le schéma JSON et
accepte les fichiers en entrée, ce qui ôte le besoin d'une exception sur un second fournisseur
pour les pièces jointes.

**Ce qui est assumé** : le modèle retenu est l'entrée de gamme du fournisseur. Son score
d'intelligence publié est mesuré à un niveau de raisonnement maximal, qui ne sera pas celui de la
production. Aucune donnée publique n'existe sur sa qualité en français. **C'est le pari de cette
décision**, et il se tranche par le jeu d'évaluation maison, pas par un classement. Le recours
est peu coûteux : basculer le seul tier d'extraction structurée vers le modèle supérieur coûte
quelques euros par mois et par compte, pas dix fois le prix.

### Pas de passerelle d'inférence : l'API du fournisseur est appelée en direct

**`tranché`** · La conception prévoyait une passerelle d'inférence hébergée par la plateforme de
déploiement, pour l'observabilité par appel et la bascule de fournisseur sans toucher au code.
Écartée : avec un seul fournisseur, elle n'apporte que ce que son tableau de bord offre déjà
(usage par clé, plafond de dépense), elle exige un moyen de paiement supplémentaire sur la
plateforme, et surtout elle **ne permet pas de choisir le point d'entrée du fournisseur** — or la
résidence européenne d'un projet, si elle est accordée un jour, ne vaut que si les requêtes
partent vers le point d'entrée européen. Le seul coût d'inférence accepté est la facture du
fournisseur ; la plateforme n'est payée que pour l'hébergement.

**Ce que la décision conserve** : la couche d'abstraction par tier, qui reste ce qui rend un
changement de fournisseur possible sans refonte — le fournisseur est instancié en un seul
endroit. Et l'observabilité par sollicitation, qui vient du journal de Relvo, pas d'un
intermédiaire.

### Le niveau de raisonnement se pose explicitement à chaque site d'appel

**`tranché`** · Les jetons de raisonnement sont facturés au tarif de **sortie**, et le défaut de
l'API est un niveau intermédiaire. Laisser ce défaut **multiplie la facture par 2,2** et dégrade
la latence dans des proportions incompatibles avec une conversation.

**Règle** : aucun appel ne part sans un niveau de raisonnement explicite. Classification :
aucun raisonnement — une classification de domaine se reconnaît, elle ne se raisonne pas.
Extraction structurée et rédaction : minimal. Échange complexe et analyse de document :
intermédiaire.

**Conséquence pour le disjoncteur** : les jetons de raisonnement sont comptés **séparément** des
jetons de sortie. Un site d'appel dont le niveau a dérivé se voit dans ce compteur avant de se
voir sur la facture.

### Le tri tourne sur l'entrée de gamme sans raisonnement — provisoire

**`proposé`** · Premier passage du jeu d'évaluation (`benchmark-iag.md` §6.6), sur le jeu de
démonstration : sur le tri, le modèle d'entrée de gamme sans raisonnement rend les mêmes verdicts
que le même modèle avec raisonnement faible, et que le modèle supérieur, pour dix fois moins cher
que ce dernier. L'écart observé sur les domaines tient à des domaines sans description, pas au
tier.

**Retenu, à titre provisoire** : tri sur l'entrée de gamme à effort `none`. Le niveau retenu de
la conception (`05 §10.5`, extraction à effort minimal) reste la valeur de configuration tant que
le jeu réel n'a pas confirmé ; la bascule se fait par la configuration du tier, sans code. Ce qui
tranchera : le même passage sur trente à cinquante e-mails réels anonymisés.

### L'assistant s'active par un réglage du compte ; l'administration viendra avec le backoffice

**`tranché`** · Le pipeline ne tourne que pour les comptes où l'assistant est activé. La
première version de cet interrupteur était une colonne sans écran, à basculer en base. Écarté :
**on ne touche jamais à la base directement** — tout changement d'état passe par une méthode
du domaine, journalisée, que l'interface comme les outils d'exploitation appellent.

**Retenu** : un champ unique sur le compte, `assistant_enabled`, qui gouverne **tout** ce que
Relvo fait de lui-même — pas seulement le tri —, réglé par l'utilisateur dans Réglages ›
Préférences (« Assistant Relvo »). Un administrateur doit pouvoir **couper l'usage d'un compte
à tout moment** : ce sera la même méthode, depuis un backoffice qui n'est pas encore construit
— faute de temps, pas de doute sur le besoin. En attendant, le plafond de dépense sur la clé du
fournisseur reste la garde de dernier recours.

### Frontières de confiance et verdict « incertain » — réglées par défaut, à confirmer en usage

**`proposé`** · `05 §1.1` place la frontière « entre moyenne et basse » et la fait régler sur le
jeu d'évaluation. Le jeu de démonstration ne la règle pas : sur les 22 fils, le tri rend **22
verdicts en confiance haute, 0 moyenne, 0 basse, 0 incertain** — les cas synthétiques sont
trop nets pour faire hésiter le modèle. Aucun chiffre ne justifie donc de placer la frontière
ailleurs que là où la conception la met.

**Retenu, à titre provisoire** : un sujet s'ouvre (ou se rattache) quand le verdict est
« affaire » **et** la confiance est **haute ou moyenne** ; en confiance basse, seul le verdict
est écrit sur la conversation, raison visible dans la liste à trier. Le verdict « incertain »
est traité comme une confiance basse : verdict écrit, rien d'autre — c'est le renvoi au
dirigeant, pas un échec.

**Tranché le jour même, à l'essai sur le premier e-mail réel** : un verdict « bruit » en confiance
**haute** met la source en sourdine — la conversation passe en ignorée, catégorie pour raison,
phrase pour note, acteur Relvo, réversible d'un appui. La première version laissait tout bruit
dans « Sans sujet » avec sa pastille ; le produit a tranché l'inverse : « trier, c'est aussi faire
disparaître ce qui n'a pas à être là ». En confiance moyenne ou basse, le verdict seul est écrit.
Le seuil d'ignorance est une seconde constante, au même endroit que la première.

**Ce qui tranchera** : le journal des premiers usages réels — verdicts rendus, confiance,
gestes de confirmation ou de contradiction — relu après quelques semaines. Deux signaux à
surveiller : des sujets ouverts en confiance moyenne que l'utilisateur ferme aussitôt
(frontière à relever à « haute »), ou des « incertain » nombreux qui finissent tous en sujet
(les traiter comme une affaire en confiance moyenne). La frontière est une constante du code,
en un seul endroit, testée.

### Un seul résumé sur la fiche, plus court que le message

**`tranché`** · Le premier sujet structuré en production portait un résumé plus long que
l'e-mail, avec un bouton « voir plus », qui répétait les tâches ; à côté, un « Descriptif » vide
attendait l'utilisateur ; le domaine venait après. Le dirigeant a demandé un résumé qui
accélère la lecture, pas qui la remplace.

**Retenu** : un résumé est **une phrase, deux au plus**, qui dit de quoi il s'agit et jamais ce
qu'il y a à faire — les tâches vivent dans leur onglet. La fiche n'a qu'**un** champ « Résumé »
: la description de l'utilisateur, sinon le résumé de Relvo avec sa pastille ; corriger reprend
le texte affiché, et la version de l'utilisateur l'emporte. La **prochaine étape** et son
échéance s'affichent dessous ; « où on en est » et « on attend » restent des champs que Relvo
relit, sans écran. Domaine et urgence passent en tête : de quoi on parle, avant tout.

**Écarté** : deux blocs (Relvo et utilisateur) côte à côte, et un résumé en quatre lignes
étiquetées — l'étiquette à gauche perdait la largeur d'un téléphone.

### La fiche du sujet, c'est le résumé et les tâches ; l'avis de tri s'efface quand un sujet suit le fil

**`tranché`** · Deuxième relecture en production, le même jour. Les tâches vivaient dans un
onglet : pour voir ce qu'il reste à faire, il fallait un geste de plus, et la « prochaine
étape » de Relvo sur la page principale répétait la première tâche. Dans le fil, l'avis de tri
restait en tête d'une conversation déjà suivie, et se lisait comme un résumé figé, portant
sur le premier message seulement, redondant avec celui du sujet.

**Retenu** : la page principale du sujet porte le domaine et l'urgence, le résumé, puis **les
tâches** ; la prochaine étape n'est plus affichée (Relvo la garde pour la relecture et la
relance) ; le journal devient le dernier onglet. L'**avis de tri** n'est pas un résumé : c'est
un verdict daté, rendu à l'arrivée du fil, qui sert à confirmer ou contredire Relvo. Il ne
s'affiche que sur un fil **sans sujet** ou **ignoré**, dans la liste comme en tête du fil ; un
fil suivi n'a que son bloc « Suivi dans » — sa mémoire vivante est le résumé du sujet, et
l'avis reste dans le journal.

**Écarté** : un résumé de conversation entretenu par Relvo. Deux mémoires au même endroit
divergent ; la situation du sujet est la seule que Relvo relit (05 §1.6).

**Au passage** : la structuration ne complétait pas le contact automatique, pour deux raisons
cumulées — la fiche passée au modèle le présentait comme connu, et l'hygiène du message avait
retiré la signature, là où sont le nom et l'entreprise. La fiche dit désormais qu'elle est
automatique, et porte la signature du dernier message, extraite avant l'hygiène.

### « Répondre » sur une tâche : le brouillon se rédige à l'appui, l'envoi coche la tâche

**`tranché`** · Le dirigeant a demandé que les tâches qui appellent une réponse proposent une
action directe : un appui qui mène à la conversation avec le brouillon déjà rédigé. C'est M7.7
et M7.10 reliés à un geste, et la tranche 7 est passée avant la 6 pour cela.

**Retenu** :

- **Une tâche « se répond »** quand elle s'accomplit par un message au contact — réponse ou
  décision à communiquer — et qu'un fil sait la porter : celui du message qui l'a fait naître,
  sinon celui que le sujet écoute. Elle porte alors un bouton « Répondre », qui ouvre ce fil,
  seule surface de réponse, avec la zone de rédaction.
- **Le brouillon se rédige à l'appui**, pas à la création de la tâche : on ne paie que ce qu'on
  ouvre. Un brouillon ouvert est repris ; « régénérer » l'annule et en rédige un autre ;
  « effacer » l'annule. Il se pose dans le champ, étiqueté comme une suggestion modifiable,
  et n'est jamais envoyé seul.
- **Une décision non prise ne bloque pas** : le brouillon pose le cadre et laisse le choix
  entre crochets. Relvo ne décide jamais à la place du dirigeant.
- **L'envoi règle les tâches, sans appel** : dans la transaction du message sortant, la tâche
  dont le brouillon est parti est cochée quel que soit son type, et toute tâche de réponse
  ouverte du sujet l'est aussi ; le brouillon passe « exécuté » ; « En attente » se pose s'il
  ne reste aucune tâche, et se lève au message entrant suivant. C'est le seul endroit où ces
  règles vivent, pour tous les points d'entrée.

**Écarté** : un brouillon préparé à la structuration, d'avance, pour toutes les tâches de
réponse — la majorité ne serait jamais ouverte ; et une complétion des tâches de décision sur
n'importe quel envoi — seul le message parti de leur brouillon les règle.

### Trancher un choix d'un appui, relire la situation, lire les tâches comme un fil

**`tranché`** · Second essai réel de la relecture, sur le scénario complet — devis, imprévu,
décision, clôture. Trois retours du dirigeant.

- **Le pire moment du parcours était le crochet** : « [recommander la bonne pièce / remplacer
  la friteuse par le modèle neuf] » à réécrire au clavier, sur téléphone. Poser la question
  avant d'ouvrir le brouillon ne convient pas : il faut avoir lu le message pour comprendre ce
  qu'on demande. **Retenu** : le choix se tranche dans le texte, d'un appui — le curseur posé
  dans un crochet fait apparaître ses options en puces au-dessus du champ, plus « Réécrire »
  qui retire le crochet ; un appui sur « N choix à trancher » sélectionne le suivant. Le champ
  reste un textarea natif : on ne réimplémente pas un éditeur pour un menu.
- **Sur un sujet long, le résumé ne suffit plus**, et « En attente » ne disait pas de quoi.
  **Retenu** : la situation structurée revient sur la fiche, sous le résumé, en trois lignes
  sourdes — où on en est, prochaine étape, ce qu'on attend et pour quand. Elle avait été
  retirée quand la prochaine étape répétait la première tâche ; sur un sujet qui a vécu, elle
  est ce qui permet de reprendre le fil. C'est la mémoire que Relvo relit, montrée telle
  quelle.
- **Les tâches se lisent comme un fil** : la plus récente en tête — par échéance, sinon par
  date de création —, terminées comprises. Relire les tâches doit aider à s'y retrouver.

**`tranché`** (le lendemain) · Comment présenter les choix à faire, et faut-il les retenir ?
Le choix dans le texte n'a pas tenu un essai de plus : voir « Les décisions d'un message
deviennent un formulaire ».

### Le choix figé, et la dernière tâche cochée règle le sujet

**`tranché`** · Le même jour, après le second essai.

- **Le rappel d'un choix en une coche et un libellé « flottait »** dans le fil. La représentation
  était trop simple : le rappel redevient **la carte du formulaire, figée** — fond Relvo, la
  question, les options telles qu'elles avaient été proposées, celle retenue pleine avec sa
  coche, rien de tapable. On défilera un fil pour retrouver ce qui a été décidé, et avec quoi on
  l'a comparé. L'état replié avant l'envoi est la même carte, avec « Changer ».
- **Cocher à la main la dernière tâche d'un sujet en attente ne changeait rien** : ni l'attente
  levée, ni la clôture proposée. C'est mécanique, sans appel au modèle : la tâche est reliée au
  statut (`conception/04-design-domaine.md` §10). La limite est dite : si la tâche cochée n'avait
  rien à voir avec l'attente, « pas encore » retire la suggestion d'un tap. Relvo qui coche en
  relecture ne déclenche pas la mécanique, sa relecture décide.

### Le rattrapage du courrier récent : trente jours, en lot, sous plafond

**`tranché`** · Tranche 9 du sprint M7 (M7.19), avec le dirigeant.

- **L'historique est synchronisé à la connexion d'un canal e-mail.** L'arbitrage antérieur
  « nouveau courrier seulement » — une option passée à l'agrégateur, jamais consignée ici —
  est levé : sans historique, il n'y a rien à rattraper, et le rattrapage est la démonstration
  que les clients réclament. Le rattrapage borne lui-même sa fenêtre : **trente jours**, assez
  pour voir les affaires en cours et proposer des domaines.
- **Un plafond dur par rattrapage : trois cents messages et deux euros**, au-delà desquels Relvo
  s'arrête et le dit. Tient dans les vingt euros mensuels d'un compte même à plusieurs canaux ;
  c'est le cas « import massif » du disjoncteur, borné avant qu'il n'existe (M14.5). Trois nuits
  au plus sur un même rattrapage ; ce qui reste ensuite se trie à la main ou au fil de l'eau.
  **Révisé par la tranche 10** : voir « La première lecture est large ».
- **Le niveau de service « flex » plutôt que la file de lots du fournisseur.** Même remise de
  moitié, mais zéro mécanisme nouveau : un message rattrapé suit exactement le chemin d'un
  message reçu, tri puis structuration, avec une seule option de plus sur l'appel. Le compteur
  applique la remise (`benchmark-iag.md` §6.11).
- **Exécuté la nuit par un cron**, pas à la volée : la connexion demande, la nuit exécute, le
  matin montre — une ligne sous le canal dans Réglages. Un message d'historique qui arrive par
  le webhook pendant la synchronisation est rangé mais laissé à la nuit : jamais trié plein
  tarif à contretemps. **Révisé le jour même** : voir « Le rattrapage commence à la connexion,
  pas la nuit ».
- **E-mail seulement.** Le tri de WhatsApp message par message n'existe pas encore (A8) ; le
  rattrapage de la messagerie viendra avec lui.
- **Ce que la tranche ne fait pas** : la suggestion de créer un domaine quand plusieurs sujets
  partagent la même proposition (M17.10) — les propositions existent dès le matin, l'encart qui
  les regroupe est M17.

### Le rattrapage commence à la connexion, pas la nuit

**`tranché`** · Avec le dirigeant, le jour même de la livraison de la tranche 9. Révise
l'exécution nocturne consignée dans « Le rattrapage du courrier récent : trente jours, en lot,
sous plafond » ; les plafonds, la fenêtre, le niveau « flex » et le périmètre e-mail ne bougent
pas.

- **Le moment juste est la connexion.** Un dirigeant qui vient d'installer Relvo veut voir ses
  sujets dans les minutes qui suivent ; attendre la nuit rate la première impression, qui est
  aussi la démonstration attendue. La nuit avait deux motifs : le niveau « flex » tolère une
  latence libre — vrai à toute heure — et l'agrégateur met quelques minutes à synchroniser
  l'historique — ce que la reprise par tranches rend inoffensif.
- **Un travail de fond par tranches, pas un appel synchrone.** Une fonction serverless vit
  quelques minutes ; trois cents messages en lot en demandent vingt. La connexion lance la
  première tranche ; chaque tranche importe ce qui est synchronisé, trie du plus récent au plus
  ancien et enchaîne la suivante ; deux tranches vides de suite closent la ligne. Le compteur de
  nuits devient un compteur de tranches.
- **Le courrier vivant reste temps réel.** Le webhook trie chaque e-mail à réception, comme
  avant ; la règle qui laissait à la nuit un message d'historique disparaît — la tranche en
  cours le ramasse, ou le fil de l'eau le trie s'il n'y a plus de rattrapage ouvert.
- **Le cron devient un filet.** Un passage quotidien reprend une ligne restée ouverte parce
  qu'une tranche est morte sans relancer la suivante ; il ne fait rien dans le cas normal. Le
  dirigeant le jugeait inutile comme mécanisme principal — il l'est ; comme filet, il coûte trois
  fichiers déjà écrits.
- **La messagerie héritera de la mécanique.** WhatsApp, au flux bien plus dense, se lira par
  paquets plutôt que message par message ; ce sont ces tranches en lot qui y serviront.
- **Pas avant la présentation du produit** du jour : la tranche 9 reste en production telle que
  livrée, nocturne ; la révision est la tranche 10 du sprint M7.

### La première lecture est large : quatorze jours, le garde-fou loin au-dessus d'une boîte

**`tranché`** · Tranche 10 du sprint M7 (M7.19), avec le dirigeant. Révise les plafonds
consignés dans « Le rattrapage du courrier récent : trente jours, en lot, sous plafond » ; le
mécanisme par tranches de « Le rattrapage commence à la connexion, pas la nuit » est livré ici.

- **La première lecture convainc au premier usage : on ne la bride pas, on la mesure.** Les
  trois plafonds de la tranche 9 — trois cents messages, deux euros, trois nuits — arrêtaient une
  boîte réelle avant la fin. Le garde-fou devient **cinq mille messages et dix euros** par
  rattrapage, plus cent vingt tranches comme coupe-circuit de boucle : aux coûts mesurés au
  niveau standard, cinq mille messages lus en entier coûtent deux à quatre euros ; un rattrapage
  qui atteint dix euros est un emballement, pas une boîte. Le journal d'inférence mesure ce que
  la première lecture coûte sur le compte du dirigeant — la première mesure réelle que le dépôt
  attend (« Mesurer le compte réel du premier utilisateur »).
- **Quatorze jours, pas trente.** Les tranches trient du plus récent au plus ancien : la
  première impression est la même, la fenêtre ne décide que de la queue, et la queue de la
  troisième et quatrième semaine est plus souvent réglée qu'en cours — ouverte par Relvo, elle
  ressemble à du bruit au moment où le dirigeant juge le produit. Ce qu'il manquerait (un devis
  de trois semaines sans réponse, en bâtiment) passe par une porte, la réponse « Lisez deux
  semaines de plus » de la question de fin de lecture (M13.2), qui ouvre un second rattrapage sur
  les jours quatorze à vingt-huit.
- **Standard en direct, « flex » la nuit.** Le dirigeant regarde : les tranches lancées par la
  connexion trient au niveau de service standard, deux fois plus vite. La nuit reste pour ce qui
  dépasse le garde-fou : le cron reprend une ligne arrêtée au plafond au niveau « flex », à
  moitié prix, avec le même garde-fou compté par nuit, trois nuits au plus.
- **L'historique se reconnaît à la date de la demande.** La règle des six heures du webhook
  disparaît : un message daté d'avant la demande d'un rattrapage ouvert est laissé à la tranche ;
  tout autre message est trié à réception. Le courrier vivant n'attend jamais.
- **Une tranche à la fois par ligne**, par un verrou en base pris en une mise à jour
  conditionnelle ; une tranche morte expire et la suivante la reprend. Une page qui voit une
  ligne en panne la relance ; le cron n'est qu'un filet. La clôture « courrier épuisé » attend
  deux passes d'import vides espacées d'au moins dix minutes, parce qu'on ignore en combien de
  temps l'agrégateur synchronise l'historique.
- **Le cache se chauffe avant le parallélisme** (`PITFALLS.md` #49) : la première conversation
  d'une tranche se trie seule, les suivantes trois par trois.

### Le fil WhatsApp direct se trie à réception, par salve ; les groupes attendent

**`tranché`** · Tranche 11 du sprint M7 (M7.4 côté messagerie), avec le dirigeant. Lève la
réserve « e-mail seulement (A8) » des entrées précédentes pour les conversations WhatsApp
**directes** ; les mentions qui la portent restent, elles datent une décision.

- **Les conversations directes seulement.** Un groupe WhatsApp n'est jamais trié
  automatiquement : c'est le « groupe bavard », l'écoute s'y pose à la main depuis la fiche. Au
  client, c'est un choix à présenter, pas un manque.
- **La salve se laisse arriver.** WhatsApp envoie trois messages en trente secondes ; un tri sur
  le premier ne verrait qu'une ligne et le suivant coûterait un tour pour « ok merci ». Le tri
  d'un message attend **quarante-cinq secondes** après la réponse du webhook, puis ne se joue que
  si ce message est toujours le dernier entrant de la conversation — sinon il s'efface, à zéro
  jeton, et le webhook du message suivant porte le tri. Une salve, un tour. Le webhook de
  messagerie passe à deux minutes de budget.
- **L'affaire écoute depuis le début de la salve.** L'ancre est le plus ancien message orphelin
  parmi ceux que le modèle a lus, daté de moins de **deux heures** avant le déclencheur — jamais
  un bavardage d'il y a dix jours que le tri avait laissé sans affaire. Rattacher à une affaire
  existante ouvre une écoute sur elle, par la fonction de la fiche, avec la même ancre — jamais le
  rattachement permanent de l'e-mail.
- **Sur la messagerie, « rien à faire » ne fait pas taire un interlocuteur.** La règle « un
  rien à faire sûr met la source en sourdine » vaut pour les newsletters ; sur un fil direct,
  seules la publicité et l'automatique en confiance haute mettent en sourdine ; le professionnel
  et le personnel n'écrivent que l'avis. La règle de l'expéditeur déjà écarté reste telle quelle.
- **Un message d'historique n'est pas trié.** On ignore si l'agrégateur rejoue, à la connexion
  d'un numéro, des messages anciens par le webhook. Un message daté d'avant la date de connexion
  du canal (`ChannelConfig.lastSyncAt`, reposée à chaque reconnexion ou guérison du canal : ce
  qui est arrivé pendant la coupure est de l'historique) est rangé et laissé à la future lecture
  de la messagerie ; sans date connue, rien n'est trié. Pas de colonne nouvelle.
- **L'affaire qui écoute se relit à chaque message capté, et la réponse du téléphone entre.**
  D'abord reportée pour mesurer le tri seul, la relecture a manqué dès le premier usage réel :
  le dirigeant avait répondu depuis WhatsApp sur son téléphone — l'agrégateur rejoue cet envoi
  marqué « de l'expéditeur », que le webhook écartait comme l'écho de nos propres envois — et la
  confirmation de l'interlocuteur (« 14h c'est parfait ») n'a posé aucun rendez-vous. Désormais
  une réponse du téléphone entre comme un envoi (même conversation, l'affaire qui l'écoute, la
  tâche de réponse cochée, relecture), l'écho de nos envois restant arrêté par l'idempotence ;
  et tout message capté par une écoute, reçu ou envoyé, relit l'affaire avec la discipline de
  salve du tri. Le coût se lit au journal.
- **D'où qu'il parte, ce que le dirigeant envoie compte.** Le dirigeant l'a dit en deux
  phrases : ses messages et ses décisions doivent être traités, y compris quand il répond depuis
  WhatsApp ; et les envois faits depuis un client e-mail doivent compter, « tous les retours ne
  se feront pas toujours de Relvo, du moins pas tant que le client n'a pas entièrement
  confiance ». Deux conséquences. La consigne de relecture d'un envoi lit désormais ce que le
  dirigeant **décide** (la tâche qui attendait la décision est terminée) et ce à quoi il
  **s'engage** (un rendez-vous qu'il propose ou fixe est une tâche datée avant même la
  confirmation ; la relecture suivante la retire si l'autre décline) — le jeu d'évaluation le
  juge sur l'envoi lui-même, plus seulement sur la réponse qui le confirme. Et l'e-mail envoyé
  depuis un client de messagerie (`mail_sent`, origine « externe ») entre comme un envoi : même
  conversation, l'affaire qui l'écoute, la tâche de réponse cochée, relecture ; l'écho de nos
  envois est reconnu à la référence de suivi que l'agrégateur lui donne ; un e-mail que le
  dirigeant écrit le premier ouvre sa conversation, sans affaire, et c'est la réponse qui se
  triera avec lui. Le webhook e-mail s'abonne aux envoyés ; sur une instance déjà équipée, un
  second webhook ne porte que les envoyés, le premier reste en place. Les pièces jointes d'un
  envoi ne sont pas rapatriées.
- **Le courrier se range d'après ce qu'il est, pas d'après l'événement.** Constaté sur le
  compte du dirigeant : un e-mail qu'il écrivait dans Gmail est entré en quatre messages
  « reçus » de lui-même, de plus en plus longs, dans l'affaire — chaque enregistrement
  automatique du brouillon arrive par le webhook des reçus, et chacun a coûté une relecture.
  Désormais un brouillon (rôle ou dossier de brouillons) n'est jamais rangé, l'indésirable et
  la corbeille non plus, et un courrier du dossier des envoyés — ou venu de l'une de nos
  adresses hors boîte de réception — est traité comme un envoi quel que soit l'événement.
  Rien n'est inféré : c'est le dossier que le fournisseur annonce (`PITFALLS.md`).
- **Ce que la tranche ne fait pas, et pourquoi** : la lecture de l'historique de la messagerie
  à la connexion (import des chats par l'agrégateur, sur la mécanique par tranches de la
  tranche 10 — la tranche d'après) ; les groupes ; l'entrelacement de deux affaires dans un même
  fil direct (une seule écoute ouverte à la fois) ; un fil WhatsApp que le dirigeant ouvre le
  premier depuis son téléphone (l'agrégateur ne dit pas à qui il écrit : rien n'est inventé,
  la réponse ouvrira le fil) ; un envoi seul n'ouvre jamais d'affaire.

### La prise en main est une conversation avec Relvo

**`tranché`** · Avec le dirigeant. Remplace les « trois écrans » de M13.2 par le **premier
échange** avec Relvo, dans la surface de M10. L'idée a été confrontée avant d'être retenue ; ce
qui suit est ce qui a tenu.

- **Pourquoi l'échange plutôt que des écrans.** C'est la posture même du produit (`01` §11) :
  le public dialogue chaque jour avec un assistant et n'apprend pas une interface. La lecture du
  courrier récent et la prise en main durent le même temps ; l'une occupe l'autre, et à la fin
  l'application n'est pas vide. Une barre de progression bloquante avait été envisagée :
  écartée — vingt minutes devant une barre perdent celui qui vient d'installer l'application ;
  occuper le temps, oui, le confisquer, non.
- **Scripté, jamais généré.** Le fil est une suite d'étapes écrites, en texte fixe. Le modèle ne
  mène pas la conversation : coût (le tour d'échange est le poste le plus élastique, `05`
  §11.9), prévisibilité (la même prise en main pour tous), testabilité (un script se rejoue).
  Zéro jeton pour le script ; les jetons vont au courrier.
- **Les questions sont les formulaires déjà livrés** — ceux des décisions d'une tâche de
  réponse —, dans la couleur de Relvo. Chaque réponse a une destination : un objet du compte
  par la fonction métier de l'écran, ou une instruction en couche Compte ou Domaine, jamais
  Produit. Elles sont peu nombreuses et jamais bloquantes. À rapprocher des questions de Relvo
  (M17.6) : une seule mécanique de question, pas deux.
- **L'état vit dans le domaine.** Les échanges sont éphémères côté client ; l'étape atteinte et
  les réponses sont persistées, le rattrapage porte son avancement. On reprend où on en était,
  et le script rejoue à chaque connexion de canal.
- **Une carte vivante dans le fil**, une seule, qui se met à jour ; pas un message par message
  lu. C'est une primitive nouvelle de l'échange.
- **Ce que ça impose à M10.** L'échange devient le premier écran que voit un nouvel
  utilisateur ; M13.2 dépend donc de M10, qui reçoit un item « échange scripté ». Et un échange
  qui montre l'interface se remplir pendant qu'il parle pose la question de sa place — plein
  écran ou non —, rouverte dans « Rouvrir la disposition générale ».
- **Le script, écrit et livré avec la tranche 10 de M7** (M13.2 y est livré, parce que le script
  ne peut naître qu'avec la lecture dès la connexion) : le métier, les domaines typiques du
  secteur, les domaines proposés par le courrier (M17.10), la première règle — avec pour exemple
  « Crée automatiquement une affaire urgente quand un client demande la réalisation d'un
  devis » —, et la fin de lecture, qui porte le badge et la notification et offre de lire deux
  semaines de plus. Les explications (affaire, domaine, tâche) sont du texte fixe au fil de la
  carte. Le script naît au webhook de connexion, avant même que l'échange ne s'ouvre ; quitter
  l'échange laisse sur l'accueil la ligne « Je lis encore votre courrier ». Ce que l'agrégateur
  synchronise, en combien de temps, se mesure sur le compte du dirigeant.

### Le durcissement : un appel raté coûte, un cache s'adresse, un brouillon cite

**`tranché`** · Tranche 8 du sprint M7.

- **Le coût d'un appel raté était perdu.** Une sortie tronquée au plafond ou non conforme au
  schéma faisait échouer le pipeline sans que le journal en garde la mesure : le compteur mentait
  par omission, précisément dans le cas qui coûte. L'échec est désormais une erreur nommée —
  entrée trop longue, plafond de sortie, sortie non conforme — qui porte la mesure de l'appel ;
  le pipeline la consigne comme une sollicitation ordinaire, puis l'échec avec son motif. Une
  sortie tronquée n'est **jamais** exploitée : une structuration coupée n'écrit rien, un
  brouillon coupé n'est pas posé.
- **L'entrée est bornée avant l'appel.** Les budgets par couche sont tenus par un test sur une
  fixture, pas au runtime ; un compte aux instructions démesurées les déborderait en silence. Un
  plafond d'entrée par tier, vérifié avant l'appel, refuse à zéro jeton ; les instructions et
  les documents poussés sont plafonnés avec un marqueur, dans un ordre stable pour que le cache
  tienne.
- **Le cache est adressé et mesuré.** Une clé de cache par compte et la rétention longue du
  fournisseur, au lieu d'un routage au hasard et d'un cache qui expire entre deux e-mails ;
  chaque mesure consigne le préfixe stable attendu, et `ia:journal` nomme les silencieux.
  Mesuré (`benchmark-iag.md` §6.10) : sur un message jamais vu, tout le préfixe partagé est
  relu, le tri coûte un quart de moins qu'au premier banc. La rétention se surcharge par
  l'environnement si le fournisseur venait à la refuser.
- **Le brouillon cite ses sources par le schéma de sortie** (M7.12), comme une tâche cite sa
  provenance : texte et sources dans la même sortie structurée, résolues contre ce que le modèle
  a lu — une source inconnue n'est pas une citation —, stockées dans le payload de l'Action,
  affichées en une ligne « Basé sur : … » sous la barre du brouillon. Le tier de rédaction rend
  donc un objet quand on lui donne un schéma ; le texte seul reste possible.
- **Ce que la tranche ne fait pas** : le disjoncteur (seuils par compte, garde en vitesse) est
  M14.5 ; le plafond de dépense sur la clé du fournisseur reste un geste de la tranche 0, à la
  main de l'organisation.

### Quatre retours du second essai du formulaire de décisions

**`tranché`** · Le même jour, sur le scénario du devis de friteuse joué jusqu'à la livraison.
Tous retenus, séparément :

- **Le hero d'une conversation, fixé, couvrait un tiers de l'écran.** Il tient sur moitié
  moins : plus de libellés « Interlocuteur » et « Suivi dans », le canal et les interlocuteurs
  en puces sur une ligne, les sujets suivis en lignes fines dessous. Dans un **groupe**, les
  membres restent repliés : la puce « WhatsApp · N membres » porte un chevron et les déplie,
  avec « Enregistrer » — un groupe de vingt personnes ne surcharge jamais le hero.
- **Le formulaire de décisions prend toute la largeur** d'un message du fil, au lieu d'une
  marge en plus.
- **Le rappel d'un choix fait est une coche violette et le libellé du choix**, rien d'autre :
  ni panneau, ni « Décidé avec Relvo », ni la question — elle est dans le message juste
  au-dessus. Le fil ne se sature pas de texte.
- **« Bien reçu, tout fonctionne » ne cochait pas la livraison** ni ne suggérait la clôture :
  la relecture savait ajouter et retirer des tâches, pas en cocher. Elle nomme désormais les
  tâches de la fiche que le message montre **accomplies**, le code les coche — celles du
  dirigeant comprises, c'est le geste réversible — et une tâche cochée ne compte plus dans ce
  qui reste. La consigne dit aussi que la parole du dirigeant l'emporte sur le planning :
  « reçu » vaut reçu, même si la date annoncée n'est pas passée (`conception/05-ia.md` §4.2).
  Une suite du jeu d'évaluation le vérifie.

### Huit retours du premier essai du formulaire de décisions

**`tranché`** · Le lendemain de la livraison du formulaire, sur le scénario complet du devis
de friteuse. Tous retenus, séparément :

- **La pop-up de fermeture d'un sujet** sortait en texte clair sur fond blanc sur le
  téléphone. Ce n'était pas la modale de confirmation mais le toast « Sujet fermé » qui propose
  d'ignorer le fil : le composant de notifications résolvait son thème contre le réglage sombre
  du téléphone alors que l'application est claire seulement. Il est désormais fixé en clair,
  et sa description prend nos couleurs (`PITFALLS.md` #51).
- **Le hero d'un groupe WhatsApp** listait tous les membres et prenait deux écrans : deux
  membres visibles, les autres sur « Voir les N autres ».
- **Le fil s'ouvre en bas**, sur le dernier message reçu — c'est ce qu'on vient lire.
- **Le hero reste visible** : il sort du défilement, le retour et les sujets suivis sont
  toujours à portée.
- **Un contact au nom d'adresse.** Sans nom d'affichage, l'adresse tenait lieu de nom sans
  même remplir l'e-mail, et Relvo ne complétait pas une fiche « vérifiée ». Désormais l'adresse
  est aussi l'e-mail de la fiche, une fiche dont le nom est une adresse ou un numéro reste à
  compléter quel que soit son statut, et la structuration lit aussi téléphone et e-mail dans la
  signature (posés seulement là où la fiche est vide).
- **Le formulaire de décisions se confondait avec un message** : même fond blanc. Il est
  teinté Relvo (violet clair, liseré violet), comme tout ce que Relvo pose dans le fil.
- **Ce qui a été décidé disparaissait** une fois la réponse envoyée. Le formulaire et la
  décision prise se posent désormais sous le message qui a posé la question, et une tâche
  close garde sa ligne « Décidé avec Relvo » dans le fil.
- **Les tâches devenues sans objet n'étaient pas retirées** : la relecture ne savait
  qu'ajouter. Elle nomme désormais les tâches ouvertes qu'un message rend sans objet (titre
  exact de la fiche, raison), le code ne retire que celles que Relvo avait proposées, et le
  journal dit lesquelles et pourquoi — `05 §4.2`, qui était noté V2, devient V1.

### Les décisions d'un message deviennent un formulaire, plus un choix dans le texte

**`tranché`** · Quatrième retour sur le brouillon, le même jour : « la mécanique de l'option
dans l'e-mail ne va vraiment pas ». Les puces au-dessus du champ, le crochet en relief, la
note conditionnelle à garder ou retirer — trois couches pour sauver un principe qui ne
fonctionnait pas : un choix ne se prend pas DANS le texte d'une réponse. Trois maquettes ont
été comparées sur le scénario réel du devis (fiche de décision entre le message et le
composer ; question dans le fil comme un message de Relvo ; décision portée par la tâche
dès l'Accueil). **La première est retenue**, et quatre points ont été tranchés :

- **Au plus simple.** Oui / non, un choix parmi deux à quatre, « Autre… » pour une réponse
  libre. Si les questions ne conviennent pas, le dirigeant écrit son e-mail lui-même — le
  composer reste libre à tout moment.
- **La réponse reste dans le fil**, comme sur la maquette (le formulaire se replie en une ligne
  vérifiable, « Changer » le rouvre), **sur la tâche** (« Décidé : oui »), et **au journal** —
  même si le dirigeant n'y va jamais, il sera précieux plus tard.
- **Les questions d'un message et l'envoi de la réponse sont une seule tâche.** Le dirigeant
  peut répondre sans les aides de Relvo ; c'est l'envoi qui coche la tâche par correspondance,
  décisions répondues ou non.
- **« Répondre » garde son comportement** : sur une tâche sans décision, le brouillon se rédige
  à l'appui. Sur une tâche à décisions, il attend que tout soit répondu.

Ce que ça retire : le surlignage, le comptage et le blocage des crochets dans le composer,
ainsi que la consigne qui les demandait au modèle — remplacée par « jamais de crochets, ni
d'alternative, ni de blanc à compléter ». Les décisions vivent dans les métadonnées de la
tâche, sans migration ; la structuration et la relecture les proposent, la retenue les borne
(trois par tâche, deux à quatre options), une méthode du domaine les répond et journalise.

### La fiche décrit, un envoi se relit, une note conditionnelle n'est pas un choix

**`tranché`** · Troisième essai réel, sur le premier e-mail du scénario du devis. Sept retours
du dirigeant, tous retenus.

- **La description est un panneau**, comme les tâches : sur la pierre, le texte flottait. Elle
  s'appelle « Description », et le résumé en est une ligne comme « Où on en est » et
  « Prochaine étape » — des sous-titres, pas des sections. Le bouton « Modifier » en tête est
  retiré : il ne modifiait que le résumé, et personne n'allait l'appuyer ; un crayon discret sur
  la ligne du résumé suffit.
- **La prochaine étape est une ligne, jamais deux.** « On attend » disparaît : quand rien ne
  revient au dirigeant, la prochaine étape dit « En attente : … » et porte l'échéance. La
  consigne des deux profils et le schéma le disent au modèle.
- **Un envoi relit le sujet.** La tâche se cochait mécaniquement à l'envoi (M7.10), mais la
  fiche disait encore « valider le devis » une fois le devis validé. Un envoi depuis Relvo —
  e-mail ou messagerie — déclenche désormais une relecture après la réponse à l'écran, avec une
  consigne d'envoi : ce qui est fait est fait, aucune tâche pour ce que le dirigeant demande à
  l'autre, la prochaine étape est le plus souvent la réponse qu'on attend. La correspondance
  tâche ↔ envoi et le marqueur restent mécaniques ; **l'appel ne sert qu'à réécrire la
  situation** — c'est un appel par message sortant, que le modèle de coût avait écarté quand
  il ne s'agissait que de cocher une tâche (`benchmark-iag.md` §6.2). **Arbitrage du
  dirigeant : on garde, même au prix de cet appel** — une réponse peut porter des
  informations qui comptent, à commencer par des tâches que le dirigeant s'engage à faire
  (« je passe jeudi à 14 h », « je vous rappelle lundi ») ; ne pas les lire, c'est les
  oublier. Le jeu d'évaluation compte deux suites d'envoi : une réponse qui met en attente
  (suite-010), une réponse qui engage le dirigeant et doit créer une tâche datée (suite-011).
- **Une note conditionnelle n'est pas un choix.** Le brouillon écrivait « [validons / ne
  validons pas] » puis « [Si validé : vous pouvez lancer la commande.] » : le second crochet
  dépend du premier et ne se choisit pas. Consigne au modèle : un crochet est une décision, et
  chaque option est complète — la conséquence va dans l'option. Filet dans le composer : un
  crochet qui commence par « Si » se présente sourd, se garde (la phrase, sans sa condition)
  ou se retire, et retient l'envoi comme un choix.
- **Un choix se lit comme un bouton** — fond clair, liseré, souligné en tirets ; celui où le
  curseur se trouve en relief plus fort. Le surlignage jaune ne disait pas qu'on pouvait
  appuyer.
- **Le fil reste lisible derrière le composer** : le composer, ancré, grandit avec le
  brouillon et recouvrait les messages ; le fil se réserve désormais sa hauteur mesurée, et se
  fait défiler jusqu'au dernier message.
- **Le hero respire** : de l'air entre le titre sur deux lignes et sa référence, et entre la
  référence et ses marqueurs.

### Un événement annoncé devient une tâche datée, et la fiche dit avec qui

**`tranché`** · Premier essai réel de la relecture, le jour de sa livraison, sur un scénario de
dépannage. Le premier e-mail a ouvert le sujet et sa tâche de validation du devis, la réponse a
fonctionné. Le second — « pièce commandée, intervention mardi matin à 8 h, rien à faire de votre
côté » — n'a produit **aucune tâche** : la consigne demandait une tâche par action *demandée*
au dirigeant, et rien n'était demandé. Le dirigeant a arrêté l'essai là : « sinon mon
utilisateur va oublier ».

**Retenu** :

- **Un événement annoncé à une date — intervention, visite, livraison, rendez-vous — est
  toujours une tâche datée**, avec l'heure si elle est donnée, même si le message dit « rien à
  faire de votre côté ». Consigne ajoutée à la structuration et à la relecture, règle écrite
  dans `05 §2.2`. Le banc le rejoue (`suites.jsonl`, suite-009, l'e-mail du dirigeant) : la
  tâche « Réception du riz basmati (mardi 8 h) » sort aux deux niveaux.
- **Les marqueurs du sujet s'affichent sur sa fiche** — « En attente », « À valider ? », le
  statut terminal — en petits chips sur la ligne de la référence, dans le hero. La liste les
  portait, la fiche non ; une fiche ne doit pas en savoir moins qu'une ligne de liste.
- **La fiche dit avec qui on dialogue**, et le contexte tient en **une ligne de puces** sous
  les onglets : le domaine (tap → sélecteur), l'interlocuteur (tap → sa fiche), l'urgence (tap
  → bascule). Une première version empilait un chip d'attente pleine largeur dans le hero, une
  carte Domaine + interrupteur, une carte « Avec » : le dirigeant a vu un patchwork sans
  hiérarchie. La hiérarchie retenue : le hero dit **quoi** (titre, référence, marqueurs) ; la
  ligne de puces dit **le contexte**, petit ; le Résumé et les Tâches — avec leur progression
  dans le titre de la section, retirée du hero — sont l'information principale, celle qu'on
  lit à chaque visite.

**Ce qui reste ouvert** : une tâche d'événement déjà posée qui change de date — « livraison
décalée à mardi » — est aujourd'hui écartée comme doublon par la retenue, et la nouvelle date
est perdue. Reprogrammer la tâche existante plutôt que d'en écarter une nouvelle est le
prochain pas, à faire quand le journal montrera le cas.

### La relecture suit l'affaire sans piloter le statut

**`tranché`** · Le message entrant sur un sujet suivi est le poste le plus fréquent du pipeline,
et le seul appel qui touche à un sujet que l'utilisateur a déjà en main. Ce qu'il a le droit de
changer est donc borné en un seul endroit, un module pur (`pipeline/proposition.ts`,
`retenirRelecture`), avant le domaine — et il ne touche jamais au statut.

**Retenu** :

- **La fiche et ce qui vient d'arriver sont séparés.** La relecture relit la situation
  structurée — la mémoire de Relvo, jamais l'historique — et les deux derniers messages
  antérieurs ; le message nouveau est poussé à part, en entier. Une seule fiche de précédent,
  pas trois : c'est le poste dont le budget est le plus surveillé.
- **La clôture n'est suggérée que sans tâche ouverte** — ni ancienne, ni ajoutée à l'instant.
  Le modèle peut dire « terminé » ; le code ne suggère que si rien ne reste à faire. Une
  suggestion en cours est **retirée** dès que le modèle ne conclut plus à la fin ; re-suggérer
  met l'horodatage à jour et fait revenir la pastille. La pastille dit « À valider ? » : le
  geste reste au swipe de la liste, dans les mots de l'utilisateur.
- **« En attente » se pose avec son objet, et ne se lève jamais ici.** Relvo ne le pose qu'en
  nommant de qui on attend quoi — un marqueur sans objet n'aide personne — et le message entrant
  l'a déjà levé mécaniquement avant l'appel (04 §9).
- **Une tâche qui répète une tâche ouverte est écartée**, sans accent ni casse : le modèle les
  répète même quand la fiche les montre. Plafond de quatre tâches par relecture.
- **La réouverture est constatée, jamais décidée.** Un message sur un sujet validé le rouvre
  avant l'appel (`createMessage`) ; la relecture l'apprend du journal et le dit au modèle — « le
  sujet était terminé, il repart ».
- **Un fil rattaché par le tri est relu dans la foulée** — par le modèle ou par la règle de
  l'expéditeur : le sujet qui attendait ce message doit lire ce qu'il dit. Une relecture par
  message, jamais deux ; un échec laisse le sujet tel qu'il était.

**Écarté** : lever « En attente » sur décision du modèle (la mécanique le fait mieux et sans
appel) ; cocher une tâche devenue obsolète sur un message reçu (05 §4.2, V2) ; la note de Relvo
sur le contact au fil des relectures (05 §1.3) — utile, mais c'est un champ de plus à écrire à
chaque message, à mesurer sur le jeu réel d'abord ; WhatsApp, qui attend l'e-mail stable (A8).

**Ce qui tranchera** : le journal — suggestions de clôture suivies d'un « Valider » ou d'un
message qui les retire, tâches de relecture supprimées, priorités remises à « normal » par
l'utilisateur après une montée de Relvo (le banc montre qu'il monte sur l'échéance d'un tiers).

### La structuration retient moins qu'elle ne propose

**`tranché`** · Le second appel — situation, résumé, tâches, contact — écrit en base sans revue
humaine, comme le tri. Ce qu'il a le droit d'écrire est donc décidé en un seul endroit, un module
pur (`pipeline/proposition.ts`), avant le domaine, et le banc d'essai a servi à régler la
consigne plutôt que le tier.

**Retenu** :

- **Un plafond de six tâches, sans doublon, aux dates conformes** : la deadline vit dans le début
  ; une heure sans date, une fin avant le début, une heure de fin sans heure de début sont
  retirées, et dites. Le modèle mettait la date d'un créneau dans le titre ; la consigne le lui
  interdit désormais, et lui demande une tâche par action explicitement demandée.
- **Une provenance se résout, elle ne s'invente pas.** Une tâche ne cite un précédent, une
  instruction ou un document que si le modèle les a eus sous les yeux ; une référence inconnue
  reste une source libre. C'est ce qui rend « d'après SUB-0042 » digne de confiance.
- **Un contact vérifié n'est jamais réécrit.** Relvo complète la fiche qu'il a lui-même créée
  (statut automatique) ; sur une fiche que l'utilisateur a vérifiée, il ne pose que le rôle, et
  seulement s'il est vide. La correction l'emporte toujours.
- **L'étiquette nouvelle et les questions vont au journal, pas en base.** Le registre, sa
  promotion et l'encart des questions sont M17 ; la proposition intégrale est conservée pour
  qu'il n'y ait rien à recalculer ce jour-là.
- **Seuls les sujets ouverts par Relvo sont structurés.** Un sujet ouvert à la main par
  l'utilisateur ne déclenche pas d'appel : il a déjà décidé, et le coût d'un appel se justifie
  d'abord là où Relvo décide seul. Étendre au geste manuel est un réglage de l'orchestration,
  pas du modèle — à décider sur l'usage.
- **Les précédents viennent du même domaine ou d'une étiquette partagée**, classés par
  recherche plein texte de la base sur le titre ; sans domaine ni étiquette, aucun précédent.
  Une recherche sur tout le compte serait le filet suivant, si le journal montre que les sujets
  sans domaine en manquent.

**Écarté** : un troisième appel pour les tâches seules, ou une tâche « lire le message » quand
le message est informatif. Le banc montre que le modèle sait rendre zéro tâche ; il faut le
laisser faire.

**Ce qui tranchera** : le journal, par les tâches de Relvo supprimées (conservées telles que
proposées) et par les sujets structurés sans tâche que l'utilisateur complète à la main — c'est
la part d'aide de M17.12.

### Le profil de l'expéditeur décide avant le modèle

**`tranché`** · Après la règle du rattachement, le dirigeant s'est inquiété du socle qui grossit
et a posé l'objectif : faire passer un maximum de traitement dans nos algorithmes plutôt que
dans l'IA, pour délester l'API et le contexte. Les chiffres du jeu d'évaluation disent que le
socle, servi depuis le cache, ne pèse pas dans le coût par message ; mais le principe reste le
bon pour une autre raison : chaque décision confiée au modèle est une décision qu'il peut rater.

**Retenu** : notre meilleure information n'est pas dans le message, elle est dans ce que la
base sait de qui l'envoie. Un **profil de l'expéditeur** est calculé sans appel à chaque fil à
trier — contact connu ou non, sujets nés de ses fils, domaine habituel, ignorances par raison,
sujets ouverts avec lui et leur attente — et sert à trois choses :

- **Décider sans appel quand il le peut.** Une source écartée trois fois pour la même raison se
  tait ; un contact connu dont le seul sujet ouvert attend sa réponse, actif depuis moins de
  trente jours, est rattaché. Deux règles prudentes, seuil et fenêtre en constantes testées.
- **Rétrécir le contexte au lieu de le grossir.** La liste des sujets poussée au tri est
  choisie autour de l'expéditeur — les siens, puis ceux en attente, puis les récents —, plafond
  ramené de quarante à vingt titres. C'est ce qui manquait sur la démonstration pour rattacher
  au bon sujet.
- **Peser dans l'avis** en trois lignes, sans règle écrite : « contact connu, fournisseur ; ses
  fils ont ouvert quatre sujets ; jamais ignoré ».

**Écarté** : une « importance » chiffrée du message, évaluée par le modèle. Ce serait un
quatrième axe à lire, et bruyant. L'importance est dérivée de faits que nous détenons — le
contact est connu, un sujet l'attend, la priorité est urgente —, jamais une note.

**Ce qui tranchera** : le journal, par la règle qui a conclu (`source-deja-ecartee`,
`sujet-en-attente`) — un rattachement sans appel contredit par la relecture, ou une source
écartée que l'utilisateur réactive, feront relever le seuil ou resserrer la fenêtre.

### L'avis de Relvo parle en deux parts — une action, une nature — et le rattachement prime

**`tranché`** · Le second e-mail réel trié a exposé trois défauts d'un coup. À l'écran, la
ligne disait « Relvo · bruit · autre » : les énumérés du modèle passés tels quels, un terme de
traitement du signal et une catégorie qui ne dit rien. Le fil — une demande de devis reçue
d'une adresse personnelle portant le nom du dirigeant — a été mis en sourdine : le contexte
présentait le dirigeant comme « Entreprise : Vincent Chollet », le message arrivait « De :
Vincent Chollet », et le modèle en a conclu un message sortant, où l'action attendue était
chez l'autre. Enfin, un accusé de réception qu'un sujet attendait, arrivé comme un e-mail
neuf, aurait été ignoré au lieu de rejoindre ce sujet.

**Retenu, à la proposition du dirigeant** :

- **Une action, dans ses mots** : à traiter (Relvo ouvre ou rattache, à l'utilisateur de
  traiter le sujet), à considérer (le fil reste à trier avec l'avis), rien à faire (en
  confiance haute, mis en sourdine). Les énumérés internes restent ; l'écran ne les montre plus.
- **Une nature, toujours posée, quatre valeurs** : professionnel, publicité (démarchage
  compris), automatique, personnel. « Autre » disparaît — c'est la catégorie qui avait
  englouti le devis. Le domaine ne se pose que sur le professionnel.
- **Le cadre du message reçu**, en une phrase du contexte : l'expéditeur est un tiers, homonyme
  ou pas, et l'avis se rend sur ce que le message demande. Le dirigeant est nommé
  « Dirigeant », sa messagerie est donnée.
- **Le rattachement prime sur l'action** : un fil qui prolonge un sujet ouvert le rejoint même
  sans rien à faire. Corollaire : le filtre déterministe ne conclut plus sur les signaux
  d'automate — un accusé est souvent attendu —, il ne conclut que sur la publicité. Chaque sujet
  ouvert poussé au tri porte son marqueur « en attente d'une réponse ».

**Ce qui tranchera** : le jeu d'évaluation, qui porte désormais les deux cas — le devis reçu
d'une adresse personnelle au nom du dirigeant, l'accusé qu'un sujet attendait — et les avis
réels des semaines qui viennent. Première mesure sur la démonstration : le devis est reconnu « à
traiter · professionnel », l'accusé « rien à faire · automatique » et rattaché ; mais entre le
sujet précis marqué « en attente » et un sujet général du même thème (« Réceptions & livraisons
fournisseurs »), le modèle choisit le général deux fois sur trois. Le lanceur compte désormais
les rattachements non attendus. Un compte réel n'a pas de sujets parapluie ; si les usages en
font apparaître, la consigne de rattachement est le levier. Le socle Produit a grossi d'un bloc pour porter la nature et
le cadre ; son budget a été relevé d'autant, une fois, avec ce motif.

### Trois pastilles, deux natures — ce que Relvo a fait en mon absence

**`tranché`** · Au premier e-mail réel trié, le dirigeant a demandé à voir « ce que Relvo a fait
en mon absence » : combien de fils lus, rangés en ignorés, en suivis, laissés à trier. Une
première réponse posait une carte de bilan en tête de Conversations, sur une fenêtre de sept
jours — faute d'horodatage de visite, la fenêtre était arbitraire.

**Retenu, à la proposition du dirigeant** : pas de carte, des **pastilles sur le sélecteur**
Sans sujet / Suivies / Ignorées. Elles ne sont pas de même nature, et c'est voulu :

- « Sans sujet » compte un **stock** — toutes les conversations à trier, lues par Relvo ou
  non. C'est le résidu de l'assistant, le seul endroit où l'interface réclame un geste. Le
  chiffre ne tombe qu'en triant à la main.
- « Suivies » et « Ignorées » comptent un **flux** — ce que Relvo y a rangé depuis le dernier
  passage. Un appui sur l'onglet marque le passage, le chiffre tombe. Un geste de l'utilisateur
  n'y compte jamais : ces pastilles ne disent que ce que Relvo a fait.

Une seule règle de lecture réconcilie les trois : **le chiffre dit ce qui attend l'utilisateur
ici** — un travail sur le premier onglet, un regard sur les deux autres. Une seule couleur, la
violette de Relvo : le libellé de l'onglet porte le sens, et le rouge reste au retard des
tâches. Les deux horodatages vivent sur le compte, pas dans le navigateur — téléphone et
ordinateur voient la même chose.

**Ce qui tranchera** : l'usage. Si la nuance stock/flux se lit mal, la couleur est le levier ;
si le sous-titre du header (« N conversations à trier ») fait doublon avec la pastille, c'est le
sous-titre qui part.

### Le personnel, la publicité et l'automatique sont des raisons, pas des domaines

**`tranché`** · Le besoin exprimé à l'ouverture du pipeline : trier par défaut, sans rien
configurer, ce qui est personnel, ce qui est publicitaire, ce qui vient d'une machine — et laisser
le reste aux domaines de l'utilisateur. Le réflexe serait d'en faire trois domaines pré-créés.

**Écarté** : un domaine est un périmètre de mémoire — des sujets et des connaissances — et ces
fils n'en produisent jamais. Ils vivent déjà dans la conception comme **raisons d'ignorance**
d'une conversation. Le tri les pose donc comme **catégorie de son verdict « bruit »**, dans le
même vocabulaire, pour que la liste à trier se regroupe dessus et qu'une confirmation d'un geste
devienne la raison d'ignorance. Aucune configuration, aucun domaine parasite dans les sujets.

### Suggérer les domaines à la prise en main

**`tranché`** · Livré par la tranche 10 de M7 (M17.10 y est livré, parce que les propositions
naissent de la lecture dès la connexion). Deux voies, dans le premier échange avec Relvo :

- **Les domaines typiques des secteurs**, à cocher, pendant la lecture — cinq par secteur, avec
  une description d'une ligne et un logo curé, dans le **domaine** (`prise-en-main.ts`), pas dans
  les socles de la couche Produit : c'est une donnée de création, jamais une consigne au modèle.
  La question ne se pose qu'un métier connu et tant que le compte n'a que Général ; chaque
  domaine coché naît par la fonction de la Mémoire. « Aucun pour l'instant » ne crée rien.
- **Les domaines proposés par le courrier** : dès que deux affaires sans domaine partagent la
  même proposition — groupées par slug, casse et accents confondus —, une question se pose dans
  l'échange, par la lecture après chaque salve et à l'ouverture de l'échange. « Oui » crée le
  domaine (ou reprend celui qui porte ce slug) et y range les affaires par la fonction de la
  fiche ; « Non » n'est jamais reproposé. La proposition reste sur l'affaire : supprimer le
  domaine la fait réapparaître. Aucun encart nouveau dans la Mémoire : la question et le badge
  suffisent, la Mémoire montre le résultat.

### Le contexte du modèle est assemblé en cinq couches

**`tranché`** · Un appel n'a pas de mémoire et chaque mot envoyé se paie. Le contexte est donc
assemblé par empilement, de la couche la plus stable (le produit, partagée entre tous les comptes
qui ont les mêmes secteurs — un compte peut en avoir plusieurs) à la plus volatile (l'instant), et chaque sollicitation a son **profil** — le tri ne
charge pas le domaine, l'étiquette d'une pièce jointe ne charge presque rien.

**Ce qui a tranché** : le cache de prompt est un préfixe. Ordonner les couches du stable au volatile
est ce qui le rend efficace ; et un profil par sollicitation est ce qui évite de payer un contexte
complet pour une classification. La couche Situation est la seule payée plein tarif : c'est là que
porte tout l'effort de compacité, par des fiches que Relvo rédige lui-même — la situation
structurée d'un sujet est la mémoire que le prochain appel relit, jamais l'historique.

### Le tri et la structuration d'un sujet nouveau sont deux appels

**`tranché`** · Le tri découvre le domaine ; la structuration a besoin des instructions et des
précédents de ce domaine. Ils ne peuvent pas tenir dans un seul appel. Un message sur un sujet
existant reste un seul appel, la relecture. En contrepartie, la classification de domaine n'est
plus un appel séparé mais un champ de la sortie du tri, et la mise à jour d'une tâche de réponse
à l'envoi devient déterministe. Les deux effets se compensent sur le budget.

### Les étiquettes sont attribuées par Relvo seul

**`tranché`** · Un marqueur thématique qui traverse les domaines, choisi dans un registre par
compte amorcé par les secteurs du compte ; une étiquette nouvelle reste candidate tant qu'un second sujet ne
la reprend pas.

**Ce qui a tranché** : un vocabulaire libre se dégrade en quelques semaines — synonymes, pluriels,
étiquettes à un seul sujet qui ne relient rien. Le registre garantit la convergence, et réserver
l'écriture à Relvo évite le vocabulaire à deux mains. L'utilisateur filtre, il ne saisit pas.

### L'apprentissage n'attend pas la V2 : c'est une boucle sur le journal

**`tranché`** · Le journal conserve, pour tout geste sur une proposition de Relvo, la proposition
d'origine et le geste ; le geste d'ignorer porte une raison choisie en un appui ; le tri dépose son
verdict, sa confiance et sa raison. Ce brut est distillé — préférences observées calculées par
agrégation, instructions nées d'une correction, fiches de contact et de clôture — dans les couches
du prochain appel. Aucun réentraînement.

**Ce qui a tranché** : le premier obstacle du produit est le bruit — un Relvo qui ouvre des sujets
sur des newsletters ne survit pas une semaine — et le raisonnement de l'utilisateur doit être
capturé sans qu'il l'écrive. Une raison en un appui et des accords ou désaccords journalisés le
font ; un écran de paramétrage ne le ferait pas.

### Les questions de Relvo ne sont jamais des tâches

**`tranché`** · Ce que Relvo ne sait pas devient une question posée sur la fiche du contact, du
domaine ou du sujet, avec la réponse saisie sur place. Une question dans l'agenda serait la tâche
artificielle que le produit refuse, et diluerait le signal du calendrier.

### Le brouillon se prépare à la première ouverture de la zone de rédaction

**`tranché`** · L'épique disait « quand une tâche de réponse est créée ». Beaucoup de brouillons
ne seraient jamais lus ; les préparer à l'ouverture de la zone de rédaction économise ces appels
sans que rien de visible ne change. L'épique est alignée.

### Les domaines émergent du courrier

**`tranché`** · Au premier jour, aucun domaine. Relvo n'en crée jamais ; il pose un domaine
proposé sur les sujets qu'aucun domaine n'accueille, et l'interface suggère la création dès que
plusieurs sujets partagent la proposition. Les socles des secteurs proposent des domaines typiques à la
prise en main. Le rattrapage du courrier récent, en lot, produit ces propositions dans les minutes
qui suivent la connexion — c'est aussi la démonstration attendue par les clients.

### Sept extensions de l'IA, retenues sans écran de paramétrage

**`tranché`** · Transcription des messages vocaux, étiquette par vision sur les images, relance
dérivée de la situation structurée, raison affichée d'un appui sur chaque proposition, titres des
sujets ouverts récents dans le contexte du tri, part d'aide de Relvo comme unique indicateur, et
brief du matin en notification. Chacune passe par un geste ou une surface qui existe déjà ;
aucune n'ajoute un réglage.

**Ce qui a tranché** : le public dicte plus qu'il n'écrit et photographie plus qu'il ne scanne —
sans la voix et l'image, une part du courrier reste invisible au pipeline. Les autres extensions
sont des dérivés gratuits de ce qui est déjà stocké : la situation structurée, le journal, les
titres des sujets.

### Parler à Relvo : maintenir, parler, relâcher — le vocabulaire du compte, le coût à la minute

**`tranché`** · La voix entre dans l'échange (M22) par la **transcription de fichier**
d'OpenAI, sur le socle de l'AI SDK déjà installé : on enregistre dans le navigateur avec le
format que le téléphone donne, on envoie à la fin, le texte revient. **Le geste est celui des
messageries** : on **maintient** le micro pour parler, on **relâche** pour envoyer — la
transcription part à Relvo comme un message tapé, **sans relecture**. L'audio ne quitte
l'appareil que pour être transcrit et n'est conservé nulle part.

- **Revu après le premier essai du dirigeant** : la première version posait la transcription
  dans le composer comme un brouillon à relire, avec un appui pour parler et un appui pour
  finir. À l'usage, l'étape de relecture n'apportait rien — une dictée à Relvo n'engage rien
  d'irréversible, ses gestes s'annulent (`05 §11.6`) — et le double appui était un geste de
  plus. **Écartés** avec elle : le micro gardé dans le champ quand on a commencé à taper (la
  dictée « s'ajoutait » au texte) ; dès qu'on tape, le disque est l'avion, c'est tout. Ce
  qui est **conservé** : un message dicté à un **contact** (M20.1) se relira avant de partir,
  parce qu'il sort du compte (`05 §7.4`).
- **Une minute par dictée**, pas deux : une dictée à Relvo est une demande, pas un mémo.
  L'appareil s'arrête au plafond et envoie ce qu'il a ; l'écran qui s'éteint ou l'app qui
  passe en arrière-plan valent un relâcher — jamais de reprise sans geste.
- **Un tier « transcription »** à part des quatre tiers au jeton : pas de niveau de
  raisonnement, pas de plafond de jetons, un **coût à la minute** dans une table dédiée, et
  une ligne de journal par dictée qui porte les **secondes d'audio**. Le backoffice et
  `ia:journal` les lisent ; aucun compteur, aucune clé, aucun projet OpenAI à part.
- **Le vocabulaire du compte** — contacts complets d'abord, affaires ouvertes, un court
  lexique par secteur — part en prompt de transcription, en prose bornée. C'est le vrai gain
  sur la dictée du clavier : les noms s'écrivent juste. Son revers : sur un silence, le
  modèle **recopie le prompt** ; un texte contenu dans le prompt n'est donc jamais une dictée
  (`PITFALLS.md` #66).
- **Le modèle** : le plus petit qui écrit juste les noms du compte, validé par le dirigeant
  sur l'iPhone depuis la page d'essai du backoffice (`/admin/dictee`), qui porte le même
  crochet et la même route que le composer. Le benchmark comparatif (`eval:dictee`, dictées
  hors dépôt) reste disponible, il n'a pas été nécessaire pour trancher.
- **Écartés** : la Web Speech API (inégale en PWA installée, audio chez un tiers) ; la
  transcription en direct (Realtime), gardée en réserve si l'attente du mode fichier gênait à
  l'usage — une dictée de dix secondes revient en deux.

**Ce qui a tranché** : le public dicte plus qu'il n'écrit, et une alpha sans voix teste un
produit que personne n'utilisera ainsi.

### Les outils de lecture de l'échange prennent les critères que le dirigeant dit

**`tranché`** · Un outil de lecture de l'échange accepte **ce que le dirigeant dit
naturellement** — un jour ou une plage de jours en heure française, une personne, un domaine,
un canal, un état, un type —, jamais seulement un mot-clé ni une poignée de périodes figées.
Sans critère, il rend les derniers éléments plutôt que rien. Un nom qui désigne plusieurs
contacts est rendu **en candidats**, jamais tranché en silence.

- **Le constat** : « ai-je reçu un e-mail aujourd'hui ? » répondu « non » alors qu'un message
  venait d'arriver — la recherche de messages ne prenait qu'un mot, le modèle y avait mis la
  date. Même défaut sur les tâches (quatre périodes figées, les tâches sans date invisibles,
  « cette semaine » qui valait sept jours glissants), sur les affaires (ni domaine, ni contact,
  ni état, ni mots), sur la Mémoire (aucun outil de lecture : le contexte n'en porte qu'une
  partie, plafonnée) et sur les conversations (« à trier » rendait un compte, pas une liste).
- **L'alternative écartée** : laisser le modèle ramener large et trier dans sa fenêtre — c'est
  ce qui fait exploser les jetons, et ce qui ferme des questions. Chaque critère **réduit** ce
  qui remonte ; les plafonds par appel restent.
- **Ce que ça change** : `list_tasks` (période ou jours explicites, sans date, type, mots,
  faites), `list_subjects` (état, urgence, attente, domaine, contact, mots, jours d'activité),
  `search_messages` (canal, non lus, affaire en plus des jours, de l'expéditeur et du sens),
  `get_contact` (nom, adresse ou entreprise ; candidats rendus), deux outils nouveaux
  `list_conversations` et `search_knowledge`. « Cette semaine » finit dimanche. Chaque
  critère est entré dans le jeu d'évaluation avec la question qui l'a motivé (`PITFALLS.md`
  #68).

**Ce qui a tranché** : la capture d'écran du dirigeant — Relvo qui affirme qu'il n'y a pas
d'e-mail alors qu'il y en a un — et le coût en jetons de l'alternative.

### Le mini backoffice : l'écran des méthodes du domaine, une suppression sans corbeille, une inscription qui attend sa validation

**`tranché`** · Le backoffice (M21) n'ajoute aucune règle au produit : c'est l'écran des méthodes
qui existaient — `setAssistantEnabled`, `countOpenQuestions`, `listAiSolicitations`,
`listPushSubscriptions` — et de trois méthodes nouvelles, toutes journalisées : changer un rôle,
marquer un compte « test », supprimer un compte. **Aucun compteur parallèle** : le coût d'un
compte est la somme du journal des sollicitations relu compte par compte, une page d'exploitation
pour une poignée de comptes acceptant des requêtes en nombre de comptes, jamais en nombre
d'affaires.

- **La zone `/admin` vit dans `(shell)`, hors de `(app)`** : pas de dock, pas de menu ; le menu
  de l'application y mène pour les administrateurs, la zone propose le retour. Gardée deux fois :
  le proxy lit le rôle dans le jeton — ce qui oblige le callback `session` à vivre dans la
  configuration edge (`PITFALLS.md` #64) —, le layout et chaque action le relisent en base. Le
  rôle `admin` est celui de l'énuméré existant ; il se donne **par script**, journalisé, jamais
  par la base, et n'entre dans le jeton qu'à la connexion suivante.
- **La suppression d'un compte est définitive.** Pas de corbeille, pas de « soft delete » : le
  backoffice sert à maîtriser l'espace et la donnée, un compte de test supprimé n'existe plus.
  L'agrégateur est déconnecté **d'abord** (best-effort, bilan consigné) ; la base cascade, les
  triggers enfilent les clés dans l'outbox. Le journal du compte disparaît avec lui : la trace
  s'écrit **sur le compte de l'administrateur**. Deux comptes ne se suppriment pas d'ici : le sien,
  et la démonstration, que le build recrée. La confirmation fait **retaper l'adresse**.
- **L'inscription reste libre, l'accès attend la validation.** Écarté : une liste d'adresses
  invitées à tenir avant l'inscription — une table de plus pour un geste de plus. Retenu : le
  compte créé par l'inscription porte une date d'ouverture nulle, ne se connecte pas (la
  connexion le lui dit en clair, Google compris) et voit une page d'attente ; le backoffice le
  liste « À ouvrir » et l'ouvre d'un appui, ce qui lui envoie un e-mail. **Le compte en attente
  est la demande.** Les comptes existants sont ouverts par la migration. Pas d'interrupteur de
  configuration : la porte est du code, elle se retire par un commit quand l'alpha se ferme.
- **Le motif d'une coupure** voyage en métadonnée de l'entrée que `setAssistantEnabled` écrit
  déjà, acteur `system` — pas de nouvelle entrée, pas de nouvelle table.

**Ce qui a tranché** : l'alpha ouvre avec des comptes de test créés et détruits au fil des essais,
et la première règle du dépôt — jamais de SQL direct — ne tient que si chaque geste a son écran.

### L'alpha dans deux jours : le mini backoffice et la voix passent devant le rattrapage

**`tranché`** · Le produit entre en alpha deux jours après la livraison du push. Deux épiques
sont enregistrées et passent **devant** la tranche 10 de M7 et la prise en main (M13) :

- **M21 — Mini backoffice.** Voir les comptes et ce que chacun coûte en inférence, couper
  l'assistant d'un compte, **supprimer un compte de test**, choisir qui entre pendant l'alpha.
  Tout par les méthodes du domaine, journalisées — le backoffice est l'écran de ces méthodes,
  jamais une console SQL (« L'assistant s'active par un réglage du compte ; l'administration
  viendra avec le backoffice » tenait ce besoin pour acquis ; le voici daté).
- **M22 — Parler à Relvo.** La voix comme entrée de l'échange : disque de dictée, transcription
  posée dans le composer, **relue et corrigée** avant l'envoi. **Retenu** : la transcription de
  fichier d'OpenAI (`gpt-transcribe` ou sa famille), parce qu'elle accepte un vocabulaire — les
  noms des contacts et des affaires — et coûte quelques millièmes par minute. **Écartées** : la
  Web Speech API du navigateur (inégale en PWA installée, audio chez un tiers) ; la transcription
  en direct par session Realtime reste en réserve si l'attente gêne. La dictée du clavier reste
  disponible, elle n'est pas le geste du produit.

**Ce qui a tranché** : un compte de test qu'on ne peut pas supprimer proprement finit supprimé en
base, et c'est la première règle du dépôt qui tombe ; une alpha sans voix, pour un public qui
dicte, teste un produit que personne n'utilisera ainsi.

### Relvo vous prévient : Web Push, un réglage par appareil, deux notifications et pas une de plus

**`tranché`** · Le socle des notifications (M12.7, M12.9) est le **Web Push standard** avec des
clés VAPID et la bibliothèque `web-push` : aucun service tiers, le serveur parle directement aux
services de push des navigateurs. Deux événements seulement font vibrer le téléphone : le **brief
du matin**, un calcul des compteurs du jour sans génération, et **une question de Relvo qui
s'ouvre hors écran** — née du tri ou du rattrapage, jamais de la prise en main posée pendant que
l'échange est ouvert. Pas de notification de message ni d'alerte de tâche.

- **L'abonnement est le réglage.** Une ligne « Notifications sur cet appareil » dans
  Préférences ; l'autorisation se demande sur ce geste, jamais au chargement ; l'activer envoie
  une notification de bienvenue — la preuve immédiate que la chaîne marche. Pas d'interrupteur
  par nature de notification (cf. « Sept extensions de l'IA » : aucune n'ajoute un réglage).
- **L'heure du brief est fixe** : `0 6 * * *` UTC, 7 h en hiver et 8 h en été. Un champ « heure
  d'ouverture » aurait été un réglage de plus pour un gain incertain. Le silence est une règle :
  tout à zéro, rien ne part ; un brief par jour, le journal fait foi.
- **Deux crons au plus** (plan Hobby) : le drainage des suppressions de fichiers rejoint le cron
  du matin ; le rattrapage garde le sien, la nuit.
- **Sur iPhone**, le push n'existe que pour l'application installée depuis Safari : la ligne de
  Préférences l'explique au lieu de montrer un interrupteur mort.
- **Le service worker ne fait que le push** — pas de cache, pas de hors-ligne.

**Retenu contre** une notification par message reçu, qui transformerait Relvo en boîte de
réception de plus, et contre la conservation du raisonnement du modèle côté client pour les
notifications (sans objet : le brief est un calcul).

### La disposition générale : quatre vues, Relvo au centre, un menu pour le reste

**`tranché`** · Réponse aux trois questions de « Rouvrir la disposition générale », construite
sur planches — sept écrans au format téléphone, dans les tokens du produit — puis tranchée. Les
planches de référence sont citées dans le sprint qui les met en œuvre.

- **La navigation.** La barre d'onglets porte cinq places : **Accueil · Calendrier · Relvo ·
  Sujets · Conversations**, Relvo au centre, plus gros, sans libellé. Le bouton d'accès à Relvo
  quitte le header : il est **sous le pouce**, et il est le centre de gravité que `01 §11`
  réclame. L'invariant 22 reste vrai, le bouton est au même endroit sur toutes les pages. Tout ce
  qu'on ouvre moins d'une fois par jour va dans un **menu latéral** (burger, à gauche du header) :
  Bilan, Mémoire, Contacts, puis Canaux, Profil, Préférences, Usage, et Rechercher en dernier,
  comme une action. Les cinq onglets et le header saturé sont écartés ; Contacts et Réglages,
  jamais visités, sortent du dock. **Retenu contre** un bouton Relvo gardé dans le header avec
  quatre onglets : le bouton le plus important y était le moins visible, en haut à droite, là où
  le pouce ne va pas.
- **Conversations restent dans le dock**, faute de pouvoir trancher aujourd'hui : c'est l'usage
  après M7 qui décidera. « Rouvrir la place des conversations » reste ouverte.
- **L'accueil est un brief en quatre zones**, dans cet ordre : **Dernières nouvelles** (ce que
  Relvo a fait depuis la dernière visite, et ce qu'il attend de l'utilisateur), **Activité**
  (trois chiffres sur sept jours), **Aujourd'hui** (les tâches du jour), **En attente de vous**
  (les sujets qui attendent une réponse ou une décision). Chaque zone est une porte vers une vue
  ou vers l'échange ; l'accueil ne duplique aucune vue et ne porte pas de barre d'indicateurs.
  La page des tâches devient **Calendrier**, qui absorbe la semaine et le mois ; « À trier »
  quitte l'accueil et devient un filtre de Sujets et de Conversations. L'invariant 30 est
  périmé, remplacé par 34.
- **Les nouvelles vivent dans le header**, sur un panneau translucide dans la zone violette,
  avec le logo en tête. **Retenu contre** un bloc violet plein sur la pierre : deux aplats
  violets se suivaient, séparés d'une bande de pierre sans rôle. Le titre est « Dernières
  nouvelles », jamais « Relvo vous parle ». Le bloc porte le résumé calculé et **au plus deux
  suggestions**, qui ouvrent l'échange ; jamais de raccourcis vers les sujets, qui finiraient
  par saturer. Le header prend alors jusqu'à un tiers de l'écran : c'est le prix accepté, et
  c'est pour ça que les suggestions sont plafonnées.
- **Deux familles de chiffres, deux domiciles.** « Ce que Relvo a fait pour vous » est
  cumulatif et justifie le produit : messages lus, sujets ouverts, tâches créées, brouillons
  préparés, contacts reconnus, sources en sourdine. « Où en êtes-vous » est un flux et parle de
  productivité : messages reçus par jour, sujets ouverts contre fermés, tâches faites, délai
  médian de réponse, retards. Le **Bilan**, page du menu, porte les deux, séparées ; l'accueil
  porte la seconde en trois chiffres. **Jamais de « temps gagné »** : c'est un chiffre inventé,
  et le public le sentira. Le Bilan est **V1**.
- **L'usage se lit en pourcentage, jamais en euros.** L'utilisateur n'a pas à savoir ce qu'on
  lui alloue. La page Usage montre la part du plafond consommée dans le mois, et rien d'autre.
  Le plafond est celui de M14.5 : la ligne du menu est une promesse sur le disjoncteur, à tenir
  dans le même chantier.
- **« Domaines » devient « Mémoire »**, page du menu : les instructions du compte en tête, les
  domaines en lignes dessous, et une zone « Ce que Relvo a appris » réservée à M17, qui donnera
  à cette page une raison d'être visitée.
- **Relvo parle en premier.** Ce qui a besoin de l'utilisateur — une question, une étape de la
  prise en main ou du rattrapage — est un objet persisté du compte, la `RelvoQuestion` élargie,
  et c'est lui qui porte le badge du bouton Relvo, la notification, et la ligne « Une question
  pour vous » de l'accueil. Le dialogue reste éphémère (invariant 23) ; ce sont les questions et
  leurs réponses qui persistent. Une question se répond dans l'échange, par le formulaire de la
  prise en main, ou sur la fiche concernée : même fonction métier.
- **Le bouton Relvo est un objet, pas un aplat** : disque nacré, reflet, anneau, étoiles en
  relief avec ombre portée. C'est la seule exception à la charte des surfaces plates, et elle
  reste unique : si le relief s'étend aux tuiles ou aux panneaux, on perd « ce qui brille, c'est
  Relvo ». Les étoiles sont légèrement réduites dans le disque et le badge est repoussé hors du
  bord, pour que les deux petites étoiles restent visibles : masquées, la grande étoile seule se
  lit comme un orifice.

**Mis en œuvre par** l'épique M18, avant la tranche 10 de M7 et avant M10.

---

### Le Bilan et l'Usage naissent en maquette annoncée

**`tranché`** · Les pages Bilan et Usage sont livrées avec M18 sans être reliées au journal ni
au compteur d'inférence : leurs chiffres sont de démonstration, tenus dans un seul module
(`lib/demo-bilan.ts`), et **chaque page le dit en tête**. Ce qui est fixé, c'est la disposition
et le vocabulaire — deux familles de chiffres séparées, jamais de « temps gagné », un
pourcentage et jamais d'euros (invariants 37 et 38). **Retenu contre** attendre le branchement
pour livrer les pages : le dirigeant voit la forme, la critique, et le Bilan a une place dans le
menu dès maintenant. **Retenu contre** des chiffres réels partiels : un Bilan à moitié vrai
serait lu comme vrai. Le branchement suit le plafond par compte (M14.5) et la lecture du
journal ; le module de démonstration disparaît à ce moment-là.

### Une direction artistique choisie parmi quatre, avant de construire l'échange

**`tranché`** · La disposition générale est tranchée et livrée ; ce qui reste perçu comme
« lourd » n'est pas la place des choses mais leur **matière** — densité, contrastes, ce que
chaque écran porte en trop — et l'absence d'**accompagnement** : un dirigeant qui arrive sur un
produit vide n'est pris par la main nulle part.

La proposition : **habiller et alléger avant M10**, pour la raison qui a placé M18 avant M10 —
la surface de l'échange est celle qui compte, on ne la construit pas dans une apparence qu'on
sait vouloir changer. Quatre directions visuelles comparées sur planches (Accueil, Sujets,
Échange), dont la DA actuelle poussée au bout comme témoin ; une seule survit dans
`conception/`. Puis un allègement écran par écran, et un langage de mouvement réservé à ce qui
guide — le mouvement courant reste court. Trois outils d'assistance au design sont mobilisés,
chacun sur une tranche ; leurs fichiers de travail ne deviennent pas un second domicile de
conception.

**Ce qui n'est pas rouvert** : la disposition (invariants 34–38), les rôles sémantiques de
couleur, le relief réservé au bouton Relvo. Une direction peut les contester, mais par une entrée
ici, jamais par une planche qui les contourne.

**Retenu contre** reprendre l'UX et l'UI d'un seul tenant : la disposition venait d'être tranchée
sur planches, et M9 a montré ce que coûte un écran dessiné deux fois. **Retenu contre** animer la
prise en main maintenant : elle dépend de l'échange scripté (M10.16), pas construit ; on livre le
langage de mouvement et les surfaces de premiers pas qui existent, la prise en main les
consommera. **Retenu contre** fermer la tranche 5 de M18 avant d'ouvrir ce chantier : elle est
du domaine, et M10 en est le consommateur — elle se livre avec M10, M18 passe `partiel`.

**Mis en œuvre par** l'épique M19, entre M18 et la tranche 10 de M7.

---

### Une direction artistique : « Lettrage d'artisan », violet en livrée, ciel étoilé

**`tranché`** · Réponse à « Une direction artistique choisie parmi quatre ». Trois tentatives
ont été nécessaires, et les deux premières sont instructives. Avec ui-ux-pro-max, la première
série de planches ne faisait varier que couleur et typographie ; la seconde, « structurelle »,
donnait quatre aplats d'informations sans zones ni hiérarchie. **Cet outil est un dictionnaire
(styles, palettes, polices, règles en une phrase) interrogé en plein texte ; il ne contient aucun
exemple d'écran et ne produit aucune direction.** La troisième tentative, avec impeccable, a
suivi sa méthode : sept mondes tirés de l'univers du public (jamais des outils qu'il manie), un
tirage qui assigne la direction à construire et oppose des challengers de catalogue illustrés,
une page de décision dans le navigateur, un contrat de direction en six blocs. Les planches de
référence sont citées dans le sprint qui les met en œuvre ; le contrat vit dans le dossier
d'impeccable de l'application.

Avant le tirage, le dirigeant a verrouillé un **socle** à partir de quatre applications qu'il
apprécie : header en dégradé qui fond vers le blanc de l'écran de travail, zones en cartes
délimitées, dock noir flottant à bouton central, police fine, icônes pleines, couleur assumée,
l'assistant dans des blocs à part. Toutes les directions le portaient ; elles ne variaient que
la typographie, la palette, la densité et un geste signature.

- **Retenue : « Lettrage d'artisan »**, le monde du camion lettré et de la vitrine de l'artisan,
  assignée par le tirage. L'entreprise se reconnaît à sa **bande de couleur** et à ses **gros
  chiffres**. Chaque carte et chaque ligne porte sur sa tranche la bande de son domaine ; les
  chiffres et les titres sont en condensé (Barlow Semi Condensed), le texte en Barlow fine.
  **Retenu contre** « Code couleur de cuisine » (l'étiquette de jour HACCP sur chaque échéance :
  parlant pour la moitié food du public, muet pour le bâtiment), « Tableau des départs »
  (challenger de catalogue, les attentes classées par échéance et la ligne changée qui reste
  allumée : juste sur le brief, mais le dirigeant food ou bâtiment ne se reconnaît pas dans un
  aéroport) et le standard de la catégorie (ce que les quatre références font, exécuté sans
  idée propre). Cinq autres challengers de catalogue ont été écartés ; chacun a cédé une
  discipline à la direction retenue : l'état se lit à la forme et pas seulement à la couleur
  (plein, cerclé, barré) ; chaque phrase de Relvo pointe sa preuve ; une palette comptée ; une
  seule famille de caractères ; la sélection se montre par un cerclage, jamais par un
  remplissage.
- **Le violet devient la livrée, et reste la voix.** La direction proposait une livrée bleu de
  travail ; le dirigeant l'a écartée : la livrée est violette, en plusieurs dégradés. Le violet
  habille donc le chrome (le ciel du header, le bouton central, l'action principale, les jauges)
  **et** marque ce qui émane de Relvo par un **bloc violet pâle signé des étoiles**. La
  convention « un élément violet vient de Relvo » n'est plus vraie telle quelle ; ce qui la
  remplace : **un bloc violet pâle avec le signe, c'est Relvo qui parle.** Moi bleu et Externe
  ambre ne bougent pas. `01-tokens.md` est récrit en conséquence.
- **Le header est un ciel étoilé à la tombée de la nuit**, demandé par le dirigeant à la place
  d'un ruban oblique : violet nuit en haut, violet de Relvo, puis le blanc. Quelques points et
  trois étoiles à quatre branches, celles du signe, qui s'effacent vers le bas. C'est du CSS,
  jamais une image. Sur la connexion, le ciel prend près de la moitié de l'écran.
- **Le bouton Relvo n'est plus un objet en relief** : c'est un disque en dégradé de violet qui
  **déborde** du dock noir, sans nacre, sans reflet, sans anneau. Le dirigeant a jugé le relief
  nacré sans rapport avec le reste. Ce qui le désigne, c'est la couleur et le débordement : il
  reste le seul objet coloré du dock. **Retenu contre** le disque gardé tel quel. Les icônes du
  dock sont pleines et gardées, l'onglet actif se lit au blanc plein et à la graisse, jamais à
  un cerclage.
- **Le burger passe à droite du header**, discret, à la place prévue à gauche : c'est ce que les
  références du dirigeant font, et ce qui laisse la gauche à l'avatar sur l'accueil et à la
  flèche retour sur les écrans poussés. Les boutons de page restent à droite, avant lui.
- **Le fond est blanc, les surfaces sont des cartes** à coins de 18 px et ombre portée douce, et
  non plus des panneaux sur pierre à trois niveaux d'élévation ; il n'y a plus de verre, plus de
  grain. Une liste reste une suite de lignes dans **une** carte, jamais une carte par ligne.
  « En attente de vous » est la seule exception, voulue : des cartes à faire défiler, une par
  sujet, parce qu'elles portent le contact, l'enjeu et le geste.
- **Les indicateurs sélectionnent par cerclage** : sur Sujets, Calendrier, Conversations et
  Contacts, l'indicateur actif est un chiffre cerclé, à distance de son libellé.
- **Pas de relance.** Le dirigeant a demandé une relance du tirage puis a confirmé la direction
  retenue ; la relance n'a pas été servie.
- **Le retour du téléphone, une fois la direction posée dans l'application.** Le dirigeant l'a
  regardée sur son compte et a tranché : le bouton Relvo est **réaxé** sur le dock, abaissé, et
  déborde **des deux côtés**, la pilule se **soulevant autour de lui** en courbe douce, comme un
  tissu tendu — il est dans la barre, pas dessus (retenu contre un disque sans débord, qui
  semblait posé sur la barre, puis contre un anneau noir, trop circulaire) ; le ciel tient sur
  **une seule rangée** — titre, actions,
  burger — et respire sous la barre d'état du téléphone, où les boutons se collaient ; l'avatar
  de l'accueil est retiré, il ne menait nulle part ; un indicateur à zéro écrit « 0 », pas un
  tiret. « Un compteur à zéro ne s'affiche pas » reste vrai pour les badges et les pastilles,
  pas pour une cellule fixe.
- **Les icônes pleines, partout.** La revue de finition a relevé que seul le dock tenait le socle
  « icônes pleines » : le menu, les avatars de canal, les onglets de la fiche et les corbeilles
  restaient en trait. Le dirigeant a tranché pour le socle : tout pictogramme est plein
  (Phosphor, graisse « fill », par un module unique), lucide ne garde que les glyphes qui sont
  un trait. **Retenu contre** l'exception écrite dans `DESIGN.md`. Les suggestions de l'échange
  quittent le pointillé violet, réservé à « vide / à compléter », pour la puce blanche à filet.

**Ce que la direction laisse au chantier qui l'habille** : les tokens dans le code, tenus par un
test ; les règles de composition et les patterns récrits dans la même matière ; le fichier de
design d'impeccable, avec ses exceptions assumées (la bande de domaine sur la tranche des cartes
est le geste signature, pas un tic d'interface générée) ; les captures du point zéro rejouées
dans la direction.

### La première connexion s'ouvre sur des diapositives, avant l'invitation à connecter une adresse

**`tranché`** · Avec le dirigeant, en reprise de la tranche 3 de M19. Précise « La prise en main
est une conversation avec Relvo » sans la rouvrir : l'échange scripté reste la prise en main,
mais il ne commence qu'à la connexion du premier canal — et avant ce canal, un nouvel
utilisateur ne voit qu'un accueil vide et un dock dont il ne sait rien.

- **Ce qui est retenu.** À la première connexion, une série de **cinq ou six diapositives à
  glisser**, une phrase courte par diapositive, qui disent ce que Relvo fait : du contexte, pas
  un mode d'emploi. Vues une seule fois ; on peut les passer. Elles débouchent sur le
  **guidage** : l'invitation à connecter sa première adresse e-mail. De là, l'échange scripté
  (M10.16) prend le relais, comme tranché.
- **Pourquoi ce n'est pas le tutoriel écarté.** Le tutoriel écarté apprenait une interface par
  des écrans et des infobulles ; les diapositives n'expliquent aucun écran, elles disent la
  promesse — ce que Relvo fera du courrier — pour que l'invitation à connecter une adresse ait
  un sens. Ce qui s'apprend, sujet, domaine, tâche, s'apprend toujours dans l'échange.
- **Retenu contre** envoyer directement le nouvel utilisateur sur la page des canaux : il y
  arriverait sans savoir pourquoi confier son courrier. **Retenu contre** faire porter ce
  contexte par le premier échange : Relvo n'a rien à lire tant qu'aucun canal n'est connecté,
  et une conversation qui commence par « connectez une adresse » est un formulaire déguisé.
- **La trace « diapositives vues » vit sur le compte** : une colonne horodatée, sur le modèle
  de `home_seen_at`, par une migration additive — la seule que M19 s'accorde, en exception
  écrite dans l'épique. **Retenu contre** le stockage du navigateur, qui se vide, et contre la
  dérivation « aucun canal connecté », qui remontrerait les diapositives à chaque connexion
  tant que l'adresse n'est pas branchée.

**Mis en œuvre par** M19.9, tranche 4 « Guider » ; `01-principes.md` §11 et `05-ia.md` §11.11
disent la séquence. **Précisé** en recette par « La prise en main commence à la sortie des
diapositives ; la boîte se demande en dernier », ci-dessous.

### La prise en main commence à la sortie des diapositives ; la boîte se demande en dernier

**`tranché`** · Avec le dirigeant, en recette de l'alpha (2026-10-21), sur quatre remontées des
testeurs. Précise la décision précédente sans la rouvrir : les diapositives restent, l'échange
scripté reste la prise en main — mais il ne commence plus à la connexion du premier canal.

- **L'échange s'ouvre à la sortie des diapositives.** La dernière diapositive n'invite plus à
  connecter une boîte : elle invite à **configurer Relvo**, et ouvre l'échange. Relvo y pose son
  script — le métier, les domaines, une première règle — et demande **la boîte en dernier**, par
  une question dont chaque réponse ouvre la page du fournisseur. **Retenu contre** la boîte
  d'abord : un dirigeant qui confie sa boîte avant d'avoir dit son métier voit Relvo lire avec
  les mots de personne, et la connexion, geste le plus technique du parcours, arrivait avant
  qu'il ait eu une raison de faire confiance.
- **C'est la connexion qui ferme la question de la boîte, jamais le clic.** Revenir en arrière
  de la page du fournisseur laisse la question ouverte — elle se repose — et laisse un canal
  pré-créé sans compte. **Ce canal se reprend**, il ne se supprime pas : la ligne porte
  « Connecter », qui rouvre la page du fournisseur sur le même canal et le même choix ; une
  nouvelle tentative depuis le bouton de la page reprend ce canal au lieu d'en créer un second
  (`PITFALLS.md` #70). **Retenu contre** la suppression automatique de l'orphelin : l'utilisateur
  a fait un choix qu'on lui conserve.
- **« Un autre métier » ne se valide pas d'un clic : il s'écrit.** Le métier dit devient une
  instruction du compte, dans Général, et les domaines proposés ensuite sont ceux de toute
  entreprise — clients, fournisseurs, devis, équipe, administratif. **Retenu contre** une liste
  de secteurs plus longue : les socles de la couche Produit n'existent que pour le food et le
  bâtiment ; un troisième secteur est une décision de produit, pas une option de formulaire.
- **La lecture se voit d'où qu'on soit.** Entre le retour de la page du fournisseur et la
  première tranche, il y a quelques secondes où rien n'existe en base ; les testeurs y ont vu un
  produit arrêté. La carte vivante existe dès ce retour (« en attente »), les pages se
  rafraîchissent jusqu'à la lecture, l'accueil dit la lecture en premier avec ses compteurs et
  mène à l'échange, et le disque du dock respire tant qu'elle dure. **Retenu contre** une
  notification « lecture terminée » seule : elle dit la fin, pas le travail.

- **L'assistant est allumé avec le compte, les notifications se proposent.** L'interrupteur de
  l'assistant passe à vrai par défaut et se rallume à l'ouverture de l'accès ; un administrateur
  peut toujours le couper. Les notifications, elles, ne peuvent pas s'activer sans un geste sur
  l'appareil : la prise en main se termine par l'invitation à les activer, et l'accueil la garde
  en une ligne. **Retenu contre** demander la permission au chargement : le navigateur la refuse
  ou l'utilisateur la bloque pour toujours.

**Mis en œuvre par** le chantier de recette `2026-10-recette-alpha.md` ; `01-principes.md` §11
et `05-ia.md` §11.11 disent la séquence, `02-modele-donnees.md` le défaut de l'assistant.

### L'échange avec Relvo : le dirigeant est l'acteur, l'annulation est un geste de l'écran, le tier se décide par règles

**`tranché`** · Avec le dirigeant, à l'ouverture de M10, puis en construisant.

- **L'acteur d'une action demandée dans l'échange est le dirigeant (`user`)**, avec sa
  provenance `source: "chat"` dans le journal (`05 §11.6`). La tâche qu'il dicte est la sienne,
  Relvo n'est que la main ; `05 §7.2` (Relvo ne valide ni ne ferme jamais une affaire) reste
  vrai, et l'invariant 6 garde son sens — « source Relvo » veut dire « Relvo l'a proposée ».
  **Retenu contre** l'acteur `ai`, qui aurait compté les gestes du dirigeant dans ce que Relvo
  fait pour lui (Bilan, invariant 37).
- **La provenance est un paramètre optionnel des fonctions d'écriture du domaine**, fusionné
  dans la métadonnée de l'entrée de journal qu'elles écrivent déjà. Aucun schéma, aucune
  signature de l'écran ne change. **Retenu contre** une entrée de journal à part, qui aurait
  séparé le geste de sa trace.
- **La fenêtre d'annulation est tenue par l'écran seulement** : cinq minutes pendant lesquelles
  « Annuler » reste actif sur le bloc, puis le geste se défait par les écrans habituels. Chaque
  bloc porte un descripteur, et une seule fonction du domaine défait par la fonction de
  l'écran — une tâche supprimée se recrée depuis son instantané. **Retenu contre** une garde
  serveur de la fenêtre : elle protégerait une chose qui reste de toute façon réversible.
- **Le tier d'un tour se décide par des règles écrites**, jamais par un appel de plus : une
  question de lecture courte sans geste passe en extraction, tout le reste en raisonnement. Les
  règles sont tenues par un test et mesurées au journal avant d'être affinées.
- **La mémoire des échanges est celle de l'appareil** (IndexedDB), comme `05 §11.3` le dit ; le
  titre d'un échange est un appel de classification à la fin du premier tour. **La notification
  push d'une question** (M18.11) glisse vers M12 (M12.9) : aucun socle push n'existe.
- **Le message système de l'échange porte le socle commun ET un socle de l'échange** —
  comment Relvo parle au dirigeant et agit —, identique pour tous les comptes d'un même secteur.
  Il diffère de celui du pipeline de ce seul bloc ; les consignes stables n'ont rien à faire
  dans le message utilisateur (`PITFALLS.md` #49).

**Mis en œuvre par** M10, tranches 1 à 5 ; `05-ia.md` §11 reste la conception, le sprint
`2026-10-m10-echange-relvo.md` l'histoire de la construction.

### Les médias : le menu tranché, toutes les recommandations

**`tranché`** · Par le dirigeant, le 2026-10-27, sur le menu de dix-sept solutions de l'épique
M25 (S0 à S17), parce qu'il est délicat de dire d'un média s'il est « utile » : la décision se
prend solution par solution, pas sur un principe. **Retenu** : tout ce qui était recommandé —
sortir du palier gratuit, mesurer, décider avant de télécharger (plafonds par type, vidéo en
référence, types sans valeur et images incorporées des e-mails jamais stockés, sourdine et
historique à zéro), recompresser les images, le plein format pour ce qu'une affaire porte,
l'expiration par cycle de vie, le quota par compte, la vérification de l'outbox, la
déduplication si la mesure la justifie. **À éprouver** avant de choisir : la durée pendant
laquelle l'agrégateur sert encore un média, qui décide entre la recompression seule et la
vignette avec l'original au tap. **Écarté** : la purge à la clôture d'une affaire (le précédent
et le litige valent plus que les octets) et la classe de stockage à accès peu fréquent. Épique
**M25**, après M23 et M24.

### Le relais Gmail se construit, avec le nom de domaine de Relvo

**`tranché`** · Par le dirigeant, le 2026-10-27, sur la proposition « Un relais Gmail en
propre ; l'agrégateur reste pour WhatsApp ». Relvo construit **son propre webhook Gmail** et
**se déclare auprès de Google** (consentement, vérification des périmètres restreints) ; le
dirigeant **achète un vrai nom de domaine** pour Relvo et **formalise l'infrastructure
publique** — le domaine, ses sous-domaines, les adresses des webhooks, la politique de
confidentialité que Google exige à cette adresse. **Retenu contre** négocier un tarif par siège
avec l'agrégateur : la marge ne dépend pas d'une négociation. L'agrégateur reste pour WhatsApp.
Épique **M24**, dont M24.10 porte le domaine et l'infrastructure ; **M23 passe devant**, M24
suit, tout le reste est moins urgent.

### Un contrat de courrier entrant, un contrat d'envoi, deux fournisseurs derrière le canal

**`tranché`** · Avec le dirigeant, le 2026-10-28, à l'ouverture de M24 (M24.1). Le relais Gmail
ne doit rien dupliquer du domaine ni de ce qui suit la réception. La frontière vit dans
l'application, qui est l'unique consommatrice des fournisseurs : `server/courrier/` déclare un
contrat `FournisseurCourrier` — lire le courrier récent depuis une date (la lecture à la
connexion), lire une pièce jointe, envoyer, l'état du compte, supprimer le compte — et
`fournisseurDe(config.provider)` rend l'implémentation : l'agrégateur (`server/unipile/`) ou le
relais Gmail (`server/gmail/`). **La forme pivot est celle du domaine** : chaque fournisseur
fabrique `IngestInboundEmailInput` ou `IngestOutboundEmailInput` et dit la nature du courrier
d'après ce qu'il est (#69) ; `rangerCourrier` (l'ingestion idempotente et les pièces jointes,
ce que la lecture par tranches appelle) et `recevoirCourrier` (plus le cache, l'historique
laissé à la tranche, le tri ou la relecture après la réponse) sont le même code pour tous. Le
port d'envoi du domaine porte désormais le fournisseur, et c'est la frontière qui choisit.
`ChannelConfig.provider` est tenu en base par une contrainte de vérification (`unipile` ou
`gmail`). **Dix boîtes e-mail par compte, un seul WhatsApp**, dans le domaine. **Retenu
contre** un second pipeline pour Gmail (c'est exactement la duplication que l'épique interdit)
et contre un port par fonction dans le paquet `db` (le domaine n'a pas à connaître la lecture
d'une boîte : seule l'application lit chez un fournisseur).

### L'envoi par le relais : dans le fil, l'écho reconnu par l'identifiant

**`tranché`** · Le 2026-10-29, à la livraison de la tranche 6 de M24 (M24.5). **Le message
part en MIME construit à la main** — texte et HTML côte à côte, l'objet et les noms encodés
quand ils portent un accent, un destinataire par ligne pliée — par `users.messages.send`, sans
SDK : rien de lourd dans le bundle, et le message se teste sans réseau. **La réponse part dans
le fil** : le port d'envoi du domaine porte désormais le message auquel on répond (le dernier
reçu de la conversation sur ce canal, tel que le fournisseur le nomme), et le relais relit ses
en-têtes de fil chez Google — `threadId`, `Message-ID` en `In-Reply-To`, `References`
prolongées — plutôt que de les garder en base : un appel à l'envoi, aucune colonne de plus.
**L'écho est reconnu par l'identifiant** : l'identifiant que Google rend à l'envoi est celui
sous lequel l'historique rejouera le message sous `SENT`, et c'est lui que le domaine garde ;
l'écho trouve le message en base et n'entre pas deux fois. Si l'écho arrive **avant** que le
domaine ait écrit l'envoi (le relais notifie en quelques secondes), l'unicité de l'identifiant
tranche et le domaine rend l'écho déjà entré — jamais un doublon, jamais une erreur sur un e-mail
parti. **Retenu contre** une colonne `Message-ID` sur les messages (de l'inventaire pour un
seul usage) et contre un envoi « à plat » hors du fil (c'est ce que l'agrégateur fait, et c'est
ce que les clients de messagerie affichent le plus mal).


### La migration se propose, elle ne bascule pas

**`tranché`** · Le 2026-10-29, à la livraison de la tranche 8 de M24 (M24.9). Les boîtes reliées
par l'agrégateur avant le relais y restent **jusqu'au geste du dirigeant** : Relvo lui pose la
question — relier la boîte à nouveau, avec Google —, poussée en notification, montrée aussi sur
la page des canaux ; rien ne bascule avant son retour de Google, aucune coupure, aucune boîte
orpheline chez qui tarde. Motif : les jetons de l'agrégateur sont les siens, personne ne peut les
transférer ; le consentement est le seul geste, autant qu'il soit choisi. **Au retour, le canal
garde son identité** — mêmes conversations, mêmes sujets, même nom — et seule sa configuration
change ; l'ancien compte s'efface chez l'agrégateur. **Jamais de relecture des quatorze jours** :
les identifiants du relais ne sont pas ceux de l'agrégateur, une relecture ferait entrer chaque
message deux fois ; la boîte porte la trace de sa migration et les lectures manquantes la
laissent. **Le script propose compte par compte**, quand le dirigeant le décide — après la
vérification Google de l'écran de consentement, dont l'avertissement ferait reculer un testeur.
Écarté : basculer par script sans le dirigeant (impossible sans ses jetons) ; dédoublonner par
`Message-ID` pour autoriser une relecture (une colonne et une règle de plus pour une lecture dont
la boîte n'a pas besoin).

### La réception Gmail : par notification, incrémentale, authentifiée par Google

**`tranché`** · Le 2026-10-28, à la livraison de la tranche 4 de M24 (M24.3, M24.6), d'après
les décisions posées à l'ouverture du chantier. **Le courrier entre par notification** : la
boîte publie ses changements sur un sujet Pub/Sub du projet de l'organisation (`users.watch`),
Pub/Sub pousse sur `/api/webhooks/gmail`, le webhook répond aussitôt et travaille après sa
réponse — aucun processus permanent, aucun troisième cron. **La lecture est incrémentale par
`historyId`** : la notification ne porte que l'adresse et un numéro ; on relit l'historique
depuis le **dernier numéro retenu**, jamais depuis celui de la notification, puis chaque message
ajouté — une notification perdue ne perd rien, deux notifications à la fois relisent le même bout
et l'ingestion idempotente n'entre rien deux fois. Un numéro trop ancien (Google n'en garde
qu'une semaine) repart du numéro reçu ; ce qui manque relève d'une lecture de la boîte (M24.4),
pas de l'historique. **L'abonnement expire en sept jours et se renouvelle au passage** : par le
webhook sous deux jours, par le cron du matin pour toute boîte, et par la page Canaux — l'état
d'une boîte du relais, c'est son abonnement. **La notification est authentifiée** par le jeton
OIDC que Google signe pour le compte de service de l'abonnement, vérifié contre les clés de Google
avec notre adresse pour audience et notre compte pour auteur — jamais un secret dans l'URL. **La
nature du courrier se lit dans ses étiquettes** (`DRAFT`, `SPAM`, `TRASH`, `SENT`, `INBOX`), la
même décision que les dossiers de l'agrégateur (#69) ; l'hygiène du corps (le fil cité, le HTML)
est celle de la frontière, la même pour les deux. **Retenu contre** une relecture périodique des
boîtes (un processus ou un cron de plus, et des minutes de retard) et contre un secret partagé
dans l'URL du webhook (c'est ce que l'agrégateur impose ; Google sait signer).

### L'e-mail, c'est Gmail : l'agrégateur ne garde que WhatsApp et les boîtes déjà reliées

**`tranché`** · Par le dirigeant, le 2026-10-28, à la livraison de la tranche 2 de M24. Le plan
initial gardait l'agrégateur pour les boîtes qui ne sont pas Gmail (Outlook, IMAP). Le dirigeant
tranche plus net : **pour l'e-mail, l'agrégateur n'est plus proposé du tout** — toute nouvelle
boîte se relie par le relais Gmail, et par lui seul ; l'agrégateur sert à écouter WhatsApp, et
garde les boîtes des testeurs reliées avant l'épique, le temps de leur migration (M24.9). D'où :
plus de choix « Gmail, Outlook, une autre boîte » dans Canaux ni dans la prise en main — un seul
bouton, une feuille qui **avertit** que la boîte doit se lire dans Gmail, puis Google. Le doute à
lever n'est pas « quel fournisseur » mais « mon adresse pro compte-t-elle ? » : l'avertissement
le dit (« une adresse professionnelle si vous la consultez dans Gmail »), la prise en main aussi.
L'étape « première boîte » d'un compte posée avant la décision se lit **vivante** — le texte et
la proposition du script d'aujourd'hui, pas ceux enregistrés. **Retenu contre** une reformulation
du choix à trois (la question du dirigeant portait sur l'ambiguïté de « Gmail » ; la réponse est
de n'avoir plus qu'un chemin, pas de mieux nommer trois).

### Deux hôtes, un déployable : le site sur `relvo.net`, l'application sur `app.relvo.net`

**`tranché`** · Avec le dirigeant, le 2026-10-28, à l'ouverture de M24 (M24.10). Le nom de
domaine est `relvo.net`, acheté au nom de l'organisation. Google exige, pour vérifier une
application qui lit Gmail, une **page d'accueil qui décrit l'usage des données**, une politique
de confidentialité et des conditions d'utilisation **sur le domaine déclaré** ; l'écran de
connexion de l'application ne peut pas tenir ce rôle. D'où deux hôtes servis par le même
déployable : `relvo.net` est le **site** — la présentation et les pages légales, dans le groupe
`(public)`, sans session —, `app.relvo.net` est **l'application** et ses webhooks. Le routage se
fait par l'en-tête d'hôte dans `next.config.ts` (la racine du site est réécrite vers sa page,
tout autre chemin sur le site renvoie à l'application, les pages du site demandées à
l'application renvoient au site) et dans l'autorisation du proxy (la racine n'est publique que
sur l'hôte du site). `www.relvo.net` redirige vers la racine, l'ancienne adresse
`relvo-app.vercel.app` vers l'application — sauf ses routes d'API, servies jusqu'à ce que plus
rien n'y arrive. **Retenu contre** faire de `relvo.net` une simple redirection vers
l'application (Google n'y lirait rien) et contre un second déployable pour le site (une
frontière de plus pour trois pages). Le prix, payé une fois : la PWA installée et l'abonnement
aux notifications sont liés à l'origine — les testeurs réinstallent et réactivent.

### La deuxième vague de la recette : des dossiers, dix boîtes, des médias qui ne saturent pas, une notification qui fait revenir

**`tranché`** · Avec le dirigeant, au retour de la recette de l'alpha (2026-10-27), sur les
remontées des testeurs après une semaine d'usage. Les décisions de fond sont ci-dessous, une par
titre ; l'ordre de réalisation est dans le backlog, les définitions dans les épiques M23 à M26
et les items M12.10, M13.6, M22.8 ; la vague elle-même est tenue par le sprint
`2026-10-recette-alpha.md`.

### Les domaines deviennent des dossiers, en arbre

**`tranché`** · Les testeurs n'adoptent pas les domaines : ils veulent **ranger** leurs affaires
dans des **dossiers** qu'ils nomment eux-mêmes, et des dossiers dans ces dossiers — le réflexe
de vingt ans de bureautique. Le produit s'y plie plutôt que de le combattre.

- **Un dossier a un père.** Général devient la racine ; les domaines d'aujourd'hui deviennent
  ses fils, à plat, sans rien changer pour l'utilisateur. Une affaire est rangée dans un
  dossier à n'importe quelle profondeur. **Retenu contre** garder les domaines à plat et compter
  sur les étiquettes (M17.4) pour nuancer : l'étiquette qualifie, elle ne range pas, et c'est
  ranger que les testeurs demandent.
- **Le système de contexte ne change pas : c'est son assemblage qui change.** La couche Domaine
  (`05 §10.1`) se compose de la **chaîne** des dossiers, de la racine au dossier de l'affaire,
  le plus précis en dernier. **Conséquence assumée de l'arbre** : une instruction ou un document
  donné à un père s'applique à tous ses fils et à toutes leurs affaires. Ce n'est pas un
  réglage, c'est ce qu'un dossier veut dire — et c'est ce qui rend les consignes du dirigeant
  **moins nombreuses**, pas plus.
- **Relvo propose un dossier, il n'en crée jamais un seul.** Le classement et les domaines
  proposés par le courrier (M17.10) parlent en chemins ; la création reste un geste du
  dirigeant, parce que l'arbre est le sien.
- **Le mot change pour l'utilisateur, pas pour le code.** « Dossier » partout à l'écran et dans
  les consignes ; le code disait déjà `Folder`. Comme pour « affaire », la conception se récrit
  en place.

**Ce qui a tranché** : un dirigeant qui ne retrouve pas le geste de ranger ne range pas, et un
produit où rien n'est rangé n'a plus de couche Domaine du tout. Épique **M23**.

### Une notification à chaque nouvelle affaire

**`tranché`** · Révise « Relvo vous prévient : deux notifications et pas une de plus ». Les
testeurs ne reviennent pas dans l'application parce que rien ne les y appelle entre le brief du
matin et une question de Relvo. La notification qui fait revenir est **« une nouvelle affaire
s'est ouverte »** : elle dit que Relvo a travaillé pour eux pendant qu'ils étaient en cuisine
ou sur le chantier.

- **Trois notifications, et pas une de plus** : le brief du matin, une question de Relvo, une
  nouvelle affaire. Toujours **pas** de notification de message ni d'alerte de tâche.
- **Née du tri à réception, jamais de la lecture à la connexion** : les quatorze jours relus
  ouvrent des dizaines d'affaires d'un coup, la fin de lecture les résume en une question
  (M12.9). Une salve WhatsApp qui ouvre plusieurs affaires fait **une** notification.
- **Retenu contre** une notification par message trié : c'est le bruit que Relvo retire, pas
  celui qu'il ajoute.

Item **M12.10**.

### La prise en main sépare la configuration de la lecture

**`tranché`** · Précise « La prise en main commence à la sortie des diapositives » sans la
rouvrir. En recette, les questions **de configuration** (le métier, les dossiers, la règle, la
boîte) et les questions **nées de la lecture** (les dossiers que le courrier propose, la fin de
lecture, la lecture étendue) se mêlaient dans l'échange, et les testeurs ne savaient plus à quoi
ils répondaient.

- **La configuration d'abord, la lecture ensuite.** Tant qu'une étape du script reste ouverte,
  aucune question née de la lecture ne se pose dans l'échange : elles attendent la fin du
  script. Dans l'échange, la lecture ne se montre que par la **carte vivante**. Quand le script
  est fini, Relvo enchaîne de lui-même sur ce qu'il a lu.
- **Pas deux questions sur le même sujet** : la proposition de dossiers par le courrier ne se
  pose pas tant que la question des dossiers typiques est ouverte.
- **Retenu contre** deux écrans (configurer, puis lire) : l'échange reste la seule surface de
  la prise en main ; c'est l'ordre qui change, pas le lieu.

Remontée **R9** du sprint de recette.

### Ignorer veut dire ne plus importer ; un groupe se lit sur mention et deux fois par jour

**`tranché`** · Par le dirigeant, le 2026-11-24, à partir d'une remontée répétée des
testeurs : dans un groupe WhatsApp, une mention (« @ ») s'affiche sous la forme d'un identifiant
à quinze chiffres et ne pèse sur rien. L'étude a élargi la question au traitement des
conversations WhatsApp, puis à l'ignorance sur tous les canaux.

**Ce qui a été mesuré** (production, lecture seule, trente jours, agrégats). 21 392 messages
reçus dans 588 groupes actifs, dont 3 portent un sujet : un groupe n'était jamais trié
(`05` §9.5), l'écoute s'y posait à la main. 1 848 messages de groupe portent une mention, dans
252 groupes, sur 6 comptes. L'identifiant affiché est l'identifiant interne de WhatsApp (le
« LID »), pas un numéro ; le webhook ne porte aucun champ de mention, mais la liste des
participants d'un groupe chez l'agrégateur donne pour chacun le LID, le numéro, le nom et « c'est
moi » — vérifié sur un groupe du dirigeant. Les conversations ignorées reçoivent 27 % des
messages et 21 % du poids des pièces ; elles le sont presque toutes par Relvo (2 221 contre
58 par un utilisateur), et le journal compte 9 réactivations. Les médias de messages rattachés à
aucun sujet font 79 % du stockage, qui atteint 8 Go pour un palier gratuit de 10. La base entière
pèse 209 Mo.

**Décidé.**

- **Deux états, et seulement deux** : une conversation est **à traiter** (Relvo continue de la
  lire) ou **ignorée** (on sait qu'elle ne sera jamais professionnelle). Ignorée par Relvo ou
  par l'utilisateur : **le même état, le même comportement** — deux régimes seraient trop
  complexes à tenir.
- **Une conversation ignorée n'est plus importée** : ni texte, ni média, ni les réponses du
  dirigeant écrites depuis son téléphone. « Ignorer » porte son nom ; le fil de Relvo n'est
  plus à jour avec la source, et il le redevient quand la conversation est réactivée ou
  rattachée à un sujet. **La règle vaut pour l'e-mail comme pour WhatsApp.** Elle remplace
  « les messages continuent d'arriver, on ne perd rien ».
- **Un sujet validé ou fermé libère sa conversation WhatsApp** : c'était déjà le cas (borne de
  fin de l'écoute), vérifié dans le code et en production — aucune écoute ouverte sur un sujet
  qui ne l'est plus.
- **Un groupe suit les mêmes règles qu'un fil direct**, avec deux déclencheurs de lecture au
  lieu de la salve : **la mention du dirigeant**, lue aussitôt avec le contexte proche — si un
  sujet naît il porte une tâche pour lui, et si le groupe est déjà attaché à un sujet on ajoute
  seulement la tâche, parce qu'être mentionné veut dire qu'on attend quelque chose de lui ;
  et **une lecture deux fois par jour** des groupes à traiter qui ont bougé. Les deux se
  livrent ensemble.
- **Une mention ne réveille pas un groupe ignoré** : plus rien n'y est lu.
- **Le titre d'un groupe se lit comme l'objet d'un e-mail** pour juger sa nature —
  « Football 5vs5 », « 40 ans de Stéphanie » sont du personnel, et Relvo doit tendre à les
  ignorer. Il ne fait pas pour autant du groupe un sujet (`04`) : il dit de quoi le collectif
  parle, pas quelle affaire s'y traite.
- **On garde « sujet »**, pas « ticket » : le mot de l'industrie du logiciel n'est pas celui
  d'un restaurateur (ticket de caisse, ticket-restaurant), il réduit un sujet à une demande
  reçue, et ce serait le troisième nom en six semaines.

**Écarté.** Garder le texte des conversations que Relvo ignore de lui-même et n'arrêter que
leurs médias (proposé pour couvrir un faux verdict ; refusé : deux comportements pour un même
état). La salve pour les groupes (les membres se relaient, elle ne se termine pas). « Mention =
urgent » (deux priorités seulement ; à ce rythme, l'urgent ne voudrait plus rien dire).

**Ce qui compense un faux verdict**, puisqu'il ne se rattrape plus tout seul — proposé avec la
règle, placé au backlog avec elle : un compteur sans contenu sur la conversation ignorée, la
relecture du trou chez l'agrégateur au retour, la raison d'ignorance montrée en étiquette, un
relevé hebdomadaire de ce que Relvo a ignoré, et un seuil plus haut avant que Relvo n'ignore un
interlocuteur de messagerie.

**Confirmé le même jour par le dirigeant** : le filet se livre avec la règle (M25.11) ; les
pièces et le HTML des conversations déjà ignorées sont purgés une fois, le texte reste
(M25.12) ; une mention qui n'exige rien ne crée pas de tâche — le modèle en juge.

**Ordre** : M25 d'abord, augmentée de la règle (M25.9 à M25.12) ; puis **M29**, les groupes et
les mentions. Les améliorations du tri qui ne tiennent pas à cette règle vont dans M17.

### La salve partout, et une minute

**`tranché`** · Par le dirigeant, le 2026-11-24, en revenant le jour même sur le rythme de
lecture des groupes décidé dans l'entrée précédente (la mention aussitôt, plus deux lectures par
jour). La question qui l'a fait tomber : un groupe attaché à un sujet se relit-il en flux tendu
ou deux fois par jour ? Deux rythmes selon le type de conversation, et un troisième selon qu'un
sujet écoute ou non, c'était une mécanique de trop. **Décidé : la salve, en direct comme en
groupe, pour le tri comme pour la relecture** ; et l'attente passe de quarante-cinq secondes à
**une minute**, pour les deux.

**Ce qui l'autorise, mesuré** (production, trente jours, six comptes). À une minute, les groupes
à traiter font 11 392 salves, le direct 4 854. Un tri coûte en moyenne 0,0005 €, une relecture
0,0008 € : lire tous les groupes à la salve ajoute de l'ordre de neuf euros par mois pour
l'ensemble des comptes, moins de deux euros par compte, contre un plafond de vingt. L'objection
de coût faite au matin (« l'inférence ferait plus que doubler ») était vraie en proportion et
sans poids en valeur. Et ce volume baisse encore : un groupe personnel est ignoré à sa
découverte (M29.3), et une conversation ignorée n'est plus importée (M25.9).

**Ce qui tombe** : la lecture par lot deux fois par jour (M29.5, abandonnée avant d'être
construite — aucun cron ne bouge) et la mention comme déclencheur à part. **Ce qui reste** : la
mention est un **signal** donné au modèle dans la salve — une tâche pour le dirigeant, sauf si
elle n'exige rien.

**Retiré pour les groupes, le même jour, par le dirigeant** : « au vu des volumes échangés dans
les groupes, on reste sur deux lectures par jour ; les mentions sont déjà là pour forcer
l'analyse ». Le coût n'était pas l'obstacle ; c'est le volume qui l'est — plus de onze mille
lectures par mois pour des fils où presque rien ne s'adresse au dirigeant. **Ce qui vaut** :
**le direct se lit à la salve, d'une minute** (tri et relecture) ; **un groupe ne se lit jamais
à la salve** — une mention du dirigeant force la lecture aussitôt, tout le reste attend l'une
des deux lectures du jour, que le groupe porte un sujet ou non. Un rythme par type de
conversation. Un sujet ouvert sur un groupe continue de **recevoir** chaque message à son
arrivée : écouter dit où va un message, pas quand Relvo le lit.

**Précisé ensuite, toujours le même jour** — l'arbitrage entre réactivité et économie, posé par
le dirigeant : relire à la salve consomme, relire deux fois par jour laisse un sujet afficher
« c'est signé » pendant des heures avec sa tâche encore ouverte. Une relecture coûte 0,0008 € ;
le volume qui pèse est celui des groupes **sans** sujet. **Tranché : tant qu'un sujet est ouvert
sur un groupe, Relvo le suit en direct — relecture à la salve, comme aujourd'hui ; sinon il
passe deux fois par jour, et sur mention.** La relecture à la salve des groupes écoutés n'est
donc pas débranchée.

### Deux badges plutôt qu'une phrase

**`tranché`** · Par le dirigeant, le 2026-11-24, à l'essai de la tranche 3 de M25 sur son
téléphone. Son constat : la lecture d'une ligne de conversation est trop complexe — la marque
« Relvo » prend de la place sans rien apporter, l'action (« à considérer », « rien à faire ») et
la nature (« personnel », « professionnel ») se mêlent dans une même phrase, certaines lignes ne
portent rien « comme si Relvo ne les analysait pas », et « ignorée par Relvo · automatique »
empile encore deux informations.

**Ce qui a été mesuré** (production, lecture seule, tous comptes) : sur 1 401 conversations à
trier, 436 portent un avis — 239 « à considérer », 163 « rien à faire », 34 « à traiter » — et
965 n'en portent aucun : 591 groupes, que Relvo ne lit pas (M29), 195 fils dont le dernier
message est celui du dirigeant, 178 messages reçus dont la cause n'a pas été vérifiée. 2 232
conversations sont ignorées par Relvo, 58 par un utilisateur.

**Décidé, en deux temps le même jour** — une première livraison, puis sa reprise à l'essai.

- **La nature et le conseil sont deux choses, dans deux badges distincts**, chacun précédé d'un
  pictogramme, **le conseil d'abord**. Plus de phrase dans la liste : la raison de Relvo se lit
  en tête du fil.
- **Le conseil n'a de sens que dans « à trier », et c'est lui qui porte la couleur** : « À
  traiter » en vert (pouce levé), « À ignorer » en rouge (pouce baissé), « Sans avis » en
  violet neutre quand Relvo n'a pas lu. La première livraison disait « À considérer » et
  laissait le conseil sans couleur ; le dirigeant a repris les deux : c'est le conseil qui doit
  guider d'un coup d'œil, et le mot est « À traiter ».
- **La nature reste en violet plein** ; c'est son pictogramme qui informe.
- **Ignorée par le dirigeant** : le badge dit « Ignorée par vous » (bleu, sa couleur dans le
  triptyque d'acteurs), et la nature que Relvo avait posée reste affichée à côté.
- **Le compte « N non importés » quitte la liste des ignorées** : il n'y sert pas. Il reste en
  tête du fil (interprétation de la réalisation : le dirigeant parlait de la liste).
- **La rangée de puces par raison dans « Ignorées » est retirée** : « un tri inutile ». Elle
  avait été livrée le jour même avec M25.11 ; le filtre disparaît de l'écran, de l'adresse et
  du domaine, et « Voir la liste » du relevé hebdomadaire mène aux ignorées sans filtre.

**Les natures : cinq.** Le dirigeant doutait que la liste soit complète. Un inventaire de sept
lui a été proposé — professionnel, personnel, démarchage, publicité, administratif, automatique,
indésirable. **Tranché** : **professionnel, personnel, publicité, automatique, indésirable**.
« Administratif » est écarté — « cela s'apparente plus à un dossier » ; le démarchage reste
fondu dans la publicité ; « indésirable » plutôt que « spam ». L'indésirable entre dans
`TriageNature` et `IgnoreReason` (`unwanted`), dans la consigne du tri — sur des signes
manifestes seulement, un doute reste « professionnel, à considérer » —, et il met en sourdine
sur WhatsApp comme la publicité et l'automatique. Le budget de la consigne est relevé de cent
jetons pour lui. Deux cas rejoignent le jeu d'évaluation du tri : une fraude au colis (rendue
indésirable, confiance haute) et un changement de RIB d'un fournisseur connu (rendu
professionnel, à considérer) ; aucun des vingt-huit cas existants n'est devenu indésirable.

**Choix de réalisation, à juger à l'usage.** L'avis « à traiter » et l'avis « à considérer »
donnent le même conseil « À traiter ». Une conversation ignorée par Relvo sans nature posée
porte « Ignorée par Relvo ». Les raisons que seul l'utilisateur connaît (« pas mon rôle »,
« traité ailleurs ») ne s'affichent plus sur une ligne — aucun écran ne les fait choisir
aujourd'hui.

### Les mentions d'abord

**`tranché`** · Par le dirigeant, le 2026-11-24, après la tranche 4 de M25. En relisant le
résumé de M25 destiné au client, il constate que la mention WhatsApp qui relance une analyse
n'y est pas — elle est dans M29, pas encore commencée. **Décidé : « il faut absolument passer
au développement de M29 »**, tout de suite, avant les tranches 5 à 7 de M25 (mesurer au
backoffice, décider avant de télécharger, images et expiration). M25 passe à `partiel` — la
page de suivi n'admet qu'une épique en cours — et reprend après M29. Ce que M25 laisse en
attente du dirigeant ne change pas : lancer la purge du stock ignoré, sortir du palier gratuit.

### Répondre au dirigeant, c'est le mentionner

**`tranché`, à juger à l'usage** · Posé le 2026-11-25 en livrant M29.7, sur le mot du dirigeant
(« tu peux lancer la fin de M29 ») — l'item attendait « l'usage des premières tranches » ; le
dirigeant a préféré finir le chantier.

Dans un groupe, un message qui cite un message du dirigeant pour y répondre vaut mention.
Ce que la mise en œuvre a fixé :

- **Sans modèle, par deux signes** : le message cité est un envoi que Relvo a vu partir, ou
  son auteur est « c'est moi » dans l'annuaire. Le premier ne dépend d'aucune forme
  d'identifiant ; le second couvre les messages écrits avant que Relvo ne voie les envois de
  groupe (entrés depuis le correctif du même jour).
- **L'extrait cité se garde sur le message qui répond**, pas un lien vers le message cité :
  le message cité peut ne jamais être entré, ou avoir expiré au nettoyage.
- **La citation s'écrit à la lecture**, comme une mention : le texte stocké ne change pas, et
  le fil comme Relvo lisent la même tête, « En réponse à @vous ».
- **Le modèle est prévenu autrement que pour une mention** : on répond au dirigeant plus
  souvent qu'on ne lui demande, et une réponse à sa question n'est pas une tâche.
- **Seuls les groupes, et seulement après la réception** : un groupe ignoré n'est pas relu.
- **Le webhook d'abord, l'API sinon** : la documentation de l'agrégateur liste le message
  cité parmi les champs du webhook sans le montrer, et personne ne l'y a vu. Plutôt que de
  parier, la réception relit le message quand le webhook n'en dit rien. À retirer dès qu'une
  trace montre que le webhook le porte.

Éprouvé en lecture seule sur 120 messages de groupe du dirigeant : 14 en citent un autre.

### Le quota et la déduplication : un filet, et un fichier par contenu

**`tranché` par défaut, à régler sur l'usage** · Posé le 2026-11-25 en livrant la tranche 7 de
M25 (M25.7, M25.8), sur le mot du dirigeant (« Tu peux passer à la tranche 7 »).

**La déduplication vaut plus qu'on ne le pensait.** Mesuré le jour même, en lecture seule, en
rapprochant le listing du bucket de ce que la base tient : 4 107 fichiers en double, 830 Mo —
dont **2 522 fichiers et 270 Mo dans des messages qu'un sujet porte**, que le nettoyage
n'emportera donc jamais. Le stock se dédoublonne donc aussi, pas seulement ce qui entre.
Ventilés ensuite : les trois quarts des exemplaires en trop sont des logos de signature
d'e-mail (peu de poids, et la tranche 6 ne les stocke plus) ; le poids vient de PDF et de
vidéos renvoyés dans les groupes. La déduplication à l'entrée rendra donc peu à l'avenir —
c'est sur le stock qu'elle a rendu.

Ce que la mise en œuvre a fixé :

- **L'empreinte est le MD5**, parce que c'est celle que le stockage calcule lui-même pour
  chaque objet et rend dans son listing : le stock se dédoublonne **sans retélécharger un
  octet**, et la base se vérifie contre le bucket. Vérifié sur quatre fichiers réels :
  l'empreinte calculée à la main est celle du bucket. Le MD5 n'est pas une preuve contre un
  adversaire qui fabriquerait deux fichiers de même empreinte — et de même poids, exigé
  aussi ; le pire qu'il obtiendrait est que Relvo montre le premier à la place du second, dans
  son propre compte de destinataire. Accepté.
- **Jamais d'un compte à l'autre** : un fichier commun à deux comptes lierait leur sort, et
  une clé porte son compte.
- **La ligne reste, le fichier est commun** : chaque message garde sa pièce et son nom. La
  file de suppression épargnait déjà une clé encore tenue ; rien d'autre n'a eu à changer.
- **Le stock a été dédoublonné une fois, le 2026-11-25**, par un bouton du backoffice que la
  tranche avait livré : neuf comptes, 4 108 fichiers libérés, 830 Mo, toutes les pièces
  stockées notées de leur empreinte. **Le bouton a été retiré le jour même, sur le mot du
  dirigeant** : il n'existait que parce que l'accès à la production est en lecture seule — une
  contrainte technique, pas un choix métier. La règle qui en sort vaut pour tout le
  backoffice : **un bouton y est un choix à faire** ; ce qui ne se décide pas est un script
  s'il passe une fois, un cron s'il revient.
- **Ce qui se croise à l'entrée est rattrapé par le cron du matin** : deux exemplaires
  arrivés au même instant se stockent tous les deux, chacun ayant cherché avant que l'autre
  soit noté. Le filet les rapproche d'après les empreintes en base, sans lire le stockage,
  avant le drainage qui emporte ce qu'il lâche. La page Stockage garde la ligne « Doublons
  dans un même compte », qui se lit du bucket : c'est elle qui dirait qu'il en reste.
- **Le quota par défaut est de 5 Go par compte**, réglable (`STOCKAGE_QUOTA_COMPTE_GO`). Le
  plus gros compte en porte 2,3 ; un quota plus serré aurait coupé un testeur le jour de sa
  livraison. Il ne protège donc **pas** le palier gratuit — dix comptes à 5 Go le dépassent
  cinq fois : c'est le repère global qui alerte, et la sortie du palier qui règle la question.
- **Au quota, ce qu'on ouvre se stocke encore** : refuser l'ouverture reviendrait à cacher une
  pièce au dirigeant, puisqu'une fonction ne sert pas un fichier sans le stocker. Le quota
  borne ce que Relvo stocke de lui-même, pas ce que le dirigeant demande.
- **L'e-mail n'est pas rationné** : une pièce d'e-mail n'a pas de référence où attendre.
- **La part se lit dans l'Usage**, carte « Espace », réelle, à côté d'une carte du plafond
  mensuel encore de démonstration (M26.3 la rendra vraie).

### Les médias : une référence, complétée à l'ouverture ou par un sujet

**`tranché` par l'épreuve, à juger à l'usage** · Posé le 2026-11-25 en livrant la tranche 6 de
M25 (M25.3, M25.5), sur le mot du dirigeant (« Tu peux armer puis lancer la tranche 6 »).

**L'épreuve que S5 attendait est faite**, en lecture seule, sur le compte du dirigeant : 44
médias WhatsApp déjà stockés, de 1 à 127 jours, redemandés à l'agrégateur. **43 reviennent, à
l'octet près** — dont des images de 117 et 127 jours et des vidéos de 70 et 83 jours ; un seul
manque (une image de 34 jours, « introuvable »). La relecture prend de 0,2 à 3,5 secondes.
L'agrégateur sert donc un média bien au-delà des trente jours que le nettoyage laisse à un
message sans sujet. **Conséquence : M25.4 est tranchée** — c'est S5 (la vignette à la
réception, l'original à la demande), pas la recompression (S4), qui n'a plus d'objet.

Ce que la mise en œuvre a fixé, et que l'épique ne disait pas :

- **Une seule règle pour tous les médias de messagerie**, pas une par type : stocké si un sujet
  porte le message, référence sinon. La vidéo n'a pas de régime à part — hors sujet elle n'est
  jamais téléchargée, dans un sujet elle se garde.
- **Ouvrir, c'est garder.** Une fonction ne sert pas un fichier (`PITFALLS` #11) : la pièce
  qu'on ouvre est stockée, puis servie comme une autre. Elle vit ensuite ce que vit son
  message — trente jours sans sujet.
- **La vignette vient du réseau**, pas d'un traitement d'image : WhatsApp joint un JPEG de
  quelques kilo-octets à chaque photo et vidéo, l'agrégateur le rend avec le message. Aucune
  bibliothèque d'image n'entre dans le projet.
- **Un vocal se garde toujours**, sujet ou pas (S13) : petit, et c'est lui que Relvo transcrira.
- **Un autocollant ou un GIF laisse une trace**, pas rien : un mot dans le fil. Sans elle, un
  message qui n'était qu'un autocollant devenait une bulle vide.
- **Les plafonds** — image 10 Mo, audio 5 Mo, autre 20 Mo, vidéo 64 Mo — bornent ce qui se
  stocke **de lui-même**. Ouvrir une pièce à la main n'a que le plafond du stockage (64 Mo).
- **Un fichier de messagerie retrouve son nom** : le webhook n'en portait pas (« piece-jointe »),
  la description de l'agrégateur le donne.
- **Une pièce qu'on n'a pas su télécharger entre en référence** au lieu d'être perdue, comme
  elle l'était jusque-là.
- **Une image incorporée d'e-mail** est laissée sous 150 Ko ; au-dessus, c'est une image que
  l'auteur a collée dans son message, elle se garde.

**Ce que cela change pour le dirigeant, et qu'il peut vouloir revoir** : dans un fil qu'aucun
sujet ne porte, une photo arrive floue et se charge au toucher. S6 le prévoyait (« le dirigeant
qui ouvre un fil non trié voit des vignettes ») ; c'est à l'usage qu'on saura si c'est trop.
Le réglage tient en une ligne de `deciderDeLaPiece`.

**Le stock n'est pas touché** : ce qui était stocké le reste, jusqu'à ce que le nettoyage
l'emporte. La messagerie relue à la connexion (S8) n'existe toujours pas ; quand elle se
construira, elle passera par `recevoirLesPieces` et n'aura rien à décider de plus.

### Le nettoyage : ce qui n'a pas de sujet ne reste pas

**`tranché`** · Par le dirigeant, le 2026-11-25, en lisant la mesure du stockage (M25.1) : 82 %
du poids n'est porté par aucun sujet, dont plus de la moitié dans des conversations que personne
n'a ignorées. Son constat : les utilisateurs n'ignoreront rien, de peur de manquer quelque
chose ; mais Relvo sait déjà ce qui compte, puisqu'il rattache un message à un sujet. **Décidé :
un « nettoyage » en quatre règles**, qui remplace l'expiration des seuls médias (S9, M25.6) et
la purge manuelle des conversations ignorées (M25.12, livrée la veille, jamais lancée, retirée).

1. **La suppression** — un canal, un compte : tout ce qui en dépend s'efface aussitôt, fichiers
   compris (le drainage part après le geste, plus au matin). Un sujet supprimé laisse ses
   conversations. **Le dossier garde son comportement** : son contenu remonte chez son père
   (confirmé par le dirigeant, contre sa première formulation).
2. **L'expiration** — un message qu'aucun sujet ne porte est effacé à trente jours, **texte
   compris**, conversation active ou ignorée. « Rattaché un jour » ne suffit pas : c'est être
   rattaché **maintenant** qui compte (confirmé). L'assistant avait d'abord recommandé de garder
   le texte — 2,8 Mo contre 4,16 Go de pièces — ; le dirigeant a maintenu, et l'argument de ne
   garder que ce qui sert l'emporte sur le gain d'espace.
3. **L'effacement des sujets fermés** — fermé sans être validé, un sujet s'efface trente jours
   après. Un sujet validé reste. ⚠️ **Renverse** deux choses écrites : « un sujet fermé n'est
   jamais purgé » (`04`) et le rejet de S10 (la purge à la clôture). La destruction différée que
   `04` redoutait est levée en la **disant** : le geste annonce l'échéance, la fiche porte la date.
4. **L'ignorance** n'efface rien, elle empêche d'accumuler.

**L'e-mail et la messagerie ne se vident pas pareil** (le dirigeant) : une conversation e-mail
sans message disparaît — un objet vide ne veut rien dire — ; un fil de messagerie reste, c'est
un fil continu.

**Ce que la mise en œuvre a ajouté**, et qui n'était pas dans ses règles :

- Une conversation e-mail **ignorée** reste tant qu'elle a refusé un courrier dans les trente
  jours : la supprimer ferait oublier la sourdine, et le courrier suivant serait réimporté et
  retrié.
- **Un message daté de plus de trente jours ne s'importe plus** : sans cette garde, un
  fournisseur qui rejoue son historique ramènerait ce qui a été effacé. ⚠️ Elle est active dès
  la livraison, armement ou pas — elle n'efface rien.
- Les coûts d'inférence et les avis de Relvo restent au journal après l'expiration d'un message.

**Livré à l'arrêt.** Le premier passage réel efface d'un coup, sur tous les comptes et sans
retour : simulé en production le 2026-11-25, 8 487 messages, 2 262 pièces (1,51 Go, un
cinquième du stockage), 670 conversations e-mail et 5 sujets fermés, sur neuf comptes. Il est
armé par un interrupteur (`NETTOYAGE_ACTIF`), que l'assistant bascule sur le mot du dirigeant ;
d'ici là le cron simule, et ni le fil, ni la fiche d'un sujet fermé, ni la politique de
confidentialité ne promettent ce qui n'a pas lieu.

**Armé le 2026-11-25**, le jour même, par le dirigeant (« Tu peux armer »), la simulation sous
les yeux. Le premier passage réel est celui du cron du matin suivant ; la politique de
confidentialité porte la date de l'armement.

### La lecture des groupes : prudente par défaut

**`tranché` par défaut, à régler sur l'usage** · Posé le 2026-11-24 en livrant M29.5, sur la
foi d'une simulation en lecture seule sur la production (douze heures, 89 groupes, totaux
seuls hors du compte du dirigeant). Quatre choix que l'épique ne fixait pas :

- **Le second cron passe de 2 h à 11 h UTC** (midi ou 13 h à Paris). Le filet du rattrapage
  qu'il portait la nuit tourne désormais à la mi-journée, une fois par jour comme avant. Les
  messages de l'après-midi sont lus le lendemain matin, sauf mention.
- **Un sujet ne s'ouvre qu'en confiance haute, et seulement si c'est le dirigeant qu'on
  attend.** Le premier cadrage (« une demande, un problème… ») ouvrait 26 sujets sur 91
  groupes, dont 23 pour un seul compte ; le cadrage resserré en ouvre 13, dont 11 pour ce
  compte. Essayé à la main sur six situations écrites : la décision qui attend le patron et la
  cliente restée sans réponse ouvrent ; l'équipe qui s'organise, la demande prise en charge par
  un autre et le bavardage ne laissent rien.
- **Au plus six sujets nés des groupes par compte et par lecture** (sur quatre heures
  glissantes, les passes d'une même lecture comprises). Au-delà, l'avis « à traiter » s'écrit
  sur le groupe, sans sujet. Le chiffre est arbitraire : il protège le compte qui vit dans des
  centaines de groupes, en attendant de voir ses premières lectures.
- **Une lecture sans suite ne touche pas à l'avis du groupe**, et **le rattachement ne prime
  pas** sur un groupe. Deux défauts vus à l'essai : un « Top » faisait juger « personnel » le
  groupe de travail du dirigeant, un pas vers son ignorance ; un échange de services entre
  deux équipiers rattachait le groupe au sujet des plannings, qui l'aurait alors écouté en
  direct.

Ce que la simulation ne dit pas : si les sujets ouverts sont les bons. Seul chaque dirigeant
peut le dire — `pnpm --filter web groupes:lire <e-mail> --titres` les lui montre sans rien écrire.

### Le plan de réalignement documentaire n'a jamais été exécuté

**`tranché` — traité** · Un document de spécification listait explicitement les passages rendus
caducs par un virage produit, à mettre à jour « après validation ». La liste n'a jamais été
traitée, et les passages en question sont restés faux pendant des mois.

**Leçon retenue, et inscrite dans la Definition of Done** : une liste de corrections
documentaires reportée est une liste qui ne sera pas faite. La correction se fait **dans le
commit qui crée l'écart**, ou elle ne se fait pas.

### La documentation a décroché du code sur quatre fichiers

**`tranché` — traité** · Le remplacement de la fiche sujet a modifié six lignes de la carte du
projet et rien d'autre côté documentation, pour près de huit cents lignes de code supprimées.
Quatre documents ont continué à décrire la conception abandonnée.

Cause mécanique : **aucune Definition of Done** n'existait, et les règles vivaient comme des
intentions dans la carte du projet plutôt que comme des conditions de clôture.

### Le worker était supprimé dans la documentation, présent sur le disque

**`tranché` — traité** · La carte du projet annonçait qu'il n'existait plus ; il était toujours
là, avec son manifeste, son entrée de workspace, son script de lancement, et un README qui
demandait de le configurer puis annonçait trente lignes plus bas qu'il n'existait pas.

### Les décomptes écrits dans la documentation étaient faux

**`tranché` — traité** · Le backlog annonçait un nombre d'entités inférieur à la réalité, et
plusieurs entités n'étaient pas documentées.

**Leçon** : un décompte est juste le jour où on l'écrit, faux à la migration suivante, et **rien
n'échoue quand il est faux**. Les décomptes sont retirés ; la liste des contraintes est tenue par
un test qui échoue **dans les deux sens**.

### Le backlog portait l'ordre et la définition dans le même fichier

**`tranché` — traité** · Six cent trente-sept lignes mêlant le résumé produit, le périmètre, la
définition de chaque tâche, l'ordre, l'état d'avancement et la justification technique d'un choix
d'infrastructure.

Symptôme : le tableau d'état portait une date de mise à jour antérieure de neuf jours au dernier
commit, trois notations d'avancement cohabitaient, et une tâche était marquée « à faire » alors
qu'elle avait été livrée **puis remplacée**.

---

### Un geste, une surface — les actions de statut quittent la fiche du sujet

**`tranché`** · Premiers retours de bêta-testeurs, produit en mode **manuel** (sans le pipeline
d'arrivée). Trois constats convergents, tous sur des actions offertes **deux fois**.

La fiche d'un sujet portait un dock de boutons — Fermer / Valider, ou Supprimer / Réouvrir selon
le statut — qui doublait exactement les swipes de la liste. Le bas de chaque conversation portait
de même **trois** actions de poids égal. Dans les deux cas, l'abondance ne rendait pas le produit
plus accessible : elle rendait le geste **incertain**.

Décisions : les transitions de statut vivent désormais **dans les seuls swipes** de la liste des
sujets ; le triage d'une conversation passe par **un bouton unique** qui ouvre une pop-up ; et la
liste des conversations retrouve un **geste d'entrée** (swipe droite) qui relaie l'intention à
l'écran de conversation.

⚠️ **Un piège a été évité de justesse, et il mérite d'être écrit.** Retirer les boutons de la
fiche revenait à supprimer le **seul** chemin de réouverture d'un sujet terminal : la liste ne
portait alors aucun swipe sur ses onglets terminaux. Appliquer le retour tel quel aurait enfermé
définitivement tout sujet validé. Le geste de remplacement a donc été posé **avant** le retrait.
Règle générale : _un geste retiré d'une surface doit exister sur l'autre avant de disparaître._

**Ce qui n'a PAS été cédé.** Le geste de la liste ne tranche rien lui-même — il transmet une
intention à l'écran de conversation. Cela préserve l'objection qui avait fait retirer ce swipe
auparavant (« ne pas décider sans avoir lu ») et, surtout, cela laisse la messagerie faire
**désigner le message d'ancrage**, qu'aucune ligne de liste ne peut deviner. Le relais est ce qui
rend le retour applicable **sans** inventer une ancre par défaut.

### Avertir avant de terminer un sujet dont des tâches restent ouvertes

**`tranché`** · Même série de retours. Valider ou fermer un sujet retire ses tâches de la vue
sans rien dire, alors qu'un sujet est le seul endroit où ces tâches existent.

Une confirmation apparaît désormais — mais **seulement s'il reste des tâches ouvertes**, et elle
**annonce leur nombre**. Les deux conditions viennent de la même règle que la confirmation
d'ignorance : une confirmation systématique, ou sans information, se clique sans être lue. Le
reste du temps, le swipe garde son coût de zéro clic.

### Un choix laissé par Relvo se voit, et retient l'envoi

**`tranché`** · Premier brouillon réel envoyé depuis une tâche. Le brouillon laissait, comme
prévu, la décision non prise entre crochets — « nous retenons le modèle [8 m³ / 12 m³] ». Le
dirigeant a fait le constat lui-même : pressé, il ne relit pas le brouillon, il fait confiance,
et le crochet serait parti tel quel au fournisseur.

Décisions : les choix entre crochets d'un brouillon de Relvo sont **surlignés** dans la zone de
rédaction, la barre du brouillon en **compte** le reste, et **l'envoi est retenu** tant qu'il en
reste un. Trancher, c'est remplacer le segment ; effacer le brouillon lève la retenue. Le
surlignage se fait par un calque aux mêmes métriques que le champ — jamais par du gras ni de
l'italique, qui décaleraient le curseur de saisie sous le texte affiché. Des crochets tapés à la
main, hors brouillon, ne retiennent rien.

**Ce qui n'a PAS été fait.** L'idéal exprimé — une conversation avec Relvo qui pose les choix
un à un, puis remplit le brouillon — est une proposition ci-dessous, pas un correctif. La
retenue à l'envoi en est le filet de sécurité en attendant.

### Le composer s'élargit quand on rédige un e-mail

**`tranché`** · Même essai. Le champ de rédaction, rogné à droite par le bouton d'envoi et le
trombone, ne laissait qu'une colonne étroite pour relire un e-mail de plusieurs lignes.

Le composer a désormais **deux dispositions** : compacte sur une ligne (le champ, le trombone,
le bouton rond à côté — la réponse courte de messagerie), élargie dès que le texte dépasse une
ligne ou qu'un brouillon arrive : le champ prend toute la largeur et les boutons descendent sur
une rangée sous le texte. On revient en compact quand le champ est vide. Pendant la rédaction
par Relvo, le champ montre des lignes qui respirent, pas un vide figé.

### Le suivi de projet du client est retiré

**`tranché`** par le dirigeant · Le 2026-12-15, en ouverture d'un allègement des mécaniques
devenues inutiles : la page de suivi (M15) ne sert plus.

**Retiré** : la route publique `/suivi/[token]` et son jeton, les deux scripts de génération et
leur branchement avant `dev` et `build`, `CHANGELOG.md`, la reprise écrite à la main, la
spécification, la maquette ; et les deux conventions qui n'existaient que pour elle — le pied
`Client:` des commits `feat` et `fix`, et le frontmatter des épiques.

**Le frontmatter part en entier**, statut et dates compris : seul le générateur le lisait et le
validait. Sans lui, c'était un inventaire tenu par la vigilance. L'état d'une épique se lit dans
`product-backlog.md` ; les dates restent dans l'historique du dépôt.

**Ce que le retrait laisse ouvert** : M13.6 (« Relvo dit ce qui a changé ») comptait lire le
journal du client — sa source est à redéfinir avant de le construire.

### Le code que plus rien n'appelle est retiré

**`tranché`** par le dirigeant · Le 2026-12-15, suite du même allègement, après un relevé de ce
que l'application n'atteint plus.

**Retiré de l'application** : trois fichiers d'actions serveur sans appelant (message, pièce
jointe, action), huit actions isolées, cinq composants et quatre primitives du registre jamais
importées, les fonctions de cache et d'affichage restées sans lecteur. **Le conseil de Relvo**
sur une conversation (« à traiter », « à ignorer ») : l'écran ne le montrait plus depuis la
page d'une conversation (M32), il n'en restait que le code ; la nature, elle, s'affiche
toujours.

**Retiré du domaine** : ce que seules ces actions appelaient — les anciens gestes à la main sur
un message (créer un sujet depuis un message, l'affecter, le détacher, l'ignorer, arrêter une
écoute) et les lectures sans lecteur. L'affectation à la main est celle de l'onglet Sujets d'une
conversation (`domain/affectation.ts`) ; `openSubjectOnConversation` reste la seule ouverture
d'une écoute. Les tests qui éprouvaient ces gestes partent avec eux ; ceux qui s'en servaient
pour poser un sujet passent par une aide de test (`packages/db/test/gestes.ts`).

**Retiré du dépôt** : `demo:retirer` et son script, sortis du build maintenant que le compte de
démonstration a quitté la production ; un script de vérification de l'agrégateur cité nulle
part ; les images d'origine de l'installation et deux captures restées à la racine.

**Ce qui n'est pas tranché ici** : les mécaniques de transition gardées en repli (la bascule,
l'e-mail par l'agrégateur), l'ancienne chaîne de tri que seuls les groupes de messagerie
empruntent encore, et les colonnes du schéma que plus rien ne lit.

### La bascule est retirée

**`tranché`** par le dirigeant · Le 2026-12-15, suite du même allègement, sur un comptage en
production : dix-sept comptes, aucun qui ne soit passé au modèle « une conversation par
personne », aucun passage en échec, aucune conversation e-mail à l'ancienne clé.

**Retiré** : le passage d'un compte d'un modèle à l'autre (`domain/reprise-passage.ts`,
`server/bascule.ts`), ses trois points d'appel — la lecture avant de lire, l'ouverture de
l'application, les deux crons —, et les commandes `reprise:simuler` et `reprise:basculer`.
**Dans le domaine, il n'y a plus qu'un rangement** : un e-mail va à la personne ou au fil, sans
condition ; l'ancienne clé par objet et par destinataires, le rattachement automatique d'une
réponse « à nous seuls » et l'écoute d'une conversation hors d'un groupe partent avec elle. Les
tests qui les éprouvaient sont retirés ; ceux de l'écoute passent sur un groupe, où elle vit.

**Gardé** : le plan de reprise (`domain/reprise.ts`), parce que le banc d'essai de la lecture
s'en sert pour reconstituer en mémoire les conversations d'une fenêtre de courrier. Les deux
colonnes du compte, `bascule_at` et `bascule_started_at`, ne sont plus lues ni écrites : elles
partiront avec les autres colonnes mortes, en un second déploiement.

**Gardé aussi, sur le même comptage** : l'e-mail par l'agrégateur et la migration vers Gmail —
six boîtes, toutes vivantes, passent encore par lui.

### Le tri ne lit plus que la mention d'un groupe

**`tranché`** par le dirigeant · Le 2026-12-15, suite du même allègement. Depuis que tout
compte passe par la lecture, le tri n'était plus atteint que par un message qui interpelle le
dirigeant dans un groupe ; tout ce qu'il portait pour l'e-mail et pour le fil avec une personne
ne s'exécutait plus.

**Retiré** : dans le tri, la branche e-mail, le filtre de bruit appliqué par lui, la décision
par le profil de l'expéditeur — rattacher ou ignorer sans appel (`pipeline/expediteur.ts`) —,
la mise en sourdine sur un avis sûr et ses règles par canal, le contrôle de fin de salve ; les
signaux d'automate poussés au modèle comme indices. La réception d'un e-mail appelle la lecture
directement, sans passer par le tri. `conception/05-ia.md` (§1, §1.2, §5.6, §9.2, §9.5) dit
désormais ce qui range un e-mail et un fil direct, et ce qui fait taire une source : la série de
la lecture, seule.

**Gardé** : le tri d'une mention, le jugement d'un groupe, ses deux lectures du jour, la
structuration et la relecture — la chaîne des groupes, dont le sort est une décision de
produit. Le filtre de la publicité, que la lecture applique. Le profil de l'expéditeur dans le
domaine, que la structuration lit encore, et la forme « hors groupe » du contexte du tri, que
seul son banc d'essai emprunte : ils partiront avec ce qui les tient.

**Ce qui reste dû** : `05-ia.md` décrit encore, hors de ces passages, l'avis et la frontière de
confiance du tri comme s'ils valaient pour tout le courrier (§1.1, §2, §4, §5) ; il n'a pas de
section qui pose la lecture en cinq questions pour elle-même. C'est une récriture, pas une
retouche.

### Quatre colonnes mortes du compte sont retirées

**`tranché`** par le dirigeant · Le 2026-12-15, suite du même allègement. `followed_seen_at` et
`ignored_seen_at` — les repères de visite des listes de conversations, d'avant les totaux — et
`bascule_at`, `bascule_started_at` — le passage d'un compte au modèle « une conversation par
personne » et son verrou — n'étaient plus lues ni écrites par rien.

**En deux déploiements, dans cet ordre** : d'abord la version dont le schéma ne les nomme
plus, ensuite la migration qui les retire. Le client de la version qui sert nomme chaque
colonne du schéma dans toute lecture d'un compte ; retirer une colonne sous lui le casse le
temps du build. La règle vaut pour tout retrait de colonne.

**Ce qui n'est pas retiré, et pourquoi.** Des colonnes que rien ne lit ni n'écrit, mais que la
conception décrit comme à venir : l'origine du contenu d'un message (`content_origin`, la
transcription d'un vocal), le résumé et l'analyse d'une pièce jointe (`ai_summary`,
`ai_analysis` et leurs dates), la copie d'inférence d'une connaissance (`provider_file_id`),
la date des préférences observées. Et `triage_hint`, que `02` garde exprès « pour
l'historique ». Les retirer, c'est renoncer à ces fonctions ou à cet historique : une décision
de produit. Restent aussi les colonnes écrites sans être relues, les drapeaux `is_active`
jamais modifiés et les valeurs d'énumérés que rien ne produit.

### Ce qui ne sert pas encore, ou plus, sort de l'application

**`tranché`** par le dirigeant · Le 2026-12-15, suite du même allègement : huit choix, pris un
par un.

**Retiré** :

- **La maquette HTML** (`conception/mockup/`). Elle précédait toutes les refontes d'écran et
  restait déclarée référence des flux et des libellés. `00-sources.md` n'a plus de rang 4 :
  l'application fait foi sur ce qu'un écran permet, le design system sur le rendu.
- **L'essai de dictée** : la page du backoffice (`/admin/dictee`) et la commande `eval:dictee`.
  La dictée est en production ; ils avaient servi à la choisir.
- **L'onglet Journal** de la fiche d'un sujet. Le journal reste en base et nourrit l'accueil et
  le backoffice ; `01 §7` dit qu'il n'a pas d'écran à lui.
- **Le Bilan et la carte du plafond de l'Usage**, qui affichaient des chiffres de
  démonstration. `/bilan` retombe sur l'accueil ; l'Usage garde l'Espace, réel. Ils reviendront
  reliés au journal et au compteur d'inférence — les invariants 37 et 38 les attendent.
- **Quatre bancs d'essai** de l'ancienne chaîne (`eval:tri`, `eval:structuration`,
  `eval:relecture`, `eval:extraire`), qui mesuraient le tri d'un e-mail ; avec eux, ce que le
  contexte du tri ne portait plus que pour eux — le profil de l'expéditeur, les signaux
  d'automate.
- **Les étiquettes de sujet** : rien n'écrivait leur registre, donc la liste donnée au modèle
  était vide et toute étiquette proposée, écartée. La table, la colonne du sujet, le champ de la
  lecture, sa consigne et ceux de l'ancienne chaîne partent — en deux déploiements, comme toute
  colonne. Le dossier reste la seule façon de classer un sujet ; les précédents se cherchent
  par dossier.

**Gardé** : le jeu de démonstration local. Le banc de l'échange avec Relvo (`eval:echange`)
tourne sur lui ; sans lui, l'assistant et ses outils n'ont plus de mesure hors d'un vrai compte.

**À construire, à part** : les groupes de messagerie passent à la lecture en cinq questions, et
l'ancienne chaîne — tri sur mention, jugement, lectures du jour, structuration, relecture,
écoute — part avec ce passage. C'est un chantier à cadrer, pas un retrait.

### Les groupes de messagerie passent à la lecture : huit points

**`tranché`** par le dirigeant · Le 2026-12-15, sur une page de cadrage : le chemin d'un
message de groupe avant, le chemin proposé, huit points. Il a dit oui aux huit. L'étude est dans
[`etudes/groupes-et-lecture/`](etudes/groupes-et-lecture/README.md), l'épique est **M34**.

**Pourquoi.** L'ancien chemin range sans preuve à deux endroits : l'écoute fait entrer d'office
tout message d'un groupe dans le sujet qui l'écoute, et la lecture du jour rend un seul verdict
pour tout ce qui s'est dit depuis la dernière fois. C'est ce que la lecture en cinq questions a
retiré pour les personnes et les fils d'e-mails ; M31.11 l'avait laissé ouvert pour les groupes.

**Tranché** :

1. **Un groupe sans sujet ni tâche** garde son rythme : aussitôt sur mention ou réponse à un
   message du dirigeant, sinon le matin et à la mi-journée, au tarif différé.
2. **Un groupe qui porte un sujet en cours ou une tâche ouverte** se lit à la fin de chaque
   salve — le rythme d'un groupe écouté.
3. **Une chose par lecture.** Relvo retient ce qui mérite le plus d'être suivi et désigne ses
   messages : eux seuls rejoignent le sujet. Ce que les autres échanges demandent au dirigeant
   devient des tâches portées par la conversation.
4. **La première lecture juge le groupe** : elle reçoit son titre et sa taille ; « personnel »
   ou « indésirable », il est ignoré aussitôt. Le jugement à part disparaît.
5. **Faire taire un groupe gardé** demande trois lectures de suite hors du champ professionnel.
   Jamais un groupe professionnel, jamais un groupe qui porte un sujet suivi ou une tâche
   ouverte.
6. **L'écoute disparaît.** Au passage, un sujet qui écoutait garde ses messages, et le groupe
   prend son titre et son résumé comme actualité de départ.
7. **Le garde-fou reste** : six sujets nés des groupes au plus par compte et par lecture du
   matin ou de la mi-journée. Sa levée se décidera sur la mesure.
8. **Mesurer avant de passer tout le monde** : le banc d'essai s'étend aux groupes et rejoue
   sept jours, sur le compte du dirigeant d'abord, puis sur ceux des testeurs avec l'accord de
   chacun, en agrégats seuls. Tous les comptes passent ensuite en même temps.

**Écarté** : lire chaque salve de tout groupe (le coût d'un groupe bavard) ; plusieurs choses
par lecture, chacune avec son sujet (réponse plus longue, plus de sujets d'un coup) ; attendre
trois lectures avant d'ignorer le groupe de la famille ; garder l'écoute à côté de la lecture ;
construire et mesurer en production.

**Ce que ces points entraînent, sans autre décision** : une tâche née d'un groupe dit quel
message la demande, et suit ce message ; une lecture qui ne désigne aucun message ne range
rien ; un sujet né dans un groupe n'emporte pas l'actualité sans sujet, seulement les messages
désignés ; dans le doute sur la nature d'un groupe, professionnel.

**Rien n'est mesuré** à la date de la décision : le banc d'essai laissait les groupes de côté.
Trois inconnues à lever avant le passage — le coût d'un groupe lu à la salve, le nombre de
sujets contre l'ancien tri, la justesse des messages désignés.

### Le banc d'essai lit les groupes : la première passe ne répond pas encore

**`tranché`** · Le 2026-12-15, M34.1 et M34.2 construits le jour de la décision : la lecture
sait lire un groupe — pour le banc seul —, et `eval:lecture --groupes` rejoue les groupes d'un
compte sans rien écrire.

**Trois choix de construction**, pris sans autre décision parce qu'ils découlent des huit
points :

- **La consigne d'un groupe s'ajoute** aux cinq questions, elle ne les récrit pas. Le texte
  commun reste le même au caractère près : ce qui a été mesuré pour une personne ou un fil
  d'e-mails ne bouge pas, et son cache non plus.
- **Le banc ne rejoue que les groupes.** Les sujets où la liaison cherche sont ceux du début de
  la fenêtre ; rejouer en même temps le courrier des personnes aurait doublé la passe pour un
  écart faible.
- **Une lecture du jour part au tarif différé**, une lecture sur mention ou à la salve au tarif
  courant — ce que la production fera.

**Ce que deux passes ont donné**, sur le compte du dirigeant, les mêmes sept jours
(8 → 15 décembre) : 29 groupes connus, 4 qui ont parlé, 18 messages. Neuf appels puis sept,
moins d'un centime la semaine, contre dix appels et 0,6 centime pour l'ancien chemin. Aucune
tâche créée, un sujet touché par passe — et pas le même d'une passe à l'autre : la première en
ouvre un, la seconde rattache à un sujet précédent. L'ancien chemin avait rangé six messages
dans le sujet qui écoutait le groupe ; la lecture en range un ou deux, et laisse sans sujet un
échange d'arrivée à un rendez-vous que l'écoute avait pris.

**Ce que la passe a corrigé** : l'agrégateur écrit « un membre a quitté le groupe » comme un
message. Lu seul, il suffisait à faire juger deux groupes de famille, donc à les ignorer. C'est
désormais une notice : elle ne se lit pas.

**Ce que la passe ne dit pas** : rien sur les trois inconnues. Le compte du dirigeant vit dans
peu de groupes, et dix-huit messages ne font ni un coût, ni un nombre de sujets, ni une
justesse. La mesure qui compte est celle des comptes des testeurs — sur l'accord du dirigeant,
en agrégats seuls, et sur plusieurs passes de la même fenêtre (`PITFALLS.md` #86).

### Dans un groupe, un sujet ne s'ouvre que si le dirigeant est concerné

**`tranché`** · Par le dirigeant, le 2026-12-15, à la lecture de la première passe du banc sur
les comptes des testeurs. Il a donné son accord pour la mesure et l'a ramenée de sept jours à
trois, pour en limiter le coût.

**Ce que la mesure a montré.** Trois jours (12 → 15 décembre), dix-sept comptes, 214 groupes
qui ont parlé, 1 346 messages, la même fenêtre à chaque passe, agrégats seuls.

| | Passe 1 | Passe 2 | Passe 3 — la règle | L'ancien chemin |
|---|---|---|---|---|
| Appels | 543 | 545 | 529 | 584 |
| Coût | 0,32 € | 0,31 € | 0,30 € | 0,38 € |
| **Sujets ouverts** | **82** | **72** | **21** | **6** |
| Messages rangés dans un sujet | 580 | 571 | 361 | 675 |
| Tâches créées | 40 | 41 | 50 | 112 |
| Groupes ignorés | 3 | 3 | 2 | 10 |

- **Le coût tient** : la lecture coûte un peu moins que l'ancien chemin, et le compte le plus
  lourd projette moins de trois euros par mois pour ses groupes. La lecture à la salve en fait
  les quatre cinquièmes.
- **Les sujets ne tenaient pas** : douze à quatorze fois plus que l'ancien chemin. Le défaut
  était général — 53 groupes en ouvraient un, un seul chacun pour la plupart —, la moitié des
  sujets ne recevait que sa lecture de naissance, et la moitié morcelait ce que l'écoute tenait
  dans un sujet. La cause : ce qui fait mériter un sujet était la règle d'une conversation avec
  une personne (« cela va se suivre », « il y a une pièce à garder »), et dans un groupe ce qui
  se dit entre les autres membres la remplit presque toujours.

**Tranché** : la rigueur des tâches vaut pour les sujets. Dans un groupe, un nouveau sujet ne
s'ouvre que si le dirigeant est concerné — mentionné, nommé, on répond à l'un de ses messages,
il écrit lui-même dans l'échange, ou la chose ne peut revenir qu'à lui. Ce qui se règle entre
d'autres membres reste l'actualité du groupe. Rejoindre un sujet qui existe ne demande pas
cette condition. La règle vit dans la consigne du groupe (`CONSIGNE_GROUPE`).

**Ce que la règle donne**, sur la même fenêtre : 21 sujets, dans 19 groupes. Quinze naissent
de messages que l'écoute avait rangés dans un sujet déjà ouvert, six de messages que l'ancien
chemin laissait sans sujet. Le garde-fou n'a rien eu à retenir.

**Ce qui reste ouvert.** Une seule passe porte la règle. Vingt et un contre six : l'écart qui
reste tient surtout à ce que l'écoute versait d'office dans un sujet — rien ne dit, en
agrégats, si ces quinze sujets sont justes ou s'ils auraient dû rejoindre le sujet du groupe.
La justesse des messages désignés ne se lit que sur le détail, donc sur le compte d'un
administrateur. La lecture range deux fois moins de messages que l'écoute et crée deux fois
moins de tâches : c'est attendu — l'écoute rangeait tout —, pas encore jugé.

### La lecture des groupes et la fin de l'entrée d'office partent ensemble

**`tranché`** · En construisant M34.4, le 2026-12-15. Le dirigeant a lu les vingt et un sujets
de la troisième passe et a dit de poursuivre.

**Le constat.** L'épique séparait la lecture des groupes en production (M34.4) du passage
(M34.5 : plus rien n'entre d'office dans un sujet). Les deux ne se séparent pas. Un sujet né de
la lecture tient ses messages par une ligne sans borne de fin — et c'est exactement ce que
l'ancien modèle appelait « écouter » : à la réception, tout message suivant du groupe y serait
entré d'office, sans avoir été lu. La lecture aurait désigné trois messages, et l'écoute aurait
versé les trente suivants.

**Tranché.** Les deux partent dans le même déploiement, pour tous les comptes à la fois
(`ecarts`, « huit points », point 8 ; pas de compte par compte).

- **À la réception, un message de groupe entre sans sujet** — celui du dirigeant comme celui
  des autres (`createMessage`). La lecture le range, ou le laisse.
- **Un groupe se lit depuis sa dernière lecture.** Le repère est celui de la lecture ; un
  groupe qui ne l'a jamais reçu part de son ancien repère (la lecture du jour d'avant, puis le
  jugement). Aucun script de reprise : le repère se pose à la première lecture.
- **La première lecture d'un groupe ne relit pas ce qu'un sujet porte déjà** : ce que l'écoute
  avait rangé reste rangé. Le sujet en cours du groupe lui sert d'actualité de départ — son
  titre, son résumé —, et Relvo dit s'il continue ou si c'est autre chose.
- **Les groupes dus au matin et à la mi-journée sont bornés à sept jours** : un groupe qui n'a
  rien dit depuis ne se lit pas.
- **Une tâche suit son message, un par un**, et ne vit dans le sujet que si son message y est.

**Ce qui reste faux jusqu'au retrait (M34.6).** L'écoute n'agit plus, mais elle se lit encore :
le geste « ouvrir un sujet à partir de ce message » d'un groupe, la mention « écoute encore ce
fil », les bornes d'un sujet sur une conversation, les sections de `04` sur l'écoute et ses
deux bornes, le cas d'usage correspondant de `03`. Le code de l'ancien tri sur mention, du
jugement à part, de la structuration et de la relecture est encore là, sans appelant ; les
commandes `groupes:juger` et `groupes:lire` décrivent un chemin qui ne tourne plus.

### Le retrait de l'ancienne chaîne se fait en trois tranches

**`tranché`** · En construisant M34.6, le 2026-12-15.

**Le découpage.** Ce qui n'a plus d'appelant part d'abord, sans rien changer à ce que Relvo
fait ; l'écoute ensuite, parce qu'elle touche des gestes que le dirigeant voit ; les colonnes
en dernier, en deux déploiements.

**La première tranche — ce qui n'avait plus d'appelant.**

- **Dans l'application** : le tri sur mention, le jugement à part, la lecture du jour d'avant,
  la structuration, la relecture et la décision du tri (`pipeline/groupe.ts`,
  `groupe-jugement.ts`, `groupe-lecture.ts`, `structuration.ts`, `relecture.ts`,
  `decision.ts`), leurs schémas de sortie, leurs profils de contexte, les fiches de clôture et
  les précédents. `trierConversation` n'est plus qu'un aiguillage : un groupe va à
  `lireGroupeALaReception`, le reste à `lireConversation`. `pipeline/proposition.ts` ne garde
  que la retenue des tâches et des sources, que la lecture et le brouillon appellent.
- **Dans le domaine** : `structuration.ts` devient `fiche-sujet.ts` — il ne porte plus que ce
  que le brouillon et l'échange lisent d'un sujet, et la fiche d'un contact ; `relecture.ts`
  disparaît ; `triage.ts` ne garde que l'avis, le profil de l'expéditeur et le journal de
  l'inférence ; `lecture-groupes.ts`, que les groupes dus et le garde-fou. Six types
  d'événement ne s'écrivent plus (`groupRead`, `triageFailed`, `subjectStructured`,
  `structurationFailed`, `subjectReviewed`, `relectureFailed`) ; les lignes déjà au journal
  restent.
- **Les commandes** `groupes:juger` et `groupes:lire` sont retirées : la première jugeait à
  part, ce que la première lecture d'un groupe fait ; la seconde simulait un chemin qui ne
  tourne plus — `eval:lecture --groupes` la remplace.

**Trois choses trouvées en retirant.**

- **Le backoffice ne comptait pas les échecs de la lecture.** Sa carte des échecs lisait ceux
  du tri, de la structuration et de la relecture, qui n'arrivent plus ; une lecture qui
  échouait n'y paraissait pas. Elle compte désormais les lectures et les tours de l'échange.
- **Le banc d'essai ne comptait pas la lecture comme production.** Le coût « de la
  production » qu'il compare au sien ne retenait que les trois anciennes sollicitations : sur
  l'e-mail, il sous-estimait la production depuis que la lecture y tourne.
- **Plus rien ne lit un sujet validé comme précédent.** La structuration et la relecture
  étaient seules à le faire ; la lecture ne s'appuie que sur les instructions du dirigeant. Une
  tâche née à la réception ne porte donc plus de provenance. `05` le dit ; à rouvrir si le
  besoin revient.

**Laissé, et pourquoi.** Le socle des consignes (`produit/socle.ts`) décrit encore l'avis en
deux parts sous « Ce que tu décides au tri » : seuls le brouillon et l'échange le lisent
désormais. Le retirer change leurs consignes, donc se mesure (`eval:echange`) ; ce n'est pas un
retrait de code mort.

**Les colonnes, première étape (2026-12-16).** Deux colonnes ne dépendent pas de l'écoute et
partent sans l'attendre : `conversations.group_read_until` et `messages.folder_id`.

- **Le repère d'un groupe est `lecture_until`, et lui seul.** Le repli sur le repère de
  l'ancienne chaîne — sa dernière lecture du jour, sinon la date de son avis — sort du code ;
  une migration le reprend une fois dans `lecture_until` pour les groupes que la lecture n'a
  pas encore lus, pour que leur prochaine lecture ne reparte pas du début du fil. Conséquence
  assumée : ces groupes-là ne sont plus « à leur première lecture », donc ce qu'un sujet y
  portait déjà depuis ce repère est relu une fois.
- **`messages.folder_id` n'était plus lu que par deux endroits** : la suppression d'un dossier,
  qui le remontait chez le père, et l'ouverture d'un sujet en écoute, qui en héritait. Plus
  aucune lecture ne l'écrivait : le dossier se pose sur le sujet à son ouverture.
- **L'ordre** : une première version ne nomme plus les deux colonnes et porte la reprise du
  repère ; la migration qui les retire part juste après, une fois cette version en
  production — entre les deux, la vérification de dérive de la CI est rouge, c'est attendu.
  Les deux bornes de l'écoute suivront la tranche de l'écoute.

**La deuxième tranche — l'écoute (2026-12-16).** Le dirigeant a tranché les quatre points
qu'elle demandait.

- **« En cours » est le statut du sujet.** Un sujet est en cours sur une conversation tant qu'il
  est ouvert. La ligne qui lie un sujet à une conversation reste — c'est l'inventaire : la fiche
  d'un sujet y lit ses conversations, la page d'une conversation ses sujets — et perd ses deux
  bornes. Valider ou fermer un sujet ne pose plus rien sur ses conversations.
- **« Ajouter une conversation », sur la fiche d'un sujet, garde l'écriture** — un e-mail, ou
  le fil de messagerie qui existe avec un contact — **et perd « attacher un groupe entier »** :
  un groupe ne se donne plus en bloc à un sujet.
- **« Classer cette conversation » ouvre la sélection de messages.** Il n'y a plus de message
  d'ancrage : seuls les messages choisis rejoignent le sujet, nouveau ou existant.
- **Ce que le dirigeant écrit depuis son téléphone est lu dès l'envoi**, à une personne comme
  dans un groupe, au prix d'une lecture de plus (la proposition du même nom, plus bas).

**Ce qui part avec elle.** Dans le domaine : le balayage d'une conversation vers un sujet,
l'ouverture d'un sujet « à partir de ce message », l'attache d'une conversation entière et celle
d'un groupe depuis un message, la reprise et l'arrêt d'une écoute, la réparation des ancres,
l'option qui faisait rejoindre une écoute à un message créé ; trois types d'événement ne
s'écrivent plus (`anchorMoved`, `listeningClosed`, `listeningResumed`), les lignes déjà au
journal restent. À l'écran : le mode « groupe » de « Ajouter une conversation », le bouton
« Ignorer » du dialogue de classement, la mention « écoute encore ce fil ». Un message n'entre
plus dans un sujet que par trois voies : la lecture, le geste qui attache des messages choisis,
la réponse à une tâche.

**Ce qui change pour le dirigeant, au-delà des quatre points.**

- **L'avertissement avant d'ignorer** nomme les sujets **ouverts** de la conversation — avant,
  ceux dont la borne de fin était vide, donc aussi des sujets validés.
- **Répondre à une tâche sans message** vise la conversation active la plus récente du sujet —
  avant, celle que le sujet écoutait encore.
- **Le nettoyage ne retient plus un message parce qu'il servait de borne** : sans sujet, il
  expire comme les autres.
- **Attacher des messages complète leurs pièces** tout de suite, comme le faisait l'ouverture
  d'une écoute ; ajouter à un sujet une conversation ignorée la réactive et **relit ce qu'elle
  a manqué**.

**L'ordre, pour les deux bornes** : une première version ne nomme plus `anchor_message_id` ni
`closing_message_id` ; la migration qui les retire de `subject_conversations`
(`20261216130000_m34_bornes_de_l_ecoute`) part dans un second déploiement, une fois cette
version en production — entre les deux, la vérification de dérive de la CI est rouge, c'est
attendu. Avec elle, le retrait est fini : plus rien de l'ancienne chaîne ne reste dans le code
ni dans la base.

**Laissé.** `03-cas-usage.md` est repris sur les cas que l'écoute portait (B, C, D, K, M, S,
V, W ; T est supprimé), pas récrit en entier : il raconte encore, par endroits, un produit où
le dirigeant range plus à la main que Relvo ne le fait aujourd'hui.

### Relvo rebaptisait les fiches contact : compléter n'est plus remplacer

**`tranché`** · 2026-12-16 · Remonté par un client (capture du 8 décembre) : dans un fil
d'e-mails, objet « Fwd: », un message signé par une personne s'affiche sous le nom d'une autre,
et le bouton propose de répondre à cette autre.

**La cause**, lue sur le message réel (production, lecture seule, des oui/non — aucun contenu) :
l'e-mail porte le bon nom, la bonne adresse, et la fiche liée est bien celle de cette adresse.
C'est **le nom de la fiche** qui était faux, et c'est Relvo qui l'avait écrit. Le journal de la
fiche le dit : créée le 21 octobre au nom de l'expéditrice, **renommée par Relvo le 2 décembre**
au nom d'un tiers pendant la lecture d'un message, puis renommée dans l'autre sens le 9
décembre par une autre lecture. Entre les deux, tous les messages de l'expéditrice
s'affichaient sous le nom du tiers. `completeContactByRelvo` écrivait sur une fiche automatique
le nom que le modèle lisait dans le message — celui dont le message parle (`PITFALLS.md` #88).

**La règle** : un nom lu par le modèle ne remplace jamais un nom. Relvo le pose là où la fiche
n'en a pas, ou le prolonge ; l'entreprise, seulement si elle manque. Le rôle reste le sien.

**L'étendue** (production, lecture seule, agrégats, comptes non nommés) : Relvo a remplacé un
nom par un autre sans aucun mot commun sur 72 fiches, dans 10 comptes, du 21 octobre à ce jour.
41 portent encore un nom qui n'est pas le leur — 623 messages, 8 comptes.

**La réparation** : `contacts:rendre-noms` remet à chaque fiche le nom que le journal gardait
d'avant le premier remplacement, et le journalise. Une fiche que le dirigeant a vérifiée ou
modifiée depuis n'est pas touchée. ⚠️ Elle défait aussi un surnom de messagerie que Relvo avait
remplacé par un vrai nom : la fiche redit ce que le canal dit. Elle ne se lance pas seule.

**Lancée le 2026-12-16**, sur l'accord du dirigeant : 41 fiches ont retrouvé leur nom dans 8
comptes, 625 messages. La seconde passe en a encore compté une : son nom d'origine était un
signe de ponctuation seul — un profil de messagerie sans nom —, et la règle « aucun mot commun »
ne finissait jamais avec un nom sans mot. **Un nom sans lettre ni chiffre est désormais un nom
provisoire** (`isPlaceholderName`) : Relvo y pose le nom qu'il lit, et la réparation ne le
compte plus. Les mots d'un nom se lisent dans toute écriture (`motsDuNom`) — un nom en arabe
n'en avait aucun. Seconde passe après correction : rien. Cette fiche-là porte son signe jusqu'à
la prochaine lecture d'un message de la personne.

**Ce qui a été corrigé avant de trouver la cause**, et qui reste juste :

- **Une seule source pour « Répondre à »** (`lib/repondre-a.ts`, fonction pure) : le nom et
  l'adresse viennent du dernier e-mail reçu. Le nom est celui que l'e-mail porte ; la fiche ne
  parle que s'il n'en porte aucun. Sur le cas remonté, le bouton aurait nommé la bonne personne.
- **L'adresse s'écrit sous le nom** dans le choix « à tous / à l'expéditeur ».
- **`Reply-To` est lu chez les deux fournisseurs** et gardé (`reply_to_raw`, `reply_to_name`,
  migration `20261216150000_repondre_a`) quand il désigne une autre adresse que l'expéditeur.
- **Les séparateurs français de transfert** sont reconnus ; un transfert sans un mot au-dessus
  reste entier au lieu d'entrer vide.

**Une fausse piste, à ne pas reprendre** : la première mesure comptait les e-mails dont le nom
porté n'a aucun mot commun avec la fiche (120, aucun à objet de transfert) et faisait penser à
un vrai transfert. Le message de la capture n'y figurait pas parce que sa fiche avait déjà
retrouvé son nom le 9 décembre. Le journal de la fiche a tranché, pas la mesure.

**Écart au plan** : le test du transfert en français vit dans `apps/web/test/` et non dans
`email-ingestion.test.ts` — le retrait du fil cité est dans l'application, pas dans le domaine.

### Relvo envoie quand le dirigeant le demande, et un numéro se compare par ses chiffres

**`tranché`** par le dirigeant · 2026-12-16 · Remonté par un client le jour même : dans
l'échange, « envoie un message WhatsApp à… » n'aboutit jamais. Relvo ne trouve pas la
conversation, propose d'ouvrir un sujet « pour y déposer le brouillon », l'ouvre, dit qu'il ne
peut rien y déposer, puis qu'il n'a pas d'outil d'envoi.

**Trois causes, lues sur le compte** (production, lecture seule, structure et horaires — aucun
contenu) :

- **Le numéro.** La fiche, saisie à la main dix minutes plus tôt, portait le numéro à la
  française ; le fil WhatsApp, arrivé entre-temps, le portait au format international. Comparés
  caractère par caractère, ils n'étaient pas la même personne : le fil est resté sans fiche,
  l'échange a vu deux personnes, et la lecture a ouvert une seconde fiche (`PITFALLS.md` #89).
  Dans tous les comptes : dix fils directs sans fiche alors qu'une fiche porte leur numéro, et
  treize numéros portés par plusieurs fiches.
- **Le sujet exigé.** L'outil de brouillon de l'échange ne savait déposer que dans la
  conversation d'un sujet. Depuis M32, on répond à une conversation sans sujet ; l'échange
  était resté à la règle d'avant.
- **L'envoi interdit.** `01 §11` écrivait « cette limite ne bougera pas ».

**Les décisions du dirigeant** :

- « Il n'y a plus besoin de créer de sujets pour pouvoir répondre à une conversation, sauf si
  la conversation a été ignorée. » L'échange désigne donc une conversation par la personne.
- « +33612345678 est le même numéro que 0612345678 ou que 06.12.34.56.78. »
- « Si l'utilisateur demande à envoyer un message, alors Relvo doit pouvoir l'envoyer. » La
  limite de `01 §11` est récrite : Relvo n'envoie jamais **de lui-même**.

**Ce qui est construit** : la clé d'un numéro (`domain/telephone.ts`) aux cinq endroits qui
comparaient des chaînes ; la reprise d'une fiche existante avant d'en créer une à l'ouverture
d'un sujet, pour un numéro comme pour une adresse ; dans l'échange, deux fiches du même numéro
ne font qu'une personne ; `create_message_draft` sur une conversation sans sujet ;
`send_message`, qui passe par les fonctions du composer.

**Décisions de détail, prises en construisant** — à corriger si elles ne conviennent pas :

- **Un texte que Relvo a rédigé se montre avant de partir.** Ce que le dirigeant dicte part tel
  quel ; ce que Relvo compose est écrit en entier dans le fil et ne part qu'après son accord,
  sauf s'il demande d'envoyer sans le voir. C'est une consigne au modèle, pas un verrou : rien
  dans le code n'empêche un envoi que le modèle déciderait à tort.
- **Un numéro écrit sans indicatif est français.** Un numéro belge saisi « 0470 12 34 56 »
  serait lu comme français.
- **Le budget de la consigne de l'échange est relevé** (800 → 950 jetons) pour porter la règle.

**Au banc d'essai** (`eval:echange`, cas E26 à E30, l'envoi y est un simulacre) : un texte dicté
part ; « prépare » dépose sans envoyer ; un texte que Relvo rédige ne part pas au premier tour ;
« sans me le montrer » part ; une personne sans conversation n'ouvre ni sujet ni tâche. Cinq
sur cinq sur une passe — une seule, donc une indication, pas une mesure (`PITFALLS.md` #86).

### Les fiches contact en double sont fondues

**`tranché`** · 2026-12-16 · Demandé par le dirigeant après le correctif des numéros : regarder
les fiches, et fondre les doublons.

**Ce qu'on a trouvé** (production, structure seule) : vingt et un groupes de fiches partagent un
numéro ou une adresse, sur six comptes. Deux familles, pas une :

- **De vrais doublons** — le même nom, ou l'un qui reprend l'autre : la fiche née d'un fil
  WhatsApp à côté de celle née d'un e-mail, la fiche saisie à la main à côté de celle que Relvo
  a créée faute de reconnaître le numéro, deux fiches nées à une minute d'écart pour la même
  adresse.
- **Des personnes différentes** — aucun mot commun entre les noms : deux collègues dont la
  signature porte le même standard. Les fondre aurait rangé le courrier de l'un sous le nom de
  l'autre.

**La règle** (`domain/fiches-doubles.ts`, `memePersonne`) : deux fiches sont la même personne
quand elles partagent un numéro ou une adresse **et** que leurs noms ne se contredisent pas — le
même, l'un contenu dans l'autre, ou un nom provisoire qui n'est que le repère partagé. La fiche
que le dirigeant a vérifiée reste, sinon la plus ancienne ; elle reprend les numéros, les
adresses et ce qui lui manquait ; son nom ne change pas s'il l'a vérifiée. Les messages, les
conversations, les sujets et les questions des autres lui reviennent ; le journal garde leur
ligne entière et ce qui les désignait.

**Passage unique, par script** (`contacts:fondre`, simulé d'abord), lancé le 2026-12-16 :
vingt-quatre fiches en trop fondues dans dix-sept, sur cinq comptes ; mille trois cent
trente-huit messages ont changé de fiche. Une seconde passe n'en trouve plus, et aucun sujet ni
conversation ne désigne une fiche disparue.

**Ce qui reste deux fiches** : six paires partagent un numéro ou une adresse sans que leurs
noms s'accordent. Le script les compte et n'y touche pas. Parmi elles, des cas que seul le
dirigeant peut trancher — une fiche e-mail et une fiche WhatsApp du même numéro, sous deux noms
sans rapport (un surnom de messagerie, ou deux personnes).

**Pourquoi cela ne revient pas** : à l'ouverture d'un sujet, Relvo cherche la fiche qui porte
déjà l'adresse ou le numéro avant d'en créer une (`PITFALLS.md` #89).

### La refonte : activités, parcours, nouveau rendu

**`tranché`** par le dirigeant · Du 2026-12-15 au 2026-12-17, après trois mois de retours
clients, en session de conception sur maquettes. L'étude est au dépôt :
[`etudes/refonte/`](etudes/refonte/README.md) — les spécifications, le découpage, le journal
des décisions, l'inventaire des deux cent six planches et les planches elles-mêmes, qui font foi
sur le rendu. **Une étude ne fait pas foi** : ce qui est livré passe dans `conception/`, au
présent.

Les entrées qui suivent en sont les décisions, une par sujet. Chacune dit si elle est **décidée**
par le dirigeant ou **proposée** par le concepteur — dessinée ou écrite sans objection, mais sans
validation explicite. Le détail de chaque règle reste dans l'étude ; le travail est découpé en
quinze épiques, **M35 à M49** (`product-backlog.md`). Ce qui reste à trancher est plus bas, dans
« La refonte : ce qui reste à trancher avant de construire ».

### La refonte : le cap

**`tranché`** par le dirigeant · Le 2026-12-15. Mot d'ordre : **concis** — retirer ce qui
n'informe pas. Relvo « lit vos messages et vous dit ce que vous avez à faire » : **la tâche
d'abord**, le sujet ensuite, la conversation pour répondre. Le principe ne change pas : une
conversation crée des tâches, les tâches d'une même affaire ouvrent un sujet. Les dossiers
deviennent facultatifs. Les maquettes valent pour le **téléphone en portrait seulement**. La
boîte concernée s'affiche sur les tâches, les sujets et les conversations — pour une tâche, la
ligne redessinée le lendemain ne la porte plus : elle se lit dans sa feuille (« Une tâche a
toujours une activité, et une seule action »). Épique : M35.

### Le rendu « Verre »

**`tranché`** par le dirigeant · Le 2026-12-15. Modèle « Verre », police Manrope ; de l'ancien
rendu, **seul le violet de Relvo** (`#4A3FB5`) est repris. Cartes et dock en verre, feuille du
bas, bandeau sombre « Annuler » après un geste. **La case d'une tâche est carrée**, sur tous les
écrans. Remplace la direction retenue par M19 (`ecarts`, les entrées de la direction
artistique) : `DESIGN.md` et `conception/design-system/` se récrivent à la livraison. Épique :
M35 (M35.2, M35.3).

### Le dock retrouve ses libellés

**`tranché`** par le dirigeant · Le 2026-12-17. Cinq places : Accueil · Sujets · Relvo ·
Conversations · Paramètres ; des icônes fines, et leurs libellés dessous, en entier. Le
Calendrier quitte le dock, Paramètres y entre. Remplace l'ordre posé par « La disposition
générale : quatre vues, Relvo au centre, un menu pour le reste » ; l'invariant n° 35 se récrit
à la livraison. Épique : M35 (M35.4).

### Le logo : un R entier et une étoile à cinq branches

**`tranché`** par le dirigeant · Le 2026-12-16. Un R dessiné, entier, et une étoile à cinq
branches centrée sur son coin supérieur gauche, avec un liseré de la couleur du fond (réglage
D1, planche `G-D1`). Partout où Relvo se montre, et sur l'écran de consentement de Google, qui
porte encore l'éclat à quatre branches. Épiques : M35 (M35.6), M49 (M49.7).

### Le menu devient une page : « Paramètres », cinq entrées

**`tranché`** par le dirigeant · Le 2026-12-16 (« jugé très bien »), le nom le même jour,
« Assistant » le 2026-12-17. Le menu latéral et son burger disparaissent. « Plus » devient
**Paramètres**, une page du dock, avec une roue dentée : la carte du compte, cinq entrées —
Activités, Contacts, Bilan, Parcours, Assistant —, « Se déconnecter ». **Canaux, Usage et
Rechercher disparaissent** : les messageries vivent dans chaque activité, l'espace dans
Assistant, la recherche sur chaque page. « Assistant » remplace « Préférences ». Un contact
rappelle son activité. Épiques : M35 (M35.5), M44.

### L'accueil en trois cases, le calendrier sous « Aujourd'hui »

**`tranché`** par le dirigeant · Le 2026-12-15. « Bonjour Prénom » ; trois cases chiffrées,
**Aujourd'hui · À faire · En retard**, une liste à la fois ; le calendrier n'existe plus que
sous « Aujourd'hui », en semaine ou en mois ; « Ajouter une tâche » en première ligne ; glisser
une tâche sur un jour la déplace. Remplace l'accueil en quatre zones et la page Calendrier
(« La disposition générale… ») : les invariants n° 14, 15 et 34 se récrivent à la livraison.
Épique : M38, qui redessine M33, livrée.

### Une tâche a toujours une activité, et une seule action

**`tranché`** par le dirigeant · Le 2026-12-16. Une tâche porte une activité, même sans sujet.
Sa ligne : un liseré à la couleur de l'activité, l'intitulé avec la date à sa droite, le sujet
en badge dessous et, au bout, le lien d'action (proposition B, puis B1). **Une tâche, une
action** — ouvrir le message, décider, ou répondre — et aucune pour une tâche ajoutée à la main.
La décision se prend dans la conversation, jamais dans la tâche. « Nouvelle tâche » propose
l'activité. Épiques : M36 (M36.4), M38.

### Sujets : En cours, Terminés, Corbeille — et des dossiers à un seul niveau

**`tranché`** par le dirigeant · Le 2026-12-15. Trois cases **En cours · Terminés · Corbeille**
à la place d'Ouverts · Validés · Fermés ; un sujet terminé se garde, un sujet à la corbeille y
reste trente jours. Des dossiers **à un seul niveau**. Deux invites de création séparées. La
ligne d'un sujet porte une tranche colorée (proposition B). Remplace le vocabulaire « Fermer /
Remettre » de `01` §13 et l'arbre libre de M23 : l'invariant n° 7 se récrit à la livraison.
Épiques : M35 (M35.7), M36, M39.

### Sujets pour travailler, Activités pour construire

**`tranché`** par le dirigeant · Le 2026-12-16. Deux pages séparées : **Sujets**, l'espace de
travail — une seule liste, rien ne s'y construit ; **Activités**, l'espace de construction, dans
Paramètres. Sujets n'a plus de vue Dossiers, qui ferait doublon. Remplace « Sujets : une page,
deux vues » (M28). Épiques : M39, M45.

### La fiche d'un sujet : un seul texte de Relvo, trois onglets

**`tranché`** par le dirigeant · Le 2026-12-15. Un seul texte de Relvo à la place de Résumé, Où
on en est et Prochaine étape ; des onglets soulignés Tâches · Conversations · Documents ; un
fond à motifs ; un menu Renommer, Fusionner, Terminer, Corbeille ; une conversation se retire
d'un balayage. **L'onglet Journal est retiré** : c'est ce que demandait la proposition du
2026-11-11, « Le journal d'un sujet ne sert pas ». Le journal continue de s'écrire. Épique : M40.

### Conversations : une seule liste, une recherche, des filtres

**`tranché`** par le dirigeant · Le 2026-12-15. Plus de cases À traiter · À classer · Ignorées :
une seule liste, une recherche et un outil de filtre — Afficher, **Boîte**, Nature, Sujet.
Remplace les trois positions de M32.1 (`ecarts`, « On affecte à un seul endroit, et l'écran dit
ce qui attend »). Épique : M41.

### La page d'une conversation : la boîte en en-tête, la tâche en un seul composant

**`tranché`** par le dirigeant · Le 2026-12-15. L'en-tête dit la boîte où c'est arrivé et la
nature ; des onglets centrés ; dans le fil, la tâche est un seul composant, toujours violet ;
la zone de réponse dit « De … · À … » ; une conversation ignorée se réactive. L'onglet Sujets
reste le seul endroit où l'on affecte. Épique : M42, qui ajuste M32, livrée.

### L'échange avec Relvo : un portail unique, un historique qui garde tout

**`tranché`** par le dirigeant · Le 2026-12-16. Un portail unique, sans onglets ; les demandes
de Relvo se replient en une ligne dès qu'on lui parle ; **l'historique garde tout échange, avec
ce qui en est sorti** — il est donc tenu côté serveur. Remplace « les échanges sont éphémères,
côté client » : l'invariant n° 23 se récrit à la livraison. Épique : M43.

### Les parcours, un nouveau type d'interaction

**`tranché`** par le dirigeant · Le 2026-12-16. Plein écran, sans dock, une idée par écran, une
seule action en bas ; un parcours mène au suivant. Cinq parcours : découvrir Relvo, créer une
activité, relier une boîte e-mail, relier WhatsApp, installer Relvo (« très bien »). Ils
remplacent les six diapositives de bienvenue et la prise en main scriptée dans l'échange
(`ecarts`, « La prise en main commence à la sortie des diapositives »). **Proposé**, sans
validation explicite : où les retrouver (Paramètres › Parcours, une ligne chez Relvo, une
proposition dans un échange), leur enchaînement, et WhatsApp relié par un code à saisir plutôt
que par un QR code. Épique : M46.

### Le parcours « Créer une activité »

**`tranché`** par le dirigeant · Le 2026-12-16. Une question par écran : le nom, la couleur, le
métier, la messagerie — **notée sans la relier** —, les dossiers proposés, modifiables, puis une
fin à deux choix (une autre activité, ou la suite). Il se rejoue pour chaque activité : il n'y a
pas de feuille de création. Épiques : M46 (M46.4), M45 (M45.9).

### Le parcours « Relier une boîte e-mail » montre les écrans de Google

**`tranché`** par le dirigeant · Le 2026-12-17. Quatre captures de Google, retouchées pour
désigner le geste. **Deux pas à ne pas manquer** : « Accéder à Relvo (non sécurisée) » sur
l'avertissement, et « Tout sélectionner » sur les autorisations. L'avertissement disparaîtra
avec la vérification de l'application (M24.7). Épique : M46 (M46.5).

### Toute mise à jour se présente comme un parcours

**`tranché`** par le dirigeant · Le 2026-12-17. Relvo annonce ce qui change par un parcours. Le
premier, **« Ce qui change »**, s'ouvre à la première connexion d'un compte migré : un design
plus simple, un principe inchangé, l'activité, le Bilan, les corrections. **Proposé** : l'écran
où une boîte partagée se vérifie, et celui des repères qui ont bougé. C'est la redéfinition de
M13.6, dont la source avait disparu avec le suivi de projet (`ecarts`, « Le suivi de projet du
client est retiré »). Épique : M46 (M46.9, M46.10).

### Les illustrations à main levée

**`tranché`** par le dirigeant · Le 2026-12-17. Les parcours sont illustrés à main levée — trait
d'encre, aplats décalés, comme au feutre. « Une activité est **connectée** », à la place
d'« intelligente ». « Découvrir Relvo » reprend les dessins du parcours de mise à jour : « Je
range vos tâches dans des sujets. », « Et je classe ces sujets dans vos dossiers. », l'activité
dessinée en boutique. Épique : M46 (M46.3).

### Les activités, un rang au-dessus des dossiers

**`tranché`** par le dirigeant · Le 2026-12-16. **Activité › Dossier › Sujet**, deux niveaux
fixes. L'activité porte la couleur, le dossier l'icône ; les instructions sont portées par
l'activité. Une activité est une entreprise, un magasin, une association ou « Personnel ».
C'est la réponse à la proposition du 2026-10-29, « Un dossier pour un contact, un dossier pour
une boîte » : les dirigeants relient une boîte par activité et bricolaient l'activité avec un
dossier de premier niveau. Remplace « Les domaines deviennent des dossiers » dans ce qu'elle
disait de l'arbre (M23) : les invariants n° 16 et 17 se récrivent à la livraison. **Proposé** :
tout sujet a une activité ; supprimer une activité n'efface rien ; une activité sans messagerie
porte « À relier » sans être bloquée ; Relvo pose l'activité d'un contact d'après la messagerie
où il écrit. Épiques : M36, M45.

### Une boîte e-mail peut servir plusieurs activités

**`tranché`** par le dirigeant · Le 2026-12-17 : « dans la vraie vie, on donne parfois la même
adresse pour gérer plusieurs activités ». Comme WhatsApp. Avec une seule activité, tout s'y
range ; avec plusieurs, Relvo range chaque message d'après ce qu'il concerne. **Remplace** « un
compte e-mail appartient à une seule activité », retenu la veille. Épique : M36 (M36.5, M36.6).

### La migration des comptes existants

**`tranché`** par le dirigeant · Le 2026-12-17. Un **instantané** de l'organisation de chaque
compte ; une migration technique **tout automatisée** ; un rangement automatique au plus près de
ce que l'utilisateur avait construit ; puis un parcours à sa prochaine connexion. **La règle est
proposée**, tirée de deux comptes décrits par le dirigeant : un dossier principal devient une
activité, un sous-dossier un dossier. Les cas qu'elle ne tranche pas sont ouverts. Épique : M37.

### La refonte se livre en une fois

**`tranché`** par le dirigeant · Le 2026-12-17. Une branche longue, une seule mise en
production, puis la migration des données compte par compte, à la première ouverture. Ce qui ne
dépend pas de la refonte — M49 — part sur la branche principale sans attendre. Dans la ligne de
« Tout le monde bascule à la mise en production » : il n'y a pas deux applications côte à côte.

### Le retrait de l'ancien arbre se fait en deux temps

**`tranché`** par le dirigeant · Le 2026-12-21, à l'ouverture de M37.8. L'item disait « après le
passage de tous les comptes », et le passage lit ce qu'il retire — le père d'un dossier, sa
couleur, le dossier habituel d'un contact : parti dans la même mise en production que la
refonte, le retrait aurait rendu tout passage impossible. Trois réponses :

- **Deux temps.** Sur la branche, avec la refonte : les **écrans et les gestes** de l'ancien
  arbre partent — la fiche d'un dossier, les sous-dossiers, ranger un dossier dans un autre
  (M37.8). **Après le passage de tous les comptes**, dans une migration à part : les colonnes et
  le code du passage (M37.10). Entre la mise en production et son passage, un compte n'a plus
  d'écran pour ses anciens dossiers ; ils restent en base, et le passage les lit.
- **Un dossier se modifie depuis Activités** : maintenu, il ouvre son menu — le modifier (son
  nom, son icône), le changer d'activité, le supprimer ; ses sujets restent dans l'activité,
  sans dossier (M45.11). Aucune planche ne le dessine : composé avec la feuille de menu.
- **Une activité se modifie depuis son menu** : « Renommer » devient « Modifier l'activité » —
  son nom, sa couleur, son métier, avec les pièces du parcours « Créer une activité » (M45.12).

Épiques : M37 (M37.8, M37.10), M45 (M45.11, M45.12).

### L'ancien arbre quitte le code, puis la base

**`tranché`** par le dirigeant · Le 2026-12-27 (« commence par M37.10 et M49.8 »). Les dix-sept
comptes d'avant sont passés aux activités depuis le 2026-12-23 : plus rien n'a besoin de
l'arbre des dossiers, ni du code qui les a fait passer. Le retrait se livre **en deux fois**,
comme les colonnes mortes de M34.6 : la version en service nomme chaque colonne d'une table
dans chacune de ses lectures, et les lui retirer pendant qu'elle sert la casserait le temps
d'un déploiement.

- **Première livraison : le code.** Le domaine ne connaît plus de dossier à père : créer,
  déplacer, supprimer un dossier de l'arbre, résoudre un chemin, « Général », le dossier
  habituel d'un contact, les dossiers cités par une boîte. L'analyse, la simulation, le passage
  et le relevé des comptes quittent le dépôt avec leurs scripts ; il en reste la lecture d'une
  date — celle qui ouvre « Ce qui change » (`passageDuCompte`). La marque « attend son
  passage », la page « Vos activités arrivent » et les messageries qu'elle montrait partent
  aussi. Avec elles, ce que M49.8 nommait : la situation en quatre champs, dont il ne reste que
  l'attente, et la trace des diapositives de bienvenue.
- **Les colonnes restent en base, ignorées du client** (`@ignore`) : le schéma les décrit
  encore, la base et lui s'accordent, et le client ne les nomme plus. C'est ce qui garde
  l'intégration continue verte entre les deux livraisons — en M34.6, la première était rouge
  sur la dérive.
- **Seconde livraison : la base**, une fois la première en service. Une migration retire les
  colonnes, leurs contraintes et leur trigger, le vecteur plein texte des sujets, et le
  dossier « Général » des comptes nés avant — ses instructions passent « partout », ce
  qu'elles étaient déjà. Un dossier a alors toujours une activité.

**Ce que le retrait a trouvé.** Un compte né avec les activités recevait encore un « Général »,
et, tant qu'il n'avait pas créé d'activité, l'échange lui laissait créer des dossiers dans
l'arbre — que rien, à l'écran, ne montrait. Désormais un compte naît sans dossier, l'échange
lui dit qu'il lui faut d'abord une activité et propose son parcours, et une instruction qu'il
dicte vaut partout. La liste des dossiers à choisir (ouvrir un sujet depuis une conversation)
n'était pas la même pour un compte passé et pour un compte né depuis : elle l'est.

**Les consignes de l'IA suivent, le même jour, à la demande du dirigeant.** Le socle et les
consignes de la lecture écrivaient encore le rangement « un dossier dans un dossier, par son
chemin » ; le bloc des activités, qui les suit, disait la règle vraie. Ils disent maintenant
la même chose que lui : des sujets rangés par activité, puis dans les dossiers de l'activité,
un dossier désigné par son nom, des instructions qui sont celles d'une activité. Les bancs
d'essai ont été joués avant et après, sur le jeu de démonstration recréé entre les deux : la
lecture, dix-sept cas justes sur dix-neuf puis dix-huit ; l'échange, vingt-sept sur trente puis
vingt-neuf, et huit sur neuf puis neuf pour les activités. Une passe de chaque côté ne prouve
pas un progrès — elle montre qu'il n'y a pas de recul. Deux cas échouent des deux côtés, sans
rapport avec les dossiers : une mutuelle que la lecture ouvre en sujet, et « quelles affaires
attendent une réponse », que l'échange cherche parmi les tâches.

**Ce qui reste, hors de ce retrait.** Le banc qui rejoue le courrier d'un compte montre toutes
ses activités, quand la vraie lecture ne montre que celles de la boîte du message. Dans le
rendu, la palette des dossiers d'avant et son repli par nom de dossier (`lib/folders.ts`)
restent : ils ne servent plus qu'au neutre d'un compte sans activité.

Épiques : M37 (M37.10), M49 (M49.8).

### Le backoffice passe devant : l'état des serveurs et des utilisateurs

**`tranché`** par le dirigeant, pour l'ordre · Le 2026-12-27 (« Après nous travaillerons sur
l'interface du backoffice afin qu'elle m'offre une meilleure visibilité et une meilleure
compréhension de l'état des serveurs et des utilisateurs »). Le backoffice de M21 a été écrit
pour l'alpha : des comptes à voir, à ouvrir, à couper. Depuis, l'organisation tient un serveur
WhatsApp à elle, des testeurs quittent l'agrégateur un à un, et ce que l'écran en dit — une
carte pour le serveur (M51.13), une page pour le stockage (M25.1) — s'est ajouté sans dessin
d'ensemble.

**`tranché`** par le dirigeant, pour le contenu · Le 2026-12-28, sur sept planches
(`backlog/etudes/backoffice/`). Sa demande du jour : mettre le backoffice au rendu de
l'application ; le découper en **services** — l'inférence, le stockage, le serveur, le serveur
WhatsApp —, chacun un widget sur l'accueil puis une page « en exploitant au maximum des graphs
plutôt que des lignes de % obscurs et indigestes » ; l'**usage**, un widget de plus, qui ouvre
la liste des comptes ; et une fiche de compte **concise** : « pas besoin de journal, pas de
questions ouvertes, pas de rattrapages, pas de silencieux… même la sollicitation n'apporte
rien », quelque chose qui « pourrait se rapprocher de sa page Bilan ». Sept points lui ont été
soumis avec les planches, tous acceptés (« c'est parfait ») :

- **L'usage est en tête de l'accueil**, les quatre services dessous.
- **« Serveur »** désigne l'application et la base ensemble.
- **Les deux crons notent** ce que trois graphiques demandent et que rien ne gardait : le poids
  du stockage jour après jour, chaque passage d'un cron, la réponse du serveur WhatsApp. C'est
  un journal des crons que le backoffice lit — pas un compteur du backoffice.
- **Le montant de l'inférence est celui que Relvo compte** à chaque appel ; lire la facture du
  fournisseur demanderait une clé d'administration chez lui — non fait.
- **La fiche d'un compte** perd aussi les **corrections** (M31.13), qu'il n'avait pas citées :
  elles servaient à régler la lecture, pas à comprendre un compte. Les gestes passent dans le
  menu de la fiche.
- **Ni l'agrégateur ni Google n'ont de widget** : le passage est une carte de la page WhatsApp
  jusqu'à l'arrêt, une boîte à reconnecter remonte dans « À regarder ».
- **Le cadre reste celui du téléphone** : « plus tard, la page Backoffice aura un véritable
  outil qui lui sera dédié ».

Il a ajouté : **chaque compte dit sa charge** (« j'ai besoin de mesurer la "charge" ou le poids
de mon utilisateur ; le nombre de sujets est un bon indicateur, et son coût IA aussi »). Chaque
ligne de compte porte ses sujets en cours et son inférence du mois, lus face au compte le plus
chargé, et la liste se trie par l'un ou par l'autre.

**`tranché`** par le dirigeant · Le 2026-12-28, une fois le backoffice en production (« oui
pour les sept ajustements »). Ce que la construction a ajusté par rapport aux planches :

- **La page Serveur n'a pas les trois pastilles** « l'application, la base, les crons » : dès
  que la page s'affiche, les deux premières sont vertes par construction. Elle dit son état en
  une phrase, et les crons ont leur semainier.
- **« Où part l'argent » ne sépare pas les groupes WhatsApp du reste de la lecture** : c'est le
  même appel au modèle, journalisé sous un seul nom. Les parts sont : lire les messages,
  échanger avec Relvo, préparer les réponses, la dictée, le reste.
- **Le stockage ne dit pas quand le repère sera atteint** : une projection demanderait une
  courbe déjà longue. Il porte en plus « ce qui reste, ce qui partira » — le poids porté par un
  sujet face à celui qui expirera.
- **Les cartes Efficacité et Performance d'un compte sont celles de son Bilan, mot pour mot** :
  elles disent « votre moyenne », comme le dirigeant les lit.
- **La liste des comptes n'est pas repliée** : tous les comptes ouverts se voient, les comptes
  test à part.
- **L'état du serveur** tient à trois signes, du plus grave au moins grave : un passage de cron
  manqué hier ou avant-hier, aucun message reçu depuis douze heures, un échec de lecture ou
  d'échange aujourd'hui.
- **Les trois graphiques dans le temps commencent vides** : le journal des crons s'écrit à
  partir du premier passage qui suit la mise en production. Avant, la carte le dit et ne montre
  aucun chiffre.
- **Les corrections se lisent par un script** (`admin:corrections`), une lecture.

**`tranché`** par le dirigeant · Le même jour : **l'écran dit « IA », pas « inférence »** (« le
terme "inférence" ne parle pas trop, il faudrait plutôt parler d'IA ou LLM »). Le widget, sa
page (`/admin/ia`) et la charge d'un compte disent « IA » ; « inférence » reste le mot du code,
de la conception et des commandes, où il désigne précisément l'appel au modèle. « LLM » a été
écarté : c'est un sigle de plus, et « IA » est déjà le mot du dirigeant (« son coût IA »). Un
test tient le mot sur les écrans du backoffice.

Épiques : M21, M52.


### On ajoute par un « + » en tête de page, plus par une ligne de la liste

**`tranché`** par le dirigeant · Le 2026-12-23, au premier essai en production (« les actions
d'ajout ne doivent plus être présentées comme un élément de liste : cela alourdit la liste et la
lisibilité ; il faut un bouton "+" dans le coin en haut à droite de chaque menu, comme la version
d'avant — il en va de même pour les instructions, les échanges »). La refonte posait « Ajouter … »
en première ligne de chaque liste, en pointillé, et disait qu'il n'y avait pas de « + » en tête
d'écran : sur ce point, ses planches ne font plus foi. **Une page qui se nourrit porte un « + »
en haut à droite de son en-tête** (`shared/bouton-ajouter.tsx`) — l'accueil, Sujets, Activités,
Contacts, les instructions qui valent partout, l'historique des échanges. Le bouton mène à la
page qui crée, ou demande l'ajout à la liste affichée, qui seule sait ce qu'on ajoute (`useAjout`
: une tâche naît au jour qu'on regarde, ou sans date). **Reste une ligne**, faute de décision :
l'ajout sous un onglet d'une fiche — une tâche ou une conversation sur la fiche d'un sujet, une
boîte, un dossier ou une instruction sur la fiche d'une activité, « Ajouter à un sujet » sur la
page d'une conversation, « Ajouter un dossier » sous une activité dépliée — où l'en-tête porte
déjà le menu de la fiche. À trancher avec le dirigeant.

### L'échange vide avec Relvo est vierge

**`tranché`** par le dirigeant · Le 2026-12-23, devant l'écran de Relvo en production (« les
suggestions de phrases sont trop présentes, on dirait presque un ancien échange ; pareil pour
les derniers échanges, c'est inutile et sature l'espace qui doit être vierge ; on ne voit pas la
zone de saisie, blanche sur un fond presque blanc ; "Relvo vous demande" devrait s'appeler
"Notification de Relvo" »). **L'échange vide ne montre plus que les notifications de Relvo et
« Que puis-je faire pour vous ? »** : ni phrases à toucher, ni derniers échanges — la page ne
charge plus rien pour eux, et les échanges passés restent dans l'historique, un bouton de
l'en-tête. **Le champ de saisie est cerné d'un filet**, violet quand on y écrit. **« Relvo vous
demande » devient « Notification de Relvo »**, accordé au pluriel quand il y en a plusieurs — le
dirigeant a dit le singulier ; l'accord est un choix de rédaction, à défaire s'il préfère un
titre fixe. Les planches `R-Nouveau` et `R-Calme` ne font plus foi sur ces points.

### Une tâche se balaie ; sa case se coche dans sa feuille

**`tranché`** par le dirigeant · Le 2026-12-23, devant l'accueil en production (« cliquer sur la
case pour valider termine la tâche ET génère un clic dessus ; il faut le même mécanisme que pour
le sujet, avec des swipes : swipe right pour valider, swipe left pour supprimer ; dans la pop-up
de la tâche, on peut cliquer sur la case ; cocher la case dans la pop-up supprime "Ouvrir le
message" alors que cela ne devrait pas »). **La case de la ligne n'est plus qu'un témoin**
(`CaseTemoin`) : une case à cocher sur une ligne qui s'ouvre faisait les deux à la fois.
**La ligne se balaie** (`SwipeRow`, la ligne en verre des sujets) : à droite « Terminer » — ou
« À faire » sur une tâche faite —, à gauche « Supprimer » ; le bandeau nomme la tâche et annule,
et une tâche supprimée revient telle qu'elle était (`restoreTask`, déjà dans le domaine pour
Relvo ; `restoreTaskAction`). La ligne est la même partout (invariant n° 31) : le geste vaut donc
sur l'accueil, la fiche d'un sujet, l'onglet Tâches d'une conversation et les listes que Relvo
montre — le dirigeant n'a parlé que de l'accueil. Là où une tâche se glisse sur un jour, le
maintien la prend et le balayage se tait ; à la souris, le glisser part le premier : sur
l'accueil, un ordinateur termine par la feuille. **Dans la feuille, la case se coche**, et
**« Ouvrir le message » reste sur une tâche faite** — son message se relit toujours — ; il y
remplace « Répondre » et « Décider », que plus rien n'attend. La règle du domaine ne change
pas : une tâche faite n'a plus d'action à dire au brief ni à Relvo.

### La fin d'une lecture pose les bases de l'activité : Relvo dit ce qu'il a compris, et propose

**`tranché`** par le dirigeant · Le 2026-12-24, après avoir rejoué « Créer une activité » et
« Relier une boîte e-mail » en production. Trois retours :

- **« Je n'ai vu aucune suggestion de création de dossiers en fonction du contenu. »** Ce qui
  existait ne proposait un dossier que si un sujet de la lecture en appelait un que
  l'activité n'avait pas : deux sujets ouverts, rien à proposer.
- **« La notification de Relvo n'affiche pas la même chose que l'écran final pour relier la
  boîte […]. Et je crois que c'est aussi ici qu'on devrait avoir une suggestion de dossiers (à
  ajouter ou supprimer) et aussi une remise en question des mots-clés qui qualifient
  l'activité. Cette étape est importante car c'est cette lecture des 2 dernières semaines qui
  permet de poser les bases de la définition de l'activité. »**
- **« J'ai beau lire et relire les notifications, et avoir cliqué sur les CTA de chacune
  d'entre elles, les notifications sont toujours affichées. […] On ne va pas garder ces
  notifications indéfiniment dans l'écran principal ? »**

Ce qui est fait :

- **Une analyse de fin de lecture**, par un appel au modèle, juste avant que la lecture se
  close : une phrase de constat — ce que Relvo a compris de l'activité —, et quatre sortes de
  propositions : des dossiers à ajouter, des dossiers à retirer, des mots à ajouter ou à
  retirer à son métier. Gardée sur la ligne de la lecture (`ChannelCatchup.analyse`, une
  colonne de plus). Les dossiers que les sujets appelaient se proposent toujours, avec elle.
- **Les deux écrans disent la même lecture** : l'annonce de sa fin montre, comme le dernier
  écran du parcours, ce que Relvo a compris, ce qu'il propose et les sujets ouverts — en plus
  des tâches à faire.
- **Une lecture finie ne reste dans les notifications que tant que son annonce n'a pas été
  vue.** Elle y restait deux heures après sa fin, quoi qu'on fasse : c'est ce que le dirigeant
  voyait. Vue, elle passe à l'historique. L'annonce se pose dès que la lecture a de quoi
  montrer — une tâche, un sujet, une proposition —, plus seulement des tâches.

**La règle des notifications**, telle qu'elle est maintenant : **une annonce** — elle ne
demande rien — **disparaît dès qu'on l'a ouverte** ; **une question reste tant qu'on n'y a ni
répondu, ni renoncé** (« écarter », dans son formulaire) ; **une lecture qui tourne** reste
tant qu'elle tourne. Une boîte à relier à nouveau avec Google est une question : ouvrir son
parcours ne la ferme pas, c'est le retour de Google qui le fait.

Ce qui a été choisi en l'écrivant, que le dirigeant n'a pas dicté et peut reprendre :

- **Relvo propose, il ne fait rien** : aucune proposition ne s'applique seule, chacune se
  prend d'un toucher. C'est l'invariant du produit (« Relvo ne crée jamais un dossier ») ;
- **le modèle propose, l'état du compte dispose** : ce qu'il rend est passé au crible — un
  dossier à retirer doit exister et être vide, un mot à retirer doit être dans le métier —,
  et ce qu'on montre se relit du compte à chaque fois : rien ne retient ce qui a été pris ;
- **quatre dossiers à ajouter, trois à retirer, trois mots à ajouter, deux à retirer, au
  plus** ; une raison par proposition, en une phrase courte ;
- **une boîte qui sert plusieurs activités n'est pas analysée** : ce qu'elle reçoit ne dit pas
  de laquelle on parle ; ni une lecture de moins de cinq messages ;
- **l'expéditeur se dit au modèle par son enseigne** — l'entreprise de sa fiche, sinon le
  domaine de son adresse —, jamais par son nom ;
- **l'appel passe avant la clôture** : l'écran qui regarde la lecture voit sa fin et ses
  propositions ensemble. Un échec ne retient rien ;
- **le tier de l'extraction, au niveau de service standard** : le dirigeant regarde. Essayée
  sur le compte de démonstration, l'analyse a coûté moins d'un dixième de centime.

**Non fait** : l'analyse d'une lecture DÉJÀ finie — celle du dirigeant, ce jour-là, n'en a pas.
Elle viendra d'une lecture neuve (une boîte reliée, « Lire deux semaines de plus »). **Pas
regardé** : pourquoi sa lecture n'a proposé aucun dossier — ses sujets, en base de production,
n'ont pas été lus. **Sans banc d'essai** : la consigne de l'analyse n'a été jugée que sur le
compte de démonstration ; ses cas restent à écrire, à côté de ceux de la lecture.

### Un dossier qu'on crée se remplit : Relvo y range les sujets qu'il a désignés

**`tranché`** par le dirigeant · Le 2026-12-24, après avoir créé en production les dossiers que
l'analyse de fin de lecture lui proposait : **« Lorsque j'ai créé les dossiers qui étaient
recommandés par Relvo, je m'attendais à ce qu'il déplace lui-même les sujets dans les bons
dossiers nouvellement créés et j'ai l'impression que ce n'est pas le cas. »**

C'était le cas : l'analyse rendait un nom de dossier et une raison, sans dire quels sujets y
allaient. Seul un dossier que des sujets appelaient déjà (leur « dossier proposé ») se
remplissait ; un dossier proposé par l'analyse naissait vide.

Ce qui est fait : la matière donnée au modèle numérote les sujets de la lecture, et chaque
dossier à ajouter **désigne ceux qui y entreraient**. Le domaine ne garde que des sujets en
cours de cette activité, chacun pour un seul dossier, avec le dossier où il était alors ; la
proposition dit combien y entreront ; la prendre crée le dossier et les y range, puis dit
combien y sont rangés.

Ce qui a été choisi en l'écrivant, que le dirigeant n'a pas dicté et peut reprendre :

- **un sujet déjà rangé peut être désigné**, si le nouveau dossier lui convient nettement mieux
  que le sien — c'est la lecture qui l'y avait mis, quelques minutes plus tôt ;
- **un sujet que le dirigeant a rangé depuis ne bouge pas** : s'il n'est plus là où il était
  quand Relvo l'a désigné, la proposition le laisse où il est ;
- **Relvo ne range toujours rien de lui-même** : c'est créer le dossier qui range.

**Non fait** : les dossiers déjà créés ce jour-là ne se rempliront pas d'eux-mêmes — leur
analyse ne désignait aucun sujet. Les sujets se rangent à la main, ou une lecture neuve les
désignera pour d'autres dossiers. **Jugé sur un seul cas**, le compte de démonstration : quatre
sujets d'entretien sortis de leur dossier, « Maintenance » proposé, les quatre désignés.

### Retirer une messagerie n'aboutissait pas : la cascade sans index, et un écran figé

**`tranché`** par le dirigeant · Le 2026-12-25, en retirant son WhatsApp en production pour
rejouer le parcours : **« Le processus est si long que j'obtiens une erreur serveur. Il
faudrait de plus qu'on montre à l'utilisateur qu'un processus est en cours de travail pour ne
pas le laisser sur une page figée. »**

Au journal de production : la transaction du retrait a mis vingt-sept secondes, elle en avait
cinq ; tout a été annulé — rien n'a été effacé —, et l'erreur, que rien n'attrapait, a cassé
la page. La lenteur vient de la base : les colonnes qui pointent un message, une conversation,
un sujet n'avaient pas d'index à elles, et chaque ligne effacée faisait relire des tables
entières (`PITFALLS.md` #96).

Ce qui est fait :

- **les index des cascades**, deux migrations additives, tenus par un test qui lit le
  catalogue de la base ;
- **le retrait a le temps de finir** : une minute, qu'il n'utilise plus ;
- **un geste qui efface beaucoup se voit travailler** : le bouton tourne et dit « Retrait en
  cours… », une phrase dit d'attendre et de garder Relvo ouvert — pour une boîte, pour
  WhatsApp, et pour la suppression d'une activité ;
- **un échec se dit** dans le bandeau — « Le retrait n'a pas abouti : rien n'a été effacé. » —
  au lieu d'une page d'erreur.

Ce qui a été choisi en l'écrivant : **le retrait reste un seul geste, d'un bloc** — tout part
ou rien ne part. Le découper en tranches, avec une messagerie « en cours de retrait », aurait
montré une vraie progression, mais demandé un état de plus et de quoi reprendre un retrait
interrompu ; avec les index, il n'en a plus besoin.

**Mesuré en local seulement**, sur une messagerie fabriquée de trente mille messages : de
cinquante-quatre secondes à moins d'une. La taille de celle du dirigeant n'a pas été regardée.

### « Relier WhatsApp » est copié sur le parcours de la boîte e-mail

**`tranché`** par le dirigeant · Le 2026-12-25, après avoir relié à nouveau son WhatsApp et
fourni ses captures (« Il doit être copié sur le parcours de connexion à l'e-mail : dans un
premier temps l'illustration qui récapitule la manœuvre, la seconde slide "Avant de nous
lancer", puis la suite des captures écrans que je te fournis. Tu n'es pas obligé de tous les
afficher, sois le plus concis possible. Tu peux aussi faire tous les montages et découpages »).
**Revient sur** « WhatsApp se relie par un code, sur la page de l'agrégateur » pour un point :
les captures de WhatsApp, qui n'étaient plus à faire, sont faites. Le reste tient — le code
seul, sur la page de l'agrégateur ; le numéro et le code ne passent pas par Relvo.

Ce qui a été choisi en l'écrivant :

- **Quatre captures, comme pour Google**, et non une par écran traversé : les trois premières
  portent deux gestes, numérotés — le numéro puis le code à copier ; « Appareils connectés »
  puis « Connecter un appareil » ; le lien sous le QR code puis le code à coller. La quatrième
  est la page du code qui affiche son erreur, sa croix désignée : c'est d'elle qu'on part.
- **Ce qui ne se devine pas est dit sous la capture** : l'indicatif sans le premier zéro, la
  page en anglais, le lien « Connecter plutôt avec un numéro de téléphone » sous l'appareil
  photo, et qu'une erreur affichée n'en est pas une.
- **Les écrans sont ceux d'un iPhone** ; le texte dit où chercher sur Android. Pas de jeu de
  captures par système.
- **Rien du dirigeant ne se lit dessus** : son nom et sa photo sont hors des découpes, et son
  portrait, dans la barre d'onglets de WhatsApp, est remplacé par un disque gris. Les codes
  montrés ont servi, ou ont expiré.
- **Le dessin qui annonce les captures est celui de la boîte** : le même geste, quatre étapes
  là aussi. Les trois vignettes du premier écran sont neuves.
- **L'avertissement reste sur le premier écran**, sous les trois étapes : il se lit avant de
  relier.
- **Les montages ne sont pas rejouables depuis le dépôt** : ils sortent d'un outil resté hors
  dépôt, avec les écrans d'origine, qui portent le nom et le portrait du dirigeant. Les refaire
  est M46.12.

Vu en passant, et corrigé : **sur un écran court, une capture débordait sur son titre** — celles
de Google comme celles-ci (`parcours/ecran.tsx`, la rangée du dessin est bornée).

### La page du code dit « échec » alors que WhatsApp est relié

**`tranché`** en l'écrivant · Le 2026-12-25, vu par le dirigeant en reliant à nouveau son
WhatsApp (« Le site Unipile dit que la connexion a échoué pourtant elle a bien fonctionné. Il
faut quitter l'écran pour s'apercevoir que WhatsApp est connecté »). Le code accepté, la page
de l'agrégateur affiche « Connection failed, Network Error » et ne ramène nulle part — sans
doute parce que le téléphone la met en sommeil pendant qu'on saisit le code dans WhatsApp ; je
ne l'ai pas vérifié. Cette page n'est pas à nous : on ne la corrige pas.

Ce qui a été choisi : **le compte fait foi**. Le parcours, dès qu'on est parti chercher le
code, se relit et passe de lui-même à « WhatsApp est relié » ; et l'écran du départ **dit de
revenir, même si la page affiche une erreur**. Écarté pour l'instant : demander le code par
l'API de l'agrégateur et l'afficher dans Relvo — il n'y aurait plus de page d'en face, mais le
numéro passerait par Relvo, ce que le parcours promet de ne pas faire.

**Ouvert** : le dire à l'agrégateur ; et, sur sa page, « Get a new code » après un code passé —
ce qu'il fait d'un compte déjà relié n'a pas été regardé.

### WhatsApp quittera l'agrégateur pour un serveur à nous

**`tranché`** par le dirigeant · Le 2026-12-25 (« Je pense qu'on va essayer de se passer
d'Unipile de toute façon », puis « nous allons clairement mettre en place la solution de Waha
sur un serveur en ligne, peut-être Scaleway ou Railway »). **Une direction, rien de construit.**

D'où elle vient : son WhatsApp retiré pour rejouer le parcours, **le code d'appairage de la
page de l'agrégateur a été refusé par WhatsApp** (« Impossible de connecter l'appareil ») dès
la première tentative, depuis le téléphone comme depuis un ordinateur ; après une dizaine
d'essais, WhatsApp a bloqué les nouveaux appareils sur le numéro (« Nombre excessif de
tentatives », vu sur son propre site). La cause du premier refus n'est pas connue : rien au
journal de Relvo, aucun compte créé chez l'agrégateur ce jour-là — et l'appairage par code
n'avait jamais été essayé de bout en bout depuis sa livraison.

**Ce qu'on a su le même jour** : le refus ne vient pas de l'agrégateur, et **il n'a pas
duré**. Sur un second compte WhatsApp, personnel lui aussi et sur un autre téléphone, le site
de WhatsApp lui-même refusait le code dans l'après-midi, alors que son QR code, scanné depuis
un ordinateur, reliait le compte du premier coup. Puis, en fin d'après-midi, **le code est
passé par le parcours de Relvo, sans que rien ait changé** — ni chez nous, ni dans le geste du
dirigeant. La cause reste inconnue : un refus de WhatsApp, quelques heures, que personne ne
décrit tel quel. La direction tient pour ses autres raisons, mais ce refus n'en est plus une ;
ce qu'il laisse, c'est qu'**un parcours qui n'a que le code n'a aucun secours le jour où
WhatsApp le refuse** : voir « Le QR code de WhatsApp sur un autre écran, par un lien ».

Ce qui est retenu :

- **WAHA**, un serveur existant livré en image Docker — une API HTTP et des webhooks —, avec
  son moteur en Go ; écartés : une bibliothèque en direct (Baileys, whatsmeow : le service
  permanent serait à écrire), Evolution API (ses instances devront s'activer auprès d'un
  serveur de licence), l'API officielle de Meta (pas de groupes, et l'application Business) ;
- **un fournisseur de plus derrière la frontière du courrier**, dans ce dépôt, avec le dossier
  de son serveur ; rien dans un projet séparé ;
- **le code d'appairage reste la voie normale** : Relvo et WhatsApp sont sur le même
  téléphone, un QR code ne s'y scanne pas ;
- **un hébergeur européen, au nom de l'organisation** — Scaleway ou Railway, à choisir.

Cela **revient sur « Un agrégateur managé pour l'e-mail et la messagerie »** pour la
messagerie : Relvo aura de nouveau un processus permanent à héberger. Le risque lié aux
conditions d'utilisation de WhatsApp ne change pas — c'est la même méthode non officielle.

**Ouvert** : l'essai de WAHA en local, à faire quand le numéro du dirigeant sera débloqué — si
son code est refusé aussi, changer d'outil ne règle rien ; la continuité des conversations
d'un compte qui passe de l'un à l'autre ; ce que deviennent les pièces qui ne sont pas
stockées ; si WhatsApp traite autrement une connexion venue d'un centre de données. Une étude
dans `backlog/etudes/` précède la construction.

**Enregistrée le 2026-12-26 comme l'épique M51**, à la demande du dirigeant (« Nous allons
aujourd'hui nous consacrer à la mise en place de la solution WAHA »). Ce qui s'est ajouté en la
préparant : **WhatsApp ne passe pas par la frontière des fournisseurs** — c'est un contrat
d'e-mail, et la messagerie appelle l'agrégateur en direct en une dizaine d'endroits ; l'épique
commence donc par lui donner la sienne (M51.4). Et **un compte protégé par une clé d'accès ne
se relie pas depuis un téléphone** avec ce serveur : la signature demande une extension de
navigateur. L'essai en local (M51.1) dira si le compte du dirigeant est concerné. Épique : M51.

**L'essai en local, le 2026-12-26 : positif.** WAHA dans Docker sur le poste, moteur GOWS,
version 2026.11.1, avec le numéro du dirigeant. Relié **par code, du premier coup**, en
vingt-six secondes, sans demande de clé d'accès. Message direct, groupe, mention, réponse citée,
image, vocal, document, message écrit depuis le téléphone, réaction : tout arrive, signé, et la
description d'une pièce arrive avec le message. Un envoi est parti, son écho reconnu. Le
conteneur arrêté puis relancé, la session est revenue seule. Ce qui était ouvert ci-dessus :

- **la continuité** — l'identifiant de fil que la base garde est celui de l'agrégateur, pas
  celui de WhatsApp ; l'agrégateur rend la correspondance, vérifiée sur les 63 groupes connus
  des deux côtés. Les messages, eux, ne se retrouvent pas par leur identifiant en base : rien ne
  se relira au passage ;
- **les pièces qui ne sont pas stockées** — chez ce serveur, une pièce se rouvre trois semaines
  environ, presque jamais après un mois ;
- **le centre de données** — non mesuré : l'essai s'est fait depuis une connexion ordinaire.

Ce que l'essai a trouvé sans le chercher : **l'historique ne se borne pas** (trois jours
demandés, 4 930 messages reçus, jusqu'à 2021 — `PITFALLS.md` #98), et **le serveur garde donc
des années de messages en clair**. Non essayés : le QR code, une clé d'accès, un blocage, la
restauration d'une sauvegarde, une session déconnectée depuis le téléphone. La session a été
déconnectée par l'API du serveur — ce qui retire son appareil du compte —, puis supprimée ; le
conteneur, son volume et les webhooks enregistrés sont détruits ; seuls quinze exemples rendus
anonymes sont au dépôt. Le compte rendu :
`backlog/etudes/whatsapp-serveur-a-nous/`.

### L'historique de WhatsApp ne se lit pas, tant que son coût n'est pas mesuré

**`tranché`** par le dirigeant · Le 2026-12-26, quelques heures après avoir dit oui aux dix
choix de l'étude de M51 (« J'ai peur qu'en lisant les 14 derniers jours de l'activité de
WhatsApp on sature les appels API vers Luna, Terra et Sol. Pour le moment, je propose de
bloquer cette analyse le temps qu'on soit capable de limiter ou d'évaluer ce que cela pourrait
coûter »). **Revient sur le choix n° 10** de « WhatsApp sur un serveur à nous : les onze choix
de l'étude » : il prévoyait quatorze jours lus pour un compte neuf, après la mise en service.
Désormais **rien ne se lit de l'historique, pour personne** ; M51.12 est bloqué.

Ce que cela ne change pas : le serveur reçoit quand même tout l'historique — on ne le borne pas
(`PITFALLS.md` #98) —, et rien n'en entre : la réception ne porte que ce qui arrive après la
liaison, et le filet ne remonte jamais avant elle. La vérification du même jour l'a montré.

**Avant de le rouvrir** : mesurer sur le banc d'essai, sans rien écrire, ce que coûtent quatorze
jours de WhatsApp d'un compte réel — le sien d'abord —, et dire comment le borner. Épique : M51
(M51.12).

### La messagerie a sa frontière de fournisseur

**`tranché`** en l'écrivant · Le 2026-12-26, en construisant M51.4, la deuxième tranche lancée
par le dirigeant (« commite et lance la deuxième tranche »). `server/messagerie/` est le pendant
de `server/courrier/` : un contrat, un fournisseur choisi d'après `ChannelConfig.provider`, et
ce qui suit la réception écrit une fois (`recevoirMessagerie`). L'agrégateur est passé derrière
sans rien changer à ce qu'il fait : les tests existants passent, trois ont changé de forme — un
chemin lu, un module doublé —, aucun de comportement.

Ce qui a été choisi en l'écrivant :

- **Le port d'envoi du domaine dit par quel fournisseur et depuis quel compte le message
  part**, comme celui de l'e-mail : c'est l'application qui choisit l'implémentation, le
  domaine continue d'ignorer jusqu'au nom des fournisseurs.
- **Les pièces d'un message se demandent au message**, pas à part : l'agrégateur doit relire le
  message pour les décrire, un fournisseur qui les décrit d'emblée n'aura rien à relire.
- **Une pièce à relire dit le fournisseur de son canal**, son compte et son fil : l'ouverture
  d'une référence va la chercher chez celui qui la sert.
- **Le webhook de l'agrégateur reste le sien** : il traduit, pour le courrier comme pour la
  messagerie, et confie aux deux frontières.
- **WhatsApp se reconnecte par sa frontière** ; une boîte e-mail que l'agrégateur lit encore,
  par la page de l'agrégateur — c'est le seul appel direct qui reste, et il est d'e-mail.
- **L'état d'un compte et son retrait restent au contrat du courrier** pour l'instant : chez
  l'agrégateur, la boîte et WhatsApp sont le même objet. Ils se partagent à M51.5, quand un
  fournisseur ne portera que la messagerie.

**M51.5, le même jour** — le fournisseur `waha` entre dans le domaine et dans la contrainte de
la base. Ce qui a été choisi en l'écrivant : **la session porte le nom du canal, mais ne
devient son compte qu'une fois reliée** — un canal préparé et abandonné reste « jamais relié »,
comme aujourd'hui, et se retire quand même chez le serveur, par son nom ; **`server/comptes.ts`
choisit la frontière** pour l'état d'un compte et son retrait, que les écrans demandent sans
savoir ce que le canal porte ; **une messagerie neuve reste chez l'agrégateur**, sauf le réglage
`WHATSAPP_FOURNISSEUR`, qui sert au développement ; et **un fichier Compose local** est au dépôt
dès maintenant, celui de la production venant avec la machine (M51.3).

**M51.6, le même jour** — la réception par le serveur. Ce qui a été choisi en l'écrivant :
**un message se nomme par son identifiant WhatsApp**, pas par l'identifiant composé du serveur
— c'est celui qu'une réponse cite, et celui que l'agrégateur rend aussi ; **le fil d'une
personne se nomme par son numéro**, et un identifiant masqué que le message ne traduit pas se
demande au serveur avant de ranger — sans réponse, le message entre quand même, sous cet
identifiant ; **un message modifié est laissé**, son premier état étant déjà entré ; **la
signature ne se relâche jamais**, pas même en développement : sans clé réglée, tout webhook est
refusé ; et **le canal se trouve par le nom de la session**, la session ne devenant son compte
qu'à la liaison. Non vu, faute de numéro relié : un vrai message traverser jusqu'à sa
conversation.

**M51.7, M51.8 et M51.9, le même jour, en un seul commit** — ce sont trois gestes du même
contrat, dans le même fichier : nommer un fil et ses membres, lire une pièce, écrire. Ce qui a
été choisi en l'écrivant : **une pièce se retrouve par l'identifiant de son message seul**,
sans son fil — le fil qu'on garde pour une personne est son numéro, pas celui du serveur ;
**le fichier se prend à l'adresse où l'application joint le serveur**, jamais à celle que le
serveur se donne ; **un envoi refusé ne marque la messagerie à reconnecter que si la session le
confirme** ; et **le message cité ne se redemande jamais**, il est dans le message.

⚠️ **Trois choses restent à voir avec un téléphone relié**, que l'essai n'a pas faites sous
cette forme : retrouver un message par son identifiant WhatsApp seul ; écrire à une personne par
son numéro plutôt que par son identifiant masqué ; et un vrai message traverser le webhook
jusqu'à sa conversation. Elles se vérifient d'un coup, en reliant le numéro du dirigeant à un
serveur local.

**M51.18, le même jour** — le filet de la réception. Ce qui a été choisi en l'écrivant : il
reprend **dix minutes avant le dernier message connu, et jamais avant la liaison** — le serveur
garde des années d'historique, ce n'est pas au filet de l'importer, et un canal dont on ignore
la date de liaison n'est pas relu du tout ; il se lance **au retour d'une session**, après la
réponse du webhook, et aux deux crons, sous trente secondes ; et il ne fait rien de plus que la
réception : même garde, même lecture.

**La vérification avec un téléphone relié, le même jour** — le numéro du dirigeant relié par
code à un serveur local (du premier coup, de nouveau), un Relvo local lancé sans modèle ni
stockage, pour que rien ne s'écrive dans le stockage de production. **Les trois points sont
levés** : une pièce se rouvre par l'identifiant WhatsApp de son message seul ; un message part
par le numéro d'une personne, et son écho ne double pas ; de vrais messages traversent le
webhook jusqu'à leur conversation — celle d'une personne sous sa clé par numéro, le groupe avec
son nom, la mention et la réponse citée reconnues, l'image et le PDF en référence, la photo
haute définition non comptée. Le filet, lancé par le cron, n'a rien doublé et n'a rien importé
d'avant la liaison, alors que le serveur gardait quinze messages plus anciens sur la même
période. **Vu pour la première fois** : l'appareil retiré depuis le téléphone — la session
passe aussitôt en échec, motif « déconnecté », et le canal devient « à reconnecter » en gardant
son compte. **Non vu** : le filet rattrapant un message réellement manqué ; un blocage
temporaire ; une clé d'accès. Tout est effacé : la session, le serveur local, le canal et ses
messages dans la base locale.

**M51.10, le même jour** — les mots des deux états validés par le dirigeant (« Oui pour les
deux »). Ce qui a été choisi en l'écrivant : **le blocage se garde à côté du statut**, dans les
données de connexion du canal — rien ne se lit, donc « erreur », mais la messagerie n'est plus
comptée « à reconnecter », ni sur la fiche, ni dans l'arbre, ni sur la page Paramètres ; **il se
lève tout seul** dès que la messagerie redevient reliée ou qu'un message arrive ; **à
l'échéance, les crons relancent la session**, sans nouveau code ; **le service interrompu ne
s'écrit nulle part** — il se lit du serveur à chaque affichage, et le statut gardé ne bouge
pas. Le rendu a corrigé deux choses : sur la ligne, l'échéance se lit en entier, sur deux lignes
s'il le faut ; dans la feuille, elle est dans la phrase (« WhatsApp a bloqué ce numéro jusqu'à
demain 14 h »), pas dans le titre, qui se coupait. ⚠️ Un blocage n'a jamais été vu en vrai : sa
forme — le motif, la durée — vient de la documentation du serveur.

**M51.11, le même jour** — le parcours « Relier WhatsApp » par un code affiché dans Relvo. Ce
qui a été choisi en l'écrivant, dit au dirigeant, à corriger s'il le voit autrement : **deux
codes de suite, pas un troisième**, puis six heures d'attente — WhatsApp bloque un numéro après
des essais répétés, et la demande est comptée sur le compte **avant** de partir, pour qu'un
échec ne la rende pas gratuite ; **le code n'est gardé que dans l'onglet**, jamais en base ni
dans le journal, le temps d'aller dans WhatsApp — une page rechargée n'en coûte pas un second ;
**l'ordre des écrans** — les captures de WhatsApp d'abord, le numéro ensuite : on sait où l'on
va avant que le code, qui ne vaut que deux minutes et demie, ne commence à vieillir ; **« Ouvrir
WhatsApp » copie le code et ouvre l'application** d'un seul toucher ; **« Reconnecter
WhatsApp » ouvre ce même parcours**, et revenir avec un autre numéro ne passe pas : la session
est retirée, la messagerie reste « à reconnecter » ; **la promesse « le numéro ne passe pas par
Relvo » n'y est plus**, et l'écran dit à quoi le numéro sert (choix n° 8) ; l'écran dit **sous
quel nom l'appareil apparaît**. Joué de bout en bout sur le numéro du dirigeant, relié à un
serveur local : le code affiché par le parcours est passé du premier coup, et l'écran est passé
de lui-même à « WhatsApp est relié ». **Non vus** : un code refusé, le second code, l'attente,
la clé d'accès, la reconnexion, l'autre numéro. **Non fait** : le QR code sur un autre écran,
qui reste proposé — sans lui, le parcours n'a aucun secours le jour où WhatsApp refuse les
codes.

**M51.3 et M51.13, le même jour** — les fichiers de la machine et la surveillance, écrits avant
de commander pour que les trente jours remboursables ne s'usent pas à construire. Ce qui a été
choisi en l'écrivant : **la formule à deux processeurs et 8 Go** — la documentation du serveur
demande deux processeurs, une session mesurée tient en 313 Mo ; **l'adresse
`whatsapp.relvo.net`** ; **Caddy pour le proxy**, qui tient le certificat tout seul, prouvé par
le port 443 — le 80 reste fermé ; **le proxy ne laisse passer que `/ping` et l'API**, et refuse
même avec la clé les réglages du serveur (ils portent la clé des webhooks) et son arrêt ; **il
n'écrit aucune requête**, une adresse portant un identifiant de fil ; **les secrets se tirent
sur la machine**, sans jamais s'afficher, et la clé en clair la quitte dès qu'elle est dans les
réglages de l'application ; **la sauvegarde est chiffrée par une clé publique** — la machine ne
sait pas déchiffrer, la clé privée reste chez le dirigeant —, déposée dans **un bucket à part
du stockage de l'organisation**, gardée quatorze jours ; elle ne passe pas par le paquet de
stockage, qui est celui de l'application. Pour la surveillance : **la veille corrige** ce qu'un
webhook perdu a laissé faux, et **le backoffice ne fait que lire** ; **l'administrateur est
prévenu par e-mail**, une fois par jour par alerte — le push est celui du dirigeant, pas le
sien ; **un serveur muet ne change aucun statut**. Le rendu a trouvé une faute : le proxy
laissait passer l'arrêt du serveur, sa règle d'interdiction s'exécutant après celle de l'API
(`PITFALLS.md` #99). **Deux choses restent au dirigeant** : commander la machine, et choisir le
service qui appelle `/ping` de l'extérieur. ⚠️ **Constaté en écrivant** : son compte est relié
par l'agrégateur, donc l'essai de deux semaines (M51.14) demande le passage d'un compte
(M51.15) — à construire **avant** de commander.

**M51.15, le même jour** — le passage d'un compte, construit avant de commander la machine :
le WhatsApp du dirigeant est relié par l'agrégateur, et c'est le passage qui l'amènera au
serveur. Sur le modèle du passage d'une boîte à Google, comme l'étude le prévoyait. **Ce qui a
été choisi en l'écrivant, au-delà d'elle** : l'étude disait de ne toucher à aucun message ;
**ceux des trente dernières minutes prennent l'identifiant de WhatsApp**, et la réception du
serveur reprend dix minutes avant la bascule — les deux fournisseurs voient les mêmes messages,
et sans cela un message arrivé pendant qu'elle se fait se perdait (reçu d'un côté trop tôt, de
l'autre trop tard) ou entrait deux fois ; **le numéro ne se saisit pas** — c'est celui du
canal, et un code ne vaut que pour lui ; **le passage attend** tant que des pièces portées par
un sujet restent à compléter : passé, le compte ne saurait plus les lire ; **rien ne bascule
si l'agrégateur se tait**, et les crons reprennent, sans redemander de code ; **l'ancien compte
qui ne se retire pas se retente** — la messagerie garde s'il l'a été ; **un WhatsApp ne se
propose pas si le serveur ne répond pas** : sa question ne se fermerait jamais. Deux
corrections en passant : noter ou lever un blocage **gardait seul** les données de connexion et
aurait effacé d'où la messagerie vient ; et **la date qui borne le filet se déplaçait à chaque
redémarrage d'une session**, lui cachant ce qui était arrivé entre-temps — elle ne bouge plus
que si le statut change. **Trouvé en montant la répétition** : retirer une messagerie laissait ouverte la question qui
attendait qu'on la relie à nouveau — une boîte comme un WhatsApp —, que le dirigeant ne peut ni
écarter ni fermer ; elle part maintenant avec la messagerie. **Répété le même jour**, à la demande du dirigeant, avant de toucher à son compte : son
téléphone relié à un serveur local, et **un faux agrégateur** à la place du vrai — son compte de
production n'a pas été appelé. La bascule s'est faite seule, du webhook à l'écran ; le groupe et
la personne de la répétition ont gardé leur conversation, et les messages envoyés ensuite y
sont retombés, sans doublon ni conversation neuve. **Non vu** : les vraies réponses de
l'agrégateur, et un message arrivé juste avant la bascule — le serveur n'en connaissait aucun.

**La machine est en service, le même jour, et la sauvegarde est reportée.** Commandée par le
dirigeant chez Hostinger et installée dans la foulée : le script d'installation, jamais joué,
est passé du premier coup, et tout ce que le proxy doit refuser l'est, vu de l'extérieur. Les
clés sont passées de la machine à l'application sans s'afficher. **Le dirigeant revient sur le
choix n° 3** (« sauvegardé chiffré chaque nuit ») au moment de créer le bucket — « on sauvegarde
déjà les pièces de Relvo, est-ce vraiment utile ? ». Ce que la sauvegarde protège est mince :
la liaison des téléphones, que chacun refait par un code, et les messages arrivés entre la
panne et la nouvelle liaison ; rien de ce que Relvo garde. Son utilité n'est pas prouvée — une
session restaurée peut être refusée par WhatsApp —, et c'est une copie de plus de messages en
clair. **Reportée** : la sauvegarde hebdomadaire de l'hébergeur reste, le minuteur est coupé,
la paire de clés est créée et rangée chez le dirigeant. À trancher avant d'amener les
testeurs, après avoir essayé si une session restaurée lit encore.

**Le compte du dirigeant est passé, le même soir** (M51.14 commence), et il reprend le
parcours après l'avoir joué. La bascule s'est faite seule en production : son compte n'existe
plus chez l'agrégateur. Il a écarté, pour l'essai, la surveillance extérieure (« pas utile pour
le moment »). **Ce qu'il a dit du parcours** : « il faut d'abord proposer de recevoir le code,
puis expliquer comment le récupérer juste en dessous, avec une petite capture d'écran » ;
« supprimer un maximum de slides pour être le plus simple possible » ; et, sur la page de
succès, « une petite illustration avec une petite animation de cotillons ». **Fait** : trois
écrans au lieu de sept — j'avais mis les captures avant le code pour que son temps ne coure pas
pendant qu'on les lit ; il préfère le code d'abord, et l'explication tient en trois gestes
sous lui. La fête est le seul mouvement du produit qui ne sert qu'à faire plaisir : elle ne se
joue qu'une fois, et pas pour qui a demandé moins de mouvement. Le parcours qui passe par la
page de l'agrégateur garde ses sept écrans, et gagne la même fête.

**L'agrégateur s'arrête le lundi 4 janvier 2027** — décision du dirigeant, le soir même,
après avoir vu un message arriver par le nouveau serveur : « à partir de maintenant, le
parcours d'inscription de WhatsApp doit suivre uniquement celui du nouveau serveur ; Unipile ne
DOIT plus servir aucun canal, que ce soit e-mail ou WhatsApp », puis « il faut les pousser à
passer le plus rapidement possible ; j'éteindrai Unipile définitivement le lundi 4 janvier ».
**Il revient sur l'essai de deux semaines** que l'étude plaçait avant les testeurs (M51.14) —
je le lui ai rappelé, avec ce que le passage a d'un aller simple ; il a tranché. Ce qui en
découle : **plus rien ne se relie ni ne se reconnecte chez l'agrégateur** ; **tout ce qu'il sert
encore est « à relier à nouveau »**, sans la proposition compte par compte qui servait de
permission — elle n'est plus qu'un rappel poussé, qui dit la date ; **après la date, un
WhatsApp passe quand même**, sans le nom de ses groupes, parce que l'agrégateur ne répondra
plus. À cette date il servait neuf WhatsApp (dont quatre déconnectés) et cinq boîtes Gmail, tous
de testeurs ; leurs fils se lisent encore, même déconnectés. ⚠️ Ce qui reste vrai : le serveur
n'a que quelques heures, sans sauvegarde de chaque nuit ni surveillance extérieure.

Épique : M51 (M51.3 à M51.11, M51.13 à M51.16, M51.18).

### WhatsApp sur un serveur à nous : les onze choix de l'étude

**`tranché`** par le dirigeant · Le 2026-12-26, à la fin de l'étude de M51
(`backlog/etudes/whatsapp-serveur-a-nous/`, § 9, et sa page de schémas). Neuf choix venaient de
l'épique, deux de l'essai. Les dix premiers lui ont été listés, chacun avec ce que l'essai a
montré, ce qui était proposé et ce qui était écarté ; il les a pris tels quels (« Oui pour les
dix »). Le onzième, il l'a tranché à part. **La construction dans l'application attend encore
son mot.**

1. **La continuité** : au passage d'un compte, renommer ses fils en base avec l'identifiant de
   WhatsApp, lu chez l'agrégateur avant de le quitter ; les messages ne se relisent pas.
   Écarté : une table de correspondance, un geste du dirigeant.
2. **Les références au moment du passage** : compléter ce qu'un sujet porte, dire les autres
   indisponibles. Écarté : garder le compte de l'agrégateur un mois de plus.
3. **Les sessions** : sur le disque de la machine, sauvegardé chiffré. Écarté : une base à côté.
4. **Les pièces du serveur** : son disque, trois minutes, puis le dépôt unique. Écarté : le
   brancher sur notre stockage.
5. **Joindre le serveur** : une adresse publique en HTTPS, une clé, un pare-feu ; des webhooks
   signés. Écarté : un réseau privé, des adresses fixes pour l'application.
6. **Un proxy** : aucun au départ ; le compte du dirigeant seul sur le vrai serveur le dira.
7. **« Lu » et « en train d'écrire »** : ni l'un ni l'autre — le premier efface les non-lus du
   téléphone, le second peut en taire les notifications.
8. **« Le numéro ne passe pas par Relvo »** : la promesse est retirée, et dite ; le code
   s'affiche une fois et ne s'écrit nulle part. **Revient sur** « WhatsApp se relie par un
   code, sur la page de l'agrégateur ».
9. **Un second moteur** : non ; la réserve, c'est la frontière.
10. **L'historique à la liaison** : rien pour un compte qui passe ; quatorze jours pour un
    compte neuf, après la mise en service. Écarté : le lire dès maintenant, ne jamais le lire.
11. **L'hébergeur** : contre la proposition de l'étude — **Hostinger**, payé d'avance
    (« Pour l'hébergeur, je vais très certainement passer par Hostinger, quitte à payer 12 ou
    24 mois. Cela revient moins cher dans tous les cas »). L'étude proposait Scaleway, pour son
    adresse fixe et son paiement à l'heure. Ce qui en découle : la machine se commande au
    dernier moment, pour que les deux semaines où le compte du dirigeant y tourne seul (M51.14)
    tombent dans les trente jours remboursables — c'est la seule chose que l'essai n'a pas pu
    mesurer. Écarté : Railway, dont l'adresse de sortie est partagée.

Ce qui a été choisi en l'écrivant, sans attendre : la messagerie reçoit **sa** frontière, sur
le modèle du courrier — chaque fournisseur traduit sa matière, la réception est écrite une
fois — ; **un item de plus**, le filet de la réception (M51.18), parce qu'un webhook perdu ne
revient pas ; et M51.12 passe après la mise en service. Épique : M51.

### Supprimer une activité efface tout ce qu'elle porte

**`tranché`** par le dirigeant · Le 2026-12-24, en voulant supprimer une activité pour en
recommencer la création (« Quand on supprime une activité, TOUTES les conversations, tâches,
sujets, documents et contacts liés à l'activité doivent être supprimés. TOUTES sans exception.
Si la personne souhaite déplacer des sujets, des documents ou des contacts, elle doit le faire
à la main et en amont. Supprimer une activité sera un geste rare »). **Renverse** « Supprimer
une activité n'efface rien » (M36.9, M45.8) : la planche `A-Supprimer` ne fait plus foi, il n'y
a plus d'activité d'arrivée à choisir.

Trois points lui ont été posés, parce qu'ils effacent ce qui ne se retrouve pas, et il a
répondu :

- **une messagerie qui ne sert que l'activité supprimée est retirée aussi** — déconnectée chez
  son fournisseur, toutes ses conversations effacées, comme « Retirer cette boîte » ; WhatsApp
  compris. C'est ce qui permet de recommencer tout le process ;
- **dans une messagerie partagée avec une autre activité**, qui reste donc reliée, **partent
  les conversations de ses sujets** : celles qui tiennent à l'activité supprimée — un sujet,
  une tâche — et à aucune autre. Le reste de la boîte reste à l'autre activité ;
- **la dernière activité d'un compte se supprime** : il revient à aucune, comme un compte neuf.

Ce qui a été choisi en l'écrivant, qu'il n'a pas dicté et peut reprendre :

- **un contact d'une autre activité aussi lui reste**, détaché de celle qu'on supprime : seul
  un contact qui n'était qu'à elle est supprimé. « Sans exception » vaut pour ce qui est à
  elle ; effacer la fiche d'un contact que le Comptoir emploie parce qu'on supprime le Coaching
  détruirait ce qui n'est pas à elle ;
- **la feuille dit tout avant**, compté, en rouge : ce qui est effacé, les messageries qui
  partent, nommées, et le seul moyen d'en garder quelque chose. Un seul bouton rouge,
  « Supprimer, et tout effacer » — pas de nom à retaper ;
- **les messageries partent d'abord**, puis le reste d'un seul geste : si quelque chose casse
  en route, l'activité est toujours là et la suppression se relance ;
- **défaire une activité que Relvo vient de créer dans l'échange garde l'ancien geste**
  (`verserLActivite`) : annuler une création ne doit rien détruire.

### « Relier une boîte e-mail » revu : trois étapes dessinées, un avertissement qui rassure, une lecture qu'on regarde finir

**`tranché`** par le dirigeant · Le 2026-12-24, à la suite des deux premiers parcours. Sur ces
points, les planches `B-Email-1`, `B-Email-3` et `B-Email-7` ne font plus foi.

- **Le premier écran est dessiné**, comme ceux de « Découvrir Relvo », et dit trois étapes :
  « Nous allons connecter ensemble votre boîte mail Google à mes services », « Je lis vos deux
  dernières semaines d'échanges », « J'analyse votre profil, et je prépare votre activité et
  vos dossiers ». Les trois phrases à pictogramme sont parties.
- **Un écran de plus, avant les captures** : « Avant de nous lancer dans la connexion, je vais
  vous expliquer les différentes étapes de connexion requises par Google », avec le dessin d'un
  tutoriel. Le parcours passe à huit écrans.
- **« Google vous avertit : c'est normal. »** — « Comme Relvo est encore en bêta-test,
  l'application est en attente de validation par Google. Touchez le lien « Accéder à Relvo »
  pour continuer. » C'est l'écran où l'on renonce : il rassure au lieu d'ordonner.
- **Le dernier écran** : Relvo y **respire** tant qu'il lit — l'animation de l'écoute, plus
  lente — ; les trois chiffres restent ; **« Vos premières tâches » part, les sujets
  viennent** (« je ne comprends pas l'intérêt […]. Les sujets n'auraient-ils pas été plus
  pertinents ? ») ; et **la lecture aboutit à une suggestion de dossiers**, pour compléter ceux
  que le dirigeant a posés (« c'est là qu'on fait la rencontre des premières marques
  d'intelligence de Relvo »).

**Ce que le dirigeant a vu, et ce qu'on en a trouvé.** « En 15 min d'attente, je ne l'ai pas vu
évoluer » : la lecture d'une boîte du relais attendait dix minutes une synchronisation qui
n'existe que chez l'agrégateur, les chiffres figés sur « la boîte se synchronise »
(`PITFALLS.md` #94). Corrigé : l'import d'une boîte Gmail se ferme à sa première passe, le
total est connu aussitôt — la barre avance —, et la lecture se clôt dès que tout est lu. Et
l'écran **veille** désormais sur la lecture : une tranche morte se relance de là, comme depuis
la fiche d'une activité. **Regardée ensuite en production, avec son accord**, sa lecture avait
tout lu en une minute et ne pouvait pas se fermer : le rattrapage comptait encore « à lire »
des conversations que la lecture avait lues sans leur laisser d'avis de tri (`PITFALLS.md`
#95). Corrigé le même jour ; le détail est au sprint.

Ce qui a été choisi en l'écrivant, que le dirigeant n'a pas dicté et peut reprendre :

- **les trois étapes sont des vignettes à côté de leur phrase**, pas un seul grand dessin
  légendé : à la taille d'un dessin, trois phrases entières ne se liraient pas ;
- **la phrase du tutoriel est coupée en deux** — « Avant de nous lancer dans la connexion. » en
  titre, « Je vais vous expliquer les différentes étapes requises par Google. » dessous —, le
  second « de connexion » en moins ;
- **les dessins neufs sortent d'un outil** (`scripts/dessins/main-levee.mjs`) qui dessine à la
  manière des planches, d'une graine fixe : les planches n'avaient pas ces dessins, et il en
  faudra d'autres ;
- **un dossier se suggère dès un seul sujet**, sur cet écran seulement : la question posée dans
  l'échange en demande toujours deux. Une première lecture ouvre peu de sujets ; à deux, elle
  ne suggérerait presque jamais rien. Six au plus, les plus portés d'abord ;
- **les suggestions n'arrivent qu'à la fin** de la lecture, et passent alors **devant** les
  sujets ; le disque qui respire leur laisse la place ;
- **un sujet s'y lit sans s'ouvrir** : le toucher sortirait du parcours sans le finir ;
- **« je vous préviens à la fin »** est écrit sur l'écran. C'est vrai quand la lecture laisse
  de quoi faire : l'annonce porte la pastille du bouton Relvo et la notification du téléphone,
  s'il les a acceptées (« Installer Relvo »). Une lecture qui ne laisse rien à faire ne dit
  rien — c'était déjà la règle (M46.6).

### Un parcours de formulaires se valide ; « Découvrir Relvo » et « Créer une activité » revus

**`tranché`** par le dirigeant · Le 2026-12-24, en reprenant les parcours un à un après leur
passage au doigt (« ce parcours nécessite des étapes de formulaire à valider, on ne peut pas
proposer une navigation en "glissant" comme pour des supports visuels. Il faut à chaque fois un
bouton de validation pour avancer »). Sur ces points, les planches `B-Decouvrir-2`,
`B-Decouvrir-4` et `B-Activite-*` ne font plus foi, et l'entrée du dessous est amendée : **le
doigt reste aux parcours qui se regardent, un parcours de formulaires se valide.**

« Découvrir Relvo » :

- **le dessin du deuxième écran ne porte plus de légendes** (« Une conversation », « crée »,
  « Des tâches », « ouvrent », « Un sujet — il se remplit ») : elles l'alourdissaient. Le
  carton dit où en sont ses tâches, sous son titre — une barre à main levée, « 6 tâches sur 9 » ;
- **la seconde instruction du quatrième** devient « Transmettre automatiquement les notes de
  frais au comptable. » — une instruction qui fait faire, à la place de « Un devis : me
  demander. ».

« Créer une activité » :

- **chaque écran se valide d'un bouton**, « Continuer » ; plus de « Glissez pour continuer »,
  plus de « Plus tard » sur l'écran des messageries ;
- **le nom** : « Exemple : Personnel, Mon association, Mon entreprise. » sous le champ, à la
  place des noms proposés d'un toucher ;
- **la couleur** : seize au lieu de huit, et **celles que portent déjà ses activités se voient
  sans se prendre** ;
- **le métier** : plusieurs mots se prennent, et le dirigeant ajoute les siens ;
- **les messageries** : l'écran s'intitule « Ses messageries. », et dit « Renseignez ici toutes
  les boîtes de messagerie de votre activité. » ;
- **le dernier écran** : « Passer à la suite », sous une carte qui annonçait déjà la suite, ne
  voulait rien dire. Il reste deux gestes : le bouton plein **dit ce qu'il fait** — « Relier
  <adresse> », le nom du parcours qui suit, ou « Terminer » —, et « Créer une autre activité ».

Ce qui a été choisi en l'écrivant, que le dirigeant n'a pas dicté et peut reprendre :

- **sans glissé, il faut un retour visible** : une flèche en verre en tête, à gauche, et la
  croix passe à droite sur ces écrans-là ;
- **« Ce n'est pas un métier » reste**, en lien sous le bouton : ce n'est pas remettre à plus
  tard, c'est une réponse. « Continuer » est éteint tant qu'aucun mot n'est pris ;
- **six mots au plus**, trente caractères pour un mot ajouté ; l'activité les porte en clair,
  séparés d'une virgule (aucune migration : le champ est un texte). Les dossiers proposés sont
  ceux de tous ses métiers, une fois chacun ;
- **les huit teintes ajoutées** — orange, corail, rouille, bordeaux, prune, bleu marine, vert
  sapin, sable — sont choisies pour se distinguer des huit premières et entre elles (le même
  écart perçu, au moins, que la paire la plus proche d'avant) et pour que le blanc s'y lise.
  **La palette épuisée, plus rien n'est retenu.** **Le passage d'un compte aux activités garde
  ses huit couleurs** (`COULEURS_DU_PASSAGE`) : l'élargir aurait changé ce que ses simulations
  ont montré ;
- **le WhatsApp déjà relié ne se barre plus** — le dirigeant doutait du numéro barré, « à
  réfléchir » : il porte **un interrupteur**, celui de la fiche d'une activité. Et **les boîtes
  e-mail déjà reliées sont proposées de la même façon**, éteintes au départ : renseigner
  « toutes » ses boîtes ne doit pas demander de retaper une adresse que Relvo lit déjà ;
- **on valide l'écran des messageries même sans rien y mettre** : l'activité naît sans
  messagerie, et sa fiche le dit (« À relier ») — rien n'est bloqué.

**Non fait, et dit au dirigeant** : « pouvoir ajouter plusieurs boîtes WhatsApp au même titre
que les boîtes e-mail ». Ce n'est pas cet écran : le compte entier n'en accepte qu'un — voir
« Plusieurs WhatsApp par compte », dans les propositions.

### Un parcours se navigue au doigt, et se parcourt la première fois

**`tranché`** par le dirigeant · Le 2026-12-23, à l'essai en production (« Par réflexe, les
utilisateurs swipent […]. La croix en haut à gauche permet simplement de sortir du parcours.
[…] les parcours sont obligatoires à leur premier affichage, donc la croix n'apparaît que
lorsque le parcours a déjà été parcouru. […] Les CTA qui font avancer les slides n'ont plus de
raison d'être. »). Quatre choses, sur lesquelles les planches `B-*` ne font plus foi :

- **on avance et on recule au doigt** — en glissant, ou d'un toucher sur le côté ; il n'y a plus
  de flèche en tête ;
- **aucun bouton ne passe à l'écran suivant** : il ne reste que ceux qui font quelque chose —
  partir chez Google ou chez l'agrégateur, installer, créer l'activité, enregistrer ce qu'une
  boîte sert, finir ;
- **la croix n'apparaît que pour un parcours déjà joué** ; le « Plus tard » du premier écran de
  « Découvrir Relvo » et de « Ce qui change » disparaît ;
- **un parcours rejoué repart de son premier écran**, « Installer Relvo » compris dans
  l'application installée.

Trois choix faits en l'écrivant, que le dirigeant n'a pas dictés et peut reprendre. **Le sens du
glissé** : le doigt vers la gauche tire l'écran suivant — le geste d'un carrousel ; le message
disait l'inverse, lu comme un lapsus. **« Plus tard » reste là où le parcours demande de sortir
de Relvo** (Google, le code de WhatsApp, l'installation), tant que la croix n'est pas là : on
ne peut pas obliger quelqu'un à relier une boîte qu'il n'a pas sous la main. **Une ligne
rappelle le geste** en bas de l'écran, « Glissez pour continuer » : sans elle, rien ne dit
comment avancer à qui n'a pas le réflexe.

### La feuille « Filtrer » des sujets ne montre que ce qui sert

**`tranché`** par le dirigeant · Le 2026-12-23, à l'essai en production (« Le filtrage des
sujets est beaucoup trop chargé »). Trois retraits et un ajout, sur lesquels les planches
`W-Filtres` et `W-Filtres-Toutes` ne font plus foi : **aucun contact n'est proposé d'avance** —
il se cherche, et seul celui qui est posé se montre, pour se retirer ; **hors d'une activité,
la feuille ne parle pas de dossier** — plus de titre, plus de phrase qui explique pourquoi ;
**un dossier y porte son icône**, à la couleur de son activité, devant son nom
(`feed/filtres-de-sujets.tsx`, tenu par `filtres-de-sujets-rendu.test.ts`).

### Paramètres : une boutique pour les activités, un robot pour l'assistant

**`tranché`** par le dirigeant · Le 2026-12-23. Les deux icônes de la page Paramètres changent —
un drapeau et des curseurs sur la planche `M-Menu`, qui ne fait plus foi sur elles : une
boutique, parce qu'une activité est une entreprise, et un robot. Elles restent dessinées au
trait de la page (`parametres/icones.tsx`).

### Une liste vide de l'accueil se voit, d'un grand pictogramme gris

**`tranché`** par le dirigeant · Le 2026-12-23, devant l'accueil en production un jour sans
tâche (« la phrase "Rien de prévu aujourd'hui" est peu pertinente, et l'occupation de l'espace
vraiment mauvaise ; il faudrait une image ou une icône légère, gris clair, qui occupe l'espace
pour signifier que la zone est vide »). La refonte posait là une carte en verre d'une ligne, ses
deux phrases à gauche, et disait « jamais une illustration » : sur ce point, les planches
`V-Jour-Vide`, `V-AFaire-Vide` et `V-Retard-Vide` ne font plus foi. **Sur l'accueil, une liste
vide n'a plus de carte** : le pictogramme de sa case — le calendrier, la liste cochée, l'horloge
—, grand et gris clair, tient la place des lignes (`ListeVide`, forme `ample`). **Une journée
vide ne le dit plus en toutes lettres** : la phrase reste au lecteur d'écran, et dessous ne se
lit que le renvoi vers « À faire », quand des tâches y attendent. « À faire » et « En retard »
prennent la même forme et gardent leurs phrases, en gris — un choix de cohérence, que le
dirigeant n'a pas demandé : à défaire s'il les préfère muettes aussi. Les autres pages gardent
la carte et son disque.

### L'icône d'un dossier se lit de son titre

**`tranché`** par le dirigeant · Le 2026-12-23, au premier essai en production, son compte
passé aux activités (« les logos des dossiers sont tous identiques : ils doivent être choisis
en fonction du titre du dossier »). Au passage, un dossier naissait sans icône sauf si la carte
lui en donnait une, et un dossier d'avant n'en avait que par le nom de code des six dossiers de
démonstration : sur un compte réel, tous portaient le dossier nu. **Un dossier auquel on n'a pas
choisi d'icône reçoit celle que son titre appelle** — la règle est pure, dans le domaine
(`iconeDuNom`) : le premier mot reconnu décide, sans casse ni accent. Elle est posée à la
naissance du dossier, d'où qu'il naisse, suit un renommage tant que personne n'y a touché, et
la feuille « Nouveau dossier » la montre pendant qu'on écrit. Le jeu d'icônes passe de douze à
quarante-deux, rangé par famille, sept par rangée : une première version à vingt-quatre a été
refusée par le dirigeant le même jour (« j'attends plus de diversité et de sens ») — **une icône
dit la chose, pas son symbole** : l'administratif est des papiers, pas une balance ; la technique
une roue dentée ; la balance reste au droit. Le dossier « Administratif » que propose chaque
métier suit. Une icône
choisie par le dirigeant reste, une icône retirée aussi ; un titre qui ne dit rien laisse le
dossier nu. **Écarté** : lire l'icône du titre à l'affichage — une quinzaine d'endroits dessinent
un dossier, et l'un d'eux aurait fini par l'oublier ; la clé stockée est la même partout. Les
dossiers nés avant la règle se réparent par un script, une fois (`dossiers:icones`).

### Une boîte e-mail se nomme par son adresse entière

**`tranché`** par le dirigeant · Le 2026-12-23, au premier essai en production, devant le
parcours « Ce qui change » (« il faut écrire les adresses mail en entier, et ce dans tous les
menus »). Les planches de la refonte nommaient une boîte par le début de son adresse —
« contact@ », « rh@ » — et l'application les suivait partout : la ligne d'un sujet, d'une
conversation, d'une tâche, la fiche d'une activité, les parcours, les phrases de Relvo. Sur un
compte réel, le début ne dit pas de quelle boîte on parle. **Une boîte e-mail se dit par son
adresse, en entier, partout** ; la règle reste écrite une fois (`nomDeBoite`, dans le domaine).
Une adresse trop longue pour sa ligne ou son bouton se coupe d'une ellipse ; dans un titre de
parcours et en tête de la feuille d'une boîte, elle passe à la ligne. Sur ce point, les planches
ne font plus foi. **Reste tel quel** : le dessin à main levée de « Découvrir Relvo », dont les
deux enveloppes portent « contact@ » et « commandes@ » — un tracé, où une adresse entière ne
tient pas ; à redessiner si le dirigeant le demande. Une annonce de fin de lecture déjà posée
garde la phrase qu'elle portait.

### Une boîte que l'agrégateur lit encore se relie à nouveau par le parcours

**`tranché`** par le dirigeant · Le 2026-12-22, sur un dessin de sept écrans (« construis M45.10
sur cette base »). Les boîtes e-mail reliées avant que Relvo ne lise le courrier lui-même
passent encore par l'agrégateur ; l'autorisation ne se transfère pas, il faut que chacun relie
la sienne à nouveau, avec Google. Ce qui est tranché :

- **Le geste n'existe que pour les boîtes que le dirigeant propose** (`boites:migrer`) — pas
  pour toute boîte d'avant : chaque compte passe quand on le lui demande.
- **Relvo le demande, et lui seul** : sa question, la pastille rouge sur son bouton dans le
  dock, la notification poussée. Aucun courriel ne part.
- **La question ne s'écarte pas** (« retire "Ne plus me le demander" de cette question ») :
  elle se remet à plus tard et reste ouverte tant que la boîte n'est pas reliée.
- **Deux portes, un seul chemin** : la réponse à la question et la feuille de la boîte ouvrent
  le parcours « Relier une boîte e-mail », raccourci — ce qui va se passer, les captures de
  Google, « c'est fait ». Plus rien ne part droit chez Google.
- **La boîte le dit en violet, pas en ambre** : elle est lue, ce n'est pas une alerte.
- **Rien n'est relu, rien ne se perd, elle sert les mêmes activités** : le parcours ne demande
  pas ce qu'elle sert et ne montre aucune lecture.
- **Une autre adresse choisie chez Google** a son écran, et la boîte continue d'être lue comme
  avant.

Épique : M45 (M45.10) — ses écarts de construction y sont. M24 (M24.9) pour ce qui bascule.

### Une question de Relvo n'a plus de cases à cocher

**`tranché`** par le dirigeant · Le 2026-12-22 (« retire QuestionACocher »). Les cases à
cocher d'une question de Relvo servaient à proposer les dossiers types d'un métier ; le
parcours « Créer une activité » a repris ce rôle (M46.4), et plus rien ne les affichait. Elles
sont retirées, avec le mot de leur bouton : une question de Relvo n'a qu'une forme, des
réponses complètes en lignes. Les dossiers que le courrier propose se demandent déjà un par
un. La planche `R-Echange` ne fait plus foi sur ce point.

Épiques : M43 (M43.2), M46 (M46.4).

### La première activité d'un compte adopte ses sujets et ses tâches

**`tranché`** par le dirigeant · Le 2026-12-22, à la suite de la porte fermée du dessous (« la
première activité adopte ses sujets et ses tâches »). Un compte né avec les activités peut
relier une boîte avant d'en créer une — la carte de la première ouverture y mène : ses sujets
et ses tâches naissent alors sans activité, et la première qu'il créait ne les prenait pas.

- **La première activité prend tout ce qui n'en a pas** : les sujets, leurs tâches, les tâches
  sans sujet — par le parcours comme par Relvo dans un échange. Les suivantes n'adoptent rien.
- **Les boîtes ne sont pas adoptées** : une boîte qui ne sert aucune activité se montre déjà
  sur chaque fiche, qui dit de la brancher ; ce qu'elle sert reste un choix du dirigeant.
- Un compte qui attend son passage n'est pas concerné : il ne crée pas d'activité.

Épique : M36 (M36.3, M36.4).

### Un compte qui attend son passage ne crée pas d'activité

**`tranché`** par le dirigeant · Le 2026-12-22, au compte rendu de la répétition du déploiement
(« ferme cette porte dans le code »). Entre la poussée de la refonte et le passage de son
compte, un dirigeant était invité à « Créer une activité » — chez Relvo, sur la page Activités,
par la pastille de Paramètres. S'il le faisait, rien ne cassait à l'écran, mais son passage
était ensuite refusé : sa carte ne se jouait plus.

- **Le compte porte une marque tant qu'il attend.** Elle se pose à la migration, sur un compte
  d'avant qui porte des sujets, des tâches ou des dossiers à lui ; le passage la lève. Une
  marque, et pas une règle calculée : un compte né après la poussée, qui relie une boîte avant
  de créer sa première activité, a lui aussi des sujets sans activité — rien d'autre ne les
  distingue.
- **Le domaine refuse**, et dit pourquoi ; le parcours « Créer une activité » ne se propose
  pas, ni à la suite d'un autre, ni par Relvo dans un échange, et son adresse mène à la page
  Activités.
- **La page Activités dit « Vos activités arrivent »** — Relvo range ses sujets dans ses
  activités, d'ici là rien ne change — sans geste.
- **Tous les comptes d'avant la reçoivent, sans exception** — précisé par le dirigeant le même
  jour (« tous les comptes doivent passer par cette phase de déménagement, sans aucune
  exception, dossier Général ou pas ») : un compte vide attend et passe comme les autres. La
  première version épargnait les comptes vides ; elle n'a pas été poussée.
- **Le relevé des comptes à passer lit la marque** : il retenait tout compte qui a un dossier
  « Général », donc aussi chaque compte né après — qui n'a rien à déménager, et qui y serait
  resté à vie.

Épique : M37 (M37.5, M37.6 ; la colonne part avec M37.10).

### La carte d'un compte se construit par jugement, pas par la règle

**`tranché`** par le dirigeant · Le 2026-12-22, devant la première carte — celle de son propre
compte —, qu'il a refusée. Elle reprenait ses trois dossiers principaux tels quels et faisait
de « Business » une activité : aucune entreprise ne s'appelle ainsi, alors que l'adresse de la
boîte reliée donnait son nom tout de suite.

- **Une activité est une entreprise** (ou un projet à part entière). Elle se nomme d'après ce
  que le compte reçoit — l'adresse de ses boîtes, ceux qui lui écrivent —, pas d'après un
  dossier de l'ancien arbre.
- **La carte propose aussi les dossiers de chaque activité**, et dit où va chaque sujet.
- **C'est l'IA qui la construit, en session, avec bon sens** — pas un algorithme. La règle du
  passage reste ce qui applique ; son relevé n'est plus donné que pour mémoire.
- **La leçon vaut pour tous les comptes.**

Le même jour, deux précisions du dirigeant :

- **Le déménagement a ses outils.** Les ajustements d'un compte créent des dossiers et placent
  chaque sujet ; le passage les applique.
- **Les doutes se tranchent en autonomie.** Il ne pourra pas décider de la place d'un sujet
  dans le compte d'un autre : il s'en remet à l'analyse. Un doute suit donc un ordre de preuves
  écrit, et se dit dans le compte rendu de la carte — il ne se pose pas en question.

### La préproduction attend, la refonte part en production

**`tranché`** par le dirigeant · Le 2026-12-21, le jour même de l'enregistrement de M50. Les
testeurs réclament la refonte et ils sont peu nombreux : **elle part directement en
production**, et ce qui casse se corrige à la volée. **La préproduction reste nécessaire et
attend** que le nombre d'utilisateurs l'impose — au plus tard avant un fournisseur de paiement.
Le chemin reprend donc par **l'analyse des comptes réels**, qui prépare leur passage aux
activités.

Ce qu'une correction à la volée ne rattrape pas, et qui se traite avant de pousser : les
données. Une migration et le passage d'un compte ne se défont pas par un commit.

Ce qui s'est dit sur la forme de la préproduction — elle serait l'univers de travail du
dirigeant, à `app.test.relvo.net`, sans jeu de démonstration — est gardé en pied de l'épique.

### Une préproduction, un seul compte par fournisseur

**`tranché`** par le dirigeant · Le 2026-12-21, la refonte une fois construite sur sa branche.
Elle ne part pas en production sans avoir été essayée ailleurs qu'en local, et un fournisseur
de paiement ne se branchera pas sans un environnement d'essai. Trois décisions :

- **Relvo a une préproduction** : un second environnement, à son adresse, par où passe tout ce
  qui part en production.
- **Deux environnements seulement là où cela ne coûte ni compte ni réglage en double** : le
  serveur — l'offre payante est déjà en place —, le DNS, la base, et un jour le fournisseur de
  paiement. **Chez Google et chez l'agrégateur, un seul compte** : pas de second projet à payer
  ni à régler. La préproduction s'y ajoute comme une adresse de plus, et c'est l'application
  qui tient les deux environnements séparés.
- **L'analyse des comptes réels attend** : l'étape est cruciale, elle se fera après la mise en
  place de la préproduction.

Restent à trancher, sans bloquer la mise en place : le stockage de la préproduction, et la
copie des données réelles. Épique : M50.

### Le socle de la refonte se ferme : les choix de construction sont validés, la bande sombre reste

**`tranché`** par le dirigeant · Le 2026-12-21, au compte rendu de M35.3, M35.5 et M35.9 (« Tes
choix me vont, on garde la bande sombre »). Leurs écarts de construction valent décision :

- **L'invariant n° 2 est périmé, le n° 45 le remplace** : Moi, Relvo, Externe restent trois
  voix, que la matière sépare — le violet plein, le verre, le bloc violet clair de Relvo —,
  plus une couleur par acteur.
- **La bande sombre derrière la barre d'état d'un iPhone reste** : installée, l'application
  occupe tout l'écran et le téléphone y écrit l'heure en blanc ; la bande la tient lisible sur
  le fond clair. On n'y revient pas avant la mise en production.
- **Ce qui lit encore l'ancien rendu reste tel quel** : le backoffice, et dans l'application
  les dialogues où l'on choisit un sujet depuis une conversation et l'aperçu d'une pièce.
- **Le fichier compagnon de `DESIGN.md` ne se régénère pas à la main** : c'est une sortie de
  l'outil de design.

Épique : M35.

### Le retrait de l'ancien arbre, le menu d'un dossier, « Modifier l'activité » : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-21, au compte rendu de M45.11, M45.12 et M37.8
(« Tes choix me vont »). Leurs écarts de construction valent décision, dont ceux qui changent
un comportement :

- **Le menu d'un dossier a trois lignes** : « Modifier le dossier » tient son nom et son icône.
  Dans l'arbre, où une ligne maintenue se glisse, il s'ouvre quand on la lâche sans avoir
  bougé ; la souris a son clic droit.
- **Supprimer un dossier se confirme toujours et ne s'annule pas** ; ses sujets restent dans
  l'activité, sans dossier.
- **« Modifier l'activité »** : la palette tient sur une ligne, les métiers n'ont pas de
  recherche, deux activités peuvent porter la même couleur, et changer de métier ne touche pas
  aux dossiers.
- **Les connaissances déposées n'ont plus d'écran ni de dépôt** ; les documents restent en base.
- **Un compte pas encore passé aux activités** lit où un sujet est rangé sans pouvoir le
  changer ; ses chemins s'affichent encore, et Relvo range et répond encore dans son arbre,
  jusqu'au second temps du retrait.

Épiques : M37 (M37.8), M45 (M45.11, M45.12).

### Le Bilan : efficacité, performance, élan, pression

**`tranché`** par le dirigeant, dans sa structure · Le 2026-12-16, les noms le 2026-12-17 (« on
affinera avec le temps »). Pas de liste de sujets. Deux indicateurs — **Efficacité** et
**Performance**, à la place de « Position » et « Vitesse » —, l'élan sur six semaines, la
pression et la réponse pour les tâches puis pour les sujets dans un panneau à faire glisser, et
ce que Relvo a fait. **Les règles de calcul restent à trancher** ; d'ici là, aucun chiffre ne
s'affiche. Épique : M47, qui reprend M26.

### Le Bilan : ce que chaque chiffre mesure

**`tranché`** par le dirigeant · Le 2026-12-19, à l'ouverture de M47. Les hypothèses du
concepteur n'étaient pas validées ; sept réponses les fixent.

- **L'efficacité compte les tâches sans date** dans « à faire jusqu'à maintenant », avec celles
  en retard et celles du jour — l'hypothèse du concepteur, contre ma recommandation de les
  écarter. Les faites sont celles de la semaine ; une tâche datée plus tard ne compte pas.
- **La performance** compare les sept derniers jours aux six semaines qui les précèdent.
- **L'étoile d'une semaine** : rien en retard le dimanche soir, et au moins une tâche faite.
- **Les verdicts** se tirent du solde rapporté aux arrivées, avec les seuils qui redonnent les
  planches : dix et quarante pour cent pour les tâches, trente et soixante-dix pour les sujets.
- **« Ne demandait rien de vous »** : un message lu dont Relvo n'a tiré aucune tâche.
- **Un relevé quotidien** tient les chiffres longs : des nombres seuls, par compte et par jour,
  que le nettoyage n'efface pas.
- **Le compte neuf** (M47.9) : l'écran s'ouvre toujours, et une carte sans matière dit ce qui
  lui manque, sans chiffre.

Les définitions sont dans `04-design-domaine.md` §15. Épique : M47 (M47.1, M47.9).

### Entrer dans Relvo : les mots des planches, et « E-mail vérifié »

**`tranché`** par le dirigeant · Le 2026-12-20, à l'ouverture de l'épique M48. L'épique disait
« les libellés et les messages d'erreur du code ne changent pas » ; les planches `E-*` en
portent d'autres, relevés un à un avant de construire. Deux réponses :

- **Les mots sont ceux des planches.** « E-mail » partout, des phrases courtes, et Relvo y
  parle à la première personne (« Je lis vos messages et je vous dis ce que vous avez à
  faire. »). **Les règles ne changent pas** : huit caractères au moins, l'accès s'ouvre quand un
  administrateur valide la demande, et le message d'un mot de passe oublié ne dit jamais si
  l'adresse a un compte.
- **« E-mail vérifié » se dessine sur le modèle de « C'est changé. »** (`E-Change`) : un écran
  centré, une icône, « Votre e-mail est vérifié. », « Votre adresse est confirmée. », le bouton
  « Continuer ». Un lien expiré ou déjà utilisé montre « Ce lien ne marche plus. »
  (`E-Invalide`), avec « Retour à la connexion ».

Épique : M48.

### Entrer dans Relvo : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-21, au compte rendu de l'épique M48 (« Tes choix me
vont »). Les écarts de construction de M48 valent décision, dont ceux qui changent un
comportement :

- **Le bouton Google suit les règles de marque de Google**, pas la planche : fond blanc, filet,
  le « G » en couleurs, une graisse moyenne. Sa police reste celle de l'application — à
  confirmer lors de la vérification de l'application par Google.
- **Le mot de passe se retape après un refus** : il ne revient jamais du serveur. Le reste de
  la saisie est gardé.
- **L'adresse de la demande suit dans un témoin**, jamais dans l'adresse de la page ; sans lui,
  « Votre demande est notée. » tient sans l'adresse.
- **Google se retire** après un refus d'inscription, et de la connexion quand l'accès attend ;
  après un refus de connexion, il passe sous le formulaire.
- **Un lien de vérification expiré ne propose rien à refaire.**
- **Les e-mails envoyés ne sont pas redessinés** : ils gardent leur gabarit et leurs mots.

Épique : M48.

### Le Bilan : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-20, au compte rendu de l'épique M47 (« Tes choix me
vont »). Les écarts de construction de M47 valent décision, dont ceux qui changent un
comportement :

- **La pression se montre dès qu'elle a de la matière**, même sans messagerie reliée : des
  tâches posées à la main arrivent et se résolvent aussi.
- **« Sans boîte reliée » se lit « sans messagerie reliée »** pour la progression de la semaine
  sur l'accueil : WhatsApp seul suffit à la montrer.
- **La zone de Relvo dit aussi ce qui lui manque** tant qu'il n'a rien lu, sans segment ni zéro.
- **Les phrases d'une carte sans matière**, et « Cette semaine : rien de fait encore » dans
  Paramètres, restent telles qu'écrites.
- **L'invariant n° 43 nomme la progression de la semaine** : l'accueil la porte sous ses cases.
- **Le relevé quotidien est tenu par la base** pour les tâches et les sujets ; la reprise de
  l'existant est une estimation pour ce que Relvo a lu avant la livraison.
- **La jauge de la performance s'arrête à ±55 %** ; le chiffre dit l'écart entier.
- **La flèche du Bilan ramène d'où l'on vient**, Paramètres ou l'accueil.

Épique : M47.

### Entrer dans Relvo, dans le nouveau rendu

**`tranché`** · Le 2026-12-16, proposé par le concepteur et validé en bloc par le dirigeant.
Connexion, inscription, attente, mot de passe oublié : les mêmes flux, les mêmes libellés, le
nouveau rendu. Épique : M48.

### Le canevas ne garde que les écrans retenus

**`tranché`** par le dirigeant · Le 2026-12-17. Les propositions écartées en cours de session
(les autres formes de ligne, les autres réglages du logo) ne sont pas au dépôt : `maquettes/`
ne porte que ce qui est retenu.

### L'entrée du backoffice, « réponse préparée », les icônes : trois réponses

**`tranché`** par le dirigeant · Le 2026-12-17, au compte rendu de l'épique M35.

- **L'entrée du backoffice est dans Paramètres, à la fin, comme elle l'était dans le menu**
  (M44.2). Le backoffice lui-même n'est pas mis à la direction artistique de la refonte : ce
  sera un travail à part.
- **« Réponse préparée »**, pas « brouillon » : les spécifications ont raison contre la planche
  `P-Brouillon` (M35.7). Dans le code et dans `02` à `05`, l'objet garde son nom.
- **Les icônes suivent la maquette, écran par écran** : pas de passage général au trait. Un
  pictogramme change quand la planche de son écran le montre autrement.

### Répondre par e-mail : l'objet se choisit dans la feuille de « De … · À … »

**`tranché`** par le dirigeant · Le 2026-12-18, à l'ouverture de M42. Les planches `P-Fil` et
`P-Brouillon` ne montrent que « De contact@ · À Atelier Lumen » : le choix de l'objet d'un
e-mail à une personne (M32.11) n'y est pas. **Il vit dans la feuille qu'ouvre cette ligne** :
on répond d'office dans le dernier objet reçu — ou celui de la tâche —, et la feuille dit la
boîte qui écrit, à qui, et l'objet : un objet en cours, ou « Nouvel objet ». On peut donc
toujours écrire un nouvel e-mail à quelqu'un depuis sa conversation. Épique : M42.5.

### Les instructions qui valent partout : hors de tout dossier, et celles de « Général » restent

**`tranché`** par le dirigeant · Le 2026-12-18, à l'ouverture de M43.7 (le point était resté
ouvert depuis ses réponses sur le passage aux activités). **Une instruction qui vaut partout
n'a ni dossier ni activité** : c'est ce qui la fait valoir partout, et elle s'écrit sur la page
de Relvo, avant comme après le passage d'un compte. **Au passage, celles de « Général »
restent** : le dossier disparaît, elles lui survivent, hors de tout dossier. Cela **revient sur**
« Le dossier Général disparaît. Les instructions avec. » : ce qu'on avait déposé dans
« Général » part toujours avec lui, ses instructions non. Écarté : garder un dossier « Général »
caché pour les porter ; les rattacher à la première activité ; repartir d'une page vide après le
passage. Conséquences : la base accepte une instruction sans domicile, et elle seule ;
l'invariant n° 42 le dit ; le relevé d'une simulation compte ces instructions sous « Ce qui vaut
partout », plus sous « Ce qui ne passe pas ». Épique : M43 (M43.7) ; touche M37.

### L'historique des échanges : gardé tant que le compte existe, sans effacement à la main

**`tranché`** par le dirigeant · Le 2026-12-18, à l'ouverture de M43.3 (la question était
laissée par l'épique). **Un échange avec Relvo reste tant que le compte existe** : c'est « l'historique
garde tout échange » pris au mot ; supprimer le compte l'efface. Un message ou un sujet qu'il
montrait et que le nettoyage a effacé depuis s'y lit comme « effacé », sans son contenu.
**Rien ne s'efface à la main** : « Effacer mon historique » disparaît avec le stockage sur
l'appareil, comme sur la planche `R-Historique`. Écarté : une conservation d'un an ou de trente
jours ; l'effacement d'un échange à la fois ou de tout l'historique. Épique : M43 (M43.3).

### Les dossiers types par métier

**`tranché`** par le dirigeant · Le 2026-12-19, à l'ouverture de M46. Le parcours « Créer une
activité » propose, pour les douze métiers de `B-Activite-3`, quatre dossiers chacun,
« Administratif » partout :

| Métier | Dossiers proposés |
|---|---|
| Restauration | Clients · Fournisseurs · Équipe · Administratif |
| Bâtiment | Chantiers · Fournisseurs · Équipe · Administratif |
| Commerce | Clients · Fournisseurs · Équipe · Administratif |
| Coaching | Clients · Séances · Prospects · Administratif |
| Sport | Adhérents · Cours · Événements · Administratif |
| Bien-être | Clients · Rendez-vous · Fournisseurs · Administratif |
| Développement web | Clients · Projets · Prospects · Administratif |
| Conseil | Clients · Missions · Prospects · Administratif |
| Développement commercial | Prospects · Clients · Partenaires · Administratif |
| Immobilier | Biens · Acquéreurs · Vendeurs · Administratif |
| Artisanat | Clients · Commandes · Fournisseurs · Administratif |
| Événementiel | Événements · Clients · Prestataires · Administratif |

« Un autre métier » et « Ce n'est pas un métier » n'en proposent aucun. Tout se retire,
s'ajoute et change d'icône dans le parcours. Écarté : les quatre mêmes dossiers pour tous les
métiers. Épiques : M36 (M36.12), M46 (M46.4).

### WhatsApp se relie par un code, sur la page de l'agrégateur

**`tranché`** par le dirigeant · Le 2026-12-19, à l'ouverture de M46. La documentation de
l'agrégateur confirme le code d'association par numéro, mais pas le champ qui le porte dans sa
réponse, et rien ne s'essaie sans un vrai numéro. Le parcours « Relier WhatsApp » explique,
puis ouvre **la page hébergée par l'agrégateur, réglée sur le code seul** — le chemin déjà en
production, sans le QR code ; au retour, « WhatsApp est relié ». Le numéro et le code ne
s'affichent donc pas dans Relvo, et les trois captures de WhatsApp ne sont plus à faire.
Écarté : le numéro et le code dans Relvo, comme sur `B-WhatsApp-1` et `B-WhatsApp-2`, tant
qu'un essai réel n'est pas possible ; garder le QR code. Épique : M46 (M46.7, M46.12).

### La fin d'une lecture s'annonce

**`tranché`** par le dirigeant · Le 2026-12-19, en construisant M46.6. L'étude dessine la fin
d'une lecture comme une annonce (`B-Email-Fin`, `B-Email-Vide`) ; le dépôt posait une question
— « Est-ce que ça ressemble à votre activité ? », quatre réponses —, qui portait le badge et la
notification. **L'annonce remplace la question** : l'écran de la planche, tel quel ; le badge
et la notification restent, portés par l'annonce, et l'ouvrir la clôt. « Il en manque » et
« Il y en a trop » disparaissent ; « Lire deux semaines de plus » ne reste que sur la lecture
qui n'a rien trouvé à faire. **Une lecture sans rien à faire ne notifie pas** : son écran
existe, chez Relvo, sur la ligne de la lecture, mais rien ne sonne. Écarté : l'annonce suivie
de la question ; « deux semaines de plus » aussi quand il y a des tâches ; une notification
pour dire qu'il n'y a rien. Épique : M46 (M46.6).

### « Ce qui change » annonce ce qui est livré

**`tranché`** par le dirigeant · Le 2026-12-19, à l'ouverture de M46. Les deux phrases du
dernier écran du parcours restent, rattachées à ce qui est livré et testé : « Je comprends
mieux vos messages. » dit la lecture en cinq questions et celle des groupes (M31, M34) ; « Je
cherche mieux : un message, un contact, un sujet. » dit la recherche de chaque liste — Sujets,
Conversations, Contacts (M39.5, M41.3, M44.5) — et les messages que Relvo retrouve dans
l'échange (M43.5). Rien de plus n'est à construire pour elles. Épiques : M49 (M49.4, M49.5),
M46 (M46.9).

### Activités, l'espace de construction : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-19, au compte rendu de l'épique M45 (« Tes choix me
vont »). Les écarts de construction de M45 valent décision, dont ceux qui changent un
comportement :

- **Une boîte dit « dernier message … »**, pas « lue ce matin » : le dépôt ne garde pas la date
  de lecture d'une boîte.
- **Une boîte qui ne sert aucune activité se montre sur chaque fiche**, en ambre ; elle peut
  être enregistrée ainsi.
- **Une boîte ou WhatsApp reliés depuis une fiche servent cette activité** ; l'interrupteur de
  WhatsApp agit tout de suite, sans « Enregistrer ».
- **Une boîte de l'agrégateur dit « Reconnecter »**, sans nommer Google.
- **Sans WhatsApp relié, une ligne « Relier WhatsApp »** tient sa place sur la fiche.
- **Le dock reste** sous la fiche d'une activité, qui n'a pas de bande collée au défilement.
- **Les icônes de dossier restent pleines.**
- **Sur la fiche, une ligne de dossier maintenue ouvre « Changer d'activité »** ; la poignée et
  le glisser n'apparaissent qu'avec plusieurs activités ; « Ses N sujets le suivent » compte
  tous les sujets du dossier.
- **Le menu d'une activité propose « Renommer » et « Supprimer l'activité »** ; la dernière
  activité d'un compte ne se supprime pas, et la suppression ne s'annule pas.
- **La bande d'une activité porte « À reconnecter »** dans l'arborescence.
- **Les listes vides « Relier une boîte »** mènent à la page Activités.
- **« Voir », dans l'échange**, ouvre les instructions de l'activité.

Reste ouverte, sans réponse à ce jour : la migration d'une boîte vers le relais Google
(M45.10 — il ne reste que la question que Relvo pose dans l'échange). Modifier une activité et
modifier un dossier sont tranchés le 2026-12-21 (« Le retrait de l'ancien arbre se fait en deux
temps »). M45.9 attend M46.4. Épique : M45.

### Les parcours : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-19, au compte rendu de l'épique M46 (« Tes choix me
vont, garde la phrase »). Les écarts de construction de M46 valent décision, dont ceux qui
changent un comportement :

- **« Ce qui change » s'ouvre au passage du compte aux activités**, pas à une date, une fois,
  et avant tout autre parcours ; un compte né avec les activités ne le voit pas.
- **« Rien n'a été perdu. »** reste telle quelle sur son premier écran, bien que le passage
  relève ce qui ne passe pas.
- **Les lignes des activités ne se touchent pas** sur l'écran « Voici vos activités » ;
  plusieurs boîtes partagées se vérifient à la suite.
- **La carte « Reliez votre première boîte »** ne se montre que si rien n'est relié et qu'il
  n'y a aucune tâche.
- **WhatsApp se relie par un code, en trois écrans** ; relié hors d'une activité, il les sert
  toutes.
- **Les notifications ne se demandent qu'à la fin d'« Installer Relvo »** ; l'invitation de
  l'échange est retirée.
- **Un parcours est fait quand le compte a déjà ce qu'il sert à faire.**
- **La feuille « Relier une boîte e-mail » et les dernières questions du script de prise en
  main sont retirées.**

Reste ouvert : M46.12, les captures à refaire. Épique : M46.

### Paramètres, Assistant, Contacts : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-19, au compte rendu de l'épique M44 (« Tes choix me
vont »). Les écarts de construction de M44 valent décision, dont ceux qui changent un
comportement :

- **« À compléter » reste affiché**, sur la ligne de l'annuaire et sur la fiche, tant qu'une
  fiche créée par Relvo n'est pas vérifiée — les planches ne le montrent pas, l'invariant
  n° 12 le demande.
- **Un nouveau contact prend d'office la première activité du compte** ; on la change d'un
  toucher. Ce choix est alors celui du dirigeant, Relvo n'y revient plus.
- **Depuis une conversation, « Nouveau contact » ne propose pas d'activité** : Relvo pose
  celle de la boîte où le contact écrit.
- **Un contact peut servir plusieurs activités**, bien que les planches écrivent « Activité »
  au singulier.
- **Lâcher le rôle posé l'enregistre « autre »**, que Relvo ne récrit pas.
- **L'alerte de Paramètres se lit de l'état enregistré** de la boîte, sans interroger le
  fournisseur à chaque ouverture.
- **Sur la fiche, une adresse écrit et un numéro appelle**, et il y a une ligne par
  conversation quand le contact en a plusieurs.
- **L'activité d'un groupe est celle des sujets qu'il nourrit.**
- **L'adresse de l'Assistant est `/assistant`** ; l'écran du mot de passe est construit avec
  le Profil ; `/recherche` mène à la page Sujets.

Restent ouverts dans l'épique, parce qu'ils attendent leurs pages : le retrait de Canaux (M45)
et les lignes Activités, Bilan, Parcours de Paramètres (M45, M47, M46).
Épique : M44.

### La fiche d'un contact mène à sa conversation et à ses sujets en cours

**`tranché`** par le dirigeant · Le 2026-12-19, à l'ouverture de M44 (la cinquième des sept
décisions que l'étude attendait). La fiche d'un contact était « purement informative » — ses
coordonnées et le mot de Relvo, ni conversation ni sujet (la règle est écrite en tête de
`contacts/[id]/page.tsx`). **Elle suit la planche `M-Contact`** : une ligne ouvre sa
conversation, et ses sujets en cours s'y listent, chacun ouvrant sa fiche. Elle ne montre
aucun message et l'on n'y répond pas : l'écran de conversation reste la seule surface
d'affichage et de réponse (invariant n° 11), et l'actualité reste sur la conversation, jamais
sur la fiche. Écarté : la conversation sans les sujets ; rien de plus qu'aujourd'hui.
Épique : M44 (M44.7).

### L'échange avec Relvo : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-19, au compte rendu de l'épique M43 (« Tes choix me
vont »). Les écarts de construction de M43 valent décision, dont ceux qui changent un
comportement :

- **L'intitulé d'un échange, ce sont les premiers mots du dirigeant** : le titre demandé au
  modèle est retiré.
- **Ce qu'un appareil gardait de ses anciens échanges est effacé** à sa première ouverture :
  l'historique repart du serveur.
- **« Annuler » disparaît** quand sa fenêtre est passée, au lieu de se griser.
- **Une instruction est une phrase** : la feuille n'a qu'un champ, son nom est fait de ses
  premiers mots ; on la désactive et on la supprime dans la feuille, pas sur la ligne.
- **Une instruction neuve s'écrit toujours hors de tout dossier**, même sur un compte qui a
  encore « Général ».
- **Une réponse libre à une question de Relvo** devient une instruction de l'activité du
  sujet, sinon une instruction qui vaut partout.
- **Relvo écrit une instruction « partout » quand le dirigeant le dit** ; sinon, à plusieurs
  activités, il demande laquelle.
- **L'écran d'écoute** ne montre la durée que dans les dix dernières secondes, et reste le
  temps de la transcription.

### La page d'une conversation : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-18, au compte rendu de l'épique M42 (« Tes choix me
vont »). Les écarts de construction de M42 valent décision, dont ceux qui changent un
comportement :

- **L'en-tête** : le nom est celui de la conversation, le mot de Relvo le résumé de son
  actualité ; le disque et le nom ne se touchent pas, c'est le menu qui mène au contact. Après
  « Ignorer la conversation », on reste sur la page.
- **L'onglet Tâches compte toutes les tâches**, faites comprises.
- **La tâche dans le fil** : changer une décision après la préparation rallume « Rédiger la
  réponse », qui en refait une ; faite, la tâche garde ses décisions, sans bouton.
- **La zone de réponse** : pas de trombone tant qu'on ne peut pas joindre un fichier (M20.2) ;
  les sources de la réponse préparée, « en préparer une autre » et « effacer » restent ; les
  champs sont à 16 px ; la ligne « De … · À … » dit l'objet quand il n'est pas celui qu'on
  attend.
- **L'onglet Sujets** : un sujet qui ne tient aucun message de la conversation ne se délie
  pas ; « Sans sujet » est une phrase sous la liste ; les feuilles qui suivent « Choisir le
  sujet » gardent leur rendu.
- **La conversation ignorée** dit aussi, dans sa carte, la raison écrite par Relvo et ce
  qu'elle n'importe plus.

### Conversations : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-18, au compte rendu de l'épique M41 (« Tes choix me
vont »). Les écarts de construction de M41 valent décision, dont ceux qui changent un
comportement :

- **« Afficher » se pose comme un filtre** : « À traiter » et « Ignorées » se lisent en
  pastille et se comptent sur le bouton ; l'adresse nue est la liste entière, et un ancien lien
  y mène.
- **Choisir un sujet proposé par la recherche filtre la liste** : il n'ouvre pas sa fiche. La
  recherche ne propose que les sujets en cours qu'une conversation nourrit et les contacts à
  qui l'on parle ; c'est la base qui cherche.
- **Annuler « Ignorer » est une réactivation**, journalisée et comptée au backoffice. **Annuler
  « Réactiver » ignore de nouveau, par vous** : ce que Relvo a relu reste importé ; si la
  relecture est incomplète, rien ne s'annule.
- **Au-delà de trois sujets, la confirmation compte les autres.** « Classer » ne s'annule pas :
  il ouvre l'onglet Sujets.
- **Deux états vides de plus que les planches** — aucune ignorée, aucune conversation — et un
  filtre de trop passe avant « Rien à traiter ».
- **La ligne et les filtres** : l'icône de boîte est le logo du canal ; trois sujets nommés au
  plus, puis « +N » ; le non-lu est un point ; la boîte ne se propose qu'à partir de deux ;
  l'adresse dit `?boite=`.

### La fiche d'un sujet : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-18, au compte rendu de l'épique M40 (« Tes choix me
vont »). Les écarts de construction de M40 valent décision, dont ceux qui changent un
comportement :

- **Relvo ne propose de terminer que s'il ne reste aucune tâche ouverte** sur la fiche ; la
  ligne de la liste garde sa règle.
- **Retirer une conversation d'un sujet est le geste « délier »**, pris depuis la fiche : ce qui
  sort avec une tâche à faire ouvre un sujet, le bandeau le dit et annule. On n'affecte donc
  plus « à un seul endroit ». Un sujet fini ne se défait pas.
- **« Passer dans une autre activité » ne déplace rien** : c'est le dossier choisi ensuite, ou
  « Sans dossier », qui déplace le sujet. Un compte sans activité garde la feuille en arbre.
- **La bande de la fiche défilée ne paraît qu'une fois l'en-tête parti.**
- **Aucun script de reprise pour le texte du sujet** : plus rien ne lit l'ancien champ ; le
  retrait des colonnes est M49.8. La carte se signe « Votre texte » quand l'utilisateur a écrit
  le sien ; un sujet sans texte montre « Décrire ce sujet ».
- **Le menu suit l'état du sujet**, et l'on reste sur la fiche après avoir terminé ou jeté.
- **Les interlocuteurs sont un texte** : ils n'ouvrent plus la fiche du contact.

### Sujets, l'espace de travail : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-18, au compte rendu de l'épique M39 (« Tes choix me
vont »). Les écarts de construction de M39 valent décision ; deux étaient à trancher :

- **Le bandeau de la corbeille** : « Annuler » quand le sujet ne porte aucune conversation
  active ; la proposition d'**ignorer aussi la conversation** quand il en porte une. La
  planche `S-Geste-Jete` ne montre que le premier cas.
- **Les compteurs des cases suivent l'activité seule**, pas les filtres : les planches
  `W-Contact` et `W-Dossier` ont raison contre le « fait quand » de M39.3 dans le backlog de
  l'étude.
- **Le reste** : deux formes d'état vide, telles que dessinées (l'accueil, la page Sujets) ;
  `/sujets/nouveau` survit jusqu'à M45 pour la fiche d'un dossier ; un compte sans activité
  ouvre un sujet sans dossier ; « Annuler » après « Remettre » redate le sujet ; l'activité
  proposée à la création est celle qu'on regarde, à défaut la première ; un seul
  interlocuteur à la création, et la fiche s'ouvre aussitôt.

### La tâche et l'accueil : les choix de construction sont validés

**`tranché`** par le dirigeant · Le 2026-12-18, au compte rendu de l'épique M38 (« Tes choix me
vont »). Les écarts de construction de M38 valent décision :

- **L'accueil ne montre plus** les dernières nouvelles, l'activité sur sept jours, « en attente
  de vous », la lecture du courrier ni l'invitation aux notifications. Leurs calculs restent en
  place sans lecteur — **les retirer ou les reloger reste à dire**.
- **La notification du matin** compte les réponses attendues et les décisions à prendre par
  tâche, d'après l'action de sa ligne ; elle n'annonce pas « À faire » ; elle garde l'urgence.
- **Les invariants** n° 34 et 15 sont périmés, remplacés par les n° 43 et 44 ; le n° 36 est
  corrigé en place.
- **« En retard »** se replie à trente et ne se glisse pas ; **le calendrier** garde le même
  jour quand la semaine glisse, et le mois replié se rouvre par sa poignée ; depuis
  **« À faire »**, la semaine montrée est celle d'aujourd'hui et « Annuler » retire la date.

### Les activités : le rangement, les connaissances, la palette — quatre réponses

**`tranché`** par le dirigeant · Le 2026-12-17, au compte rendu de l'épique M36.

- **La règle de rangement se complète de preuves** (M36.6). Sur une boîte partagée, quand le
  contenu ne suffit pas à dire l'activité d'un message, l'algorithme **tranche** d'après des
  indices : **le contact** qui l'envoie — un contact a une activité privilégiée —, **le
  contenu**, et **l'appartenance des sujets précédents de la conversation**. Il ne laisse
  jamais un message sans activité.
- **Les instructions d'un sous-dossier rejoignent l'activité de ce sous-dossier** (M36.13,
  M37). **Les connaissances aussi, pour le moment** : elles n'ont jamais servi, et ne sont pas
  déployées dans cette mise à jour — **seules les instructions comptent**. M11 reste en
  attente ; la refonte ne lui donne pas d'écran.
- **La palette est celle de la planche `B-Activite-2`**, huit couleurs (M36.12). À la
  migration, un dossier principal dont la couleur n'y est pas prend **la couleur la plus
  proche** (M37). Les dossiers types par métier restent à écrire (M36.12, pour M46.4).
- **Les outils de l'échange en « Activité › Dossier » se construisent après la migration**
  (M36.10, après M37) : leur banc d'essai tourne sur le jeu de démonstration, qui n'a
  d'activités qu'une fois migré.

**Validés avec elles**, les choix faits à la construction là où l'étude se taisait : changer un
sujet d'activité le sort de son dossier ; à la suppression d'une activité, les tâches sans
sujet, les boîtes et les contacts suivent, un dossier du même nom arrive renommé du nom de
l'activité quittée, et le geste ne se défait pas ; une boîte partagée ne donne pas d'activité à
un contact ; les instructions qui valent partout restent, en base, sur « Général ».

**Ce que la réponse sur le rangement ne dit pas, et qui est construit ainsi** : une boîte qui
ne sert aucune activité range parmi **toutes** les activités du compte, par les mêmes preuves ;
et quand aucune preuve ne départage, la première activité de la boîte, dans l'ordre du
dirigeant. Ce qui guide le choix d'un **dossier** dans l'activité est son nom : la description
d'un dossier n'est pas reprise.

### Chaque compte est analysé avant d'être passé : une carte d'abord

**`tranché`** par le dirigeant · Le 2026-12-17, au compte rendu de l'épique M37. Avant tout
passage individuel, **chaque compte est analysé, un par un, par l'IA, dans la session de
travail** — pas dans le produit : elle propose une première **carte** de ce à quoi devrait
ressembler l'organisation de l'utilisateur après la migration. Cette carte oriente largement
le passage du compte.

Ce que cela ajoute à ce qui était construit, qui supposait que le dirigeant lise seul le relevé
de la simulation et en tire les ajustements :

- **Un dossier d'analyse par compte** (M37.9) : l'arbre des dossiers et ce que chacun porte, ce
  que le dirigeant y a écrit (descriptions, instructions), les boîtes et où vont leurs sujets,
  ce que la règle ferait sans ajustement. Le relevé de la simulation, fait d'agrégats, n'y
  suffisait pas.
- **L'ordre d'un passage** : dossier d'analyse → carte proposée → le dirigeant la valide ou la
  corrige → elle devient le fichier d'ajustements → simulation → passage.
- **Les ajustements suivront les cartes** : ils ne savent dire aujourd'hui que trois choses (un
  dossier principal entre dans une activité, une boîte ne sert que telles activités, un nom).
  Ce qu'une carte validée demandera de plus s'y ajoutera à ce moment-là, plutôt que d'être
  deviné avant d'avoir vu un compte réel.

**Reste à dire par le dirigeant, compte par compte** : si l'analyse peut lire les **titres des
sujets** (`--titres`). Ils viennent du courrier ; sans eux, la carte se propose sur les seuls
noms de dossiers, instructions et comptes.

Le dirigeant n'a pas contredit, à ce même compte rendu, la lecture « le passage se fait par
script, rien ne migre de soi-même » de l'entrée ci-dessous.

### La migration se fait compte par compte, au cas par cas — quatre réponses

**`tranché`** par le dirigeant · Le 2026-12-17, au compte rendu de l'épique M36. Ces réponses
précisent « La migration des comptes existants » et ferment M37.4.

- **Un dossier principal qui n'est pas une entreprise** (« Personnel », « Fournisseurs »)
  **devient une activité, ou entre dans une activité** : cela se décide au cas par cas, à la
  migration de chaque compte.
- **Le dossier « Général » disparaît, ses instructions avec lui.** Tant pis pour ce qui s'y
  perd.
- **Une boîte est partagée quand elle est reliée à deux activités** — il n'y a pas de seuil.
  À la migration d'un compte, si presque tous ses sujets vont dans une activité et quelques-uns
  dans une autre, on rassemblera probablement tout dans la même : au cas par cas, là encore.
- **Tout migrer le plus vite possible** après la mise en production. Si des messages se
  perdent entre-temps, tant pis.

**Ce que ces réponses changent, tel que c'est construit** (lecture du concepteur, à confirmer) :

- **Le passage n'est plus automatique à la première ouverture** (M37.5). La règle propose, la
  simulation montre, le dirigeant ajuste — tel dossier principal entre dans telle activité,
  telle boîte ne sert que telle activité —, puis le passage s'exécute compte par compte, par
  script, avec ces ajustements. Rien ne migre de soi-même.
- **Le filet du matin ne migre personne** (M37.6) : un passage sans regard contredit « au cas
  par cas ». Il devient un relevé des comptes qui restent à passer.
- **Les instructions de « Général » sont gardées dans l'instantané** (M37.1), relisibles ; rien
  ne les reprend. → **Revu le 2026-12-18** : elles restent, et valent partout (« Les
  instructions qui valent partout », plus haut).

**Ce que la réponse sur « Général » laissait ouvert** : l'étude dit que les instructions qui
valent partout « restent sur la page de Relvo » (invariant n° 42) ; restait à dire si le
dirigeant pourrait en écrire de nouvelles, et où elles vivent. → **Tranché le 2026-12-18**, avec
M43.7 : hors de tout dossier, et celles de « Général » restent.

### L'étude de la refonte entre au dépôt

**`tranché`** par le dirigeant · Le 2026-12-17, à l'enregistrement. Vérifié d'abord : le dépôt
n'avait pas bougé depuis le relevé de l'étude (`b7fa86b`), **M35 était le premier numéro
libre**, les deux cent six planches sont là. Trois points demandés au dirigeant, trois réponses :

- **Aucun pied `Client:`**, ni sur ce commit ni sur ceux de la refonte. L'étude le demande
  partout ; le dépôt l'a retiré le 2026-12-15 (« Le suivi de projet du client est retiré »). Le
  dépôt l'emporte.
- **Les quatre captures de Google entrent en l'état.** L'adresse et la photo du compte sont
  floutées sur la troisième ; l'adresse du développeur de l'application se lit dans le texte de
  l'avertissement sur la deuxième et la quatrième — ce que Google montre à tout testeur.
- **M12.13 est commité à part**, tel quel : la ligne attendait dans l'arbre et n'a rien à voir
  avec la refonte.

L'état réel de M30 à M33 est remis dans le tableau d'ordre et dans leurs épiques (M49.6) : en
production depuis le 2026-12-04, ce que l'étude ne savait pas de M33.

---

## Propositions

### Le QR code de WhatsApp sur un autre écran, par un lien

**`proposé` — gardé par le dirigeant** (« Le lien déporté est intéressant. On garde cette idée
dans un coin », le 2026-12-25) · Relvo et WhatsApp sont sur le même téléphone : le QR code ne
s'y scanne pas, et le code d'appairage est la seule voie de qui n'a que lui. Quand le code est
refusé, il n'y a aujourd'hui aucun secours. L'idée : depuis le téléphone, Relvo donne **un lien
à usage unique** qui affiche le QR code sur n'importe quel autre écran — un ordinateur, une
tablette, le téléphone d'un collègue —, sans s'y connecter ; on le scanne avec le sien.
**Le même jour, pendant quelques heures, c'est la seule voie qui a marché** : WhatsApp refusait
le code sur son propre site et acceptait son QR code, puis le code est repassé. L'idée n'attend
donc plus le serveur à nous ; reste à voir si la page de l'agrégateur, ouverte sur un autre
écran, s'y prête. À dire aussi dans le
parcours : **après deux codes refusés, il dit d'attendre** — en redemander sans fin mène au
blocage de WhatsApp.

### Plusieurs WhatsApp par compte

**`proposé` — reporté par le dirigeant** (« Pour le moment tu as raison, on va limiter à un
seul WhatsApp », le 2026-12-24) · Demandé le même jour, sur l'écran des
messageries de « Créer une activité » (« Il faut pouvoir ajouter plusieurs boîtes WhatsApp au
même titre que les boîtes e-mail »). Non construit avec le reste, parce que **ce n'est pas un
écran : c'est une règle du compte**, tranchée avec le relais Gmail (« dix boîtes e-mail par
compte, un seul WhatsApp »). Laisser noter plusieurs numéros dans le parcours sans la lever
aurait promis ce que la suite refuse : le second numéro ne se relie pas (« WhatsApp est déjà
relié »), et le premier relié honore toutes les notes, quel que soit leur numéro.

**Ce que lever la règle touche** : le plafond du domaine (`prepareChannelConnection`) ; les
notes, à honorer par numéro et non plus toutes ensemble (`honorerLesNotes`) ; la fiche d'une
activité, sa feuille et l'arbre, qui montrent « WhatsApp » comme une ligne unique avec un
interrupteur par activité (`construction.ts`, `messageries.tsx`, `feuille-whatsapp.tsx`) ; le
parcours « Relier WhatsApp », qui sort de la chaîne une fois relié et devrait se rejouer par
numéro, comme celui d'une boîte ; la ligne de Paramètres et « Ce qui change », qui disent
« WhatsApp » au singulier ; et un contact qui écrit sur deux numéros du dirigeant, qui aurait
deux conversations. La réception, elle, range déjà par canal.

**Ce qu'il faut trancher avant** : **combien** — chaque numéro relié est un compte de plus
chez l'agrégateur, facturé à l'unité, quand une boîte e-mail ne coûte plus rien — ; et si un
numéro appartient à **une** activité ou peut en servir plusieurs, comme une boîte.
**Recommandé** : oui, sur le modèle des boîtes (une ligne par numéro, un interrupteur par
activité, un parcours qui se rejoue), avec un plafond bas ; une épique à elle.

### La refonte : ce qui reste à trancher avant de construire

**`bloqué`** · 2026-12-17 · Chaque point bloque l'item nommé, pas la refonte : le reste se
construit autour. Rien ne se devine.

**Les sept décisions que l'étude attend**, dans l'ordre où elles bloquent :

1. **Les connaissances et les instructions des sous-dossiers** (M36.13, avant M37) —
   **tranché le 2026-12-17** : elles rejoignent l'activité.
2. **Les cas de migration sans destination** (M37.4) — **tranché le 2026-12-17** : au cas par
   cas, à la migration de chaque compte ; « Général » disparaît.
3. **La liste des métiers** avec leurs dossiers types (M36.12) ; **la palette** des couleurs
   d'activité est **tranchée le 2026-12-17** : celle de la planche `B-Activite-2`.
4. **Les définitions du Bilan** (M47.1) : ce que compte chaque mesure, l'étoile, les seuils des
   quatre verdicts.
5. **La fiche d'un contact** (M44.7) : ce qu'elle montre de sa conversation et de ses sujets —
   **tranché le 2026-12-19** : comme la planche, une ligne vers sa conversation et ses sujets
   en cours.
6. **Ce que recouvrent « recherche améliorée » et « messages mieux compris »** (M49.4, M49.5),
   annoncés par le parcours de mise à jour.
7. **Les captures** (M46.12) : le lien que Google masque peut-être, l'adresse floutée, les trois
   captures de WhatsApp.

**Ce que l'étude laisse non dessiné** : l'emplacement de l'entrée du backoffice (M44.2 —
**tranché le 2026-12-17** : dans Paramètres, à la fin), la
migration d'une boîte vers le relais Google (M45.10), le Bilan d'un compte neuf (M47.9),
l'écran « E-mail vérifié » (M48.5 — **tranché le 2026-12-20** : sur le modèle de « C'est
changé. »).

**Ce que la lecture du dépôt ajoute** — l'étude n'en dit rien, et chacun demande une réponse :

- **La description d'un dossier**, que Relvo lit aujourd'hui pour ranger : la refonte n'a plus
  de fiche de dossier (M36) — construit sans elle, le nom du dossier guide (2026-12-17).
- **Un message reçu par un compte pas encore migré**, entre la mise en production et sa
  première ouverture (M37.5) — **tranché le 2026-12-17** : tout migre au plus vite, et ce qui
  se perd entre-temps se perd.
- **« En attente de vous »** et la ligne d'une question de Relvo, que l'accueil en trois cases
  ne porte plus (M38, invariant n° 36).
- **Le choix de l'objet** en répondant par e-mail à une personne, et « Nouvel objet »
  (M32.11) : absents des planches de la page d'une conversation (M42).
- **« Supprimer pour de bon »** un sujet terminé : un geste qui efface, là où le dépôt pose que
  seul le nettoyage efface (M39.7). **Levé le 2026-12-18, par constat, à la construction** : le
  dépôt porte déjà ce geste, confirmé, et `04` §9 et §11 le disent ; la planche ne demande rien
  de plus.
- **L'historique des échanges tenu côté serveur** : combien de temps il se garde (M43.3).

### L'étude de la refonte et le dépôt : les écarts relevés

**`proposé`** · 2026-12-17 · L'étude a été écrite en lisant le dépôt jusqu'à `b7fa86b`, sur les
titres des épiques. Lues dans leur détail, voici ce qui diffère. Chaque écart est repris dans
l'épique qu'il touche, sous « Écarts relevés à l'enregistrement ».

- **M33 n'était pas « conçue, non construite »** : ses cinq items sont en production depuis le
  2026-12-04, comme M30, M31 et M32. M38, M41 et M42 redessinent du livré.
- **`basculerSiBesoin` et `reprise:simuler`**, donnés pour modèles de la migration (M37), ont
  quitté le dépôt le 2026-12-15 ; ils se lisent sur la branche `ancien-systeme`.
- **Le document « Relvo — Correctifs à mener dans Claude Code »** n'est pas au dépôt. Ses
  correctifs relus dans l'historique : le nom d'expéditeur et « Répondre à » (M49.2) et les
  contacts en double (M49.3) sont livrés depuis le 2026-12-16 ; **le résumé qui se répète
  (M49.1) ne l'est pas** — la lecture recopie toujours le résumé dans « où on en est ».
  **Tranché par le dirigeant le 2026-12-17** : il ne se corrige pas à part, la refonte simplifie
  le résumé (M40.2).
- **La règle « purement informative »** d'une fiche contact, que l'étude cite dans le code
  (M44.7) : relevée absente à l'enregistrement, **elle s'y trouve** — en capitales, en tête de
  `contacts/[id]/page.tsx` (relu le 2026-12-19).
- **Le vocabulaire** vit dans `01` §13, que l'étude ne cite pas : il interdit aujourd'hui
  « Corbeille » et « Supprimer » (M35.7). L'invariant n° 7 se contredit déjà avec `04` §11.
- **Des invariants bougent sans être cités** : le n° 18 (les connaissances), le n° 24 (les
  sessions de l'échange), le n° 36 (la ligne de l'accueil).
- **Le code d'association WhatsApp** que l'étude dit exister chez l'agrégateur n'est pas dans
  le code : à vérifier dans sa documentation (M46.7).
- **Pousser la branche `refonte`** peut appliquer ses migrations à la production
  (`PITFALLS.md` #24) : à vérifier avant son premier push.

### Ce qui reste après « Relvo envoie quand le dirigeant le demande »

**`proposé`** · 2026-12-16 · Deux points attendent le dirigeant :

- **Un premier message WhatsApp à quelqu'un qui n'a jamais écrit ne part pas.** Relvo n'écrit
  que dans un fil qui existe ; ouvrir un fil chez le fournisseur (`startNewChat`) est reporté
  depuis M6, pour l'écran comme pour l'échange. C'était la situation du client à sa première
  demande : sa fiche venait de naître, aucun fil n'existait encore.
- **Un brouillon demandé avec une consigne reprend la tâche de réponse déjà ouverte**, et se
  rédige sur son titre à elle : la consigne dite dans l'échange est perdue.

### Ce qui reste après « Relvo rebaptisait les fiches contact »

**`proposé`** · 2026-12-16 · Deux points attendent le dirigeant :

- **Un nom de fiche s'affiche avant le nom que le message porte.** Tant qu'une fiche est juste,
  c'est ce qu'on veut : le dirigeant nomme ses contacts. Proposé, en filet : sur une fiche
  automatique, montrer le nom du message quand il n'a aucun mot commun avec celui de la fiche.
- **Un transfert accompagné d'un mot perd le message transféré** — c'est la règle du fil cité,
  appliquée au transfert. Or le message transféré est souvent la matière. Proposé : le garder,
  replié sous « transféré par… », avec son auteur d'origine et de quoi lui répondre.

Non traité, à noter : la consigne de la lecture demande toujours « qui est l'interlocuteur »
sans dire qu'il s'agit de celui qui écrit — sans conséquence depuis la règle, sauf sur une fiche
sans nom. Et dans la conversation d'une **personne**, la réponse part toujours à son adresse,
même quand son e-mail demande qu'on réponde ailleurs.

### Lire ce que le dirigeant écrit depuis son téléphone à une personne, dès l'envoi

**`tranché`** par le dirigeant · Le 2026-12-16 : oui, « au prix d'une lecture en plus ». Trouvé
en construisant M34.6, le 2026-12-15 ; livré avec la tranche de l'écoute — le webhook de
l'agrégateur passe tout envoi fait depuis le téléphone à `trierConversation`.

`05 §1.2` et `§4.1` disent qu'un message écrit depuis le téléphone « se lit comme une réponse
envoyée depuis Relvo ». C'est vrai dans un groupe. Dans une conversation **avec une personne**,
le message entre bien, mais rien ne le lit à l'envoi : il attend le prochain message reçu. D'ici
là, la tâche de réponse qu'il règle reste ouverte et l'actualité de la conversation ne bouge
pas. L'ancienne relecture ne s'en chargeait déjà plus depuis que la lecture ne pose plus
d'écoute sur ces conversations.

**La proposition** : le passer à `trierConversation`, comme un envoi fait depuis Relvo — une
ligne dans le webhook. **Ce que ça coûte** : une lecture de plus par salve écrite depuis le
téléphone, donc jusqu'à deux fois les lectures de la messagerie directe ; les filtres sans
appel et l'ignorance des conversations personnelles en retirent une part, non mesurée. La
décision « un envoi est relu malgré le coût » (2026-09-16) va dans ce sens, mais elle a été
prise avant que la messagerie directe passe à la lecture : au dirigeant de dire si elle tient.

### « Affaire » plutôt que « sujet »

**`tranché`** · Par le dirigeant, à la lecture des diapositives de première connexion (M19.9),
qui disent déjà « une affaire mérite votre attention », « les affaires en cours ». « Sujet »
est impersonnel ; une affaire parle à tout le monde — on *traite* des affaires, et c'est
exactement ce qu'on fait avec Relvo. Le mot est tranché pour les diapositives ; pour le reste
du produit, la proposition est de remplacer le **mot de l'utilisateur** partout où il le lit
ou l'entend : les libellés (l'onglet « Sujets », « Nouveau sujet », les états vides, les
toasts), les phrases de Relvo (les nouvelles, le brief, les blocs, le journal), les
diapositives, la page de suivi. **Ce qui ne bouge pas** : l'entité `Subject`, les routes
(`/sujets`, `/fil`), les identifiants, les tests — un nom de code n'est pas un mot du client —,
ni les invariants numérotés, cités dans le code. **Ce qui demande une décision à part** : les
consignes du modèle (`server/ia`, deux cents occurrences) parlent de « sujet » à Relvo ; les
changer touche le tri, la structuration et la relecture, et s'évalue avec les jeux
d'évaluation, pas à l'œil. Et la documentation de conception (`01` à `05`, quatre cents
occurrences) nomme le concept « sujet » : si le mot du client change, elle se récrit en place,
dans le même chantier, jamais par une note « on dit maintenant affaire ».

**Tranché et livré dans la foulée** : l'interface, les phrases de Relvo, les titres du journal
et les messages d'erreur du domaine, les champs client des épiques, `CLAUDE.md`, et la
conception récrite en place (`01` à `05`, le design system, `uml.mermaid` pour ses libellés).
Le code garde `Subject` et ses routes. Les consignes du modèle gardent « sujet » comme nom de
concept et reçoivent une règle de vocabulaire dans le socle : tout texte destiné au dirigeant
dit « affaire » — à confirmer par les jeux d'évaluation à leur prochaine passe. L'historique
(sprints, journal du client, ce registre) n'est pas récrit.

### Un sujet se range dans un dossier

**`tranché`** · Par le dirigeant, le 2026-10-27, à la lecture de la Mémoire livrée par M23 :
rien n'y disait qu'on avait un arbre sous les yeux, et « affaire » n'est pas le mot de ses
clients. Leur modèle mental est celui de la **gestion de fichiers** : un fichier se range dans
un dossier. Le produit s'y plie : une affaire **redevient un sujet**, qui se range dans un
**dossier** ; la page Mémoire s'appelle **Dossiers** ; les fichiers d'un dossier sont des
**connaissances**. Ce que « Affaire plutôt que sujet » avait tranché le 2026-10-15 est donc
inversé, pour une raison qui n'est pas de goût : le mot doit dire le geste (ranger), et le
geste est celui de l'ordinateur.

**La forme a été tranchée sur maquettes, avant tout code** (la méthode de M19) : trois
structures proposées pour la page, une retenue — **l'arbre déplié**, Général en tête de carte,
tout l'arbre dessous, le triangle à gauche qui déplie et la ligne qui entre — parce qu'elle
seule distingue la vue générale (l'arbre) de la vue d'un dossier. La fiche d'un dossier :
sa description d'abord (c'est elle qui aide Relvo à ranger), puis quatre onglets à icône,
Dossiers · Sujets · Instructions · Connaissances, un ajout en tête de chacun. Pas de
glisser-déposer entre dossiers de premier niveau : une feuille « Ranger dans… » avec le même
arbre, ouverte d'un glissement de la ligne ou depuis le dossier dans le ciel de la fiche.

**Ce qui ne bouge pas** : `Subject`, `Folder`, `KnowledgeDocument`, les routes, les invariants
sous leurs numéros, les consignes du modèle (qui disaient déjà « sujet » ; la règle de
vocabulaire du socle qui forçait « affaire » tombe, celle du « dossier » reste). La conception
se récrit en place. L'historique (sprints, journal du client, ce registre) n'est pas récrit.
Chantier : `M27-dossiers-et-sujets.md`.

### Sujets : une page, deux vues

**`tranché`** · Par le dirigeant, le 2026-11-15, sur les retours de l'alpha : les testeurs
trouvent l'application complexe — la navigation, le sentiment de contrôle — et saluent en
revanche l'arborescence des dossiers. Il y avait **deux portes vers la même matière** : l'onglet
Sujets (une liste à plat) et la page Dossiers du menu. Il n'y en a plus qu'**une**. Les entités
ne fusionnent pas (un dossier reste une branche créée par le dirigeant, un sujet une feuille à
cycle de vie) : la page Sujets reçoit une seconde vue, l'arbre complet, dossiers et sujets
ensemble, choisie par un interrupteur dans le ciel et retenue sur l'appareil. « Dossiers » sort
du menu ; `/memoire` renvoie à la vue Dossiers ; la fiche d'un dossier reste. La forme a été
tranchée sur maquette (planche B, « une carte par dossier ») ; chantier :
`M28-sujets-deux-vues.md`, en trois tranches — l'arbre en lecture, l'ajout en fin de branche,
le glisser-déposer.

Cela **inverse deux points** de « Un sujet se range dans un dossier » (2026-10-27) : la page
Dossiers séparée, et le refus du glisser-déposer entre dossiers — retenu cette fois, la
feuille « Ranger dans… » restant, parce qu'un geste maintenu n'est jamais le seul chemin.

**Ce qui a été débattu et tranché avant le code**, mesures de production à l'appui :

- **« A bougé » ne compte plus les messages.** La première définition (non lu ou nouveau)
  désignait presque tout sur les comptes réels — sur les cinq plus garnis, entre 96 et 100 %
  des sujets ouverts, parce que les testeurs ouvrent peu les fiches : la pastille aurait été le
  total qu'on venait d'écarter. Le dirigeant a tranché : un sujet a bougé s'il est **nouveau**,
  ou si **ses tâches ont été ajoutées, modifiées ou retirées en son absence**. Un message qui
  ne change rien à faire n'est pas un mouvement ; une tâche qu'il coche lui-même n'allume
  rien ; ouvrir la fiche éteint. Avec cette règle, les mêmes comptes passent de 110 sujets
  sur 113 à une vingtaine.
- **« Nouveau » a une fraîcheur : sept jours.** Un sujet jamais ouvert depuis deux semaines
  n'est pas une nouvelle. Passé le délai, le mot tombe et le sujet reste ouvert.
- **Dans l'arbre, la pastille violette chiffrée est aux dossiers.** Un sujet qui a bougé se lit
  au gras de son titre. Il ne porte pas la pastille des non-lus : un dossier sans pastille au-
  dessus d'une ligne à pastille se contredirait. Les non-lus restent dans la vue Sujets, dans
  Conversations, et dans la fiche du sujet.
- **Rien n'est coupé.** La liste ne chargeait que quarante sujets ouverts ; cinq comptes en ont
  davantage, et l'indicateur mentait d'autant. La page charge tous les sujets, des trois états.
  Pas de « voir les autres » par branche : l'arbre arrive replié, et la pastille dit où aller.
- **Le balayage vaut dans l'arbre aussi** (inversé à l'essai, le 2026-11-15). Le brief
  l'écartait de la vue Dossiers ; le dirigeant l'y a jugé manquant dès la tranche 3 : valider
  ou fermer un sujet ne doit pas obliger à changer de vue. Le même geste dit la même chose dans
  les deux vues, et il se gèle tant qu'un glisser-déposer tient la ligne.
- **« Urgent · » en gras, jamais en rouge**, partout où une ligne de sujet l'écrit : le rouge
  brouille le code couleur des dossiers. La loupe quitte le ciel de la page (la recherche est
  dans le menu, la rangée n'a pas la place).
- **Les instructions générales passent chez Relvo.** Général n'a plus de porte dans l'arbre, et
  c'est voulu : ses instructions — celles qui valent partout — se donnent à l'assistant, donc
  elles se lisent dans l'échange, à côté de l'historique. Le modèle ne change pas (ce sont
  toujours les instructions de Général). **Laissé ouvert** par le dirigeant : les instructions
  par dossier ont-elles encore un sens — un dossier contient des données plus que des
  consignes ? À voir à l'usage ; rien n'est retiré.

### La maquette ne fait plus foi sur le rendu

**`tranché`** · Après l'habillage, l'application ne ressemble plus à la maquette, et la maquette
n'est jamais rebuildée. Elle reste la référence des **flux et des libellés** — ce qu'un écran
permet, et avec quels mots ; le **rendu** fait foi au rang 3, dans `design-system/`, tenu par
`globals.css` et le test des tokens. L'alternative — remettre la maquette au niveau de
l'application — aurait coûté une seconde implémentation de chaque écran, pour une référence que
personne ne regarde plus en construisant.

### La photo d'un contact

**`proposé`** · Exprimé par le dirigeant à la reprise de la fiche contact (M19.10). La carte de
visite porte un portrait — les initiales, ou la silhouette d'un visage — qui appelle une photo.
Elle demande une colonne sur le contact (la clé du fichier), le paquet de stockage pour la
déposer, et un geste sur le portrait (prendre ou choisir une photo). Aucun bouton n'est posé
tant que le geste n'existe pas : un bouton sans effet se retire. Portée par **M20**, avec les
autres gestes de la messagerie.

### La vue Mois est une grille à pastilles, pas un mur de puces

**`tranché`** · La vue Mois rendait chaque tâche datée en puce de texte tronqué sur l'aplat de
son domaine — soixante-neuf puces sur un mois chargé, illisibles. Retenu, parmi trois formes
(borner les puces ; retirer la vue ; la grille) : **la grille en carte**, chaque case un chiffre
et jusqu'à trois pastilles de domaine, le tap qui sélectionne le jour et pose sa liste sous la
grille, le glissé depuis cette liste vers une case. C'est la grammaire de la semaine réutilisée :
le mois sert à naviguer et à replanifier, pas à lire. L'invariant 15 reste tenu ; ce qui change,
c'est ce qu'on glisse. Item **M12.8**.

### Le compte des nouveaux messages se lit sur l'affaire aussi

**`tranché`** · Le brief réservait la pastille de non-lus à la conversation. Le dirigeant a tranché
l'inverse : une affaire qui a reçu trois messages **a bougé**, et il faut le lui dire là où il
regarde l'affaire — le chiffre est pertinent sur l'élément « affaire » lui-même, pas seulement
sur la page Affaires. Le brief est amendé : le non-lu se compte sur la conversation **et** sur
l'affaire, partout où elle se rend en ligne ou en carte. Le code le faisait déjà ; c'est la règle
qui rejoint le code.

### Les usages de la messagerie forment une épique à part, après le cœur IA

**`tranché`** · La dictée, l'envoi de pièces jointes et la photo d'un contact ne sont pas trois
items isolés : avec l'écoute et la lecture des messages vocaux reçus, la possibilité d'en laisser
un et la transcription, ils forment **tout ce qui rend la messagerie de Relvo aussi naturelle que
celle du téléphone**. Retenu : une épique dédiée, **M20**, après M7 et M10 — plutôt que de les
disperser dans M10 ou de les reporter sans adresse. Le benchmark des coûts proportionnels (voix,
vision) en est le premier item, pas un préalable extérieur.

### Trancher les choix d'un brouillon avec Relvo, avant de remplir l'e-mail

**`proposé`** · Exprimé par le dirigeant au premier brouillon réel. Quand un brouillon laisse des
choix entre crochets, l'appui sur « Répondre » pourrait d'abord ouvrir un court échange avec
Relvo — une question par choix, dans les mots du sujet — et ne poser le brouillon qu'une fois les
choix tranchés, sans crochet. C'est la suite naturelle du surlignage et de la retenue à l'envoi,
qui restent le filet de sécurité. À reprendre avec l'échange avec Relvo (M10), qui en est le
support ; le brouillon est alors rédigé après l'échange, pas avant.

### Benchmarker la transcription vocale et la vision avant de figer leurs tiers

**`proposé`** · Les deux extensions dont le coût est proportionnel à la durée ou à l'image, pas au
nombre de messages. Le modèle de coût ne les chiffre pas encore ; les tarifs de reconnaissance
vocale et de vision des fournisseurs retenus sont à relever, et les deux postes à ajouter au
script de coût et au disjoncteur, avec une garde par minute d'audio et par image.

### Exposer la base locale sur un port dédié

**`proposé`** · Le port par défaut de PostgreSQL est presque toujours déjà pris par un autre
projet local, et le symptôme — une connexion qui aboutit sur la **mauvaise base** — est bien plus
long à diagnostiquer qu'un port refusé.

**Coût** : changer le port dans la composition de conteneurs et dans les fichiers
d'environnement locaux. **Non appliqué** parce que cela casse l'installation locale existante ; à
faire au prochain redémarrage propre.

### Monter la version de Node

**`proposé`** · Le dépôt cible une version antérieure à celle du kit de référence. Les deux
sources internes sont cohérentes entre elles, donc rien n'est cassé — c'est un simple retard.

**À faire avec un `pnpm install` complet**, pas isolément.

### Reprendre le port du proxy d'authentification

**`tranché` — corrigé** · Le contrôle de CI a rougi dès son premier passage, et c'était bien le
constat : le fichier vivait à la racine de l'application alors que le projet utilise un dossier
source, donc il n'était **jamais compilé**. Déplacé dans `src/`.

⚠️ **Un second piège se cachait derrière le premier** : une fois le fichier au bon endroit, le
build a échoué sur la **forme de l'export**. Une déstructuration (`export const { auth: proxy }`)
n'est pas reconnue par l'analyse statique de Next, qui exige une fonction exportée par défaut ou
sous le nom attendu. Le doute que le sprint de reprise laissait ouvert est donc **levé : le piège
s'applique bien à cette version**. Les deux défauts se réparent forcément ensemble — un fichier
au mauvais endroit n'est pas compilé, donc son export n'est jamais analysé, et le second reste
invisible tant que le premier n'est pas corrigé.

Vérifié après correction : la redirection vers la connexion porte de nouveau le paramètre de
retour, les routes publiques et les routes d'API restent accessibles, et une session valide
traverse toutes les routes protégées.

⚠️ **La protection par ricochet reste la ligne qui compte** hors navigation de page : le proxy
raisonne sur des chemins, or une Server Action n'en a pas et le filtre exclut les routes d'API.

### Relvo propose des échanges, il ne les mélange pas

**`tranché`** · Par le dirigeant, le 2026-11-01, sur la recette de l'alpha ; maquettes sur un
canevas le jour même, mise en production demandée telle quelle pour juger à l'usage. Aujourd'hui, tout ce
que Relvo veut dire — une étape de la prise en main, la carte de lecture d'une boîte, une
question née de la structuration, bientôt « ce qui a changé » (M13.6) — se pose **en tête du
même fil**, au-dessus de la discussion que le dirigeant mène, et les deux se mélangent : la
question de la boîte reste affichée pendant qu'on demande ses tâches du jour. Le dirigeant
l'avait noté pendant la prise en main. Proposition : **chaque chose que Relvo a à dire est un
échange à part**, avec son titre — « Prise en main », « Lecture de votre boîte », « Narbonne
est-il une franchise ? », « Ce qui a changé » —, groupé par son origine (l'étape du script, la
lecture, le sujet). Le disque ouvre toujours un échange vide ; ce que Relvo attend se lit en
tête en **une ligne par échange**, à ouvrir, jamais déplié dans le fil ; le badge et la
notification mènent à l'échange concerné. Ce que ça déplace : les questions (`RelvoQuestion`)
restent l'état persisté, c'est leur **regroupement** qui change, et l'échange de Relvo n'est
plus un fil de l'appareil mais une vue sur ce groupe. R9 (retenir les questions de la lecture
tant que le script est ouvert) en devient inutile : les questions de la lecture vivent dans
l'échange de la lecture. Livré : `domain/echanges-relvo.ts` (la clé d'une question, le
regroupement, le compte du badge), `/relvo/echanges/[cle]`, la tête de l'échange vide, la
notification et l'accueil qui mènent à l'échange. Premier retour à l'usage : l'historique reste
celui du dirigeant, sans pastille ni rappel, et la ligne d'une lecture en cours respire.

### Un fichier s'ouvre dans Relvo, jamais sur une page blanche

**`tranché`** · Par le dirigeant, le 2026-11-11, sur la vidéo d'un testeur (recette, R18) : un
classeur Excel reçu par e-mail ouvre une page blanche dans le volet de navigation de l'iPhone.
Le visualiseur n'avait que deux cas — l'image dans l'application, tout le reste au navigateur —
et le second ne vaut que pour ce que le navigateur sait afficher. Décision : l'image et le PDF
ne bougent pas ; un **classeur se lit dans Relvo**, en tableau, avec ses onglets ; tout autre
fichier, et tout aperçu qui échoue, donne un écran qui nomme le fichier et propose « Ouvrir
avec… » et « Télécharger ». Ce que ça déplace : une bibliothèque de lecture Excel entre au
projet, et l'application lit elle-même le fichier au lieu de rediriger le navigateur vers le
stockage. Écarté : s'en remettre au téléchargement seul — plusieurs gestes hors de
l'application pour lire trois colonnes, à rebours de « l'UI sert à accéder à l'info ».

**Livré le 2026-11-11.** Trois choix faits en livrant, chacun contraint par un fait vérifié :
- **Le fichier passe par le serveur, pas par une lecture directe du stockage.** Sondé contre le
  bucket de production : il ne porte **aucune règle CORS** (pré-vol refusé pour toute origine,
  en lecture comme en dépôt ; `PITFALLS.md` #77). L'aperçu d'un classeur est donc **calculé par
  le serveur** — qui lit le fichier entier dans le stockage, sans plafond de réponse, et n'envoie
  que les premières lignes — et les octets nécessaires à « Ouvrir avec… » sont servis par une
  fonction **jusqu'à 4 Mo** (la réponse d'une fonction plafonne à 4,5 Mo). Au-delà, l'écran le
  dit et garde « Télécharger ». C'est une dérogation bornée à « jamais de fichier servi par une
  fonction » (`PITFALLS.md` #11), assumée : le partage exige le fichier dans la page. Une règle
  CORS sur le bucket lèverait ce plafond sans toucher au code — l'écran tente déjà la lecture
  directe quand le serveur refuse.
- **La bibliothèque est SheetJS (`xlsx`) 0.20.3, prise à sa source et embarquée dans le dépôt**
  (`packages/storage/vendor/`). C'est la seule qui lit les trois formats décidés, l'ancien `.xls`
  compris. La version du registre npm (0.18.5) est **abandonnée et porte deux failles hautes**
  (pollution de prototype, déni de service par expression régulière), corrigées en 0.19.3 et
  0.20.2 : l'éditeur ne publie plus que sur son propre site. L'archive est donc versionnée ici,
  son empreinte figée dans le verrou — aucune construction ne dépend de ce site. Écartées :
  ExcelJS (plus de version depuis 2023, neuf dépendances, pas de `.xls`), `read-excel-file`
  (entretenue, sans faille connue, mais `.xlsx` seulement), une republication tierce de SheetJS
  sur npm (un intermédiaire de confiance en plus). Ce que ça coûte : aucune nouvelle version
  depuis 2024 — à surveiller à la main, l'audit du registre ne la suit que par son nom.
- **Le lecteur vit dans le paquet de stockage** (`@relvo/storage/classeur`), côté serveur
  seulement : il n'entre jamais dans le navigateur, il est borné (poids, feuilles, lignes,
  colonnes, volume), et la lecture d'une pièce par Relvo (M8) prendra le même.

### La recherche de l'échange : la personne d'abord, la pertinence ensuite, et seulement ce que Relvo retient

**`tranché`** · Par le dirigeant, le 2026-11-11, sur la vidéo d'un testeur (recette, R19) :
« retrouve le message d'Olivier sur la sauce curry » rend une quarantaine de messages sans
rapport. Trois causes séparées : le message n'était sans doute pas entré (R20, à vérifier) ; la
recherche exige chaque mot tel quel, sans classement, et le modèle, bredouille, relâche ses
critères ; le fil affiche chaque tentative en cartes. Décision, dans cet ordre : le fil ne montre
en cartes que **ce que Relvo désigne**, une recherche intermédiaire tient en une ligne ; un nom
dit se résout en **contact** puis en conversations, tous canaux confondus ; la recherche devient
**plein texte et classée** (français, accents et pluriels indifférents), sur le modèle de celle
des sujets ; un message trouvé vient avec ses **voisins** ; le cas entre au banc d'essai de
l'échange. Écarté : la recherche sémantique par vecteurs — l'invariant 29 tient, et le défaut
vu n'en relève pas. **Livré le 2026-11-11** (`sprints/2026-10-recette-alpha.md`, R19). Deux
choix faits en livrant : la personne se résout aussi parmi les **expéditeurs sans fiche** — un
contact ne naît qu'à l'ouverture d'un sujet, et le message cherché était justement hors sujet ;
et Relvo **désigne** par un outil (`show_messages`), ce qui coûte un aller-retour au modèle par
message montré — le prix d'un fil qui ne montre que la réponse.

### Un envoi qui ouvre une conversation se trie comme un message reçu

**`tranché`, à construire** · Demandé par le dirigeant le 2026-11-25, noté pour la suite
(M12.11). Ce qu'il vit : il écrit un e-mail — un nouvel objet, une nouvelle personne — ou un
message WhatsApp, en comptant que Relvo en fasse un sujet. Le message entre bien, il le
retrouve dans ses conversations à trier ; mais **il n'est jamais trié** : ni sujet ouvert, ni
rattachement, ni « rien à faire ». Ses mots : « ça c'est grave ».

Vérifié dans le code le même jour : c'est une règle écrite, pas un accident. Un message envoyé
d'ailleurs **relit** le sujet qui le capte (`05` §4.1), mais « un envoi sans sujet reste dans
sa conversation : rien ne se trie sur un envoi seul » (`server/courrier/reception.ts`) ; côté
messagerie, l'écho d'un envoi du téléphone ne déclenche la relecture que si un sujet le porte
(`api/webhooks/unipile/route.ts`), et le tri d'un fil direct ne se joue que sur son dernier
message **entrant** (`pipeline/tri.ts`).

**Décision** : la règle tombe. Un message que le dirigeant envoie dans une conversation
qu'aucun sujet ne porte se trie comme un message reçu — ouvrir un sujet, rejoindre un sujet
existant, ou ne rien faire. **À régler en construisant** : ce que le tri lit quand le fil ne
contient que l'envoi (le correspondant n'a encore rien dit) ; à qui va la tâche née d'un envoi
(souvent une attente de réponse, pas une tâche de réponse) ; la salve, côté messagerie ; les
groupes, où l'envoi du dirigeant ne fait aujourd'hui lire que si un sujet écoute ; et le coût
— chaque envoi hors sujet devient un appel.

### Les filtres des conversations : trois sélecteurs, sur une ligne

**`tranché`, à construire** · Demandé par le dirigeant le 2026-11-25, noté pour la suite
(M12.12). La page Conversations ne filtre que par canal, avec deux drapeaux (WhatsApp,
e-mail) : « ce n'est plus suffisant ». **Décision** : trois petits sélecteurs, **sur la même
ligne** — le **type** (le canal), le **conseil** de Relvo (à traiter, à ignorer, sans avis) et
la **nature** (professionnel, personnel, publicité, automatique, indésirable). Les valeurs
sont celles que la liste affiche déjà en badges (`lib/conversation-row.ts`). **À régler en
construisant** : la place du filtre « Ignorées » existant, et ce que la ligne devient à la
largeur d'un téléphone.

### Un message vocal se lit comme un message écrit

**`tranché`, à construire** · Demandé par le dirigeant le 2026-11-25, noté pour la suite après
M12.11 et M12.12 : « être capable de lire un vocal dans un message aussi bien qu'un message
textuel afin de pouvoir participer au mécanisme de tri ». C'est l'item **M8.7**, qui existait
sans date ; M20.3 (l'écouter et le lire dans le fil) en dépend.

Aujourd'hui un vocal entre sans texte : le tri ne lit de lui que le nom de sa pièce, donc
rien. **Décision** : le vocal est transcrit à la réception, sa transcription devient le
contenu du message, et le tri, la relecture et la structuration le lisent comme un message
écrit. **Ce qui est déjà en place** : un vocal est toujours stocké, sujet ou pas (M25.3 — c'est
pour cela qu'il l'est) ; le message sait dire que son contenu est transcrit
(`content_origin`) ; la transcription existe pour la dictée (M22, `server/ia/dictee`). **À
régler en construisant** : le coût, proportionnel à la durée — à mesurer avant de figer le
modèle, et à inscrire au compteur et au plafond d'inférence (M8.7, M20.6) ; un plafond de
durée ; l'ordre avec la salve (le tri doit attendre la transcription) ; les vocaux d'un groupe
qu'aucun sujet n'écoute (lus deux fois par jour : transcrits à la réception, ou seulement à la
lecture ?) ; un vocal au quota, qui reste une référence ; et ce que le fil montre.

### Les documents d'un sujet sont les pièces de ses conversations, par référence

**`tranché`** · Par le dirigeant, le 2026-11-11, après avoir envisagé l'inverse le même jour
(un onglet que le dirigeant remplit lui-même : dépôts, pièces choisies, notes dictées).
Décision : **on ne dépose rien dans un sujet.** Ajouter de la connaissance appartient au
**dossier**, le niveau au-dessus ; l'offrir aussi au sujet ferait deux endroits pour la même
chose. L'onglet Documents d'un sujet **répertorie toutes les pièces jointes transmises dans ses
conversations** — des **références** aux pièces des messages, jamais des copies. Écarté : le
classement à la main, pièce par pièce.

**Ce que la décision a corrigé (2026-11-11).** Un e-mail de test à quatre pièces n'en montrait
aucune dans l'onglet. Regardé en base de production (accès en lecture seule ouvert ce jour-là) :
les quatre pièces étaient stockées, leur message était dans le sujet, mais elles-mêmes non —
**860 pièces dans ce cas, sur huit comptes**. Cause : le balayage qui rattache une conversation
à un sujet mettait à jour les messages « encore sans sujet », **puis** les pièces « dont le
message est encore sans sujet » — qui, à ce moment, n'existaient plus (`PITFALLS.md` #78).
Corrigé de deux façons, qui se tiennent : le balayage traite les pièces d'abord ; et l'onglet,
son compteur et `listAttachments` **lisent le sujet du message**, plus la colonne recopiée sur
la pièce. C'est la décision prise au mot — une référence, pas une copie — et c'est ce qui rend
les 860 pièces à leur sujet sans rien réécrire en production. La colonne `Attachment.subjectId`
reste tenue à jour, mais plus rien d'affiché n'en dépend ; elle pourra partir à la prochaine
migration qui touche la table.

### Une conversation, c'est une personne sur un canal

**`tranché`, à construire** · Par le dirigeant, le 2026-12-01, au terme d'une session de
conception ouverte sur le retour unanime des testeurs de la bêta : Relvo mélange dans un même
sujet des conversations sans rapport. Épique **M30** ; le modèle et ses schémas sont dans
`etudes/conversations-et-sujets/`.

**Décision.** Ce qui fait une conversation, c'est avec qui l'on parle et par où. WhatsApp ne
change pas. Par e-mail, **avec une personne, la conversation est son adresse, tous objets
confondus** ; **à plusieurs, c'est le fil**, titré par son objet, dont les participants peuvent
changer. Toutes les boîtes du compte sont « vous ». Cela remplace l'identité de M6quater
(« objet + ensemble exact des destinataires »).

**Le fil décide.** Dans un fil à plusieurs, répondre à l'expéditeur seul ne crée pas une seconde
conversation : la réponse reste dans le fil, qui dit à qui elle est partie. À l'inverse, un
échange commencé avec une personne devient un fil quand des destinataires s'y ajoutent ; les
messages d'avant restent dans la conversation de la personne, et le sujet réunit les deux. Sans
identifiant de fil chez le fournisseur, l'objet en tient lieu.

**La conversation garde une mémoire courte, l'actualité** : un titre et un résumé de ce dont
parlent ses derniers échanges, récrits par la lecture. Le dirigeant a refusé de la poser sur la
fiche du contact — « il ne faut pas mélanger Contact et Conversation » : un contact a une
conversation par canal, chacune avec sa nature. La **confiance** et la **raison** du tri quittent
la fiche ; le rang « à traiter » se déduit des tâches ouvertes au lieu d'être jugé à part.

**Mesuré en production, lecture seule.** Sur trente jours : la confiance ne filtre rien (878
avis « à traiter » sur 888 passent le seuil) ; 147 fils d'e-mails sont étalés sur plusieurs
conversations parce que leurs destinataires ont changé ; 37 des 831 fils à plusieurs contiennent
des messages en tête-à-tête. Sur une semaine, 13 % des e-mails à plusieurs n'ont pas
d'identifiant de fil.

**Écarté** : un e-mail à plusieurs identifié par l'ensemble exact de ses participants, retenu un
temps dans la session — la simulation a montré qu'il fragmente (199 sujets ouverts sur 466
venaient de ces ensembles changeants).

### Un message se range seul : cinq questions en une lecture

**`tranché`, à construire** · Par le dirigeant, le 2026-12-01. Épique **M31**. Remplace le tri
et la relecture de M7, « le rattachement prime » et l'écoute d'un fil WhatsApp.

**Décision.** Un message appartient à un seul sujet, ou à aucun, et il se range **seul** : plus
jamais une conversation entière. À chaque e-mail ou salve, **un appel** répond à cinq questions,
et le code applique :

1. **Continuité** — continue-t-il l'actualité de la conversation, ou l'un de ses deux sujets
   précédents ? Forte seulement sur un **lien cité**.
2. **Liaison** — sinon, parle-t-il de la même chose qu'un sujet ouvert ailleurs ? Le code
   propose les candidats (même contact, participants ou société, date, objet), huit au plus ;
   Relvo juge, et le lien est fort quand c'est **la même chose concrète, qu'il nomme**. Un lien
   faible ne rattache pas, il marque le sujet éventuel « proche de ».
3. **Ouverture** — sinon, mérite-t-il un nouveau sujet ? Oui si cela va se suivre, si cela
   engage, ou s'il y a une pièce à garder. **Dans le doute, non.**
4. **Action** — y a-t-il quelque chose à faire ? Une tâche, qui suit son message.
5. **Résolution** — règle-t-il une tâche, ou le sujet ? Relvo coche, et propose de valider.

Un sujet validé se rouvre si une tâche y naît ; un sujet fermé, jamais. Reçu ou envoyé, un
message suit le même chemin — ce qui reprend « Un envoi qui ouvre une conversation se trie comme
un message reçu » (M12.11).

**Ce que le dirigeant a refusé en route.** D'abord « toute tâche ouvre un sujet » : la première
simulation ouvrait 466 sujets là où la production en avait ouvert 143. Puis la correction
proposée ensuite, « une première demande reste une tâche, le sujet s'ouvre si l'échange se poursuit » :
« il est inconsidéré de devoir attendre ; si une conversation traite d'un nouveau sujet sur un
nouveau message, Relvo doit être capable de comprendre qu'il faille créer un nouveau sujet ».
D'où une question d'ouverture **séparée** de l'action, posée dès le premier message. La liaison
est venue en dernier, quand la simulation a montré que chaque nouveau fil d'e-mails ouvrait son
sujet : « chaque nouveau fil est une conversation neuve, cela ne veut pas dire que c'est un sujet
nouveau ».

**Trois cas tranchés pour l'ouverture** : une facture à régler, non, une tâche seule ; une
demande d'offre d'un inconnu, oui ; une attestation reçue sans rien à faire, oui, pour qu'elle ne
s'efface pas à trente jours.

**L'éclatement est voulu.** Qu'un sujet de production devienne plusieurs sujets n'est pas un
défaut à corriger : c'est le mélange que le modèle doit défaire.

**Six économies sont intégrées** : un expéditeur déjà jugé sans intérêt n'est plus relu ; un
message creux suit le sujet du précédent sans appel ; ce qui change sort de la partie mise en
cache ; la lecture ne récrit que ce qui change ; le code donne les faits qu'il connaît ; le
contexte dépend de l'état de la conversation.

### Une tâche suit son message, et peut vivre sans sujet

**`tranché`, à construire** · Par le dirigeant, le 2026-12-01. Épiques **M30** (le modèle) et
**M33** (la feuille, le calendrier).

**Décision.** « Après tout, une tâche naît d'une conversation » : une tâche née d'un message
**suit son message** — dans son sujet s'il en a un, sinon dans la conversation. Elle porte donc
toujours sa conversation, et peut n'avoir aucun sujet. Une tâche née d'un message ne change pas
de sujet dans sa feuille ; une tâche créée à la main garde ce choix. Un message qui porte une
tâche ouverte ne s'efface pas à trente jours.

**Le calendrier leur fait une place.** Trois indicateurs : Aujourd'hui, À faire, En retard. « À
faire » liste **toutes** les tâches ouvertes sans date, « comme une TODO liste ». Une tâche sans
date qui n'est pas faite se retire d'elle-même **deux mois** après sa création : « si l'utilisateur
ne répond pas pendant trente jours, on peut espérer que l'interlocuteur le relancera ; dans le
doute, on conserve deux mois ».

**La feuille d'une tâche se simplifie**, jugée « beaucoup trop complexe » : seuls le titre, la
date et l'heure se modifient ; le reste se lit.

**Mesuré en production le 2026-12-01.** 958 des 1 398 tâches ouvertes n'ont pas de date, et le
calendrier, qui ne lit que les tâches datées, n'en montre aucune ; 63 par compte en médiane, 320
au plus ; 4 seulement ont plus de deux mois. Sur trente jours, les 2 032 tâches créées par Relvo
portent toutes leur message.

**Écarté** : un badge « sans sujet » sur une tâche ou sur une conversation — « on n'affiche rien
quand aucun sujet ouvert n'est affecté ».

### On affecte à un seul endroit, et l'écran dit ce qui attend

**`tranché`, à construire** · Par le dirigeant, le 2026-12-01, sur maquettes. Épique **M32**.

**Décision.**
- **Un seul point d'accès pour l'affectation : l'onglet Sujets de la conversation.** Attacher
  des messages à un sujet existant ou nouveau, par l'écran d'attachement existant ; délier, avec
  un toast qui annule. Deux raccourcis restent : glisser une conversation dans la fiche d'un
  sujet, et le demander à Relvo. « C'est l'usage qui parlera. »
- **La liste des conversations a trois positions** : À traiter (une tâche ouverte), À classer
  (toutes les autres), Ignorées. Les compteurs sont des totaux et ne retombent plus à zéro après
  lecture. « À trier, suivies, ignorées » est abandonné, « actives, inactives » aussi.
- **La page d'une conversation** : un en-tête (contact, canal, identifiant), une zone de lecture
  rapide qui montre l'actualité, trois onglets — Fil, Tâches, Sujets. Une tâche se lit sous le
  message qui l'a créée. **Le composer est toujours là**, sauf si la conversation est ignorée.
- **Répondre par e-mail** : avec une personne, un bouton « Répondre » qui montre les objets en
  cours ou un nouvel objet à taper ; dans un fil à plusieurs, « Répondre à tous » ou « Répondre
  à » l'expéditeur — « on ne va pas réinventer la roue ».

**Ce que cela remplace.** « Les filtres des conversations : trois sélecteurs, sur une ligne »
(M12.12) : le sélecteur « conseil » devient le grand sélecteur à trois positions, il reste le
canal et la nature. Le filtre du fil par badges de sujet, dessiné puis retiré « pour le moment ».

### Quatre simulations sur les mêmes sept jours

**`tranché` par défaut, à régler sur l'usage** · Le 2026-12-01, sur autorisation du dirigeant
— sept jours, pas trente : « trente jours me paraît disproportionné ». Quatre passes ont rejoué
en lecture seule le courrier réel de neuf comptes du 24 novembre au 1ᵉʳ décembre, hors groupes
WhatsApp : 5 033 messages, 3 372 e-mails ou salves. Rien n'a été écrit en base ; les données
extraites et les résultats détaillés ont été effacés après chaque passe. Les agrégats sont dans
`etudes/conversations-et-sujets/simulation/`.

| | Sujets ouverts | Coût des sept jours |
|---|---|---|
| Production | 143 | 2,15 € |
| Toute tâche ouvre un sujet | 466 | 1,02 € |
| L'ouverture séparée de l'action, l'e-mail à plusieurs par fil | 339 | 1,26 € |
| Avec la liaison, et le fil qui décide | 271 | 1,36 € |

**Ce que la dernière passe mesure.** Un événement sur cinq est traité sans appel. La moitié des
messages lus restent sans sujet ; là où la production rangeait dans un sujet existant, 60 %
restent sans sujet, à 92 % des salves WhatsApp — l'effet recherché, la fin de l'écoute d'un fil
entier. 95 rattachements par liaison, dont 81 sur des fils d'e-mails ; 37 visent un sujet d'avant
la semaine, et dans 25 cas c'est celui que la production avait choisi. 883 tâches créées, dont
249 sans sujet ; 153 réglées par la lecture, contre 60 terminées par Relvo en production. Un
seul compte concentre 139 des 271 sujets ; sur les huit autres, 132 contre 74 en production.
Projeté sur trente jours : 5,80 € pour les neuf comptes, 1,57 € pour le plus actif.

**Ce que la simulation ne dit pas** : qui a raison. Elle part à froid, laisse les groupes de
côté, et ne donne à la lecture que les tâches de la conversation. Le dirigeant a relu 44
décisions prises sur son propre compte : « cela me paraît bon, mais c'est surtout à l'usage
global que je pourrai faire un retour ». Deux points à regarder à l'usage : les 94 fils où Relvo
ne voit aucun rapport avec ses candidats, et les 59 sujets ouverts sans tâche sur le seul critère
« cela va se suivre ».

### La bascule ne relit pas le passé ; deux sujets proches se fusionnent d'un geste

**`tranché`** · Le 2026-12-01, à la suite de « Un message se range seul : cinq questions en une
lecture ». Neuf points restaient à dessiner ; le dirigeant les a tranchés d'un mot — « oui pour
les neuf points » —, avec une réserve sur un seul.

- **Le jour où un compte bascule, le passé n'est pas relu.** La lecture ne vaut que pour les
  messages qui arrivent ensuite ; les sujets existants restent tels quels, mélanges compris.
  *Écarté* : relire les trente derniers jours — environ 6 € pour les neuf comptes, mais les
  testeurs retrouveraient leurs sujets éclatés du jour au lendemain.
- **Les conversations e-mail d'une même adresse se regroupent** : ignorée seulement si toutes
  les anciennes l'étaient ; la nature de la plus récente.
- **L'actualité de départ** vient du sujet ouvert de la conversation, sans appel au modèle.
- **Les groupes WhatsApp ne bougent pas** tant que la lecture n'a pas tourné sur les
  conversations en tête-à-tête. Un sujet né d'un groupe reste un candidat de la liaison.
- **Le brouillon de réponse s'écrit à la demande**, plus à l'ouverture du sujet.
- **Deux sujets proches** : une ligne sur la fiche du sujet, « Fusionner » ou « Ce n'est pas
  lié ». Fusionner verse le plus récent dans le plus ancien, un toast annule, et le geste existe
  aussi au crayon de la fiche pour deux sujets que Relvo n'a pas rapprochés. Relvo ne fusionne
  jamais seul. Aucun geste de fusion n'existait.

**La réserve, levée le lendemain.** Le second appel à l'ouverture d'un sujet était gardé, mais
le dirigeant le jugeait « redondant », ou bon à « dispatcher dans un des algorithmes que nous
avons définis ». Le code relu, il écrit dix choses que la lecture ne donnait pas. Le 2026-12-02,
le dirigeant tranche — « oui pour les cinq points » — : **plus de second appel**. Étiquettes,
dossier proposé et question de Relvo vont à l'ouverture, une fois ; l'urgence à l'action ;
l'attente d'un tiers à la résolution ; le résumé du sujet et la fiche du contact à la mémoire,
la fiche se complétant pour toute conversation, sujet ou non ; la prochaine étape et l'échéance
se lisent des tâches ouvertes, sans modèle. *Ce qu'on perd* : les sujets validés semblables ne
sont plus lus à l'ouverture. *Ce qui n'est pas mesuré* : si une lecture qui répond à plus de
choses répond moins bien à chacune — le banc d'essai le dira avant toute bascule, et le second
appel revient s'il le faut. Schéma : `etudes/conversations-et-sujets/schemas/second-appel.html`.

Portées par M30.7, M31.7, M31.11, M31.12, M32.13 et M32.14.

### La nature est posée par Relvo seul ; une suppression annulée rend la tâche entière

**`tranché`** · Par le dirigeant, le 2026-12-02, à l'ouverture de la première tranche de M30
(M30.3 et M30.4). Deux corrections au plan de la tranche.

**La nature d'une conversation ne se règle pas à la main.** L'étude et l'épique prévoyaient une
nature « qu'une correction du dirigeant fixe ». Retiré : « elle est posée par l'IA ; plus tard,
si le besoin s'en fait sentir, on donnera la possibilité de la modifier. L'objectif est de
simplifier au maximum l'usage de Relvo et d'en demander le moins possible à l'utilisateur en
limitant les paramétrages manuels. » Conséquence sur le modèle : la nature tenue est une seule
colonne, sans acteur ni geste. « Tenue » garde un sens : un avis qui ne porte pas de nature — le
filtre déterministe n'en connaît qu'une — ne l'efface pas.

**Annuler la suppression d'une tâche lui rend son état exact.** Trouvé en lisant le code :
l'échange recréait une tâche supprimée depuis un instantané de huit champs gardé par l'écran —
sans son message, donc sans sa conversation, sans son état, sa source ni sa raison. Le dirigeant :
« il faut pouvoir redonner à la tâche l'état exact qu'elle avait avant ». L'instantané complet
est désormais gardé par le **journal**, dans l'entrée de la suppression, et relu de là
(`restoreTask`) : la tâche revient avec le même identifiant et retrouve son brouillon et ses
entrées de journal. *Écarté* : enrichir l'instantané que porte l'écran — il revient du
téléphone, il faudrait lui faire confiance pour la source et la raison d'une tâche. *Limite
assumée* : le journal d'un sujet part avec le sujet ; une tâche supprimée dont le sujet a été
effacé ensuite ne revient pas, comme les autres tâches de ce sujet. La feuille d'une tâche n'a
pas de geste d'annulation aujourd'hui : seul l'échange en propose un.

**Tranché en construisant, sur l'accord du dirigeant.**
- La nature tenue est une colonne **à part** de la nature de l'avis de tri, qui reste celle du
  dernier avis. Elle part de celle-ci, et l'ancien tri la tient à jour : les écrans de M32,
  livrés avant la bascule des testeurs, n'auront qu'une colonne à lire.
- La conversation d'une tâche est **déduite** du message par le domaine, jamais donnée par
  l'appelant. Elle se vide si la conversation disparaît (`SET NULL`) : une tâche survit à la
  suppression d'un canal ou d'une conversation e-mail vidée, comme avant.
- Les bornes de l'actualité (60 et 200 caractères) sont tenues par le domaine, qui coupe au mot
  entier plutôt que de refuser : une contrainte en base ferait échouer une lecture pour un
  caractère.

**Trouvé dans le code, laissé à la suite.** La feuille laisse toute tâche changer de sujet, alors
qu'une tâche née d'un message ne doit pas en changer seule (M33). `Action.subject_id` est
obligatoire : répondre depuis une tâche sans sujet n'a nulle part où s'écrire (M32, M33). Le
nettoyage peut effacer une conversation e-mail vidée dont une tâche dépend encore (M30.6).

### Le banc d'essai de la lecture : une commande, et ce qu'elle trouve d'emblée

**`tranché`** · Par le dirigeant, le 2026-12-02 — « oui pour tout » sur les huit points du plan
de M31.1 ; la palette, le même jour. Commande : `pnpm --filter web eval:lecture`.

**Le cœur de la lecture vit déjà là où elle tournera** (`apps/web/src/server/ia/lecture/`) : les
consignes, le schéma de sortie, le message creux, la proposition des candidats, le contexte de
l'appel et la fonction de décision, en modules purs repris de la dernière simulation. Seul le
banc les appelle ; aucun pipeline n'y touche. *Pourquoi* : les autres bancs importent le vrai
code ; un banc qui porterait sa copie mesurerait autre chose que ce qui tournera. M31.2 à M31.9
règlent chaque pièce contre lui. *Écarté* : tout garder dans `scripts/evaluation/` et déplacer
ensuite.

**Ce que la commande refuse, par le code et non par la consigne.** Plus de sept jours. Le détail
— les messages et ce que la lecture en fait, un à un — hors du compte d'un administrateur nommé :
sur le compte d'un testeur, elle ne rend que des agrégats. Un fichier de détail dans le dépôt.
Toute écriture en base : un test relit les fichiers du banc. Rejouer le courrier des testeurs
reste soumis à l'accord du dirigeant, passe par passe.

**Plus de fichiers extraits.** L'étude lisait des extractions posées dans un dossier temporaire,
à effacer après chaque passe. Le banc lit la base en direct et garde tout en mémoire ; pour la
production, `--production` prend l'adresse du rôle en lecture seule.

**Ce que le banc simule encore lui-même** : l'identité des conversations du nouveau modèle (M30.1,
M30.2) et leur actualité de départ (M30.7), calculées en mémoire tant qu'elles ne sont pas en
base. Les groupes WhatsApp restent hors du banc.

**Corrigé en construisant : le filtre de bruit se lit au journal.** Le plan proposait de rejouer
le vrai filtre plutôt que de relire ses avis. Sur le compte du dirigeant, cela n'écartait plus
aucun message : en production, le filtre conclut surtout sur l'**en-tête de désabonnement**, que
le webhook voit et que la base ne garde pas. Le banc lit donc ce que le filtre a conclu en
production, comme le faisait l'étude, et ne rejoue le filtre que là où le journal ne dit rien.

**Vérifié contre la passe 4**, sur le seul compte du dirigeant, sept jours, en production : 128
appels pour 0,067 €, soit 0,052 centime par appel (0,050 à la passe 4), 77 % de l'entrée relue en
cache (77 %) ; la production avait coûté 0,127 € sur les mêmes messages. Cette passe a précédé la
correction du filtre : cinq messages y ont été lus qui auraient été écartés sans appel.

**La palette : le cas a raison, les consignes sont à régler.** Le jeu de cas écrits donne cinq
réponses attendues sur six. Le sixième échoue à chaque essai (huit sur huit) : « Une palette de
frites est bloquée à Narbonne. Vous pouvez m'envoyer le BL signé ? » — l'exemple même de l'étude,
qui en attend un sujet avec sa tâche. La lecture répond : une tâche, sans sujet. Les consignes
lui donnent raison à la lettre — « réponds non quand une seule action règle la question : […]
envoyer un document demandé ». Tranché par le dirigeant : c'est un sujet. **Même quand une seule
tâche est demandée, un message ouvre un sujet si la chose est urgente et que ses conséquences
peuvent être lourdes.** Ce sujet ira le plus souvent dans un dossier que le dirigeant a déjà
créé — les gérants de magasins classent par magasin. Les consignes de l'ouverture se règlent
dans M31.6 ; d'ici là le banc signale le cas, et c'est voulu.

### Le sujet reste : c'est le liant entre les messages et les tâches

**`tranché`** · Par le dirigeant, le 2026-12-02, après avoir envisagé de le faire disparaître.

**Ce qui a été envisagé.** Un modèle à deux notions : le **dossier** pour classer, la **tâche**
pour agir. Le dossier devient le projet et embarque ses dossiers, ses conversations, ses tâches,
ses documents et ses automatisations ; les tâches urgentes remplacent les tickets. Les raisons :
la confusion entre dossier et sujet ; un sujet que les uns emploient comme un ticket (court
terme) et les autres comme un projet (long terme) ; deux besoins seulement chez les
utilisateurs, classer et agir.

**Ce que le compte du dirigeant en disait** (production, lecture seule, agrégats) : sur 37
sujets, 11 ont la forme d'un ticket — une conversation, deux tâches au plus, sept jours au plus
—, 9 celle d'un projet — plusieurs conversations, plus de sept jours —, 17 sont entre les deux ;
16 n'ont pas de dossier, et le compte n'a que 4 dossiers. Le même mot couvre bien deux usages.

**Pourquoi le sujet reste.** Le dirigeant a essayé le modèle sur plusieurs sujets : il a des
trous. Le sujet est le **liant** entre plusieurs messages et plusieurs tâches ; il assure leur
continuité. À mi-chemin entre la tâche, très atomique, et le dossier, macroscopique, c'est lui
qui donne un sens immédiat à l'activité en cours. La refonte M30 à M33 continue comme prévu.

**Gardé en réserve**, si la question revient — ce que le sujet porte et qu'il faudrait reloger :
il se ferme, quand un dossier ne se ferme pas ; il relie plusieurs conversations et plusieurs
tâches d'une même histoire ; il dit où on en est ; il décide de ce que Relvo garde (le nettoyage
à trente jours, les pièces stockées) ; il porte l'urgence. Et les questions restées sans
réponse : qui crée le dossier d'un projet, si Relvo ne doit pas recréer le sujet sous un autre
nom ; si un dossier se termine ; ce que Relvo garde quand rien ne se ferme.

### L'identité par personne, posée éteinte ; elle bascule avec la lecture

**`tranché`**, sauf les deux derniers points · Par le dirigeant, le 2026-12-02 — « oui pour A, B
et les 8 points » du plan de M30.1, M30.2 et M30.7.

**A. L'identité ne bascule jamais sans la lecture.** L'ordre prévu basculait l'identité du
compte du dirigeant avant la lecture. Or un sujet ouvert « écoute » sa conversation : tout
message qui y entre le rejoint. Avec une conversation par personne, tous ses e-mails, quel
qu'en soit l'objet, entreraient dans ce sujet — le défaut que la refonte corrige, en pire. Une
seule date sur le compte, `bascule_at`, allume donc les deux ensemble. *Écarté* : basculer
l'identité seule, comme l'ordre du sprint le disait.

**B. La conversation d'une personne traverse les boîtes.** L'épique dit « toutes les boîtes du
compte sont vous » ; le code donne une boîte à chaque conversation, et supprimer cette boîte
effaçait la conversation entière. Tranché : on suit l'épique. La conversation porte la boîte de
son dernier message reçu — c'est de là qu'on répond — et supprimer une boîte n'emporte que ses
messages. Un fil à plusieurs, lui, reste propre à sa boîte : le fournisseur numérote les fils
boîte par boîte. *Trouvé au passage* : l'ancienne clé ne contenait pas la boîte non plus ; la
suppression d'une boîte pouvait déjà emporter les messages d'une autre. C'est corrigé pour tous.

**Ce qui est posé, éteint pour tous.** La règle (`domain/identite-email.ts`) : avec une personne,
son adresse ; à plusieurs, le fil ; le fil décide. La réception, la garde « ignorer, c'est ne
plus importer » et la reprise rangent par la même fonction. La reprise (`domain/reprise.ts`) se
calcule sans rien écrire et se simule par `pnpm --filter web reprise:simuler`. Aucune exécution :
le passage réel et le script qui le défait se construisent avec la bascule. Le retour arrière
est tranché : le journal note d'où vient chaque message, les anciennes conversations vidées ne
sont pas gardées — le nettoyage du matin les effacerait de toute façon.

**Deux écarts au plan.** Il annonçait une seule colonne ; il y en a deux, dans la même
migration : le message garde **à qui il est parti** (`recipients_raw`), sans quoi une réponse à
un seul, restée dans le fil, ne dirait plus à qui elle est allée. Et l'objet tient lieu de fil
un peu plus largement que dans la simulation de l'étude : une réponse à un seul sans identifiant
de fil rejoint le fil de même objet dont son correspondant fait partie.

**Simulé sur le seul compte du dirigeant**, en production, lecture seule : 280 conversations
e-mail en deviennent 136 — 57 avec une personne, 79 fils — pour 379 messages ; 42 en regroupent
plusieurs d'avant, jusqu'à 13 ; 105 conversations ignorées en deviennent 57, et 13 redeviennent
actives parce qu'une autre de la même personne ne l'était pas ; 59 reçoivent une actualité de
départ ; 88 tâches suivent leur message. Aucun compte de testeur n'a été lu.

**À trancher — l'agrégateur ne donne pas de fil.** L'épique compte sur « le fil du fournisseur ».
Seul le relais Gmail en donne un. Pour une boîte reliée par l'agrégateur, la colonne porte
l'identifiant du message auquel on répond : absent du premier message, différent à chaque
réponse (`PITFALLS.md` #85). Sur le compte du dirigeant : 40 e-mails sur 41 ont un vrai fil sur
la boîte du relais, 69 sur 338 un signal sur celle de l'agrégateur. La mesure de l'étude — 13 %
d'e-mails à plusieurs sans identifiant de fil — additionnait les deux. Posé en attendant, comme
l'épique le prévoit pour le cas sans identifiant : sur ces boîtes, l'objet tient lieu de fil.
Trois issues : s'en tenir là ; ne basculer un compte qu'une fois ses boîtes passées au relais
(M24.9) ; chercher chez l'agrégateur un vrai identifiant de fil. ⚠️ Une boîte passée de
l'agrégateur au relais garde l'ancien signal sur ses anciens messages : la reprise devra les
distinguer.

**À trancher — « vous », quand le dirigeant reçoit par un alias.** Sur le compte du dirigeant,
50 des 79 fils « à plusieurs » ont parmi leurs participants une adresse d'un de ses propres
domaines, soit 146 messages sur 219 ; 50 fils n'ont qu'un message. Le plus souvent ce n'est pas
un tiers : c'est un alias ou une redirection du dirigeant, que Relvo ne connaît pas comme boîte.
Un e-mail de Karim reçu par cet alias devient alors un fil à lui seul, au lieu d'entrer dans la
conversation de Karim. À décider avant toute bascule : ce qui compte comme « vous » au-delà des
boîtes reliées — les adresses par lesquelles une boîte reçoit, une liste que le dirigeant
confirme une fois, ou tout son domaine. La simulation compte ces fils.

### Une lecture, un appel : le cadre repris des règles du pipeline

**`tranché`** · Par le dirigeant, le 2026-12-02 — « oui pour les 9 points » du plan de M31.2.

**Ce que le cœur de la lecture ignorait.** Repris tel quel du script de l'étude, il laissait de
côté trois règles que le pipeline tient déjà, chacune payée par un retour de testeur. *L'heure* :
il datait tout en UTC, et une tâche n'avait qu'un jour (`PITFALLS.md` #55). *Les messages sont
des données* : ils partaient sans délimiteurs, avec leurs citations de réponse et leurs
signatures. *La tâche* : un titre et une date, là où le produit écrit un type, une heure, une
raison et des décisions avec leurs réponses suggérées. L'appel est donc rebâti sur les briques
du pipeline (`blocMessage`, la couche Instant, l'en-tête du compte), et la tâche rendue est
celle de la structuration, moins la provenance — la lecture ne lit ni précédent ni document.

**Le cadre.** Le message système est les consignes, identiques pour tous les comptes. Le
message suivant s'ouvre sur le compte — le dirigeant, ses boîtes, son secteur, ses dossiers par
leur chemin, dans un ordre stable — puis vient tout ce qui change. La clé de cache est celle du
compte, comme pour les autres appels, et la taille de la partie fixe est rendue avec la mesure.
Reçu ou envoyé, e-mail ou salve : le même appel.

**Mesuré**, sur le seul compte du dirigeant, la même fenêtre de sept jours, en production et en
lecture seule : 128 appels pour 0,072 € (0,067 € avant), l'entrée passe de 2 700 à 3 500 jetons
en moyenne et la part relue en cache de 77 % à 81 % — toute la partie fixe est relue. Les six
cas écrits : cinq justes, la palette toujours en échec (M31.6).

**Ce que la mesure a failli faire croire.** La première passe créait 22 tâches, contre 33 le
matin. Quatre autres passes ont cherché la cause sans la trouver ; l'ancien code, rejoué sur la
même fenêtre, en a donné 28. L'écart d'une passe à l'autre, à code identique, est du même ordre
que l'effet cherché (`PITFALLS.md` #86). Ce qui reste : 22 et 23 tâches sur deux passes du
cadre livré, 24 à 25 sur trois variantes d'essai, contre 28 et 33 sur deux passes de l'ancien —
et presque toujours une seule tâche par e-mail ou par salve (une exception sur cinq passes), là
où l'ancien cadre en créait parfois deux ou trois. Ni le nettoyage des messages, ni
l'identité du dirigeant, ni la phrase des consignes, ni le schéma de la tâche ne l'expliquent
seuls. **À regarder dans M31.7**, sur des décisions relues : un message qui demande plusieurs
choses doit donner plusieurs tâches.

**Laissé pour la suite.** *Les socles de secteur* (restauration, bâtiment) ne sont pas donnés à
la lecture : ils disent ce qui est urgent dans le métier, mais leurs exemples sont écrits pour
le tri — à récrire dans M31.6, avec la règle de la palette. *L'identité du banc* : il calcule
encore la sienne, à rebrancher sur la règle livrée au début de M31.3. *Le frontmatter de M31*
reste « a-faire » : la page de suivi n'admet qu'une épique publique en cours, et c'est M30.

### Ce qui ne coûte aucun appel, et le banc sur la règle livrée

**`tranché`**, sauf « réponse à un message précis » · Par le dirigeant, le 2026-12-02 — « oui
pour les 9 points » du plan de M31.3.

**Une seule fonction dit si un appel est utile**, dans cet ordre : la conversation est ignorée
(rien ne s'importe), le filtre de bruit a tout écarté, le message est creux, sinon on lit.

**L'expéditeur déjà jugé, c'est sa conversation ignorée.** Avec une conversation par adresse, il
n'y a pas de mémoire d'expéditeur à tenir à part : la garde de réception suffit. Dans l'étude,
cette économie reposait sur un état de départ — une adresse écartée au moins deux fois par
Relvo, jamais suivie, partait ignorée. La règle tranchée pour la reprise est plus stricte :
ignorée seulement si toutes ses anciennes conversations l'étaient. *Gardé* : la règle de la
reprise. Un expéditeur qui redevient actif est relu deux fois au plus, puis la série de « rien à
faire » le fait taire de nouveau.

**Le message creux, précisé.** Il se reconnaît aussi par e-mail, une fois nettoyé de ses
citations et de sa signature — « Merci beaucoup », suivi de tout le fil cité. Et **jamais quand
la conversation porte une tâche ouverte** : un « oui » peut la régler, et sans appel la lecture
ne le verrait pas. *Écarté* : la règle de l'étude, qui ne regardait que WhatsApp et ignorait les
tâches.

**Le banc n'a plus de règle à lui.** Son état de départ est le plan de la reprise, et chaque
e-mail de la fenêtre est rangé par la fonction de la réception (`PITFALLS.md` #87). Sur le seul
compte du dirigeant, sept jours, en production et en lecture seule, deux passes :

- 125 appels pour 0,070 € ; huit e-mails ne sont plus importés (cinq avant), quatre événements
  creux ;
- **deux tiers à trois quarts des e-mails ou salves restent sans sujet** (67 % et 78 %), contre
  la moitié avant le rebranchement ;
- l'écart est sur les **e-mails à plusieurs** : sur 50, la production en avait rangé 46 dans un
  sujet ouvert ; la lecture en range 2 puis 15. Six seulement arrivent dans une conversation
  qui a une actualité de départ ou dont le fil est déjà rangé ; les autres n'ont que la
  liaison, qui n'a qu'une chance — au premier message du fil — et n'a rattaché qu'un message,
  puis deux. Les messages suivants prolongent alors une actualité sans sujet, et y restent.

Les chiffres de l'étude sur la continuité et la liaison des e-mails valaient pour l'identité que
le banc calculait alors, pas pour celle qui est livrée.

**À trancher — « réponse à un message précis ».** L'épique demande que le code donne ce fait à
la lecture. La base ne le sait pas : l'identifiant de parent que l'agrégateur envoie ne
correspond à aucun message enregistré (0 sur 42 sur le compte du dirigeant), le relais ne garde
que le fil, et la citation d'un message n'est gardée que dans les groupes WhatsApp (aucune sur
841 messages en tête-à-tête). Le donner demande que la réception garde le message auquel on
répond — une colonne, et un changement des deux fournisseurs. À décider : le construire, ou s'en
tenir à « même fil ».

**Tranché dans M31.5 (entrée suivante) — la liaison n'a qu'une chance par fil.** Les candidats larges ne partent
que pour une conversation neuve ou un nouveau fil : c'est l'économie de l'étude. Si le premier
message ne se relie pas, les suivants ne reverront plus ces candidats. Une piste : les redonner
tant que l'actualité de la conversation n'a pas de sujet. Deux passes ont aussi montré trois
liens dits forts par le modèle et non retenus par le code, à lire avec M31.9.

### La liaison : des candidats qui repartent, et de quoi nommer la chose commune

**`tranché`**, sauf le seuil du lien fort · Par le dirigeant, le 2026-12-02 — « oui pour les
9 points » du plan de M31.5.

**D'abord une mesure, sans modèle.** Sur le seul compte du dirigeant, sept jours, en lecture
seule : des 46 e-mails à plusieurs que la production avait rangés dans un sujet d'avant la
semaine, six arrivaient par l'actualité de leur conversation, un par un candidat du même
contact, trente par un candidat large, neuf par aucun indice. Et si chaque message était rangé
comme la production l'a fait, 36 arriveraient par l'actualité : **seul le premier message d'un
fil a besoin de la liaison**, une dizaine de décisions sur la semaine. Les candidats étaient
donc bien proposés ; c'est le jugement qui ne suivait pas, puis la question n'était plus posée.

**Les candidats larges repartent tant que l'actualité n'a pas de sujet.** *Écarté* : l'économie
de l'étude — seulement pour une conversation neuve ou un nouveau fil —, qui ne laissait à la
liaison qu'une chance par fil. Dès que l'actualité a un sujet, seuls les sujets du même contact
sont proposés, comme avant.

**Un candidat arrive avec de quoi nommer la chose commune** : son résumé entier (trois cents
caractères, contre cent vingt) et les objets des e-mails qu'il porte déjà, deux au plus — ceux
qui ressemblent au nouveau message d'abord.

**Même contact et mêmes participants sont deux indices.** Le même contact est la personne avec
qui l'on parle — l'interlocuteur, ou l'expéditeur dans un fil à plusieurs. Un autre participant
du fil qui figure dans le sujet pèse moins, et ne fait proposer le sujet qu'avec les candidats
larges, jamais passé trente jours. Le code rangeait les deux sous « même contact ».

**La décision dit pourquoi un lien dit fort ne rattache pas** : le sujet désigné n'a pas été
montré, c'est celui de l'actualité, la chose commune n'est pas nommée, le message est creux, la
conversation est personnelle, ou la continuité l'emporte.

**Le banc dit le rappel**, contre la production : pour chaque lecture qu'elle avait rangée dans
un sujet d'avant la fenêtre, ce sujet a-t-il été montré, par quel chemin, et qu'en a dit le
modèle. La production n'a pas raison d'office — elle rattache sur un titre proche, et c'est ce
que les testeurs reprochent — : c'est une mesure de l'écart, pas une note.

**Mesuré**, trois passes de la même fenêtre sur le seul compte du dirigeant, contre les deux
d'avant (`PITFALLS.md` #86) :

| | Avant (deux passes) | Maintenant (trois passes) |
|---|---|---|
| Lectures où un candidat est montré | 26, relevé sur une passe | 41 · 43 · 49 |
| Entrées par liaison | 1 · 2 | 5 · 6 · 3 |
| E-mails à plusieurs rangés dans un sujet, sur 50 | 2 · 15 | 22 · 32 · 12 |
| E-mails ou salves laissés sans sujet | 78 % · 67 % | 69 % · 51 % · 70 % |
| Coût des sept jours | 0,070 € | 0,075 € · 0,072 € · 0,072 € |

Les passes s'écartent encore beaucoup, et pour une raison lisible : une trentaine d'e-mails à
plusieurs suivent **un seul jugement**, celui du premier. Dit fort, tout le fil rejoint le sujet
de la production (deuxième passe) ; dit faible, il ouvre un sujet « proche de » ou reste sans
sujet (les deux autres). Quand le sujet de la production était montré comme candidat — 27 à 31
lectures —, le modèle l'a désigné avec un lien fort 0, 4 et 1 fois ; faible, 8, 6 et 7 fois ;
il n'en a désigné aucun 18, 14 et 21 fois.

**À trancher — le seuil du lien fort.** Le texte de la question est celui de l'étude, inchangé.
Qui a raison sur ces lectures, la production ou la lecture, ne se lit pas dans des agrégats : le
dirigeant relit les 41 lectures de sa semaine où un candidat était montré, puis le texte se
règle sur plusieurs passes. À aligner alors : la question cite encore quatre indices, sans
« mêmes participants » ni les objets montrés.

**À trancher avec lui — faible ou nul.** Le texte dit « faible » quand « l'interlocuteur est le
même, sans chose commune à nommer » ; l'exemple de l'étude dit « nul » pour un e-mail de Karim
sur ses tarifs, qui n'a rien de commun avec la palette. Les deux cas écrits ajoutés le
montrent, rejoués six fois : les tarifs sont dits nuls cinq fois et faibles une fois ; les
livraisons de décembre, faibles quatre fois et nulles deux. Or c'est cette frontière qui pose
la ligne « proche de » sur un sujet (M32.13). Le fil du transporteur, lui, est dit fort six fois
sur six.

**Ce que la tranche a vu, et laisse.** *Continuité (M31.4)* : sur WhatsApp, le sujet de la
production n'est plus que « sujet précédent » dans 16 à 40 lectures, et n'est presque jamais
repris — la production gardait tout le fil dans le sujet qu'elle écoutait. *Neuf e-mails à
plusieurs* que la production avait rangés sans aucun indice que le code connaisse — ni contact,
ni société, ni objet. *Le coût sur un compte chargé* n'est pas mesuré : sur celui du dirigeant,
un à deux candidats par lecture ; un compte à plus de cent sujets en montrerait jusqu'à huit, et
cette partie de l'appel n'est pas relue en cache. *« Proche de »* n'a pas de colonne : elle
vient avec M31.9.

### La continuité : une actualité sans sujet ne ferme plus la porte des sujets précédents

**`tranché`** · Par le dirigeant, le 2026-12-02 — « oui pour les 8 points » du plan de M31.4.
Le même jour, il a demandé que la suite de M30 à M33 se développe sans plan à valider, et de
n'être interrompu que sur un point bloquant : les décisions de détail prises depuis sont
consignées ici, avec leur raison.

**Le trou du chemin.** Quand une salve prolongeait fortement une actualité sans sujet, les
sujets précédents de la conversation étaient hors d'atteinte : la question 1 ne les demandait
que si la continuité n'était pas forte, et la liaison les exclut — ils ne sont pas « ailleurs ».
Le schéma de l'étude envoie ce cas à la liaison sans voir qu'elle ne les propose pas. Compté
sur une passe du compte du dirigeant : 18 des 40 salves WhatsApp que la production avait rangées
dans un sujet devenu « sujet précédent ». *Retenu* : la question des sujets précédents reste
posée quand l'actualité n'a pas de sujet, avec la même exigence de preuve citée ; le sujet
repris emporte les messages de cette actualité, comme le fait la liaison. *Écarté* : verser ces
sujets dans les candidats de la liaison, moins exigeante.

**Forte seulement sur un lien cité, tenu par le code.** La décision acceptait « forte » sans
lien. Elle l'exige, comme elle exige la preuve d'un précédent et la chose commune d'une liaison.

**Le fil déjà rangé part de son sujet** (`partirDuFil`) : dans une conversation sans actualité,
le sujet du fil fait l'actualité de départ, sans appel ; il n'y entre que sur une continuité
forte. La règle vivait dans le banc (`PITFALLS.md` #87).

**Un sujet précédent est montré comme un candidat** : son résumé entier, et la date où il a
bougé.

**Mesuré**, sur le seul compte du dirigeant, la même fenêtre : trois passes, puis une de
contrôle après avoir reformulé la question. Le sujet précédent que la production avait choisi
est repris deux ou trois fois par passe (sur 12 à 22 lectures), contre zéro à deux avant. La
part laissée sans sujet ne bouge pas au-delà du bruit entre passes (77 %, 50 %, 71 %, puis
40 %). Le trou est fermé, mais l'effet est petit : quand la question est posée sur une actualité
sans sujet que la salve prolonge, le modèle ne reprend le plus souvent pas le sujet précédent
(13, 3 et 10 fois). Qui a raison ne se lit pas dans des agrégats.

**La formulation compte.** La première phrase écrite pour la question — une incise dans une
incise — donnait le cas écrit « retour » juste quatre fois sur six ; dite en deux cas séparés,
neuf fois sur neuf. C'est la seconde qui est livrée.

**Douze cas écrits.** Quatre de plus, un par règle : la suite (une réponse prolonge l'actualité
et entre dans son sujet), le thème voisin (il n'entre pas), le fil déjà rangé, le retour au
sujet précédent. Rejoués trois fois : dix ou onze justes ; la palette reste en échec (M31.6),
les tarifs hésitent encore entre lien nul et lien faible.

**Laissé pour M31.6.** Une quarantaine de lectures prolongent fortement une actualité sans
sujet, et le modèle juge presque toujours que l'échange ne mérite pas de sujet — même au
cinquième message. « Cela va se suivre » devrait se lire aussi de ce qui s'est déjà suivi.

### L'ouverture, et ce que la relecture a montré

**`tranché`** par délégation · Le 2026-12-02, le dirigeant a autorisé la lecture du détail des
décisions sur son compte, et de préférence sur celui d'un testeur qu'il a nommé, plus proche de
l'usage réel. Trois jours de ce compte ont été rejoués deux fois, en lecture seule, le détail
gardé hors du dépôt puis effacé ; rien de son courrier n'est écrit ici.

**Là où la lecture s'écarte de la production, c'est elle qui a raison.** Un échantillon relu de
ce que la production gardait dans le sujet en cours et que la lecture en sort : des messages
sans rapport avec ce sujet — un autre local, un autre contrat, une revue de presse —, versés là
parce que le fil était écouté. C'est le mélange que les testeurs reprochent. Les liaisons
relues rattachent à bon escient, neuf fois sur onze ; les sujets ouverts sont de vrais sujets.
Le seuil du lien fort reste donc celui de l'étude.

**Un quart des appels lisait des notices d'appel.** Sur ce compte, 89 événements sur 354 ne
sont que des notices de la messagerie — appel vocal reçu, terminé, manqué — ou des messages
vides. La règle du message creux ne les arrêtait pas, la conversation portant une tâche
ouverte. *Retenu* : une salve sans rien à lire ne coûte aucun appel, tâche ouverte ou non.
324 appels deviennent 241, pour 0,143 € au lieu de 0,174 € — la production en avait dépensé
0,241 € sur les mêmes messages.

**L'urgence est un quatrième critère, regardé d'abord.** La palette est tranchée depuis M31.1 :
une seule tâche suffit quand la chose est urgente et lourde de conséquences. Écrit après les
trois autres critères, il ne prenait pas : « envoyer un document demandé » figurait dans les
exemples du non, et l'emportait. Placé en tête de la question, il prend — la palette est juste
trois fois sur trois — sans ouvrir à tort : un sujet sur vingt-deux sur le compte chargé, aucun
sur celui du dirigeant.

**Faible ou nul.** *Retenu* : le même interlocuteur ou la même société, seuls, ne font pas un
lien — c'est « nul ». Le texte disait « faible », l'exemple de l'étude « nul » ; or « faible »
pose la ligne « proche de » sur le sujet qui s'ouvre. Dans la continuité aussi, « le même
interlocuteur » sort de la définition de « faible » : dans une conversation, il l'est toujours.

**Les instructions du dirigeant entrent dans la partie fixe** : les notes qu'il a écrites pour
tout son compte, bornées en longueur, relues en cache. Celles des dossiers attendent M31.12.

**Regardé, laissé.** *Un échange qui se prolonge sans sujet* ne mérite pas un sujet du seul
fait qu'il dure : relus, ce sont des validations du quotidien avec un collaborateur, une tâche
chacune. *Une pièce reçue sans un mot* ouvre parfois un sujet pour un document qui n'a rien
d'officiel : à resserrer si l'usage le montre. *Les tâches* : la lecture en crée pour des
riens (« regarde ton agenda ») — c'est M31.7.

### L'action et la résolution, relues

**`tranché`** par délégation · Le 2026-12-02. Trois jours du compte du testeur nommé par le
dirigeant, rejoués deux fois, le détail lu puis effacé.

**Ce qui n'est pas une tâche du dirigeant.** La lecture créait des tâches pour ce qu'un
collaborateur demandait à toute l'équipe, pour les conseils d'une notification automatique
(« si ce n'est pas vous, changez votre mot de passe »), pour ce qui se règle en lisant le
message. La question le dit désormais : 64 tâches deviennent 44 sur les mêmes messages, et les
vingt qui disparaissent étaient de ce bruit — vérifié une à une. La production en avait créé 72.

**« Jamais une tâche déjà ouverte », tenu par le code.** Le modèle a recréé une même tâche à
deux salves d'écart. La décision écarte un titre déjà ouvert dans la conversation, montré ou
non, et un titre rendu deux fois — à la casse, aux accents et à la ponctuation près, pas plus :
deux formulations différentes de la même action passent encore.

**La résolution tient.** Les tâches cochées le sont à bon escient — presque toujours sur un
message envoyé par le dirigeant. Quand un message relance une tâche déjà ouverte, la lecture
n'en crée pas une seconde.

**Laissé.** *Une conversation personnelle ne crée aucune tâche*, comme l'étude l'a écrit — un
ami qui attend une réponse n'en fait pas naître. *Les tâches d'un sujet nées dans une autre
conversation* ne sont pas montrées à la lecture : elle ne peut pas les cocher.

### La lecture écrit, et garde la preuve

**`tranché`** par délégation · Le 2026-12-03, en construisant M31.9. Rien n'est branché.

**La preuve vit sur le message.** Deux colonnes — le chemin, et le lien cité ou la chose commune
nommée — plutôt que le seul journal : le journal d'un sujet part avec lui, et le taux de
rattachements déliés par chemin (M31.13) se compte sur les messages. Un rattachement à un sujet
existant sans preuve est refusé par le domaine.

**La base efface une preuve périmée.** Six fonctions écrivent déjà le sujet d'un message
(délier, ranger à la main, balayer une écoute…), et M30.5 en ajoutera. Plutôt que de compter sur
chacune, un trigger efface le chemin et la preuve dès que le sujet d'un message change sans
qu'ils soient récrits — l'effacement du sujet compris. Tenu par un test.

**La table de liaison reste, comme inventaire.** L'appartenance vit sur le message, mais la
fiche d'un sujet liste ses conversations par la table de liaison : l'écriture y pose une ligne
quand un sujet prend pour la première fois un message d'une conversation, ancrée à ce message.
Elle ne range plus rien pour un compte basculé — c'est au branchement de le garantir.

**Le début de l'actualité est une colonne.** « Le sujet emporte les messages de l'actualité
qu'il continue » demande de savoir lesquels : ceux arrivés depuis son début, sans sujet, non
ignorés. Leurs pièces et leurs tâches suivent.

**Un message creux ne touche pas la mémoire.** Le banc d'essai ouvrait une nouvelle actualité à
tout message sans continuité forte, creux compris : un « merci » coupait l'échange en deux. La
règle du domaine, que le banc suit désormais, ne récrit rien pour un creux.

**Le critère d'ouverture reste au journal**, avec les réponses du modèle : il sert à régler la
lecture, pas à l'écran.

**Une tâche suit le dernier message reçu de la salve lue** — le modèle ne dit pas lequel.

**Relvo ne propose de valider que si plus rien n'est ouvert** dans le sujet, et jamais dans la
lecture qui vient d'y créer une tâche.

**Un sujet fermé entre la lecture et l'écriture** n'est pas une erreur : les messages restent
sans sujet, la tâche vit dans la conversation, le résultat le dit.

**Laissé au branchement (M31.10).** La réception d'un compte basculé range encore par l'écoute
(`createMessage`) : à couper pour lui, sans quoi la ligne de liaison ferait entrer tout message
suivant dans le sujet. Les pièces de messagerie d'un message rattaché sont à compléter
(`server/medias.ts`). Une lecture qu'un fournisseur rejoue ne doit pas s'appliquer deux fois.
Ce qu'un envoi coche et l'attente qu'un message reçu lève se jouent aujourd'hui à la création
du message, quand il a déjà son sujet. **Laissé à M31.12** : la fiche du contact, que
l'ouverture d'un sujet créait.

### Le branchement, éteint

**`tranché`** par délégation · Le 2026-12-03. Aucun compte n'est basculé : rien ne change pour
personne tant que le dirigeant n'a pas dit de basculer le sien.

**Les anciens pipelines passent la main, les points d'appel ne bougent pas.** Le tri et la
relecture sont appelés d'une demi-douzaine d'endroits (réception, webhook de la messagerie,
rattrapage, retour d'une conversation ignorée, envoi). Plutôt que de modifier chacun, c'est
`trierConversation` et `relireSujet` qui, pour un compte basculé, appellent la lecture. Pour
les autres comptes, le chemin est le même qu'avant, à une lecture de la bascule près.

**Une salve se lit une fois.** La conversation garde jusqu'où la lecture a lu. Sur la
messagerie, la lecture attend la fin de la salve comme le tri, puis lit ce qui est entré depuis
ce repère, dans la fenêtre d'une salve mesurée sur la date des messages. Par e-mail, chaque
message se lit seul, et c'est le journal qui dit qu'il l'a été.

**Les groupes ne changent pas**, même sur un compte basculé : ils gardent leur écoute et leur
lecture du jour (M31.11).

**Un message déjà rangé ne bouge pas.** Une réponse envoyée depuis la fiche d'un sujet porte ce
sujet ; la lecture la lit — elle coche, elle crée — sans la déplacer ni ouvrir un autre sujet.

**Le filtre de bruit écrit encore l'avis de tri** (`recordTriageVerdict`) : c'est lui que
l'écran des conversations ignorées montre aujourd'hui.

**À surveiller à la bascule du compte du dirigeant.**

- *Le pipeline n'a jamais tourné de bout en bout* : ses morceaux sont testés, pas leur
  enchaînement avec la base et le modèle.
- *Deux e-mails d'une même personne arrivés ensemble* se lisent en parallèle : chacun voit la
  même actualité, et tous deux peuvent ouvrir un sujet.
- *Ce qu'un envoi cochait et l'attente qu'un message reçu levait* se jouaient à la création du
  message, quand il avait déjà son sujet : pour un compte basculé il n'en a plus à ce moment.
  La lecture coche ce que le message montre accompli ; le marqueur « En attente » n'est plus
  tenu (M31.12 le reprend).
- *La règle « expéditeur déjà écarté »* du tri (une adresse ignorée plusieurs fois) n'est pas
  reprise : la série d'ignorance en tient lieu.
- *Aucun plafond de dépense* n'arrête la lecture (M14.5).

### Plus de second appel

**`tranché`** par délégation · Le 2026-12-03, en construisant M31.12.

**La lecture n'y perd pas.** Les consignes passent de 2 889 à 3 379 jetons estimés. Sur les
mêmes fenêtres qu'avant :

| | Avant M31.12 | Après | Production |
|---|---|---|---|
| Compte du dirigeant, 7 jours — appels | 121 à 125 | 123, 123 | 146 |
| — coût | 0,072 à 0,075 € | 0,087 €, 0,086 € | 0,127 € |
| — sujets ouverts | 4 à 6 | 5, 5 | — |
| — tâches créées | 21 à 27 | 18, 24 | 35 |
| Compte du testeur nommé, 3 jours — appels | 240 | 241 | 313 |
| — coût | 0,142 € | 0,166 € | 0,241 € |
| — sujets ouverts | 21 | 22 | — |
| — tâches créées | 44 | 48 | 72 |

Les réponses aux cinq questions se répartissent comme avant, dans l'écart d'une passe à
l'autre. La lecture coûte 15 % de plus, et reste un tiers sous la production : le second appel
ne revient pas.

**La question de Relvo reste au journal.** La structuration ne la matérialisait pas non plus :
elle est gardée avec les réponses du modèle, rien ne s'affiche.

**Le registre d'étiquettes est montré entier**, candidates comprises, comme la structuration
le faisait ; soixante clés au plus. Une clé hors registre est écartée par le domaine.

**La fiche du contact naît avec le sujet**, pas avec la conversation : une fiche par
expéditeur de publicité encombrerait l'annuaire. Elle se complète ensuite à toute lecture, sujet
ou non, tant que le dirigeant ne l'a pas vérifiée. Jamais dans un fil à plusieurs.

**L'attente se lève quand la lecture dit le sujet en cours**, et ne se pose que si le tiers
est nommé. La priorité suit l'urgence dans les deux sens. Ni l'une ni l'autre ne touche un
sujet que le message portait déjà.

**La prochaine étape et l'échéance ne s'écrivent plus.** La fiche d'un sujet les lit de ses
tâches ouvertes quand aucune n'est écrite — la tâche datée la plus proche, sinon la plus
ancienne. L'échange avec Relvo lit encore les colonnes : à reprendre avec M33.

**Les sujets validés semblables** ne sont plus lus à l'ouverture : la lecture ne les a jamais
reçus, rien à retirer.

### La reprise s'écrit, et se défait

**`tranché`** par délégation · Le 2026-12-03, en construisant le passage réel de M30.7. Rien
n'est exécuté : aucun compte n'est basculé.

**Des conversations neuves, pas des lignes réemployées.** Chaque conversation regroupée naît ;
celles d'avant sont effacées une fois vides. Toutes les conversations e-mail d'un compte
changent donc d'identifiant le jour de sa bascule : un lien gardé vers l'une d'elles ne mène
plus nulle part. Réemployer une ligne n'en aurait sauvé qu'une par personne, au prix d'une
annulation à deux régimes.

**Une transaction par conversation regroupée**, pas une pour le compte : un passage interrompu
laisse un compte cohérent et se reprend en le relançant — le plan sait partir de conversations
qui existent déjà. **Le compte bascule après le gros du passage**, jamais avant : la lecture ne
tourne pas sur un compte à moitié repris. Un tour de plus reprend ce qui est arrivé entre-temps.

**Une conversation d'avant n'est effacée que vide.** Un e-mail arrivé pendant le passage la
garde ; le tour suivant la reprend. C'est la seule garde contre une perte, et elle est dans
l'instruction qui efface.

**Le journal garde la ligne entière** de chaque conversation d'avant, ses liens aux sujets, et
l'origine de chaque message et de chaque tâche. Défaire repart de là, et rend les mêmes lignes,
identifiants compris — tenu par un test qui compare colonne pour colonne.

**Les liens aux sujets** : un par sujet que la conversation regroupée porte, ancré à son premier
message, comme la lecture les pose. Un lien d'avant dont le sujet ne porte aucun message suit
la conversation où va le message le plus récent, sans ancre : c'est par lui que la fiche du
sujet sait par où répondre.

**Ce qui se fond.** Ce qui n'a pas été importé s'additionne, que la conversation regroupée soit
ignorée ou non. Le dernier avis de tri est le plus récent. La série de « rien à faire » repart
de zéro. Le titre d'une personne est sa fiche, sinon le nom sous lequel elle écrit, sinon son
adresse — que la réception remplace au premier e-mail qui porte un nom.

**La messagerie reçoit aussi son actualité de départ.** Une conversation WhatsApp en
tête-à-tête ne change pas d'identité, mais la lecture y cherche la même mémoire : le sujet
ouvert le plus récent, comme le banc d'essai le suppose depuis M31.3. Un groupe garde son
écoute.

**Défaire ne rend pas tout.** Les sujets et les tâches que la lecture a écrits depuis la
bascule restent. L'actualité des conversations s'efface. Une conversation ignorée APRÈS la
bascule ne le reste pas : celles d'avant reviennent avec leur état d'avant. Un e-mail arrivé
depuis se range par l'objet et ses destinataires, relus du message.

**Répété sur une copie.** Le squelette des conversations e-mail du compte du dirigeant — sans
le contenu des messages —, copié de la production en lecture seule dans la base locale, puis
effacé :

| | |
|---|---|
| Conversations e-mail | 278 → 135 |
| Messages déplacés, mal rangés, sujet changé | 375, 0, 0 |
| Tâches qui suivent leur message | 88 sur 88 |
| Ignorées, actualités de départ | 56, 59 — celles du plan |
| Durée de la bascule, de l'annulation | moins de 5 s, moins de 7 s |
| Journal | 135 entrées, 478 Ko |
| Après annulation : conversations différentes, messages ou tâches ailleurs, liens perdus | 0, 0, 0 |

Cinq personnes sur cinquante-six gardent leur adresse pour titre, faute de nom.

**À surveiller à la bascule réelle.** La base de production n'a ni `tasks.conversation_id` ni
`messages.recipients_raw` : la répétition a posé la première comme la migration de M30.4 le
fera ; la seconde n'existe que pour les messages reçus après le déploiement. Les bornes du
passage — vingt mille conversations, cent mille messages — arrêtent un compte plus gros au lieu
de le tronquer.

### Tout le monde bascule à la mise en production

**`tranché`** par le dirigeant · Le 2026-12-03, une fois les quatre épiques construites.

**La décision.** Tous les testeurs passent au modèle « une conversation par personne » et à la
lecture en cinq questions **à la même mise en production, d'eux-mêmes**. Pas de bascule compte
par compte, pas d'accord demandé à chacun, pas deux systèmes côte à côte : les testeurs de la
bêta participent aux évolutions, et ce sont leurs retours qui comptent. S'il fallait revenir à
l'ancien, ce serait par une branche à part.

**Ce que cela défait.** Le brief de la refonte voulait le compte du dirigeant d'abord, puis les
testeurs un à un. C'est levé. La reprise reste simulée et répétée avant d'être exécutée ; elle
ne l'est plus compte par compte en production.

**Comment.** Aucune commande à lancer. Un compte d'avant bascule à la première de trois
occasions : un message lui arrive, son dirigeant ouvre l'application, un cron passe. Un compte
naît basculé. Le passage est sous verrou, se reprend s'il s'interrompt, et journalise un échec.

**Ce qui n'est pas retenu.** La bascule pendant la construction du déploiement : l'ancienne
version sert encore pendant ce temps et rangerait le courrier par l'ancienne règle dans un
compte déjà repris. Une commande à lancer après le déploiement : ce n'est pas « d'eux-mêmes ».

**Le retour.** `defaireLaBascule` et `reprise:defaire` sont retirées de `main` : avec la
bascule automatique, un compte défait rebasculerait aussitôt. La branche `ancien-systeme`
garde l'état d'avant — les deux modèles et la commande qui défait. Le journal de chaque
passage (`reprise_conversation`) reste écrit.

**L'ancien chemin** — l'identité par objet, le tri et la relecture d'une conversation avec une
personne — ne sert plus que pour un compte dont le passage aurait échoué. Il se retire dès que
la production montre tous les comptes basculés. Les groupes WhatsApp gardent leur lecture
(M29) : ce n'est pas l'ancien système, c'est M31.11 qui reste à dessiner.

### Le compte de démonstration quitte la production

**`tranché`** par le dirigeant · Le 2026-12-03. Posé au tout début pour montrer le produit, il
n'a plus d'utilité : les testeurs ont leur propre compte.

**Ce qui part.** Le compte lui-même, au déploiement suivant, par la méthode du domaine qui
supprime un compte, tracé chez le plus ancien administrateur (`prisma/retirer-demo.ts`, dans
`vercel-build`) — il n'avait aucune boîte reliée chez un fournisseur. Avec lui : sa création à
chaque déploiement (`seed:ensure`), le bouton « Réinitialiser le compte démo » du Profil et son
action, et le refus du backoffice de le supprimer.

**Ce qui reste.** Le jeu de démonstration comme jeu **local** de développement
(`pnpm db:seed`) : c'est la base de travail pour rendre un écran avant de le montrer.

**À faire ensuite.** Retirer `demo:retirer` du build une fois passé en production : il n'y
fait plus rien.

### La première recette en production

**`tranché`** par le dirigeant · Le 2026-12-04, à l'essai de la mise en production sur son
compte. Treize retouches, toutes sur la page Conversations et la feuille d'une tâche.

**Ce qui change une décision.** Le composer n'est plus « toujours là » (M32.10) : il est celui
du **fil**, et disparaît des onglets Tâches et Sujets. Le corps d'une conversation est blanc :
la queue du ciel n'y reprend plus sous les onglets. La mention « Relvo garde trente jours… » ne
se lit plus en tête d'un fil — seulement dans un fil vide.

**Ce qui s'ajoute.** Un troisième critère au sélecteur fin de la liste — le sujet, avec ou sans
— et un pictogramme par puce ; un pictogramme par onglet, une carte d'onglets plus portée et
des mots plus grands ; une ligne de couleur qui suit un sujet le long du fil ; la pastille du
dossier devant le sujet d'une tâche ; « + Ajouter à un sujet », dans le dessin de tous les
ajouts.

**Ce qui se corrige.** Un e-mail déplié ne se repliait plus ; le composer recouvrait la fin du
fil et ce que Relvo y propose ; la feuille d'une tâche sortait de l'écran.

**« Avec sujet » veut dire un sujet en cours** — ouvert : c'est la règle des badges de la
ligne. Un sujet validé est fait, la conversation se compte « sans ». Choix d'écriture, à
reprendre si l'usage dit autre chose.

**La carte d'onglets plus portée ne vaut que pour la conversation** : la fiche d'un sujet et
celle d'un dossier gardent la leur, validées telles quelles. À aligner si le dirigeant le veut.

### La feuille d'une tâche, redessinée

**`tranché`** par le dirigeant · Le 2026-12-04, sur un canevas de trois dessins. Son reproche :
une feuille plate et verbeuse, un en-tête qui ne se détache pas, et une date qu'on ne pose qu'en
lisant « Ajouter une date ».

**Retenu : l'en-tête ciel et les deux tuiles.** Le sujet, le crayon et la croix sur le ciel, le
titre en grand ; la date et l'heure en deux tuiles à pictogramme, sans mot quand elles sont
vides ; plus aucun libellé « Sujet / Conversation / Relvo » ; une seule ligne pour la
conversation, qui ouvre le message.

**Écartés** : la feuille qui monte du bas avec les sept prochains jours à toucher et des heures
proposées ; la date en feuillet de calendrier à gauche du titre, avec « C'est fait » en bas.

**Choix d'écriture, à reprendre si l'usage dit autre chose.** La ligne de la conversation dit
son canal et « voir le message », pas la date du message — la feuille ne la connaît pas. La
provenance d'une tâche (« D'après… ») reste sous la phrase de Relvo quand elle existe. Une tâche
en retard le dit sur sa tuile, à la place du jour.

### Le journal d'un sujet ne sert pas

**`proposé` — tranché** · Voir « La fiche d'un sujet : un seul texte de Relvo, trois onglets », plus haut : l'onglet part avec la refonte (M40.3), le journal continue de s'écrire. · Par le dirigeant, le 2026-11-11 : à l'usage, l'onglet Journal de la fiche d'un
sujet est inutile. À retirer dans une prochaine mise à jour. À regarder avant : ce que le journal
porte que rien d'autre ne montre (qui a fait quoi, Relvo ou le dirigeant — l'annulation et la
confiance s'y appuient), et si cette trace doit rester consultable ailleurs ou seulement en base.

### Un dossier pour un contact, un dossier pour une boîte

**`proposé` — tranché** · Voir « Les activités, un rang au-dessus des dossiers » et « Une boîte e-mail peut servir plusieurs activités », plus haut : un contact et une boîte se rattachent à des activités (M36.5, M36.7). · Par le dirigeant, le 2026-10-29, à la livraison de la tranche 6 de M24. Le
modèle du **contact** a été peu travaillé, et il compte : à l'usage, les dirigeants relient une
boîte **par activité** — une pour le magasin d'Aubervilliers, une pour celui de Matignon — et
créent naturellement les dossiers « Aubervilliers » et « Matignon ». Un contact devrait donc
pouvoir être **rangé dans un dossier**, comme un sujet ; et une **boîte** aussi, ce qui donnerait
à Relvo un rangement par défaut pour ce qui arrive par elle. À creuser ensemble : ce que le
dossier d'un contact change au tri (un indice pour Relvo, jamais une règle dure), ce que le
dossier d'une boîte change au rangement, et comment les deux se contredisent. Ce qui est déjà
tranché et n'attend pas : le **canal par lequel un contact nous joint** se déduit du dernier
message reçu de lui, il ne se saisit pas (M24.8).

### Mesurer le compte réel du premier utilisateur

**`proposé`** · La source la plus fiable sur les données réelles — volumes, proportion de
messages qui méritent un sujet, longueur des fils — n'a jamais été mesurée. Tout dimensionnement
repose aujourd'hui sur un jeu de démonstration calibré pour la lisibilité d'un écran.

C'est le **rang 2** de la hiérarchie des sources, et il est vide.

### Rouvrir la place des conversations dans la navigation, à la livraison de M7

**`proposé`** · Voir la décision correspondante plus haut. Le motif qui a justifié leur entrée
dans la barre d'onglets disparaît avec le tri manuel. **Gardées dans le dock** à la disposition
générale (« La disposition générale : quatre vues, Relvo au centre ») : le dirigeant ne peut pas
trancher aujourd'hui, c'est l'usage après M7 qui décidera.

### Rouvrir la disposition générale : menus, place de l'échange, page d'accueil

**`proposé` — tranché** · Les trois questions — la position des menus et l'intérêt d'un menu
« burger », la place de l'échange avec Relvo, la page d'accueil — sont tranchées dans « La
disposition générale : quatre vues, Relvo au centre, un menu pour le reste », plus haut.

### Un relais Gmail en propre ; l'agrégateur reste pour WhatsApp

**`proposé` — tranché** · Voir « Le relais Gmail se construit, avec le nom de domaine de Relvo », plus haut. · Exprimé par le dirigeant au retour de la recette (2026-10-27). Les testeurs
exigent **au moins dix boîtes e-mail par compte**, toutes Gmail ; l'agrégateur facture environ
cinq euros par boîte connectée — cinquante euros par siège, pour un abonnement vendu
cinquante-neuf. « Facile pour l'e-mail, bien plus difficile pour WhatsApp » (« Le disjoncteur
de coût ») : le moment de le faire est venu pour l'e-mail, et seulement pour lui.

**Recommandé** : **oui**, un relais Gmail en propre, par l'API Gmail et ses notifications
(Pub/Sub → webhook), derrière la même frontière de courrier entrant que l'agrégateur — un
fournisseur par canal, aucune duplication du domaine. Ce qui plaide pour : le coût tombe à zéro
par boîte, la réception reste un webhook (aucun processus permanent), la lecture à la connexion
et le rangement sont réutilisés tels quels, et l'envoi dans le fil est natif. Ce qui pèse
contre, et qu'il faut regarder en face : **deux semaines de construction**, un abonnement aux
notifications à **renouveler tous les sept jours** sans troisième cron (au passage du webhook,
ou dans le cron du matin), et surtout la **vérification Google** des périmètres restreints —
écran de consentement, politique de confidentialité, évaluation de sécurité annuelle — qui se
compte en semaines ; tant qu'elle n'est pas faite, Google avertit et borne le nombre de comptes
(de l'ordre de cent), ce qui suffit à la bêta mais pas à l'ouverture. **Écarté** : IMAP avec
mot de passe d'application (une connexion à tenir ou un cron de relève — ni l'un ni l'autre
n'ont leur place ici, et Google le réserve aux comptes en validation en deux étapes) ; demander
à l'agrégateur un tarif par siège (à tenter en parallèle, mais la marge ne peut pas dépendre
d'une négociation). **L'agrégateur reste pour WhatsApp**, et pour les boîtes qui ne sont pas
Gmail tant que personne n'en demande dix. Épique **M24** ; **à trancher par le dirigeant**,
parce que c'est un investissement en temps contre un coût récurrent.

### Les médias de la messagerie : garder ce qui sert, relire le reste à la source

**`proposé` — tranché** · Voir « Les médias : le menu tranché, toutes les recommandations », plus haut. · Exprimé par le dirigeant au retour de la recette (2026-10-27). Les fils
WhatsApp charrient des photos et des vidéos ; le webhook les télécharge toutes, et le stockage
se remplit en quelques jours. Le dirigeant ne veut ni tout garder, ni purger à la main.

**Recommandé** : un principe, pas une corvée — *Relvo garde ce qui sert à une affaire ; le
reste se relit à la source.* Concrètement : à la réception, un média de messagerie n'est
qu'une **référence** chez l'agrégateur (et, pour une image, une vignette de quelques
kilo-octets) ; l'original se récupère **au tap** et se garde alors ; une **vidéo** n'est jamais
stockée à la réception ; une **conversation en sourdine** ne télécharge rien, pas même la
vignette. La **purge** ne demande aucun cron : le bucket porte des règles de cycle de vie par
préfixe de clé, et le préfixe **est** la politique — les médias non rattachés expirent, ce
qu'une affaire porte ou ce que l'utilisateur a gardé ne meurt pas. Le **backoffice** mesure le
poids par compte (la taille des pièces est déjà en base) et l'état du bucket, et un **quota par
compte** dégrade en références seules, visible dans l'Usage en pourcentage. **Ce qu'il faut
éprouver avant de figer** : combien de temps l'agrégateur sert encore un média après sa
réception — c'est lui qui borne le « au tap ». **Ce qu'il faut trancher** : le délai
d'expiration (trente jours proposés), la vignette en sourdine (non), l'e-mail soumis ou non à la
même politique (non : une pièce jointe d'e-mail est un document, et M8 en a besoin). Épique
**M25**.
