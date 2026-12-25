# Design system — 2. Composants

> **Domicile de l'inventaire : [`apps/web/src/components/`](../../apps/web/src/components/).**
> Ce fichier porte les **règles de composition** — ce qui décide de la forme d'un composant
> avant qu'on l'écrive. La liste des composants existants se lit dans le code ; recopiée ici,
> elle serait fausse au troisième écran.

## Avant d'écrire un composant : le registre

**Interroger le MCP shadcn est la première action, toujours.** Écrire à la main une primitive
que le registre fournit est une **erreur de process**, pas un choix esthétique.

1. **Chercher** dans le registre.
2. **Trouvé** → l'installer, puis l'adapter aux tokens. Ne pas le réécrire.
3. **Partiellement couvert** → **composer** à partir des primitives existantes.
4. **Absent** (dernier recours) → sur mesure, avec `cn()`, `cva` et la structure de `components/ui`.

> ⚠️ Les primitives générées enveloppent **Base UI**, pas Radix : `asChild` n'existe pas, l'API
> de composition est `render`, et un bouton qui rend un lien exige en plus `nativeButton={false}`.
> Cf. `PITFALLS.md` #40 — la seconde moitié du piège compile, passe le lint, passe les tests et
> rend un HTTP 200.

## Trois familles, trois responsabilités

| Famille | Ce qu'elle contient | Règle |
|---|---|---|
| `ui/` | Les primitives du registre, adaptées au thème | Ne portent **aucune** connaissance métier |
| `layout/` | La coquille : header, barre d'onglets, cadre mobile, gardes de viewport | Un seul exemplaire de chaque, jamais dupliqué par écran |
| `shared/` et les dossiers métier | Les composants **métier** récurrents | Naissent le jour où un deuxième écran recopie le premier — pas avant |

## Les pièces communes

Quelques pièces reviennent sur tous les écrans. **Chacune existe une fois** ; un écran la pose, il ne
la redessine pas — un test (`apps/web/test/composants-communs.test.ts`) tient leur matière, ce
qu'un lecteur d'écran en reçoit, leur zone de toucher, et compte ce qui se dessine encore à la
main à côté.

**Un seul bouton principal** (`ui/button`). Un aplat violet, texte blanc, pilule : c'est
l'action de l'écran, et il n'y en a qu'un style. Autour de lui, des gestes qui ne lui
ressemblent pas : un bouton secondaire blanc cerclé, un bouton d'icône (en verre sur la page,
gris dans une feuille), un lien violet, et **un geste qui efface, écrit en rouge sans fond**.
Aucun ne réagit au survol : le produit est tactile.

**Le verre** (`ui/card`). Une carte et une ligne de liste sont la même pièce à deux rayons. Elle
ne porte ni fond blanc ni ombre.

**La feuille du bas** (`ui/sheet`, `side="bottom"`). Blanche, opaque, coins hauts arrondis, sa
poignée en tête, sur un voile sombre : le détail d'une tâche, une création, une confirmation,
des filtres. La poignée et la matière viennent de la primitive ; une feuille ne pose que son
contenu. **Une confirmation est une feuille du bas** (`shared/feuille-de-confirmation`) : la
question nomme ce sur quoi porte le geste, une phrase dit ce qu'il coûte, le bouton principal
redit le geste — rouge quand il ne s'annule pas —, et dessous un lien garde les choses comme
elles sont. Le regard se pose sur la question, jamais sur le bouton. **Un geste en cours se
voit** : son bouton tourne, et nomme ce qu'il fait quand le geste est long (« Retrait en
cours… ») ; une phrase dit alors d'attendre, à la place du lien qui renonce — on ne renonce
plus à ce qui est parti. Un échec se dit dans le bandeau, jamais par une page d'erreur.

**Le bandeau qui suit un geste** (`ui/sonner`). Tout `toast()` se rend en haut de l'écran, sous
la barre d'état du téléphone, en aplat d'encre : ce qui vient d'être fait en gras, ce sur quoi le geste a porté dessous, et
**« Annuler »** à droite. C'est ainsi qu'un geste se défait — jamais par une confirmation
avant, sauf quand le geste coûte. Une réussite, une erreur, une information ont la même
matière : c'est leur phrase qui les distingue.

**La case est carrée** (`ui/checkbox`). À coins arrondis, sur tous les écrans ; cochée, elle
est violette pleine. Quand c'est **la ligne entière qui se coche** — un message à ranger, une
réponse à Relvo —, elle en porte le témoin : le même carré, sans geste à lui. **La ligne d'une
tâche** porte ce témoin aussi : une case à cocher sur une ligne qui s'ouvre fait les deux à la
fois sous le pouce ; la tâche se termine d'un balayage, et sa case se coche dans sa feuille.

**L'interrupteur** (`ui/switch`). Une seule taille ; violet allumé, gris éteint.

**Un onglet est souligné** (`shared/seg-tabs`). Une rangée de mots à parts égales sur un
filet ; l'onglet ouvert est en gras, souligné d'un trait violet. Il n'est jamais rempli : un
aplat violet est une action, et un onglet ne doit pas ressembler à un bouton. Un compteur suit
le mot ; à zéro, il ne s'affiche pas. **Étalés** — sur la fiche d'un sujet —, les mots gardent
leur largeur et la rangée les répartit d'un bord à l'autre : le compte fait alors partie du
mot, qui s'y accorde (« Document 0 », « Conversations 3 »), et se dit toujours ; un point
rouge le suit quand il y a du nouveau dessous. Sur la page d'une conversation, les trois mots
restent **centrés, à parts égales**, et leur compte se dit de la même façon.

**Le « + » d'une page** (`shared/bouton-ajouter`). Ajouter se fait d'un bouton, **en haut à
droite de l'en-tête** : le bouton en verre de l'en-tête, le « + » en violet. Une liste ne montre
que ce qu'elle contient — jamais une ligne « Ajouter … » parmi ses lignes. Le bouton mène à la
page qui crée, ou demande l'ajout à la liste affichée, qui seule sait ce qu'on ajoute (au jour
regardé, dans la liste ouverte). C'est la règle des pages : l'accueil, Sujets, Activités,
Contacts, les instructions, l'historique des échanges.

**« Ajouter … », dans une fiche** (`shared/ligne-ajouter`). Un cadre en pointillé, le « + »,
le mot en violet : sous un onglet d'une fiche, où l'en-tête porte déjà son menu, l'ajout reste
une ligne de la liste qu'elle nourrit. Dans une feuille, la même invitation tient dans une **puce** en pointillé (« + Dossier »,
« + Interlocuteur », « Ajouter à un sujet ») : touchée, elle se cerne de violet et déplie son
choix ; le choix fait, elle se remplit et le dit.

**Chercher, puis filtrer** (`shared/recherche`). En tête d'une liste : la barre de recherche,
une pilule en verre ; à sa droite le bouton des filtres, qui ouvre leur feuille et porte le
nombre de filtres posés ; dessous, chaque filtre posé en pastille violette, qui **se retire
d'un toucher** sans rouvrir la feuille. Le champ où l'on tape devient blanc, cerclé de violet.
Pendant la frappe, **ce que la recherche propose** se lit dans une carte en verre sous le
champ, une ligne par proposition : une tuile — à la couleur de l'activité pour un dossier, les
initiales pour un contact —, le nom en gras, et à droite ce que c'est
(`shared/suggestions-de-recherche`, la même carte sur la page Sujets et sur la page
Conversations) ; **ce qu'on y choisit devient un filtre posé**, et le champ se vide. Dans la feuille des
filtres, **un choix est une puce** : grise au repos, violette pâle cerclée de violet quand
elle est prise ; chaque choix se pose aussitôt, la liste suit derrière la feuille, et le
bouton principal dit ce qu'il reste à voir.

**Un champ nommé** (`shared/champ`). Dans un formulaire qui tient une page — le profil, un mot
de passe, un contact —, chaque champ porte **son nom au-dessus**, en petit et en gras ; le
champ est blanc, haut de 52 px, cerné d'un filet qui passe au violet quand on y tape et au
rouge quand il est refusé. À droite du nom, un lien quand le champ en appelle un
(« Oublié ? ») ; dessous, ce qu'il attend, ou pourquoi il est refusé — jamais les deux. Ce
qu'on y écrit est à 16 px : en dessous, le téléphone zoome sur le champ.

**Une zone de toucher fait 44 px**, même quand ce qu'elle porte est plus petit : la case, un
petit bouton, la croix d'une pastille débordent de leur dessin.

**En attendant un écran, sa silhouette** (`layout/attente`). Ce qui se montre le temps qu'une
page réponde a la forme de ce qui arrive et **sa matière** : des carrés et des lignes en verre
sur le fond de la page, des traits pour ce qui s'écrira. Jamais une couleur que l'écran n'aura
pas : elle clignoterait.

## Les règles de composition qui ne se devinent pas

**Une entité de liste est une ligne en verre, à elle seule.** Un sujet (`SubjectRow`, planche
`S-Formes`), une tâche (`TaskItem`, planche `V-Tache-Formes`), une conversation, un dossier, un
réglage : chacun a sa ligne, et une suite est une suite de lignes séparées d'un souffle
(`ListeDeSujets`, `ListeDeTaches`), jamais une carte autour. Une ligne se touche, se coche, se
balaie, se glisse — elle le fait seule —, et sa tranche de couleur va d'un bord à l'autre.
**Une exception, voulue** : l'annuaire réunit ses contacts dans une carte par lettre, des
lignes séparées d'un filet — la lettre fait le groupe.

**Trois cases en tête de page sont des onglets, pas des indicateurs** (`shared/cases.tsx`,
planches `V-Jour`, `S-Liste`). Chacune porte son pictogramme, son chiffre et son mot ; celle
qui est ouverte est pleine, au violet de Relvo, les deux autres en verre. Une seule liste se
lit dessous, et la case compte ce que cette liste montre. L'accueil a les siennes —
Aujourd'hui · À faire · En retard, où « En retard » s'écrit en rouge dès qu'il compte
(`CasesDeTaches`) —, la page Sujets les siennes — En cours · Terminés · Corbeille
(`CasesDeSujets`) : la même forme, le même geste. Une liste vide se dit sous le pictogramme de
sa case (`ListeVide`) — le même pictogramme, pour dire de quelle liste on parle —, jamais d'un
dessin fait pour elle. Sur l'accueil, où la liste est toute la page, il n'y a pas de carte : le
pictogramme, grand et gris clair, tient la place des lignes, et dessous une phrase grise dit où
regarder ; une journée vide ne le constate pas en toutes lettres, le zéro de sa case et son
calendrier le disent. Sur la page Sujets, les deux phrases se centrent sous le pictogramme,
dans un disque, sur une carte en verre ; les terminés et la corbeille y apprennent le balayage qui les remplit, et sans boîte
reliée la liste des sujets en cours mène à en relier une. La page Conversations fait de même :
« Rien à traiter » sous une coche, « Aucune conversation ne correspond » sous les traits du
filtre — un filtre de trop passe avant tout autre état. « À faire » et « En retard » disent d'abord, en petit, ce
qu'elles montrent et dans quel ordre (`ListeAFaire`, `ListeEnRetard`) ; une longue liste
montre ses premières tâches, puis un lien « N autres tâches… » qui la déplie.

**Les pastilles d'activité choisissent ce que la page Sujets montre** (`PastillesDActivite`,
planches `S-Liste`, `W-Liste-Activite`, `W-Seule`). Au-dessus des cases, « Toutes » puis une
pastille par activité, une seule choisie : la liste et les trois compteurs la suivent. La
pastille choisie est pleine — au violet de Relvo pour « Toutes », à la couleur de l'activité
pour la sienne, son nom en blanc ; les autres sont en verre, un point à leur couleur. Elles
défilent de côté quand elles ne tiennent pas, et **ne se montrent pas avec une seule
activité** : il n'y a rien à choisir.

**Quand la page défile, les trois cases se réduisent en pastilles** (planches
`V-Jour-Charge-Defile`, `V-AFaire-Beaucoup`, `S-Liste-Defile`) : le titre sort de l'écran, et les
cases reviennent en trois pilules sur une bande de verre collée en haut — le chiffre et le mot
sur une ligne, la même liste ouverte, le même geste. Sous « Aujourd'hui », la semaine se colle
juste dessous, sur sa propre bande. Le dock ne bouge pas. Un repère posé dans la page dit quand
une bande se colle (`usePasseLeHaut`) ; rien ne se déplace quand elle arrive.

**Une tâche se glisse sur un jour** (`home/glisser.tsx`, planches `V-Glisser`,
`V-Glisser-AFaire`, `V-Glisser-Depose`). Un appui long la soulève : **sa place reste, en
pointillé** ; une miniature — la case et l'intitulé, sur une pilule blanche un peu penchée —
suit le doigt, **sous lui**, pour laisser voir le jour qu'il survole ; ce jour **s'allume**,
cerclé et teinté de violet. **La consigne dit où ira la tâche** — « Relâchez pour déplacer au
jeudi 17 » — à la place du mois le temps du geste. Depuis « À faire », où il n'y a pas de
calendrier, **la semaine apparaît** sur une carte blanche soulevée, et le geste **date** la
tâche. Lâchée, le bandeau le dit, nomme la tâche, et **annule**. Les tâches en retard ne se
prennent pas dans leur liste : on les replanifie depuis leur jour, sur le calendrier.

**Le calendrier de l'accueil** (`CalendrierDuJour`, planches `V-Jour`, `V-Jour-Autre`,
`V-Jour-Mois`) vit sous « Aujourd'hui », et nulle part ailleurs. Une rangée dit le mois et
porte l'interrupteur en verre **Semaine · Mois**. La **semaine** est une rangée de sept jours
qui glisse d'un doigt ; le **mois**, une grille du lundi au dimanche entre deux chevrons, avec
une poignée dessous. **Aujourd'hui est plein, au violet de Relvo ; un autre jour choisi est
cerclé** ; un point sous un jour qui porte encore des tâches, rouge quand il est passé. Dessous,
le nom du jour, ce qu'il reste, « Ajouter une tâche », puis ses tâches. Quand la page défile,
la semaine **reste collée** en haut, sur une bande de verre ; le mois, lui, **se replie** en
une semaine — celle du jour choisi — et c'est sa poignée qui le rouvre. La miniature d'une
tâche qu'on glisse sur un jour est une pilule blanche, soulevée et un peu penchée.

**La matière dit l'importance, et il y a quatre matières.** Le **verre** — une carte, une
ligne, le dock — porte ce qui se lit et se manipule sur la page ; la **feuille blanche**,
opaque, porte ce qu'on règle sans quitter l'écran ; le **bloc violet de Relvo** — violet très
clair, cerné de violet — porte ce que l'agent demande, propose ou a fait ; le **texte nu** sur
le fond porte les titres et ce qui les qualifie. Aucune ne porte d'ombre : c'est la matière et
la couleur qui hiérarchisent. Corollaire : un texte n'a pas besoin d'une carte, et une carte en
verre n'en contient pas une autre.

**Toute zone est nommée.** Un titre de zone est un texte nu, petit et gras, posé sur le fond
au-dessus de ce qu'il nomme ; à sa droite, ce qui le qualifie — un compte, une période, un
lien. Sans libellé, un écran encore vide n'est qu'une suite d'éléments flottants dont le
lecteur ne sait pas à quoi ils servent. Un libellé ne disparaît jamais parce que sa zone est
vide : c'est là qu'il sert le plus, au-dessus de la phrase qui dit quoi faire.

**La couleur d'une activité se lit sur la tranche, une fois par ligne.** Un sujet porte sur
sa tranche gauche la couleur de son activité et, en blanc, l'icône de son dossier ; un dossier
aussi ; une conversation borde de cette couleur la puce de chaque sujet qu'elle nourrit. Une
tâche la porte à deux rôles : le **liseré** sur sa tranche gauche, et le **badge de son
sujet**, teinté très clair de la même couleur, le titre du sujet à l'encre, précédé de l'icône
du dossier où il est rangé — c'est lui qui dit d'un coup d'œil qu'un sujet porte la tâche.
Sans sujet, la tâche nomme son contact, en texte simple. Dans le fil d'une conversation, le
sujet se lit à un **trait** de sa couleur, qui part de son étiquette et longe ses messages.
**La couleur d'une activité n'écrit jamais un texte**, et les icônes du dock, les états et les
disques d'initiales ne la portent pas.

**Les chiffres sont gros et gras, à chasse fixe.** Il n'y a qu'une police : c'est la graisse
qui hiérarchise. Le chiffre d'une case, un compte, une progression sont en gras, et leurs
chiffres ont tous la même largeur — un nombre qui change ne fait pas bouger ce qui l'entoure ;
un intitulé est en gras, une explication en graisse normale. C'est ce qui permet de lire un
écran debout : l'œil attrape les chiffres d'abord. Un même chiffre n'est jamais rendu deux
fois sur un écran.

**La ligne d'un sujet est la même partout** (`SubjectRow`, `shared/subject-row.tsx`) — sur la
page Sujets, sur la fiche d'un contact, dans une conversation, dans l'échange. C'est une ligne en
verre, et une suite de sujets est une suite de lignes séparées, jamais une carte autour
(`ListeDeSujets`). Sa **tranche** gauche porte la couleur de son activité et, en blanc, l'icône
de son dossier — la couleur seule quand il n'est rangé dans aucun. Elle écrit son intitulé en
gras, puis d'où il vient : son contact et la boîte par où il est arrivé. À droite, ses
**états**, en étiquettes pleines : Urgent, À terminer ?, En attente, Nouveau — deux au plus,
dans cet ordre. Dessous, la **barre de ses tâches** avec leur compte, et depuis quand il est
ouvert ; la barre passe au vert quand tout est fait. **Elle ne compte pas les messages et ne
porte aucun résumé** : reconnaître un sujet est son seul travail, le contexte vit sur la
fiche. Terminé, il est barré, sa tranche pâlit et il dit quand il l'a été ; à la corbeille, il
est gris sans être barré et dit ce qu'il lui reste avant d'être effacé — la date que le
nettoyage appliquera (`effacementDuSujet`), jamais un calcul de l'écran. Ses règles sont pures
(`lib/sujet-ligne.ts`).

**Une ligne en verre qui se balaie devient opaque le temps du geste** : au repos, rien ne se
pose derrière elle — un fond de couleur se lirait à travers ; dès qu'elle glisse, elle est
blanche et son fond d'action paraît, aux mêmes coins. Sur un sujet en cours, le fond est
**violet** vers la droite — « Terminer » — et **rouge** vers la gauche — « Corbeille » : une
colonne où le pictogramme surmonte son mot, du côté que la ligne découvre. Un troisième fond,
**gris**, est celui de ce qui **retire sans rien effacer** : une conversation qui sort d'un
sujet — « Retirer » — reste entière dans Conversations. Quand le geste
demande une confirmation, la ligne **reste ouverte** sur cette colonne tant que la feuille
est là.

**Sur un sujet, l'urgence est une étiquette rouge pleine, à droite** — la seule tache rouge de
la ligne, et elle est rare. La tranche garde la couleur de l'activité.

**Un état se dit d'un mot, la couleur confirme.** Sur un sujet, ses états sont des étiquettes
qui s'écrivent — Urgent, En attente, Nouveau ; sur une tâche, le retard est un point rouge et
une date rouge, et fait, l'intitulé est barré sous sa case cochée. **Ce qui est choisi se lit
à sa forme** : la case ouverte en tête de page est pleine, au violet de Relvo ; l'onglet ouvert
est souligné ; une puce prise est violet pâle, cernée de violet ; l'onglet ouvert du dock se
lit au violet, à la graisse du mot et au trait de son icône.

**La voix de Relvo a ses pièces, écrites une fois** (`relvo-chat/tour.tsx`). Dans le portail et
dans ses échanges, Relvo parle à nu, sous son étiquette : le tour, la phrase, la bulle du
dirigeant, et **le bloc violet** — violet très clair, cerné de violet — qui porte ce qu'il a
fait, ce qu'il demande (`question-de-relvo.tsx`) et la **carte vivante** d'une lecture
(`lecture-vivante.tsx`) : une phrase qui dit où il en est, une barre, des chiffres qui se
posent quand ils changent ([`03-patterns.md`](03-patterns.md), « Le portail de Relvo »). Les
mêmes pièces servent hors de l'échange — la lecture dans un parcours, une tâche dans un fil.
Un écran qui recopie le bloc à la main diverge en une semaine.

**Un état vide guide.** Les sujets, les conversations, l'annuaire : vide, une liste est une
carte en verre (`ListeVide`) qui dit ce qui est vrai — « L'annuaire se remplit tout seul » —,
puis quoi en attendre, et mène à relier la première boîte quand rien n'est encore arrivé. Les
listes de l'accueil prennent sa forme ample, sans carte. Un
onglet que l'utilisateur remplit par un geste garde une phrase qui enseigne le geste.

**Chaque phrase de Relvo pointe sa preuve.** Un bloc de Relvo qui parle d'un sujet, d'une tâche
ou d'un message porte sous la phrase le lien vers cet objet, ou l'objet lui-même, dans sa ligne ;
une affirmation de l'agent sans porte vers ce qu'elle décrit est une affirmation que le
dirigeant ne peut pas vérifier.

**Une pastille à zéro ne s'affiche pas.** La pastille rouge du dock, le nombre de filtres
posés, le compteur d'un onglet : à zéro, ils n'informent de rien et encombrent ce qui les
porte. **Une case en tête de page, elle, écrit « 0 »** : c'est une place fixe, et un vide y
laisserait croire à une donnée manquante ; de même les onglets d'une fiche, dont le compte
fait partie du mot.

**Une conversation est une ligne en verre** (`conversations/ligne-de-conversation`, règles dans
`lib/conversation-row`). Un disque violet pâle dit à qui l'on parle — des initiales, un groupe,
un fil d'e-mails —, puis son nom et le moment ; dessous, **la boîte par où elle arrive** et le
dernier message, ou les participants d'un fil à plusieurs. Non lue, son nom s'épaissit et un
point violet le suit ; une mention y ajoute l'arobase. Puis, s'il y en a : **la tâche qui
attend**, en violet derrière une case vide, et **les sujets qu'elle nourrit**, en puces grises
bordées à gauche de la couleur de leur activité — trois au plus, le reste se compte. Ignorée,
elle dit à leur place qui l'a fait taire et sa nature : « Ignorée par vous » en bleu
(`--vous-fond`), la nature en violet pâle, « Sans avis » en gris.

**Une liste se filtre dans une feuille « Filtrer »** (`shared/recherche` : `BoutonFiltres`,
`TitreDeFiltre`, `ChoixDeFiltre`, `PastilleFiltre`). Le bouton aux trois traits l'ouvre et porte
le nombre de filtres posés ; chaque filtre y est un groupe titré de puces, la première ne
filtrant rien (« Toutes », « Avec ou sans »), celle qui est prise cerclée de violet. Un choix se
pose aussitôt — la liste suit derrière la feuille —, le bouton plein dit ce qu'il reste à voir,
« Tout effacer » retire tout. Ce qui est posé se lit sur la page en pastilles violet pâle, que
l'on retire d'un toucher. Les sujets se filtrent par contact, dossier et état — **la feuille
ne montre que ce qui sert** : un contact se cherche, aucun n'est proposé d'avance, et celui qui
est posé se montre seul, pour se retirer ; le dossier ne s'y propose que dans une activité —
sur « Toutes », la feuille n'en parle pas —, et chaque dossier y porte son icône, à la couleur
de son activité ; les
conversations par ce qu'on **affiche** — tout, ce qui est à traiter, les ignorées —, par
**boîte** — à partir de deux —, nature et présence d'un sujet. Sous les pastilles, **une ligne
compte ce que la liste montre** ; pour les ignorées, elle dit aussi ce que c'est de l'être.

**Une conversation ignorée le dit en tête de son fil** (`conversations/carte-ignoree`), dans une
carte en verre : **par qui** — « Ignorée par Relvo », « Ignorée par vous » —, ce que cela veut
dire (« Elle ne reçoit plus rien, et on n'y répond pas. »), la phrase qui dit pourquoi quand
Relvo en a écrit une, ce qu'elle n'importe plus depuis, sa **nature** en puce violet pâle, et
à droite le bouton cerné **« Réactiver »**. C'est le seul endroit où la raison se lit en
phrase : dans une liste, l'avis reste une puce. Son en-tête ne redit ni la nature ni le mot de
Relvo, et **elle n'a pas de zone de réponse**.

**La page d'une conversation s'ouvre sur son en-tête, sans ciel** (`conversations/page-entete`,
règles dans `lib/conversation-page`). Le retour, un bouton carré en verre ; puis **à qui l'on
parle** : un disque blanc — des initiales, un groupe, une enveloppe pour un fil à plusieurs —,
son nom en grand, et dessous l'autre nom que sa fiche porte puis son adresse ou son numéro ; à
plusieurs, ce que c'est et combien y parlent, et un fil d'e-mails nomme ses participants, une
puce en verre chacun. Puis **par où c'est arrivé** — « Reçu sur contact@comptoir-arenes.fr », en verre ; la
messagerie se nomme seule —, **la nature** que Relvo a posée, en violet pâle, et **un mot de
Relvo** : une carte en verre signée de son nom, qui dit en une phrase de quoi parlent les
derniers échanges. Le rang ne s'y lit pas : c'est la liste qui le dit. Défilée, la page garde
une bande : le retour, le disque en petit, le nom, et la boîte suivie de la nature.

**Le bouton aux trois points ouvre une feuille « autres actions »** (`shared/feuille-de-menu`),
la même sur la fiche d'un sujet et la page d'une conversation : au nom de ce qu'on regarde, une
ligne par geste — son pictogramme, son mot —, en rouge seulement s'il jette. Sur une
conversation (`conversations/page-menu`, `gestesDuMenu`) : **Voir la fiche du contact** — ou
« Enregistrer ce contact » s'il n'en a pas, « Voir les participants » pour un groupe —,
**Ajouter à un sujet**, **Ignorer la conversation** ; une conversation ignorée propose de la
réactiver à la place des deux derniers. Le disque et le nom de l'en-tête ne se touchent pas :
c'est le menu qui mène au contact.

**Dans le fil, un e-mail est une carte en verre** (`conversations/email-message`) : qui l'écrit
et quand, **son objet en gras**, son texte, ses pièces ; dans un fil à plusieurs, à qui il est
parti se lit sous le nom. Le dernier et les non lus sont ouverts ; les autres tiennent sur **une
ligne** — qui, le début du texte, quand —, teintée de violet quand c'est l'utilisateur qui a
écrit. **Une étiquette nomme le sujet**, bordée de sa couleur, et **un trait de cette couleur
longe ses messages** et leurs tâches jusqu'au dernier ; ce qu'aucun sujet ne porte est coiffé de
« Sans sujet », sans trait.

**Dans le fil, un message de messagerie est une bulle** (`conversations/conversation-thread`) :
**en verre, à gauche, ce qu'on reçoit ; en violet plein, à droite, ce qu'on a écrit** — le coin
du côté de qui parle est resserré. L'heure suit le texte, sur la même ligne. **Dans un groupe,
la bulle nomme qui parle**, en violet, une fois par suite du même expéditeur ; avec une
personne, l'en-tête le dit déjà. Les pièces se posent sous la bulle ; une photo sans légende
n'a pas de bulle vide au-dessus d'elle. Le fil a la même mise en page pour un e-mail et pour
une messagerie : l'étiquette du sujet, son trait, et dessous les messages et leurs tâches.

**Dans le fil, une tâche est un seul bloc, toujours violet** (`conversations/tache-du-fil`,
règles dans `lib/conversation-page`), sous le message qui l'a fait naître : fond violet le plus
clair, bord violet — la voix de Relvo, qu'on ne confond pas avec un message. En tête, sa case,
son intitulé, **sa date en un mot** (à faire, aujourd'hui, demain, en retard, faite) ; la case
coche sans rien ouvrir, l'intitulé ouvre la feuille de la tâche. Sous un filet, quand le message
demande de trancher : **« N décisions à prendre »**, chaque question avec sa précision et ses
choix en **pilules blanches cernées de violet**, « Autre… » pour une réponse libre. Décidée, la
question se replie en « Décision prise », ce qui a été retenu derrière une coche, et un bouton
blanc « Changer » — à plusieurs décisions, c'est la question qui tient lieu d'étiquette. Au
pied, quand la tâche se répond dans cette conversation : **« Rédiger la réponse », pleine
largeur, éteint tant qu'une décision manque**. La réponse préparée n'est jamais dans ce bloc :
il dit « La réponse préparée est dans la zone de réponse. ». Faite, la tâche garde ce qui a été
décidé, sans bouton.

**La zone de réponse d'une conversation** (`conversations/zone-de-reponse`) est collée en bas
du fil, sur un blanc translucide : un champ blanc en pilule — « Votre réponse » pour un
e-mail, « Message » en messagerie —, qui grandit avec le texte, et **le bouton rond qui
envoie : gris tant qu'il n'y a rien à envoyer, violet plein dès qu'il y a quoi**. **La réponse
que Relvo prépare arrive ici, jamais dans le fil** : le champ se cerne de violet et porte
l'étiquette « Réponse préparée » — c'est le mot, on n'en emploie pas d'autre —, avec ce sur
quoi Relvo s'est appuyé, et deux petits boutons : en préparer une autre, l'effacer. Pendant
qu'il rédige, le champ le dit et montre des lignes qui respirent. Elle ne part jamais seule :
on la relit, on la retouche, et c'est le bouton qui envoie. Pas de trombone tant qu'on ne peut
pas joindre de fichier : un bouton sans effet se retire.

**La zone de réponse d'un e-mail dit toujours « De … · À … »** (`conversations/de-a`, règles
dans `lib/conversation-page`) : une ligne au-dessus du champ — la boîte qui écrit, par son
adresse, et ceux à qui la réponse part —, suivie d'un chevron : **elle se touche**, et ouvre la feuille
« Votre réponse ». La feuille porte trois choses, chacune sous son titre : **De** — la boîte
qui écrit, à choisir quand plusieurs sont reliées, celle de la conversation d'office ; **À** —
chaque destinataire, **son adresse sous son nom** : c'est elle qui dit où ça part ; **Objet** —
avec une personne, où plusieurs objets s'enchaînent : les objets en cours, ou « Nouvel objet »
et son champ. La réponse part d'office dans le dernier objet reçu — celui du message de la
tâche, quand on vient d'une tâche — ; la ligne ne dit l'objet que s'il n'est pas celui-là.
**Dans un fil à plusieurs**, un segment à deux places reste sous la ligne : « Répondre à tous »,
ou « À Paul seulement » — celui qui a écrit en dernier. Dans le fil, chaque e-mail dit alors à
qui il est parti, sous le nom de qui l'écrit : « à vous et à Paul Lefèvre », « à vous
seulement », et pour ce qu'on a envoyé « à tous » ou « à Paul Lefèvre seulement ».

**La page d'une conversation a trois onglets : Fil · Tâches · Sujets** (les mots et leurs
comptes dans `lib/conversation-page`). Le fil ne se compte pas ; « Tâches » compte tout ce que
la conversation porte à faire, **fait compris**, et « Sujets » ceux qu'elle nourrit ; le fond à
motifs suit celui qui est ouvert. **Tâches** : une ligne dit combien il y en a, dont combien de
faites, et un interrupteur « Masquer les faites » ne paraît que s'il y en a ; dessous, la ligne
de tâche de toutes les pages, qui nomme son sujet. Sans tâche, la carte commune le dit.
**Sujets** : c'est **le seul endroit où l'on range**. « Ajouter à un sujet » en première ligne,
puis les sujets que la conversation nourrit — **la ligne de sujet de toutes les pages**, qui
dit ici, sous le nom, combien de messages de la conversation il tient. Un balayage vers la
gauche **délie**. Dessous, une phrase dit ce qu'il reste : tout est rangé, ou tant de messages
ne sont dans aucun sujet. **« Ajouter à un sujet » fait cocher les messages** : la page revient
au fil, une phrase violette dit quoi faire, chaque message garde sa forme et reçoit une **case
carrée** devant son disque — c'est le message entier qui se coche, rien ne s'ouvre pendant ce
temps ; un message déjà rangé dit dans quel sujet. La zone de réponse cède la place à une
barre : « Annuler », le nombre de messages cochés, et le bouton plein « Choisir le sujet ».

**Une présentation unique par entité, partout.** Une tâche se rend de la même façon dans la
liste d'un sujet et dans une liste à plat ; seul le contexte affiché varie (le badge du sujet
apparaît dans la liste à plat ; dans la liste d'un jour, seule l'heure reste à dire). Deux rendus
d'une même entité divergent en une semaine.

**La ligne d'une tâche se lit en deux lignes.** L'intitulé, avec **son heure ou son jour à sa
droite** — l'heure d'un rendez-vous se lit plus fort que le jour d'une tâche datée ; en retard,
un point rouge précède l'intitulé et la date est rouge. Dessous : le badge du sujet ou le
contact, puis **depuis quand elle attend** quand elle n'a pas de date — une tâche datée ne le
dit pas, sa date suffit —, et au bout **son action** quand elle se fait ailleurs : « Répondre › »
ou « Décider › », un lien violet dont la zone de toucher dépasse le mot. « Ouvrir le message »
n'est que dans la feuille ; il n'y a plus de bouton sous la tâche, ni de canal sur la ligne.
Faite, l'intitulé est barré, le liseré et le badge s'estompent. **Elle se balaie, comme un
sujet** (`SwipeRow`) : vers la droite, « Terminer » sur fond violet — faite, « À faire » la
remet — ; vers la gauche, « Supprimer » sur fond rouge ; le bandeau nomme la tâche et annule,
la suppression comprise. La toucher, case comprise, ouvre sa feuille ; tenue pour être glissée
sur un jour, elle ne se balaie pas.

**La feuille d'une tâche se lit sans libellé.** C'est une feuille du bas. En tête, **où la
tâche se range** : une pastille — un disque à la couleur de l'activité, qui porte l'icône du
dossier quand le sujet en a un, le chemin en petit (« Le Comptoir › Clients ») et le sujet
dessous — puis deux boutons ronds, le crayon et la croix. Dessous, la case et l'intitulé en
grand. La date et l'heure sont **deux lignes d'un même bloc violet pâle**, chacune avec sa
corbeille ; vides, elles disent « Ajouter une date », « Ajouter une heure ». Toucher la date
déplie **le calendrier du mois** sous elle : le jour choisi est un disque violet, et un point
marque les jours qui portent déjà une tâche — rouge quand elles sont en retard. Toucher l'heure
déplie **deux molettes**, les minutes de cinq en cinq, et un bouton « OK » ; tant que l'un des
deux est ouvert, la feuille ne montre que lui. Puis **ce que Relvo en dit**, dans son bloc, avec
dessous par qui et par où la tâche est arrivée (« Karim Benali · WhatsApp », « Chloé Martin ·
rh@comptoir-arenes.fr ») ; sans phrase de Relvo, cette provenance se lit seule, hors du bloc. Enfin **un seul
bouton principal**, celui de son action — « Ouvrir le message », « Décider » ou « Répondre » ;
une tâche posée à la main n'en a pas ; faite, il ne reste qu'à relire son message, et « Ouvrir
le message » prend la place des deux autres — et « Supprimer la tâche », en rouge. Retirer la date
laisse la feuille ouverte et le dit dans un bandeau, qui annule.

**« Nouvelle tâche » est la même feuille, vide.** En tête, la pastille en pointillé « Ajouter
à un sujet » — pleine dès qu'un sujet est choisi — et la croix. Puis l'intitulé, dans un champ
cerclé de violet ; la rangée **« Activité »**, une pastille par activité avec son point de
couleur, une seule prise, cerclée et teintée à sa couleur — elle ne se montre pas quand le
compte n'a qu'une activité, et s'estompe quand un sujet décide ; le même bloc date et heure ;
un seul bouton, « Ajouter la tâche ». Le champ ne prend pas la main en s'ouvrant : le clavier
d'un téléphone recouvrirait la feuille.

**« Nouveau sujet » est une feuille du même dessin** (`feed/nouveau-sujet`). Son titre et la
croix ; l'intitulé dans le champ cerclé de violet ; puis **une rangée de puces** qui passe à la
ligne : l'activité — pleine, son point de couleur, un chevron pour la changer ; absente quand
le compte n'en a qu'une —, le dossier et l'interlocuteur — en pointillé tant qu'ils sont
vides —, et « Urgent », une puce qui s'enfonce en rouge. Une puce touchée déplie son choix
**sous la rangée**, dans la feuille : une carte de lignes à bouton radio, « Sans dossier » ou
« Sans interlocuteur » en tête, chaque dossier avec sa tuile à la couleur de l'activité ; les
contacts se cherchent. Choisir referme la carte. Un seul bouton, « Créer le sujet ».

**La fiche d'un sujet s'ouvre sur son en-tête, sans ciel** (`subject/fiche-entete`). Deux
boutons carrés en verre — le retour à gauche, **le menu** à droite, trois points —, puis ce que la
ligne du sujet disait dans la liste, en plus grand et en entier : **où il est rangé**, une
pastille en verre « Activité › Dossier » avec la tuile à la couleur de l'activité et l'icône du
dossier — un appui le change ; sans dossier, une puce en pointillé invite à le ranger, et
l'activité n'est pas redite — ; **l'intitulé** ; **avec qui et par où**, tous les
interlocuteurs puis toutes les boîtes ; enfin une rangée : **« Urgent »**, un bouton qui
s'enfonce — cerné tant que le sujet ne presse pas, plein et rouge quand il presse —, ses
états, les mêmes étiquettes que sur sa ligne, et à droite depuis quand il est ouvert, ou sa
durée s'il est terminé. « Nouveau » ne s'y montre pas : ouvrir la fiche, c'est l'avoir vu.

**La fiche défilée garde l'essentiel en haut** (`subject/subject-body`) : une bande en verre —
la flèche, l'intitulé en une ligne, le bouton des autres actions, puis les trois onglets, les
mêmes. L'en-tête entier ne se touche plus tant qu'elle est là (`03-patterns`, « Le défilement »).

**Ranger un sujet, c'est choisir parmi les dossiers de son activité** (`subject/ranger-le-sujet`).
La pastille de tête ouvre la feuille « Ranger dans… » : le nom de l'activité et son point de
couleur, puis ses dossiers en boutons radio (`shared/choix`, la carte de choix de toutes les
feuilles), « Sans dossier » en tête. Un sujet ne se range pas dans le dossier d'une autre
activité. Avec plusieurs activités, un lien en pied — « Passer dans une autre activité » —
change l'activité **regardée** ; c'est le dossier choisi ensuite, ou « Sans dossier », qui
déplace le sujet, en une fois. Le bandeau dit où il est allé et le remet où il était. Un compte
qui n'a pas d'activité garde l'arbre de ses dossiers.

**Le menu d'un sujet est une feuille à son nom** (`subject/fiche-menu`) : une ligne par geste,
son pictogramme devant — Renommer, Fusionner avec un autre sujet, Terminer le sujet, Mettre à
la corbeille, ce dernier en rouge. Renommer change la feuille en un champ et « Enregistrer » ;
l'intitulé ne se modifie nulle part ailleurs. Terminer et jeter sont **les gestes du balayage
de sa ligne** — même bandeau qui annule, même confirmation, seulement s'il reste des tâches, et
elle dit combien — ; après coup on reste sur la fiche, qui dit sa fin. Un sujet terminé ne
propose plus que de le renommer ou de le fusionner ; à la corbeille, de le renommer.

**Un sujet fini le dit en tête de ses tâches** (`subject/fiche-fin`) : une ligne en verre — son
pictogramme, « Terminé le 12 déc. » ou « À la corbeille. Effacé dans 28 jours. », et un seul
bouton cerné, « Remettre en cours », que le bandeau annule. Tant qu'il est fini, « Ajouter une
tâche » ne se propose pas. La fiche ne supprime rien : cela reste un geste de la liste.

**La fiche d'un sujet a trois onglets : Tâches · Conversations · Documents** (`subject/subject-body`,
les mots et leurs comptes dans `lib/sujet-fiche`). Le premier compte ce qu'il reste à faire, les
deux autres ce que le sujet porte ; le fond à motifs suit celui qui est ouvert. Il n'y a pas
d'onglet pour le journal. **Tâches** : d'abord **le texte du sujet, un seul**
(`subject/fiche-texte`) — une carte en verre signée « Relvo », un crayon à droite ; le crayon
ouvre la feuille « Ce que Relvo en dit », où ce qu'on écrit **remplace** son texte sur ce
sujet, ce que la feuille dit sous le champ ; la carte est alors signée « Votre texte », et
vider le champ rend la parole à Relvo. Un sujet sans texte invite à le décrire, d'une ligne
« Ajouter ». **Ce que Relvo propose a toujours la même forme** (`subject/fiche-propose`) : une
phrase, puis deux gestes sur une ligne — celui qu'il propose en bouton plein, l'autre en lien.
Quand tout est fait, il propose de **terminer**, à la suite de son texte : « Terminer le
sujet », que le bandeau annule, ou « Pas encore », qui retire la proposition ; si le texte
montré est celui de l'utilisateur, la proposition prend sa propre carte, signée « Relvo » — il
ne parle pas dans le texte d'un autre. Un **sujet proche** a la sienne, sous le texte : « Ce
sujet ressemble à « … ». », l'intitulé ouvrant l'autre sujet, puis « Fusionner » ou « Ce n'est
pas lié ». Puis leur avancée en tête — le mot, la barre, « 2/5 » —,
« Ajouter une tâche » en première ligne, puis les tâches, qui disent leur contact : le sujet,
on y est. **Conversations** : « Ajouter une conversation » en première ligne, puis une ligne en
verre par conversation — les initiales dans un disque violet pâle, le nom et le moment, la
boîte par où elle arrive (« WhatsApp », « direction@comptoir-arenes.fr »), le dernier message sur une ligne, et
le nombre de non-lus s'il y en a ; elle ouvre la conversation dans son écran. Sur un sujet en
cours, elle se **retire du sujet** d'un balayage vers la gauche ; le bandeau — « Conversation
retirée du sujet », son nom dessous — la remet.
**Documents** : une ligne en verre par pièce — sa forme, violette sur une tuile blanche, son
nom et le moment, ce que Relvo y a lu ; elle ouvre la pièce. Sans rien, chacune des deux
listes le dit sous son pictogramme.

**La feuille d'une tâche est unique, posée au-dessus des listes.** Une ligne ne porte pas sa
feuille, elle demande à l'ouvrir (`subject/feuille-de-tache.tsx`) : une tâche qui quitte sa
liste sous le doigt — sa date retirée, elle passe dans « À faire » — garde sa feuille ouverte.

**Le geste dépend de la surface, jamais du canal.** C'est la contrepartie de la règle
précédente : ce qui change d'un canal à l'autre est le **rendu** et le **geste**, jamais le
domaine. Les gestes et ce qu'ils déclenchent font foi dans
[`../04-design-domaine.md`](../04-design-domaine.md) — ils ne se redécrivent pas ici.

**Le tap est réservé à l'ouverture d'une pièce jointe.** Aucune pop-up de message, sur aucun
canal. Un tap qui ouvre une modale sur une liste qu'on parcourt au pouce transforme chaque
défilement en champ de mines.

**Un message montre toutes ses pièces.** Images en vignettes, fichiers en cartes, dans l'ordre
d'arrivée, chacune avec l'icône de son type : la conversation est la seule surface où un message
se lit, et une pièce qui n'y paraît pas n'existe nulle part pour le dirigeant.

**Une pièce s'ouvre dans Relvo, selon ce qu'elle est, et sans étape entre le tap et elle.**
Une image s'agrandit sur place ; un PDF part au lecteur du navigateur, qui les rend bien ; un
classeur montre son tableau en plein écran, une puce par feuille ; tout autre fichier, et tout
aperçu qui échoue, donne l'écran du fichier — son nom, son type dit en clair, son poids, la
raison quand il n'y a pas d'aperçu, puis « Ouvrir avec… » (la feuille de partage de l'appareil)
et « Télécharger » sous son vrai nom. Le navigateur n'est une issue que pour ce qu'il sait
afficher : y envoyer le reste ouvre une page blanche. Le geste est le même partout où une pièce
se touche — conversation, message, documents d'un sujet — et il vit
dans un seul composant (`AttachmentViewer`).

**Une confirmation nomme ce qu'elle met en jeu.** Jamais « une ou plusieurs sujets » : une
confirmation sans information se clique sans être lue, ce qui la rend pire qu'absente.

**Ce qui est destructeur est irréversible ; le reste ne l'est jamais.** Aucun geste courant du
produit ne détruit de données — c'est un principe de domaine, et le vocabulaire de l'UI doit le
refléter : « Fermer », « Remettre », « Ignorer », jamais « Supprimer » ni « Corbeille » quand
rien n'est détruit.

## Rendu et fond

**Un fond teinté sur du texte long l'étrangle.** Un e-mail se rend pleine largeur, dans une
carte blanche, dans les deux sens : c'est l'**en-tête** (expéditeur, destinataire, date) qui
porte l'information de provenance. Les bulles restent réservées aux messages courts de
messagerie, aux couleurs des acteurs : la mienne bleue à droite, celle d'un tiers ambre pâle à
gauche. Relvo n'a pas de bulle, il a un bloc.

**Le fond à motifs dit l'onglet ouvert** (`shared/fond-motifs`). Sur la fiche d'un sujet et la
page d'une conversation — les deux écrans à onglets où l'on reste —, l'icône de l'onglet ouvert
est répétée en grand, penchée, en gris très clair, derrière le contenu : tâches, conversations,
documents, sujets. Il change avec l'onglet, **ne défile pas**, et s'efface vers le haut de
l'écran, où le titre et les onglets se lisent sur un fond nu. Il enveloppe la zone de
défilement, qui devient transparente et passe devant lui ; un lecteur d'écran ne le reçoit pas.
**Aucun autre écran ne le porte** — un test (`apps/web/test/fond-motifs.test.ts`) le tient.

**Un composant rendu par Relvo est le même que celui de l'écran.** Une carte de sujet affiché
dans un échange avec l'agent est identique à celle de la liste — c'est ce qui rend l'agent
crédible comme surface d'action, et ce qui garantit qu'un seul correctif suffit.
