# M44 — Paramètres, Assistant, Contacts

**Objectif** — une page de réglages courte, et un annuaire qui rappelle l'activité.
**Dépendances** : M35, M36. **Débloque** M45.

**Pourquoi.** Le menu « Plus » portait mal son nom ; Canaux, Usage et Rechercher n'ont plus de
raison d'être des pages. Décision : `ecarts`, « Le menu devient une page : « Paramètres », cinq
entrées ». Étude : [`etudes/refonte/`](../etudes/refonte/README.md) —
`refonte-specifications.md` §4.8, §4.9. Planches : `M-Menu*`, `M-Assistant*`, `M-Profil`,
`M-Contact*`.

**Ce qui ne change pas.** L'usage se montre en pourcentage, jamais en euros (invariant n° 38).
Un abonnement de notification par appareil. L'assistant coupé, les messages arrivent quand même.
Le canal par lequel un contact nous joint se déduit du dernier message reçu de lui (M24.8).
Relvo ne rebaptise pas une fiche : compléter n'est jamais remplacer (`PITFALLS.md` #88).

**Ce qu'elle remplace.** Le menu latéral de M18.2 et ses quatre pages (Canaux, Profil,
Préférences, Usage), la recherche transverse `/recherche`, et la carte « Espace » de l'Usage
(M25.7), qui passe dans Assistant.

| #     | Item | Fait quand | État |
| ----- | ---- | ---------- | ---- |
| M44.1 | **Paramètres, une page du dock** : la carte du compte, cinq entrées (Activités, Contacts, Bilan, Parcours, Assistant), « Se déconnecter ». Une entrée dit quand elle demande l'attention | `M-Menu`, `M-Menu-Alerte` | 🟡 sur la branche — le compte, une ligne par page, les comptes sous chaque ligne et l'alerte d'une boîte à reconnecter. La ligne **Activités** est là, avec son compte (« 3 activités · 6 boîtes e-mail · WhatsApp ») et l'alerte ; Messageries est partie avec la page Canaux. Les entrées Parcours et Bilan sont arrivées avec leurs pages (M46.2, M47.8) |
| M44.2 | **L'entrée du Backoffice** pour les administrateurs | Un administrateur atteint `/admin` depuis Paramètres | ✅ sur la branche (M35.5) — tranché le 2026-12-17 : dans Paramètres, à la fin, comme dans le menu ; montrée seulement si le rôle est en base et dans le jeton |
| M44.3 | **Assistant** : l'assistant, les notifications de ce téléphone, l'espace en pourcentage ; cas limites (coupé, iPhone sans l'application, espace plein) | `M-Assistant`, `M-Assistant-Limites` | 🟡 sur la branche — `/assistant` : trois cartes en verre ; Préférences et Usage y redirigent. Sur un iPhone sans l'application, la carte des notifications mène au parcours « Installer Relvo » (M46.8) |
| M44.4 | **Profil** : prénom, nom, e-mail, mot de passe | `M-Profil`, `E-Changer` | 🟡 sur la branche — `/profil` et `/profil/mot-de-passe` ; l'écran `E-Changer` est construit ici (M48.4) |
| M44.5 | **L'annuaire** : recherche « Nom ou entreprise », onglets Contacts · Groupes, « Ajouter un contact », par lettre, points d'activité | `M-Contacts`, `M-Contacts-Recherche`, `M-Contacts-Vide` | 🟡 sur la branche |
| M44.6 | **Les groupes WhatsApp** : un groupe s'ouvre sur sa conversation ; un groupe ignoré le dit | `M-Contacts-Groupes` | 🟡 sur la branche |
| M44.7 | **La fiche d'un contact** : nom, entreprise, rôle, puce d'activité, mot de Relvo, sa conversation, ses coordonnées, ses sujets en cours, une note | `M-Contact` | 🟡 sur la branche |
| M44.8 | **Modifier, créer, supprimer un contact** ; ses activités | `M-Contact-Modifier`, `M-Contact-Nouveau` | 🟡 sur la branche |
| M44.9 | **Le retrait** de Canaux, Usage, Rechercher, Préférences comme pages ; le plafond mensuel de l'Usage n'est pas repris | Leurs adresses redirigent (M35.5) | 🟡 sur la branche — Usage et Préférences (M44.3), puis Rechercher, puis **Canaux** (avec M45, qui porte les messageries dans chaque activité) sont parties ; leurs adresses redirigent |

**Tranché avant de construire.**

- **M44.7**, la cinquième des sept décisions (2026-12-19) : la fiche suit la planche — une
  ligne ouvre la conversation du contact, ses sujets en cours s'y listent. Elle ne montre aucun
  message et l'on n'y répond pas (invariant n° 11).

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **La règle « purement informative »** est écrite en tête de `contacts/[id]/page.tsx`, en
  capitales — l'enregistrement l'avait crue absente. Elle ne tient à aucun invariant numéroté
  autre que le n° 11, que la planche respecte.
- **« Le mot de Relvo » sur la fiche** est la note d'une ligne que Relvo tient déjà sur
  l'interlocuteur (`relvoNote` : son rôle pour le dirigeant, son ton, ses habitudes) — pas
  l'actualité de sa conversation, qui reste sur la conversation (M30).
- **Le plafond mensuel d'inférence** n'a plus d'écran côté client (M26.3 ne sera pas
  construit) ; l'invariant n° 38 reste vrai pour ce qui s'affiche. Le backoffice continue de
  lire le coût par compte, et le disjoncteur par compte reste M14.5.
- **M12.13** (prévenir quand la connexion WhatsApp est rompue) rejoint « une entrée dit quand
  elle demande l'attention » : l'alerte de M44.1 et la boîte à reconnecter de M45.5 en sont la
  face à l'écran, la notification push reste M12.13.

**Écarts de construction** :

- **La page a une adresse à elle, `/assistant`** (M44.3) : `/preferences` et `/usage` y
  redirigent, la notification de bienvenue aussi. L'entrée « Usage » quitte Paramètres du même
  geste.
- **« Installer Relvo — Parcours · 3 étapes » n'est pas posé** (M44.3) : le parcours est M46.
  D'ici là, sur iPhone sans l'application, la carte dit la phrase de la planche et comment
  faire — « dans Safari, Partager, puis « Sur l'écran d'accueil » ». Le lien se pose avec
  M46.
- **Deux cas que la planche ne dessine pas gardent leur phrase** (M44.3) : les notifications
  bloquées dans les réglages du téléphone, et un navigateur qui n'en reçoit pas.
  L'interrupteur reste, éteint.
- **Couper l'assistant ou les notifications ne confirme plus par un bandeau** (M44.3) : la
  phrase de la carte change, comme sur `M-Assistant-Limites`. Activer les notifications garde
  le sien — il annonce la notification de bienvenue.
- **« Sur ce téléphone »** remplace « sur cet appareil » (M44.3), dans la carte et dans la
  notification de bienvenue, comme sur la planche.
- **L'écran « Mot de passe » est construit avec le Profil** (M44.4) : sa ligne ne pouvait pas
  ouvrir un écran qui n'existe pas. C'est `E-Changer`, que M48.4 nomme aussi : M48.4 est
  fait ici.
- **« Oublié ? » mène au tunnel du mot de passe oublié**, qui s'ouvre avec une session
  (M44.4) ; ses écrans gardent leur rendu jusqu'à M48.3.
- **Un compte entré par Google n'a pas de champ « actuel »** (M44.4), comme aujourd'hui : la
  ligne du Profil dit « En définir un ». La planche ne dessine pas ce cas.
- **Le champ nommé est une pièce commune** (M44.4, `shared/champ`) : le formulaire d'un contact
  (M44.8) et les écrans d'entrée (M48) le reprennent.
- **« À compléter » reste sur la ligne** (M44.5), dans une étiquette grise avant les points :
  les planches ne la montrent pas, `04` la demande (« un contact automatique reste « à
  compléter » tant que l'utilisateur ne l'a pas vérifié »). À confirmer au compte rendu.
- **Le rôle se lit tel qu'il est tenu** (M44.5) : « Client », pas « Cliente » — Relvo ne
  devine pas un genre —, et rien quand la fiche n'a pas de rôle (« Candidate » n'est pas un
  des cinq). La fonction (`jobTitle`) ne se montre plus dans la liste.
- **L'annuaire vide est la carte des autres listes vides** (M44.5, `shared/liste-vide`) : le
  pictogramme dans un disque, les deux phrases, et « Relier une boîte e-mail » en lien violet
  — la planche le pose sans carte, avec un bouton cerclé.
- **La recherche ne trouve que par le nom et l'entreprise** (M44.5), comme le dit son champ ;
  l'ancienne cherchait aussi dans la fonction.
- **Le point d'un groupe est l'activité des sujets qu'il nourrit** (M44.6) : un groupe n'a pas
  d'activité à lui dans le modèle. Sans sujet — ou avec des sujets à la corbeille seulement —,
  il n'a pas de point. Un groupe ignoré n'en porte pas.
- **Un groupe qui n'a encore rien dit va en dernier** (M44.6), sans date ; l'ancienne liste le
  posait en tête.
- **La fiche garde « À compléter »** (M44.7), en puce à côté du rôle et de l'activité : la
  planche ne le montre pas, l'invariant n° 12 le demande — le même choix que sur la ligne de
  l'annuaire, à confirmer avec lui.
- **Une ligne par conversation** (M44.7) : la planche en montre une. Un contact qui écrit par
  e-mail et par WhatsApp en a deux, chacune dit sa boîte. Seules comptent celles où il est seul
  en face du dirigeant : ni un fil à plusieurs, ni un groupe.
- **« il vous écrit d'ici » désigne une coordonnée de la fiche**, celle d'où est parti son
  dernier message ; rien n'est désigné s'il a écrit d'une adresse que la fiche ne porte pas.
- **Une adresse écrit, un numéro appelle** (M44.7) : les lignes de coordonnées gardent le geste
  de la fiche d'avant, que la planche, immobile, ne dit pas.
- **La note** (M44.7) s'écrit dans une feuille du bas et se signe « Votre note » ; la planche
  ne montre que « Ajouter une note ». C'est `Contact.notes`, jamais la note de Relvo.
- **Ce que Relvo en sait ne se montre que s'il y a quelque chose** (M44.7) : pas de carte vide.
- **Plusieurs activités se prennent** (M44.8) : les planches écrivent « Activité » au
  singulier, le modèle en porte plusieurs et l'annuaire montre un point par activité.
- **Un nouveau contact prend d'office la première activité du compte** (M44.8), comme la
  planche `M-Contact-Nouveau` la montre prise ; on la change d'un toucher. Ce choix est alors
  celui du dirigeant : Relvo n'y revient plus. À confirmer sur un compte à plusieurs activités.
- **Depuis une conversation, la feuille ne propose pas d'activité** (M44.8) : Relvo pose celle
  de la boîte où le contact écrit, comme pour tout contact.
- **Lâcher le rôle posé l'enregistre « autre »** (M44.8), que Relvo ne récrit pas ; un contact
  dont personne n'a dit le rôle reste sans rôle, et Relvo peut le poser.
- **Le rôle et les activités ne partent que si le dirigeant y a touché** (M44.8) : enregistrer
  un numéro corrigé ne fige pas les activités que Relvo avait posées.
- **La suppression se confirme dans une feuille** (M44.8) qui nomme le contact et dit ce qui
  reste — la planche montre le lien rouge, pas la suite.
- **Une croix retire une coordonnée secondaire** (M44.8) ; la planche n'en montre qu'une par
  genre.
- **`/contacts/nouveau` redirige vers l'annuaire** (M44.8) : la création est une feuille.
- **La fonction (`jobTitle`) n'est plus saisie nulle part** ; le champ reste au modèle.
- **Canaux est partie avec M45** (M44.9) : ce qui la remplace — les messageries dans chaque
  activité — devait exister d'abord. Sa ligne a quitté Paramètres, son adresse mène à
  Activités, et ce qu'elle faisait en passant (reprendre une lecture en panne, se rafraîchir au
  retour du fournisseur) est dans la fiche d'une activité. **Ce qui n'a pas d'autre écran** :
  le bouton qui proposait, sur la ligne d'une boîte de l'agrégateur, de la passer au relais
  Google — il reste la question que Relvo pose dans l'échange, tant que M45.10 n'est pas
  dessiné.
- **`/recherche` mène à la page Sujets** (M44.9), qui cherche « Contact, sujet ou dossier » :
  c'est ce que la page cherchait. Ce qu'on avait tapé suit (`?q=`).
- **Les entrées suivent les pages qui existent** (M44.1). La planche en montre cinq —
  Activités, Contacts, Bilan, Parcours, Assistant. Activités, Bilan et Parcours n'ont pas
  encore de page : leurs lignes arrivent avec M45, M47 et M46, comptes compris (« 3 activités »,
  « Cette semaine : 9 tâches faites », « 2 à faire » et sa pastille). **Activités est arrivée avec
  M45** et porte le compte des boîtes et l'alerte que Messageries tenait à sa place ;
  **Parcours avec M46.2, Bilan avec M47.8** : les cinq entrées de la planche sont là.
- **« À reconnecter » se lit de l'état enregistré** (M44.1) : une boîte reliée un jour, dont le
  fournisseur a dit que l'accès ne tient plus. La page Paramètres n'interroge pas le
  fournisseur à chaque ouverture, ce que fait la fiche d'une activité ; l'alerte suit donc ce
  que le dernier envoi, le dernier webhook ou la dernière ouverture des messageries ont noté.
  Ni une boîte en cours de connexion, ni une boîte désactivée ne la déclenchent.
- **Une ligne qui n'a rien à compter garde sa phrase** (M44.1) : sans boîte, « Vos boîtes
  e-mail et WhatsApp » ; sans contact, « Votre annuaire et vos groupes ». La planche ne montre
  pas ce cas.
- **L'alerte n'a pas été vue à l'écran avec une vraie boîte en erreur** (M44.1) : le jeu de
  démonstration n'en a pas. Son rendu est tenu par un test ; à regarder à la recette.

