# 3. Cas d'usage

> **Ce document RACONTE, il ne TRANCHE pas.** Il décrit le **vécu** de l'utilisateur : ce qu'il
> ouvre, ce qu'il fait à la main, ce qui le surprendrait. Il n'est pas de rang 1.
>
> ⚠️ **Aucune machine à états n'est recopiée ici.** Les règles font foi dans
> [`04-design-domaine.md`](04-design-domaine.md), et **un désaccord se règle toujours en faveur
> de `04`**. Un cas d'usage qui redit une règle en plus court garantit la divergence.
>
> Les cas sont nommés par une lettre pour se citer en un mot. ⚠️ **Une lettre n'est jamais
> réattribuée**, même quand le cas disparaît.

---

## Cas A — Un message arrive

Karim écrit sur WhatsApp : *« Bonjour, la sauce blanche est en rupture chez notre
fournisseur. »*

**Ce que voit l'utilisateur.** Le message est rangé dans la conversation « Karim Benali », qui
remonte en tête de la liste, avec une pastille de non-lu. Un instant plus tard — Relvo laisse
Karim finir d'écrire —, un sujet « Rupture sauce blanche » s'ouvre, avec ce qu'il y a à faire.

**Ce qui pourrait le surprendre.** Qu'un simple bonjour ouvre un dossier. Il n'en ouvre pas : le
rangement est mécanique, et Relvo n'ouvre un sujet que s'il y a quelque chose à suivre.

---

## Cas B — Il décide que ça mérite un sujet

Relvo n'a rien ouvert, ou pas ce qu'il fallait. Le geste est le même sur tous les canaux.

L'utilisateur ouvre la conversation de Karim, va sur l'onglet **Sujets** et touche « Ajouter à
un sujet ». Le fil passe en sélection : les derniers messages sans sujet sont cochés d'avance,
il ajuste. Puis il choisit — un **nouveau sujet**, ou un sujet qui existe déjà.

Depuis la liste, glisser la ligne de la conversation vers la droite mène au même endroit.

**Ce qu'il fait à la main.** Il choisit les messages. C'est tout le travail, et c'est un travail
qu'il fait naturellement : il sait où l'histoire commence.

**Ce qui le surprendrait — et qu'il faut éviter.** Que le sujet avale la conversation entière.
Avec une personne ou dans un groupe, on parle de tout ; seuls les messages choisis entrent.

---

## Cas C — Un message arrive pendant que le sujet est ouvert

Karim précise : *« Je peux te proposer une sauce algérienne en substitution. »*

Relvo lit le message et le range dans le sujet. L'utilisateur ne fait rien.

**Ce qui ne se produit pas.** Si Karim avait écrit sur autre chose, le message ne serait pas
entré dans ce sujet : rien n'y entre parce que c'est la même conversation.

---

## Cas D — Deux sujets entrelacés dans le même fil

Karim alterne, dans la même conversation : la sauce blanche, puis la facture des emballages, puis
de nouveau la sauce.

**Ce qui se passe.** Les messages sur la sauce vont au sujet « Remplacement sauce blanche » ;
ceux sur la facture en ouvrent un autre, ou rejoignent celui qui existe. Dans le fil, une ligne
de couleur longe les messages d'un même sujet : les deux affaires se distinguent d'un coup d'œil.

**Ce que peut faire l'utilisateur.** Si Relvo s'est trompé, il délie ou il attache, depuis
l'onglet Sujets de la conversation ; deux sujets qui n'en font qu'un se fusionnent.

> La règle qui tient ce cas — l'appartenance se décide message par message — est dans `04 §13`.

---

## Cas E — Un message compréhensible, mais rien à faire

Le comptable écrit : *« La TVA du trimestre a bien été déclarée. »*

Un sujet peut s'ouvrir — l'utilisateur veut garder la trace — mais **aucune tâche n'est
proposée**. Relvo ne fabrique pas de travail pour justifier sa présence.

**Ce qui le surprendrait.** Une tâche « Prendre connaissance de la déclaration ». C'est le genre
de suggestion qui apprend à l'utilisateur à ignorer les suggestions.

---

## Cas F — Un message avec du travail dedans

Karim propose la substitution.

Relvo propose : « Confirmer ou refuser le remplacement », et prépare un brouillon de réponse.

**Ce que l'utilisateur ajoute lui-même.** « Appeler le shop de Montpellier », « Vérifier les
stocks de Béziers ». Relvo ne pouvait pas les deviner — il ne sait ni quels magasins sont
impactés, ni comment l'organisation est structurée.

**C'est le partage de travail typique du produit** : Relvo prend ce qui est déductible du texte,
l'utilisateur ajoute ce qui vient du terrain.

---

## Cas G — Relvo prépare une réponse

Le brouillon apparaît **dans la zone de rédaction**, identifié comme une suggestion. Il peut être
modifié, régénéré, effacé.

**Ce qui n'arrive jamais.** Qu'il parte tout seul. Le brouillon n'est pas un message tant qu'il
n'a pas été envoyé.

---

## Cas H — L'utilisateur envoie

Il modifie le brouillon et envoie. Le message part depuis **sa vraie adresse** et atterrit dans
ses envoyés ; il rejoint la conversation et le sujet ; la tâche de réponse se coche toute seule.
S'il répond plutôt depuis WhatsApp sur son téléphone, ou depuis Gmail, c'est pareil : la réponse
rejoint la conversation et le sujet, et Relvo la lit comme s'il l'avait envoyée depuis
l'application — ce qu'il a décidé est acquis, le rendez-vous qu'il propose est dans son
calendrier.

**Ce qui le surprendrait — et qui n'arrive pas.** Que le message parte d'une adresse générique
inconnue de son interlocuteur.

---

## Cas I — Il attend un retour

Une fois la réponse partie, le sujet passe « En attente ». Ce n'est pas un statut : elle est
toujours ouverte, c'est simplement une information utile quand on parcourt sa liste.

---

## Cas J — Le tiers répond

Le marqueur « En attente » tombe, le sujet remonte, une pastille de non-lu apparaît sur la
conversation.

---

## Cas K — Il valide

Le travail est fait. L'utilisateur fait glisser le sujet vers la droite.

Relvo propose alors : « Souhaitez-vous aussi ignorer la conversation ? »

**Pourquoi cette question.** Valider ne fait taire personne : si Karim relance, son message sera
lu, et le sujet rouvrira s'il y a de nouveau quelque chose à faire (cas W). Ignorer la
conversation est **le seul geste qui fasse taire une source**, et l'utilisateur n'a aucune raison
de le savoir — d'où la proposition, au moment exact où elle est utile.

---

## Cas L — *supprimé*

L'archivage automatique après inactivité n'existe plus. La lettre n'est pas réattribuée.

---

## Cas M — Rattacher des messages à un sujet qui existe déjà

Le fournisseur répond en changeant d'objet : « Devis substitution » au lieu de « Rupture sauce
blanche ». Le message est dans sa conversation, mais Relvo n'a pas fait le lien avec le sujet.

L'utilisateur ouvre la conversation, choisit ces messages (cas B) et **« Lier à un sujet
existant »**.

**Ce que ça résout.** Sans ce geste, un changement d'objet couperait le sujet en deux dossiers,
et il n'y aurait aucun moyen de les recoller.

---

## Cas N — Écarter une conversation

Un groupe bavard, un démarcheur, un fil traité. L'utilisateur fait glisser la ligne vers la
gauche.

**Ce qu'il croit faire.** Sur un e-mail, il lit « Supprimer » et croit supprimer.

**Ce qui se passe vraiment.** Rien n'est détruit : la source est mise en pause, réversiblement.
L'e-mail est toujours dans sa boîte — Relvo n'en a qu'une copie — et tout ce qui a été construit
dessus reste.

**Pourquoi deux mots pour un seul mécanisme.** On « ignore » un groupe de messagerie qui continue
de parler ; on « supprime » un e-mail traité, parce que c'est le geste attendu de toute boîte
mail. Le mot juste n'est pas le même ; l'effet, si.

**Ce qui arrive avant, si le fil est suivi.** Une confirmation qui **nomme le sujet concerné**.
Jamais « une ou plusieurs sujets » : une confirmation qui n'apporte pas l'information qu'elle
réclame de valider se clique sans être lue.

---

## Cas O — *supprimé*

Le rattachement et le détachement message par message ont quitté l'interface. La lettre n'est pas
réattribuée.

---

## Cas P — Compléter une fiche contact

Un sujet s'ouvre sur un expéditeur inconnu : le contact est créé automatiquement, avec ce qu'on a
pu déduire — souvent un nom et une adresse. Il apparaît « à compléter » dans l'annuaire.

L'utilisateur y ajoute l'entreprise, un second numéro, l'adresse professionnelle. À partir de là,
**un message venu de ces coordonnées secondaires retrouve le bon contact**.

---

## Cas Q — Fermer un sujet

Le sujet n'avait pas lieu d'être, ou elle n'intéresse plus. Glissement vers la gauche.

Le sujet sort de la vue. Elle n'est **pas** détruite, elle n'est **jamais** purgée, et elle se retrouve
dans les sujets fermés.

**Pourquoi le vocabulaire compte ici plus qu'ailleurs.** Un message supprimé par erreur existe
encore dans Gmail. Une **tâche** supprimée par erreur n'existe **nulle part ailleurs** — un sujet
est le seul endroit où vivent les tâches et les décisions.

---

## Cas R — Réactiver une conversation écartée

L'utilisateur va chercher le filtre « Ignorées », rouvre le fil, le réactive. Relvo recommence à
le recevoir et à le traiter, et va rechercher à la source ce qui s'y est dit pendant qu'il
était ignoré : le geste répond par le nombre de messages retrouvés, ou dit ce qui manque.
L'ajouter à un sujet (cas S) fait la même chose.

**Ce qui le surprendrait.** Qu'une conversation ignorée ait l'air à jour. Sa ligne dit combien
de messages elle n'a pas importés, et depuis quand.

**Ce qui le surprendrait.** Que « Réactiver » ne fasse rien de visible. C'est pourquoi le geste
répond toujours par ce qu'il a retrouvé.

---

## Cas S — Étendre un sujet à un second canal

Le sujet a commencé sur WhatsApp. L'utilisateur veut envoyer un e-mail formel au même
fournisseur, sur le même dossier.

Depuis la fiche du sujet, il ajoute une conversation et écrit son e-mail : l'objet est
pré-rempli avec le titre du sujet.

Le sujet tient maintenant à **deux** conversations. **C'est ici, et nulle part ailleurs, que se
fait la réunification entre canaux.**

---

## Cas T — *supprimé*

Faire commencer un sujet plus haut dans un fil n'est plus un geste à part : on attache les
messages voulus (cas B). La lettre n'est pas réattribuée.

---

## Cas U — Reprendre la main sur les fils d'un sujet

Depuis la fiche du sujet, l'utilisateur voit la **liste** de ses conversations : icône du canal,
objet ou nom, extrait du dernier message, non-lus.

Il clique une ligne : la conversation s'ouvre dans son écran, **la seule surface où l'on lit et
où l'on répond**. Son onglet Sujets dit quels sujets ce fil porte, et c'est là qu'il peut le
délier.

**Ce qui a été délibérément retiré.** Le fil ne s'affiche plus *dans* la fiche du sujet. Deux
endroits pour lire un même échange, c'est deux rendus à maintenir et deux occasions de diverger.

---

## Cas V — Remettre un sujet fermé

L'utilisateur retrouve le sujet dans les fermés et le remet.

**Ce qui ne se produit pas — et c'est important.** Rien n'est rattrapé. Ce qui est arrivé dans
ses conversations pendant qu'il était fermé a été lu sans lui.

« Remettre » dit *je reprends ce sujet*, pas *rattrape tout ce que j'ai manqué*. Pour y faire
entrer ce qu'il veut y voir, l'utilisateur attache les messages — le geste du cas B.

---

## Cas W — Un message arrive sur un sujet déjà validé

Trois jours après avoir validé « Remplacement sauce blanche », Karim relance : la livraison est
de nouveau repoussée.

Relvo range le message dans le sujet, une tâche y naît, **le sujet rouvre** et remonte dans la
liste.

**Pourquoi c'est la bonne règle, concrètement.** L'alternative serait que le message se range en
silence dans un sujet validé — et l'utilisateur raterait exactement le message qu'il ne fallait
pas rater. Le statut dit ce qu'il *croyait* en le posant ; le message entrant dit ce qui *est*.
Quand les deux se contredisent, c'est le message qui a raison.

**Ce que ce cas n'est pas.** Un simple « merci » ne rouvre rien : il n'y a rien à faire. Et un
sujet **fermé** ne rouvre jamais — l'utilisateur l'a écarté.

---

## Cas X — Une réponse depuis une autre adresse

Deux situations qui se ressemblent, et que l'utilisateur vit de façon opposée.

**Sophie répond « à nous seuls »** dans un échange avec Karim et elle. Sa réponse **reste dans
le fil** : l'utilisateur ne fait rien et ne remarque rien.

**Karim répond depuis une adresse jamais vue.** Sa réponse ouvre la conversation de cette
adresse. Relvo la lit comme tout message et la range dans le sujet si elle le prolonge ; sinon
l'utilisateur la rattache à la main, du geste du cas M.

**Ce qui pourrait sembler incohérent, et ne l'est pas.** Dans le premier cas, tout est vérifiable
sans deviner : l'objet est le même, et l'expéditeur est **déjà dans la liste**. Dans le second,
rapprocher les deux demanderait de parier sur une ressemblance — et un pari qui se trompe range
durablement un message au mauvais endroit, ce qui coûte bien plus cher qu'un rattachement manuel
de temps en temps.

---

## Cas Y — Il connecte sa boîte e-mail

Il vient de créer son activité. Relvo lui propose la suite : relier sa boîte e-mail — le même
geste l'attend sur la fiche d'une activité, dans Paramètres.

**Ce que voit l'utilisateur.** D'abord ce que Relvo fera de sa boîte : lire, relever ce qu'il y
a à faire, préparer des réponses qui ne partent pas seules. Puis les écrans que son fournisseur
va lui présenter, un par un, en vraies captures, le bouton à toucher désigné sur chacune —
l'avertissement qu'il faut passer, les cases qu'il faut toutes cocher. Sur le dernier, il part
chez son fournisseur, et revient dans l'application. « contact@comptoir-arenes.fr est reliée. » Relvo lui demande
quelles activités elle sert : la sienne est déjà cochée. Puis « Je lis contact@comptoir-arenes.fr. » : une carte
se met à jour — ce qui est lu, les sujets ouverts —, et ses premières tâches apparaissent
dessous, comme partout ailleurs. Quand plusieurs sujets se ressemblent, Relvo propose des
dossiers à cocher, tirés de son courrier. Il répond, ou il passe. Quand Relvo a fini, il le
lui annonce : « C'est lu. Voici ce que vous avez à faire. », et les premières tâches.

**Ce qui pourrait le surprendre.** Relvo n'a pas fini quand lui a fini : une ligne discrète le
dit, l'application est déjà utilisable, et les sujets continuent d'arriver. Ou bien Relvo n'a
encore rien trouvé, parce que le fournisseur livre le courrier à son rythme : il le dit, et
n'insiste pas — et s'il n'y trouve rien à faire, il ne le dérange pas pour le dire : c'est en
ouvrant la lecture qu'on lit « Rien ne vous attend. », et qu'on peut lui demander de lire deux
semaines de plus. Ou bien il a oublié une case chez son fournisseur : Relvo le lui dit — « Il
manque une case. » —, lui rappelle laquelle, et il réessaie. Rien ne l'a empêché d'entrer, à
aucun moment ; s'il ferme l'application au milieu, il reprend où il en était. Le même parcours
revient quand il relie une autre boîte.

---

## Ce que l'utilisateur ne fait jamais

Écrit ici parce que ce sont les gestes qu'on serait tenté d'ajouter.

- **Il ne trie pas message par message.** Il désigne un point de départ, ou un fil entier.
- **Il ne tape pas sur un message pour ouvrir un menu.** Le tap ouvre une pièce jointe, et rien
  d'autre. Un geste qui fait deux choses selon l'endroit exact où le doigt tombe est un geste
  qu'on n'ose plus faire.
- **Il ne valide pas les suggestions de Relvo.** Ouvrir le sujet suffit.
- **Il ne supprime rien sur le coup.** Aucun geste courant ne détruit de données ; c'est le
  nettoyage qui efface, trente jours après, ce qu'aucun sujet ne porte et les sujets fermés
  (`04 §11`) — et l'écran le dit au moment du geste.
