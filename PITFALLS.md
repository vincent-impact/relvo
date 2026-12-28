# PITFALLS.md — Registre des pièges

> **Ce fichier reste dans le dépôt.** Il n'est jamais recopié dans `CLAUDE.md` : `CLAUDE.md` y
> renvoie. Une copie diverge de son original en quelques semaines.
>
> **Chaque piège a coûté une session de débogage réelle.** Ce ne sont pas des bonnes pratiques :
> ce sont des symptômes observés, avec leur cause.
>
> **Un numéro n'est jamais réattribué**, même si un piège devient faux — on le marque périmé, on
> ne recycle pas son numéro. Même convention que les identifiants de backlog.

**Registre de référence : `~/Desktop/SCAFFOLD/PITFALLS.md` (génération `2026.08.28`).**

> ⚠️ **Ce registre n'est pas versionné, et c'est un problème connu.** Tant que le kit vit dans un
> dossier local, la remontée d'un piège dépend d'une copie manuelle vers une machine — ce qui,
> par construction, ne survit pas à un changement de poste et ne se relit pas en équipe.
> **Versionner le kit est la première correction à lui apporter.** En attendant, la remontée se
> fait à la main, dans la même session, comme l'exige la
> [Definition of Done](backlog/definition-of-done.md).

**Portée.** Ce registre est écrit contre **Next 16 · React 19 · Tailwind 4 · Base UI · Prisma 7 ·
Auth.js v5 · Zod 4 · AWS SDK v3 · pnpm 9 · Node 22**. Voir le tableau d'adhérence en fin de
fichier avant de s'y fier après une montée de version.

**Origine.** Les pièges **#8 à #13, #19, #22, #23 et #45 à #48** ont été payés **sur ce projet**.
Les autres viennent du kit et sont conservés ici parce qu'ils s'appliquent à cette stack.

---

## Base de données et migrations

| # | Piège | Règle |
|---|---|---|
| 1 | **Prisma 7 ≠ le Prisma des docs** | Driver adapter obligatoire + config CLI dans `prisma.config.ts`, plus dans le bloc `datasource`. La majorité des tutoriels décrivent Prisma 5/6. |
| 2 | **Pooler ≠ migrations** | Runtime sur l'URL **poolée**, CLI sur l'URL **directe**. Le pooler casse les migrations (verrous de session). |
| 3 | **Région** | Fonctions épinglées sur la région de la base, sinon des erreurs de latence en transaction. Corollaire : mutations à **nombre de requêtes constant**. |
| 4 | **Pool serverless** | Pool borné, délai d'inactivité court, singleton global — sinon le rechargement à chaud épuise le pool. |
| 19 | **Cascades et fichiers** | L'ORM est **structurellement aveugle aux cascades**, exécutées par la base. Toute table portant une clé d'objet reçoit son **trigger vers l'outbox de suppression dans la même migration**. |
| 33 | **Client périmé après une migration** | Le symptôme est **inversé et trompeur** : « la colonne X n'existe pas » alors que la base est juste et que c'est le **client** qui est décalé. Réflexe : régénérer après **toute** migration, avant de relancer les tests. |
| 35 | **Commenter une migration déjà appliquée casse sa somme de contrôle** | L'outil enregistre le hachage du fichier. Ajouter un commentaire après coup fait échouer la migration suivante, et l'outil propose un **reset** — c'est-à-dire de vider la base. Écrire les commentaires **avant** d'appliquer. |
| 36 | **Contraintes que l'ORM ne sait pas exprimer** | Vérifications, unicité partielle, exclusions s'écrivent **à la main dans la migration**. Une règle qui ne vit que dans le code applicatif est contournée par le premier script d'import venu. |
| **37** | **Une clé étrangère composite écrite à la main DÉRIVE ; un trigger, non** | Le complément du #36, et il **inverse la conclusion**. L'ORM ignore les vérifications et les triggers, mais il **modélise** les clés étrangères et les index : une clé composite ajoutée à la main lui apparaît comme une **dérive**, et la migration suivante propose de la **SUPPRIMER**. Le garde-fou disparaît alors dans un changement sans rapport apparent. Pour une règle qui croise deux tables : **trigger de contrainte**, jamais clé composite. ✅ **Contrôlé en CI.** |
| 44 | **Une migration de données rejouée sur une base qui les contient déjà** | Échoue sur une contrainte d'unicité, et l'outil propose un **reset**. Remède : déclarer la migration déjà jouée, jamais un reset. |

> ⚠️ **Une migration de données ne se vérifie pas par relecture.** Le seul contrôle qui ne ment
> pas est de **rejouer toute la chaîne sur une base vierge et de recompter**. C'est ce qui a été
> fait pour la migration qui a créé les conversations — la première du projet à **créer** de la
> donnée plutôt qu'à déplacer des colonnes.

## Authentification et routes

| # | Piège | Règle |
|---|---|---|
| 5 | **Le fichier de middleware a changé de nom** | En Next 16 il s'appelle **`proxy.ts`**. |
| **5b** | **Emplacement du `proxy.ts`** | Avec un dossier `src/`, il va **dans `src/`**, au même niveau que `app/`. Posé à la racine de l'application, il n'est **jamais compilé** : aucune erreur, aucun avertissement, et le gating ne s'applique plus. Deux contrôles fiables : la ligne `ƒ Proxy (Middleware)` en fin de build, et la redirection vers la connexion qui porte le **paramètre de retour**. ⚠️ **Le manifeste de middleware n'est PAS un indicateur** — il reste vide même quand le proxy fonctionne. ✅ **Contrôlé en CI.** |
| **5c** | **Forme de l'export du `proxy.ts`** | Un export issu d'une **déstructuration** marche en développement mais fait échouer le build : l'analyse statique ne le reconnaît pas. Écrire une constante intermédiaire, puis un export par défaut. ✅ **CONFIRMÉ sur Next 16.2.7** (le doute est levé) : `export const { auth: proxy } = NextAuth(config)` fait échouer le build avec « *must export a function, either as a default export or as a named "proxy" export* ». ⚠️ **Le piège ne se voit QUE si #5b est déjà corrigé** — un fichier au mauvais endroit n'est pas compilé, donc son export n'est jamais analysé : les deux se réparent dans le même geste, jamais l'un sans l'autre. |
| 6 | **La config d'authentification du proxy doit être edge-safe** | Aucun import Node — ni ORM, ni bibliothèque de hachage. Un seul suffit à casser le proxy à l'exécution. |
| 7 | **Provider conditionnel** | Le fournisseur externe n'est branché que si **les deux** clés sont présentes, sinon le premier démarrage d'un poste non configuré explose. |
| 21 | **Un fournisseur externe est une inscription publique déguisée** | Hors mode public, le callback de connexion doit **refuser** une adresse inconnue. Le montage par défaut fait entrer n'importe qui. |
| 30 | **Une Server Action n'est pas protégée par le proxy** | Le proxy raisonne sur des **chemins** ; une action n'en a pas. Toute action sensible revérifie la session **elle-même**, en première ligne. |
| **64** | **Le proxy ne voit que les callbacks de la configuration edge** | Le callback `session` (jeton → session, pur) vit dans `auth.config.ts`, sinon `auth.user.role` est vide dans `authorized` et la zone d'administration renvoie tout le monde. |

> ✅ **#5b et #5c corrigés le 2026-09-07** : `proxy.ts` déplacé dans `src/` et son export passé
> en `export default`. Le build affiche `ƒ Proxy (Middleware)`, et la redirection vers la
> connexion porte de nouveau `callbackUrl` — la destination n'est plus perdue.
>
> ⚠️ **Ce que la garde explicite ne couvre toujours pas** : le proxy raisonne sur des CHEMINS.
> Les Server Actions n'en ont pas (#30), et le `matcher` exclut `/api`. La protection par
> ricochet — toute lecture passe par le client conscient du tenant — reste donc la ligne qui
> compte pour tout ce qui n'est pas une navigation de page. Ne pas la relâcher sous prétexte
> que le proxy tourne enfin.

## Fichiers et stockage

| # | Piège | Règle |
|---|---|---|
| **8** | **Deux réglages du SDK, non négociables** | **(a)** Sans contrainte explicite sur l'en-tête de type de contenu, la signature ne contraint **rien** : un dépôt en HTML sur une URL signée pour un PDF renvoyait **200**, et le mauvais type était stocké. L'allowlist ne servait à rien. **(b)** Sans passer les sommes de contrôle en « à la demande », le SDK signe le CRC du **corps vide** — le fournisseur les ignore aujourd'hui, mais nos dépôts passaient **par chance**. ⚠️ Ces deux propriétés dépendent de **défauts du SDK qui ont déjà changé une fois** et cassent en silence : l'envoi continue de marcher, seule la garantie disparaît. **Verrouillées par un test.** |
| **9** | **Juridiction du bucket figée** | Elle change l'endpoint et **ne se change plus** après création. Se tromper donne des erreurs opaques, pas un message explicite. |
| **10** | **Afficher un fichier = une URL stable, jamais signée** | Route de téléchargement → **redirection** vers le stockage. Jamais d'URL signée dans l'optimiseur d'images : la clé de cache inclut la chaîne de requête, donc une signature qui tourne = manque de cache + transformation **facturée** à chaque rendu. Cas documenté : dix images, plus de cent cinquante transformations en douze heures. |
| **11** | **Jamais de fichier streamé par une fonction** | Redirection, pas proxy. Le corps d'une réponse est plafonné, et une fonction serverless est « une couche d'API légère, pas un serveur de médias ». **Une seule dérogation, bornée** : ce que la page doit tenir **en main** — les octets d'un fichier à partager (`server/pieces.ts`, #77) — passe par une fonction, sous un plafond inférieur à celui de la réponse, avec un refus explicite au-delà. Jamais pour afficher. |
| **12** | **Cache CDN et cookies** | Toute route servant de la donnée d'un compte envoie un cache **privé** et interdit le cache CDN. La clé de cache d'un CDN est méthode + URL, **sans aucun en-tête de requête** : une route authentifiée par cookie a donc la **même clé pour tous les utilisateurs**. Incident public documenté : un cache activé par accident a servi les requêtes d'un utilisateur à un autre ; seules les applications qui envoyaient explicitement un cache privé ont été épargnées. |
| 13 | **Tâche périodique publique** | La route vérifie un secret et répond 401 sinon. Sans ça, elle est ouverte. |

## Outillage

| # | Piège | Règle |
|---|---|---|
| 14 | **Racine de traçage des fichiers** | Posée dès le départ dans un workspace, sinon des fichiers manquants **en production seulement** : le traçage part du dossier de l'app et rate tout ce qui vit à la racine. |
| 15 | **Tailwind v4** | Pas de fichier de configuration. Un rayon depuis une variable s'écrit avec des **parenthèses** ; avec des crochets, il ne produit rien, silencieusement. |
| 16 | **Le registre de composants, et son répertoire de travail** | Interroger le registre **avant** de créer le moindre composant. ⚠️ « Aucun registre configuré » ne veut **pas** dire qu'il manque une déclaration : le serveur lit sa configuration **dans son répertoire de travail**, qui n'est pas la racine d'un monorepo — d'où l'option de répertoire dans la déclaration du serveur. **Ne pas déclarer le registre intégré pour autant** : le redéclarer rend le fichier invalide. |
| **29** | **Un filtre de workspace sans `exec` devant un binaire** | Il cherche un **script** du même nom, n'en trouve pas, **ne fait rien**, et **sort en code 0** : l'étape passe au vert sans avoir rien migré. Le piège le plus insidieux du registre. |
| 40 | **Les primitives enveloppent Base UI, pas Radix** | La propriété de composition a changé de nom, et un bouton qui rend un lien exige **en plus** de déclarer qu'il n'est pas un bouton natif. ⚠️ Cette seconde moitié **compile, passe le lint, passe les tests et rend un 200** : l'erreur n'existe que dans la console du navigateur. |
| 41 | **Un type structurel n'arrête pas ce qui ne doit pas traverser la frontière client** | Un composant client déclare un type de props étroit, on lui passe l'objet complet, et **le typage l'accepte** — un objet plus riche satisfait le type. L'erreur ne se voit ni au typage, ni au lint, ni dans un test : seulement au rendu. Remède : **projection explicite champ par champ**, jamais l'objet entier. |
| **65** | **Un `filter: drop-shadow` CSS sur une barre aux enfants animés** | Sur iOS, la couche du filtre est redessinée entière à chaque changement d'un descendant et montre un rectangle blanc qui scintille. Une ombre qui suit une silhouette se dessine dans un SVG statique (`feDropShadow`), le contenu animé au-dessus. |
| 42 | **Un défaut posé sous un « optionnel » ne court-circuite rien** | Le défaut s'applique quand même quand la clé est absente. Conséquence sur une fiche faite de blocs qui s'enregistrent séparément : enregistrer une section **efface** les autres. ⚠️ **Le vrai piège est le TEST** : une suite qui poste toujours *tous* les champs ne peut pas le voir. |

## Tests

| # | Piège | Règle |
|---|---|---|
| **22** | **Tests d'intégration en parallèle** | Parallélisme entre fichiers **désactivé**. Des tests qui écrivent dans la même base en parallèle échouent **par intermittence** — la pire façon de perdre confiance dans une suite. |
| **23** | **Base de test ≠ base de dev** | Le nom de la base de test est **dérivé** de celle de développement, jamais égal. Les tests **tronquent des tables** : trois lignes qui évitent d'effacer sa base de travail un vendredi soir. |
| 26 | **La CI n'est pas un garde-fou de déploiement** | La CI et la plateforme de déploiement sont deux systèmes indépendants : elle déploie même si les tests échouent. Acceptable tant qu'il n'y a pas d'utilisateurs réels. |
| 34 | **Le garde-fou « serveur uniquement » rend le code serveur intestable** | Le paquet **lève à l'import** dès que le résolveur retient sa condition navigateur — ce que fait l'outil de test. Le message parle de composant client et n'a rien à voir avec le test. Remède : aliaser vers un stub vide **dans le projet de test uniquement**. |

## Hygiène

| # | Piège | Règle |
|---|---|---|
| 17 | **Un seul build concurrent sur les offres d'entrée** | Ne pas cumuler un déploiement en ligne de commande et un déploiement automatique : le second s'empile et paraît figé. |
| **20** | **Doc et code dans le même commit — nécessaire, PAS suffisant** | ⚠️ **Cette règle a été respectée à la lettre tout en laissant passer quatre documents faux.** Le commit qui a remplacé la fiche sujet a modifié **six lignes** de la carte du projet, pour près de huit cents lignes de code supprimées — et quatre documents de conception ont continué à décrire l'ancienne conception. **L'auteur met à jour ce à quoi il pense, c'est-à-dire le récit ; il n'a aucune raison de relire une liste.** La discipline protège l'**intention** ; l'**inventaire** demande un test. |
| 24 | **Une preview qui migre la production** | Le build exécute les migrations, previews comprises. Sans isolation par branche, pousser une branche de travail applique ses migrations à la **production**. À vérifier **avant** le premier push de branche. |
| 25 | **URL d'authentification sur le domaine de déploiement** | Liens d'e-mail cassés, découverts à la première réinitialisation de mot de passe — c'est-à-dire au pire moment. Basculer en même temps que le domaine. ✅ **Basculé le 2026-10-28** (M24.10) : `AUTH_URL`, `VAPID_SUBJECT`, `UNIPILE_PUBLIC_URL` et les webhooks de l'agrégateur sur `app.relvo.net`, l'ancienne adresse redirigée sauf `/api`. |
| 27 | **Secrets** | Les fichiers d'environnement sont ignorés sauf l'exemple, vérifié **avant** le premier commit. Un secret poussé, même sur un dépôt privé, même supprimé ensuite, est un secret à **révoquer**. |
| 28 | **Port de la base locale** | Exposer un port **dédié**, pas celui par défaut : il est presque toujours déjà pris, et le symptôme — une connexion qui aboutit sur la **mauvaise base** — est bien plus long à diagnostiquer qu'un port refusé. ⚠️ **Non appliqué sur ce projet**, cf. `backlog/ecarts-et-propositions.md`. |

---

## Pièges appris sur ce projet et absents du kit

### #45 — Un webhook qui écrit en base doit INVALIDER LE CACHE DE DONNÉES

**Symptôme** : un message arrive, il est bien écrit en base, et **l'interface ne le voit pas** —
quel que soit le réglage de fréquence de rafraîchissement. Augmenter la fréquence ne change rien,
ce qui envoie chercher le problème du mauvais côté.

**Cause** : les lectures passent par un cache de données à durée de vie longue. Le
rafraîchissement re-demande la page, mais le cache resert du contenu périmé. Le rafraîchissement
n'a jamais été en cause.

**Règle** : **toute écriture venue d'un webhook invalide explicitement le cache du tenant**, au
moment de l'écriture. Et le cache de navigation côté client doit être borné en conséquence.

⚠️ **C'est un piège d'architecture, pas de version.** Il ressort dès qu'on combine un cache de
données côté serveur et une source d'écriture qui n'est pas une action utilisateur.

### #46 — Un script de workspace « récursif si présent » SORT EN 0 quand il disparaît

**Symptôme** : la CI est verte et rien n'a été vérifié.

**Cause** : la forme récursive « si présent » n'échoue pas quand aucun paquet ne porte le script.
Le jour où le script est renommé ou retiré du paquet cible, l'étape passe au vert **sans rien
exécuter**.

**Règle** : à la racine, des **filtres explicites**, jamais la forme récursive conditionnelle sur
un déployable unique. Même famille que **#29** : une commande qui ne fait rien et sort en 0 est
pire qu'une commande qui échoue.

### #47 — Le contrôle de dérive de schéma a une option dédiée : ne pas grepper une chaîne

**Symptôme** : un contrôle de CI qui cherche une phrase dans la sortie d'une commande casse à la
première montée de version — ou au premier changement de langue de l'outil.

**Règle** : la commande de comparaison de schéma expose un **code de sortie dédié** (diff vide,
erreur, diff non vide). L'utiliser, et ne grepper **aucune chaîne**.

⚠️ **Correction à remonter au kit** : le kit décrit ce contrôle sous forme de `grep`. Il expose
aussi une invocation obsolète — les options d'URL directe ont été retirées en Prisma 7 au profit
d'une option lisant la configuration.

---

### #48 — Une page qui défile par le document ne peut PAS vivre sous le layout racine de l'application

**Symptôme** : une page « hors de l'application » (le site, une page légale) **ne défile plus sur
mobile** — le doigt glisse, rien ne bouge. Sur ordinateur, tout va bien.

**Cause** : le layout racine de l'application porte un **garde anti-rebond iOS** : un écouteur
`touchmove` non passif qui **annule tout geste vertical** dès qu'aucun ancêtre `overflow: auto`
ne peut l'absorber. Dans l'application, chaque écran défile dans un cadre interne, donc le garde
ne voit jamais un geste orphelin. Une page qui défile **par le document** n'a pas de tel ancêtre :
chacun de ses gestes est annulé. Le même layout impose aussi le verrou portrait, le blocage du
zoom et les métadonnées PWA — autant de contraintes qu'un lecteur externe n'a pas à subir.

**Règle** : le dépôt a **deux layouts racine**, par groupes de routes — `(shell)` pour
l'application et sa coquille, `(public)` pour ce qui se lit hors d'elle. Une page publique se
crée dans `(public)`, **jamais** à la racine de `app/` : il n'y a plus de layout à cet endroit,
elle serait orpheline. ⚠️ Ne pas « corriger » en assouplissant le garde : sa condition a été
payée par la saga du viewport (#5 bis dans le kit) et se casse à la première exception.

### #49 — Un caractère modifié DANS le message système annule TOUT son cache de prompt

**Symptôme** : la couche Produit (près de deux mille jetons, identique pour tous les appels) n'est
**jamais** relue depuis le cache, alors que le fournisseur annonce un cache implicite sur le
préfixe. Le compteur `cache_read` reste à zéro d'un appel à l'autre, et la facture d'entrée est
pleine sur chaque message.

**Cause** : la liste des sujets ouverts du compte — qui change à chaque sujet — était concaténée
**à la fin du même message système** que la couche Produit. Mesuré sur le fournisseur retenu :
un message système qui diffère de quelques dizaines de jetons à sa fin obtient **zéro** jeton en
cache, pas « le préfixe commun » ; alors qu'un message système strictement identique suivi d'un
message utilisateur différent obtient tout le message système en cache. Le cache n'est pas
« le plus long préfixe commun », il s'arrête à la frontière des messages.

**Règle** : **le message système ne porte que ce qui est identique pour tous les comptes d'un
même secteur** — la couche Produit. Tout ce qui varie par compte ou par appel (domaines, sujets
ouverts, date, fil) va dans le message utilisateur, dans l'ordre du plus stable au plus volatil.
Un test tient l'invariant (`test/ia-produit.test.ts`) ; le jeu d'évaluation affiche `cache_read`
pour que la régression se voie.

### #50 — Une réponse e-mail porte l'objet du FIL, jamais le titre du sujet

**Symptôme** : l'utilisateur répond depuis une conversation, le toast dit « E-mail envoyé »,
l'e-mail part bien… et n'apparaît pas dans la conversation. Il a atterri dans une conversation
**fantôme**, rattachée au même sujet, avec un autre objet.

**Cause** : la clé d'une conversation e-mail est `email:<objet normalisé>:<set de
destinataires>`. Le composer construisait l'objet de la réponse à partir du **titre du sujet**
(« Re: Remplacement de la chambre froide »), qui diffère de l'objet du fil (« Devis n° 2026-418 —
remplacement de la chambre froide ») dès que le titre a été retouché — par l'utilisateur, ou par
le tri qui nomme le sujet dans les mots du dirigeant. Les tests ne l'attrapaient pas : ils
passaient un objet **égal** à celui du fil.

**Règle** : le domaine dérive l'objet de la réponse **de la conversation** (`replySubjectLine`,
appelée par `sendEmailReply` quand on lui passe `conversationId`) ; l'interface ne fabrique
jamais un objet d'e-mail. Un test envoie une réponse depuis un sujet dont le titre diffère de
l'objet et vérifie que la conversation reste unique (`packages/db/test/brouillon.test.ts`).

---

### #51 — Le composant de notifications résout « system » contre le TÉLÉPHONE, pas contre l'app

**Symptôme** : sur un iPhone en mode sombre, le toast « Sujet fermé » proposait d'ignorer le fil
en texte gris clair sur fond blanc — illisible. Sur le poste de développement, tout est lisible.

**Cause** : le wrapper du registre lit le thème via `next-themes` — que l'application n'installe
pas : `useTheme()` répond donc `system`, et Sonner résout « system » contre
`prefers-color-scheme`. Le téléphone est sombre → Sonner passe en thème sombre et colore sa
description en gris clair, pendant que notre surcharge de `--normal-bg` garde le fond blanc de
l'app. Relvo est **clair seulement** : la classe `.dark` n'est jamais posée, aucun fournisseur
de thème ne tourne. Tout composant qui déduit son thème du système au lieu de l'app dérive de
la même façon.

**Règle** : `theme="light"` sur le Toaster, description sur nos jetons. Un composant qui propose
un thème `system` reçoit **toujours** le thème de l'application, jamais celui de l'appareil.

---

### #52 — La CLI du registre ajoute un paquet `cn` fantôme et importe `cn` depuis lui

**Symptôme** : après `shadcn add`, le composant généré commence par `import { cn } from "cn"`
et `package.json` a gagné une dépendance `"cn"` — un paquet npm sans rapport avec notre
`cn()` de `lib/utils`. Tout compile, le lint passe, la page rend : seules les classes
conditionnelles se comportent autrement.

**Cause** : le style `base-maia` du registre déclare l'alias `cn` d'une façon que la CLI ne
résout pas contre `components.json` ; elle prend le nom pour un paquet et l'installe. La même
commande propose au passage d'**écraser** `button.tsx`.

**Règle** : après chaque `shadcn add`, relire le diff de `package.json` et la ligne d'import
du fichier généré ; retirer le paquet (`pnpm remove cn`), pointer l'import sur `@/lib/utils`,
refuser l'écrasement des primitives déjà adaptées au thème.

---

### #53 — Le statut de connexion stocké n'est PAS la vérité — un message reçu la prouve, le fournisseur la dit

**Symptôme** : la page Canaux affiche « En attente » sur une boîte e-mail qui livre tout son
courrier. Remonté par un bêta-testeur, sur un compte connecté depuis des jours.

**Cause** : le badge ne lisait que `ChannelConfig.status`, un **souvenir** de ce que le
fournisseur avait dit un jour. Or l'action Reconnecter passait le canal « en attente » **avant**
même que l'utilisateur ait vu la page du fournisseur ; l'icône ⟳ ressemble à un « rafraîchir »,
on la touche, on referme — et le canal reste « En attente » pour toujours, courrier livré ou
pas. Rien ne le corrigeait : ni les messages qui arrivaient, ni l'affichage.

**Règle** : un statut stocké se **répare par les faits**, il ne se croit jamais sur parole.
(1) **Recevoir prouve la connexion** : l'ingestion passe un canal « en attente » ou « en
erreur » à « connecté » (`confirmChannelConnected`, testé dans
`packages/db/test/channel-status.test.ts`) ; un canal désactivé ne se rallume pas. (2) **Seul
le fournisseur dit l'état d'un compte** : l'action Reconnecter ne touche plus au statut, c'est
le `notify`, le webhook d'état ou la page qui l'écrivent. (3) L'écran qui montre une boîte — la
fiche d'une activité — **réconcilie** son état avec celui des sources du compte, à chaque
affichage, best-effort et borné dans le temps (`server/boites.ts`). (4) Une **seule table** traduit le vocabulaire du fournisseur
(`server/unipile/status.ts`, testée) — et un libellé inconnu **ne change rien** : un statut
deviné est pire qu'un statut inchangé. (5) Le bouton Reconnecter **n'apparaît que sur un canal
qui n'est pas connecté** : sur un canal qui marche, il n'a pas de sens et il invite au faux pas.

---

### #54 — Sur Android, la barre de navigation système d'une PWA installée n'obéit PAS à la page

**Symptôme** : sous le dock violet, une bande gris clair (`#f6f6f6`) qui porte le trait d'accueil
d'Android. Rien de tel sur iPhone. Remonté par un bêta-testeur, sur une app installée.

**Cause** : ce n'est pas notre pixel. La bande est la **barre de navigation système**, hors du
viewport, peinte par le navigateur. Le manifest n'a pas de champ pour elle, et jusqu'à Chrome
**152**, une app installée (WebAPK) la laissait à la couleur par défaut de la plateforme — la
barre d'état prenait `theme_color`, la barre de navigation non. Chrome **153** (août 2026)
réutilise `theme_color` pour les deux (`WebappIntentDataProvider.getNavigationBarColor`,
drapeau `WebAppNavigationBarThemeColor`, actif par défaut). Le mode bord à bord des apps
installées (`WebAppShortEdgesCutoutMode`), qui rendrait la barre transparente sur notre dock,
reste désactivé par défaut.

**Règle** : ne **rien** changer côté page — `theme_color` violet, `viewport-fit=cover` et le
dock qui respecte `safe-area-inset-bottom` sont déjà ce qu'attend Chrome, aujourd'hui et le
jour du bord à bord. Une bande claire sous le dock sur Android = **Chrome à mettre à jour**
(≥ 153), pas un bug à chercher dans le CSS. Vérifier la version de Chrome du téléphone avant
toute autre hypothèse.

---

### #55 — Le serveur est à Greenwich, le dirigeant est en France — et le modèle lit l'horloge qu'on lui donne

**Symptôme** : un interlocuteur écrit « j'arrive dans 1h » à 19h31. Relvo pose le rendez-vous à
**18h**. Remonté par un bêta-testeur.

**Cause** : deux manques qui se cumulent. Le modèle n'avait **aucune horloge** — la couche
Instant lui donnait la date, jamais l'heure — et le seul repère horaire qu'il voyait était
l'horodatage du message, rendu **en UTC** (`recuLe.slice(0, 16)`). À 19h31 à Paris, il lisait
17h31, ajoutait une heure, et écrivait 18h. Deux heures d'écart l'été, une l'hiver. La même
racine décalait le jour civil : jusqu'à deux heures après minuit, `toISOString().slice(0, 10)`
rend encore **la veille** — « aujourd'hui », « en retard », le rail du Calendrier et le mois
affiché basculaient tous à minuit UTC.

**Règle** : **l'heure de Relvo est l'heure française**, et elle a un domicile unique —
`packages/db/src/domain/temps.ts`, importé dans l'application par `@relvo/db/temps` (le barrel
instancie Prisma : inutilisable côté client et sous vitest). Trois lignes à tenir :

1. **Un instant ne se lit jamais avec `getUTC*` ni `toISOString()`.** Un jour civil, une heure,
   un horodatage passent par ce module — qui passe lui-même par `Intl`, seul moyen correct :
   l'heure d'été n'est pas un décalage constant, et la coder à la main est le bug qu'on croit
   avoir évité.
2. **Le modèle reçoit une horloge et le nom de son fuseau**, et l'horodatage de chaque message
   est dans ce même fuseau. La même heure entre et sort.
3. **Une heure de calendrier reste nue.** `start_date` et `start_time` sont ce que le dirigeant
   écrirait sur son agenda, stockés sans fuseau et affichés tels quels (`timeZone: "UTC"` sur
   une valeur nue = la rendre inchangée). Ne jamais « convertir » une heure nue : elle EST déjà
   l'heure française.

Les bascules d'heure et le créneau d'après minuit sont tenus par un test
(`packages/db/test/temps.test.ts`) — ils ne se vérifient pas à la lecture.

---

### #56 — Les installeurs de skills de design n'installent PAS ce qu'ils annoncent, ni là où ils le disent

**Symptôme** : après `uipro init --ai claude --global`, **six** skills apparaissent dans
`~/.claude/skills` au lieu d'une — dont `ui-styling`, qui enseigne shadcn **sur Radix**
(`asChild`), exactement le piège #40 que ce projet a payé. Après `impeccable install --global`,
le hook (`SessionStart`, `PostToolUse`, `Stop`) est écrit dans `.claude/settings.local.json`
**du dossier courant**, pas au niveau utilisateur : lancé depuis un dossier temporaire, il
n'existe nulle part. Et `skills add … -s a,b,c` ne retient qu'un nom : il faut **un `-s` par
skill**.

**Règle** : après toute installation de skill, **lister** `~/.claude/skills` et `git status`,
et vérifier le hook dans le fichier qu'on croit. Les extras de ui-ux-pro-max vivent dans
`~/.claude/skills/.trash/` ; seuls `ui-ux-pro-max` et `design-system` restent. Le hook
d'impeccable vit dans `.claude/settings.local.json` **du projet** (ignoré par git), avec les
réglages locaux existants fusionnés — jamais remplacés. Son moteur de recherche a un biais
« page de vente » : une requête non dirigée rend un pattern de storytelling au défilement ; les
directions de M19.3 se demandent avec le vocabulaire du brief, jamais en une phrase.

---

### #57 — Périmé : le journal du client et sa régénération n'existent plus

Le piège tenait à `CHANGELOG.md` et à `suivi.json`, régénérés à la main avant chaque push. Le
suivi de projet du client a été retiré : plus rien n'est généré depuis les commits.

### #58 — Une icône Phosphor passée en ENFANT d'un composant client depuis un composant serveur déclenche « Each child in a list should have a unique key »

**Symptôme** : un avertissement React de clé manquante, attribué à un composant qui n'a aucune
liste (« Check the render method of `SubjectBody` »), reproductible à chaque rendu d'un seul
onglet. Rien dans le `map()` en cause : toutes les clés sont là.

**Cause** : un pictogramme Phosphor (`shared/picto.tsx`, entrée SSR) rendu dans la page
**serveur**, puis passé via `children` à un composant **client** (`AttachmentViewer`). Le
rendu serveur de l'icône est une `<svg>` dont les chemins forment un tableau sans clés ; ce
tableau traverse la frontière serveur/client sérialisé, et le client le reçoit comme une liste
d'enfants dynamique. Le même pictogramme rendu directement dans un composant client, ou dans
un composant serveur sans traverser de frontière, ne pose rien.

**Règle** : un pictogramme destiné à l'intérieur d'un composant client se rend **dans** un
composant client — faire de la ligne un composant client (`DocumentRow`) plutôt que de passer
l'icône en enfant depuis la page. Pour trouver le coupable d'un avertissement de clé sans
liste : retirer le composant client suspect du rendu et recapturer, l'avertissement tombe.

### #59 — Un composant du registre qui formate un nombre selon la locale rend un texte ARIA différent entre le serveur et le téléphone

**Symptôme** : une erreur d'hydratation reproductible à chaque chargement d'une page qui ne
contient ni date, ni `Math.random`, ni `window` — ici l'Usage. React montre
`aria-valuetext="32%"` côté serveur et `aria-valuetext="32 %"` côté client.

**Cause** : la jauge du registre (`Progress`, Base UI) écrit son `aria-valuetext` avec
`Intl.NumberFormat` **sans locale** : sur le serveur, c'est la locale du processus Node
(`en-US` sur Vercel comme en `pnpm dev`, « 32% »), sur le téléphone celle du navigateur
(`fr-FR`, « 32 % » avec une espace fine). Le chiffre visible, lui, est une chaîne à nous et ne
bouge pas : la divergence est invisible à l'œil et bruyante en console.

**Règle** : tout composant du registre qui formate une valeur (jauge, compteur, date) reçoit
sa `locale` explicitement (`locale="fr-FR"`), jamais celle du processus. Devant une erreur
d'hydratation sans cause évidente, lire l'attribut que React nomme et chercher qui le
formate.

### #60 — Une `redirect()` dans une Server Action retombe sur le cache du routeur, qui a mémorisé la page cible comme une REDIRECTION

**Symptôme** : l'action pose bien son état (la trace est en base), mais le navigateur ne bouge
pas — ou l'URL change et l'écran reste l'ancien. Reproductible à la première connexion : le
compte arrive sur `/`, le layout le renvoie sur `/bienvenue` ; « Plus tard » fait
`redirect("/")`… et l'on reste sur les diapositives.

**Cause** : le cache du routeur de Next (`staleTimes.dynamic`, 30 s) a gardé `/` tel qu'il a
été servi la première fois — **une redirection vers `/bienvenue`**. La navigation déclenchée
par l'action resserre cette entrée au lieu de redemander la page au serveur, qui l'aurait
rendue normalement maintenant que la trace existe.

**Règle** : quand une action change ce qui décide d'une redirection de layout (une garde
d'onboarding, un droit, un état de compte), elle ne redirige pas elle-même : elle rend la
main, et le client fait une **navigation complète** (`window.location.replace`), qui repart
de zéro. Le même réflexe que pour l'OAuth d'un canal (`window.location.href = url`).

### #61 — Un `next dev` déjà lancé garde l'ANCIEN client Prisma après `pnpm db:generate`

**Symptôme** : la migration est appliquée, `pnpm db:generate` a tourné, `tsc` passe — et
l'application rend une 500 : `PrismaClientValidationError … Unknown argument
\`welcomeSeenAt\``, sur une colonne qui existe.

**Cause** : le serveur de développement a chargé le client généré au démarrage ; Turbopack
ne recharge pas le moteur Prisma quand `src/generated/` change sous lui. Le code applicatif
est à jour, le client qui valide les requêtes ne l'est pas.

**Règle** : après **toute** migration (`#33`), relancer `next dev` — pas seulement
`db:generate`. En local, Relvo se lance avec `PORT=3100 AUTH_URL=http://localhost:3100` :
sans l'override d'`AUTH_URL`, l'inscription redirige vers le port du `.env.local`, qui n'écoute
pas.

### #62 — Les identifiants ARIA de dnd-kit sortent d'un compteur, qui ne compte pas pareil sur le serveur et sur le téléphone

**Symptôme** : une erreur d'hydratation reproductible à chaque chargement d'une page qui porte un
glissé — le Calendrier, en semaine comme en mois — sans date, ni `Math.random`, ni `window` en
cause. React montre `aria-describedby="DndDescribedBy-0"` d'un côté et un autre rang de l'autre.

**Cause** : `DndContext` fabrique les identifiants de ses nœuds d'accessibilité à partir d'un
**compteur de module**, incrémenté à chaque contexte monté. Le serveur et le navigateur ne
montent pas les contextes dans le même ordre ni le même nombre de fois (deux vues sur la même
page, un remontage en développement) : le rang diverge, l'attribut aussi. Le compteur repart de
zéro par processus, donc l'erreur peut n'apparaître que sur la seconde vue, ou après une
navigation.

**Règle** : tout `DndContext` reçoit un `id` stable et unique par surface (`agenda-semaine`,
`planning-mois`) ; dnd-kit en dérive alors des identifiants déterministes. Même réflexe que le
#59 : devant une hydratation qui casse sur un attribut ARIA, chercher qui le génère, pas ce
qu'il affiche.

### #63 — Un tour de Relvo rejoué avec ses identifiants OpenAI exige un raisonnement que le téléphone n'a jamais reçu

**Symptôme** : l'échange avec Relvo fonctionne, puis, après quelques tours, chaque message revient
avec « Je n'ai pas pu répondre. Réessayez dans un instant » — et réessayer ne change rien, ni
dans la minute ni une heure plus tard. Le journal de Vercel montre un `400` de l'API Responses :
`Item 'msg_…' of type 'message' was provided without its required 'reasoning' item: 'rs_…'`. En
local, deux tours courts passent ; le défaut ne se montre que lorsqu'un tour s'est terminé par une
réponse **raisonnée** (un item de raisonnement juste devant le texte final).

**Cause** : le fournisseur OpenAI du SDK pose sur chaque partie de réponse l'identifiant de son
item (`providerMetadata.openai.itemId`). Le téléphone garde ces métadonnées dans l'échange et les
renvoie au tour suivant. Avec `store` à vrai (le défaut), le fournisseur ne renvoie alors **pas**
le texte d'un tour précédent : il le **référence** (`item_reference`) — et OpenAI exige, pour un
message référencé, l'item de raisonnement qui l'a précédé dans la même réponse. Or la route ne
transmet pas le raisonnement au client (`sendReasoning: false`) : la référence est orpheline, le
tour est refusé, et comme l'historique est rejoué à l'identique, il le reste. Garder le
raisonnement côté client ne vaudrait guère mieux : la référence pointe sur un état conservé chez
OpenAI, borné dans le temps — un échange repris plus tard retomberait sur le même mur.

**Règle** : l'historique rejoué repart **en clair**. Avant l'appel, `sansAncresFournisseur`
(`server/ia/echange/conversions.ts`) retire `itemId` des parties assistant et écarte les parties de
raisonnement ; le texte et les appels d'outils sont renvoyés tels quels, sans référence à un état
distant. Le préfixe caché ne change pas (#49) : les jetons sont les mêmes, seule la forme de l'envoi
diffère. Le test `ia-echange.test.ts` capture le corps réellement envoyé à l'API et vérifie qu'il
ne contient aucun `item_reference` — c'est lui qui tient la règle, pas la relecture du fournisseur
à chaque montée de version.

### #64 — Le proxy ne voit que les callbacks de la configuration edge : un rôle posé dans `auth.ts` n'existe pas dans `authorized`

**Symptôme** : la zone d'administration renvoie **tout le monde** à l'accueil, l'administrateur
compris. `/api/auth/session` montre pourtant `"role": "admin"`, le script de promotion a bien
écrit en base, la session côté page est juste.

**Cause** : `proxy.ts` instancie Auth.js avec `auth.config.ts` seul — la configuration
**edge-safe**, sans Prisma. Le `auth` reçu par le callback `authorized` est construit avec **les
callbacks de cette configuration-là**. Le callback `session`, qui recopie `role` et `accountId`
du jeton vers `session.user`, vivait dans `auth.ts` : le proxy ne l'exécutait jamais, et
`auth.user.role` y était `undefined`. Les pages, elles, passent par `auth.ts` et voyaient le rôle.
Rien ne casse au typage : la session est déclarée avec `role`, le proxy la croit remplie.

**Règle** : tout callback **pur** dont le proxy a besoin — `session` en tête — vit dans
`auth.config.ts` ; `auth.ts` le reprend par `...authConfig.callbacks`. Seuls les callbacks qui
touchent la base (`jwt` pour Google, `signIn`) restent dans `auth.ts`. Le test
`auth-deny-by-default.test.ts` appelle `authorized` avec une session qui porte déjà le rôle : il
protège la décision, **pas** le remplissage de la session — c'est le `curl` de `/admin` avec un
vrai cookie qui a attrapé celui-ci.

### #65 — Un `filter: drop-shadow` CSS sur une barre dont les enfants s'animent fait scintiller un rectangle sous elle, sur iOS

**Symptôme** : sous le dock, une zone **rectangulaire** blanche ou grise, de la taille de la
barre et de son ombre, apparaît par moments ; parfois elle **scintille**, alternant blanc et
ombré très vite. Jamais en headless sur ordinateur, seulement sur le téléphone.

**Cause** : le dock portait `filter: drop-shadow(…)` pour que l'ombre suive la silhouette de la
pilule soulevée autour du disque. Sur WebKit, un filtre crée une **couche de rendu
rectangulaire** qui englobe l'élément et son ombre, et cette couche est **redessinée entière**
dès qu'un descendant change — l'opacité des onglets en transition, le disque qui se contracte
au toucher, le repli au défilement. Pendant ce redessin, WebKit affiche le rectangle de la
couche avant d'avoir peint son contenu.

**Règle** : pas de filtre CSS sur un conteneur dont les enfants s'animent. Une ombre qui doit
suivre une silhouette se dessine **dans un SVG statique** (`feDropShadow` sur le groupe des
formes), posé sous le contenu ; les onglets et le disque vivent au-dessus, hors de toute couche
filtrée. Une ombre rectangulaire reste un `box-shadow`.

### #66 — Sur un silence, un modèle de transcription aligné sur un prompt RECOPIE le prompt au lieu de rendre une chaîne vide

**Symptôme** : une dictée muette (micro coupé, enregistrement vide, bruit) revient avec un
texte propre et plausible — « Dictée en français de Admin Local. » — posé dans le composer
comme un brouillon. Aucune erreur, un coût normal, et un mensonge au dirigeant.

**Cause** : le `prompt` d'une transcription n'est pas une consigne mais un **amorçage** : le
modèle continue le texte qu'on lui donne en s'alignant sur l'audio. Sans audio, il n'a que
l'amorce — et la rend. C'est le prix du vocabulaire du compte dans le prompt (M22.4), qui
est par ailleurs le vrai gain de la dictée.

**Règle** : un texte **entièrement contenu dans le prompt** n'est jamais une dictée
(`estEchoDuPrompt`, `server/ia/client.ts`) : c'est un échec `audio-vide`, qui porte sa
mesure — les secondes ont été facturées — et le composer dit « Je n'ai pas compris ». Le
test `ia-dictee.test.ts` tient la garde. Même réflexe pour tout modèle amorcé par un texte :
vérifier que la sortie n'est pas l'entrée.

### #67 — Le micro simulé de Chrome headless rend du SILENCE, même avec un fichier WAV en entrée

**Symptôme** : `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`
donne bien une piste, `MediaRecorder` enregistre, mais le fichier produit pèse quelques
kilo-octets pour dix secondes et la transcription n'entend rien (cf. #66). Rien ne signale
que le WAV n'est pas joué.

**Cause** : en `--headless=new`, le périphérique audio simulé ne lit pas le fichier (ou pas
dans le format attendu) ; il produit des trames vides. Le diagnostic « le micro marche »
(`getUserMedia` résout, `isTypeSupported` répond vrai) est juste et ne dit rien du contenu.

**Règle** : pour rejouer une dictée en headless, **injecter le micro dans la page** : un
script posé par CDP avant la navigation (`Page.addScriptToEvaluateOnNewDocument`) remplace
`navigator.mediaDevices.getUserMedia` par un `AudioContext` qui décode le WAV et rend
`createMediaStreamDestination().stream` ; Chrome lancé avec
`--autoplay-policy=no-user-gesture-required`, sinon `AudioContext.resume()` ne rend jamais la
main et le geste reste au repos. Vérifier la **taille** de l'enregistrement produit avant de
conclure quoi que ce soit sur la transcription.

### #68 — Un outil de lecture à filtres figés fait INVENTER un mot-clé au modèle, qui conclut qu'il n'y a rien

**Symptôme** : « Est-ce que j'ai reçu un e-mail aujourd'hui ? » → « Non, aucun » alors qu'un
message est arrivé une heure plus tôt. Le journal montre l'appel : `search_messages` avec
`recherche: "2026-10-19"` — une date cherchée comme un mot, qu'aucun e-mail ne contient. Même
famille : « qu'est-ce que j'ai lundi ? » répondu avec les tâches de la semaine, « mes affaires
avec Karim » impossible, les tâches sans date invisibles à tout filtre sur l'échéance.

**Cause** : l'outil ne prenait qu'un mot-clé (ou quatre périodes figées). Le modèle ne refuse
pas une question qu'un outil ne sait pas poser : il la **traduit** dans ce que l'outil accepte,
et le résultat vide devient une réponse. L'alternative — ramener large et trier dans le
contexte — explose les jetons.

**Règle** : un outil de lecture prend **les critères que le dirigeant dit** — un jour ou une
plage de jours en heure française, une personne, un domaine, un canal, un état, un type —, et
sa description dit au modèle ce qu'il ne faut **pas** mettre dans le mot-clé (une date,
« email »). Sans critère, l'outil rend les derniers éléments plutôt que rien. Un nom qui
désigne plusieurs contacts est rendu en candidats, jamais tranché en silence. Chaque critère
nouveau entre dans le jeu d'évaluation (`eval:echange`) avec la question qui l'a motivé :
c'est le jeu, pas la vigilance, qui tient la palette (`05 §10.3`, §11.6).

**La même pente, un cran plus loin (R19)** : « retrouve le message d'Olivier sur la sauce
curry » rendait quarante messages sans rapport, puis celui d'un autre sur le seul mot
« oublie ». Trois causes, trois règles. Une recherche qui **exige** chaque mot tel quel ne
trouve rien (« sauces currys », « gouter »), et le modèle, bredouille, retire des critères
jusqu'à recevoir n'importe quoi : la recherche **classe** (plein texte de la base, accents et
pluriels indifférents) et dit quels mots chaque résultat porte. Un nom mis dans le mot-clé ne
vaut rien : la **personne** est un critère à part, résolue avant le texte — fiche de
l'annuaire **ou** expéditeur sans fiche —, et on ne l'ôte pas pour élargir. Enfin **ce qu'un
outil de recherche rend n'est pas une réponse** : rendu en cartes, chaque tentative s'étale à
l'écran ; le fil n'en garde qu'une ligne, et seul ce que le modèle **désigne**
(`show_messages`) se montre.

### #69 — Un `mail_received` de l'agrégateur n'est pas toujours une réception : les brouillons Gmail arrivent par là

**Symptôme** : le dirigeant écrit un e-mail dans Gmail ; dans Relvo, la conversation montre
quatre messages « reçus » de lui-même, de plus en plus longs (« Hello Carole, » puis « …Ce sont
des bonnes nouvelles » puis « …Alors »), rangés dans l'affaire, chacun relu par le modèle.

**Cause** : Gmail enregistre le brouillon à chaque pause de frappe, et chaque enregistrement
est un nouvel e-mail pour le fournisseur, poussé par le webhook `mail_received` — avec
`role: "drafts"` et le dossier des brouillons, que le webhook ne lisait pas. L'expéditeur est
notre propre adresse, retirée du set de la conversation : la clé retombe sur le fil de
l'interlocuteur, l'écoute de l'affaire capte, la relecture part. Un courrier du dossier des
envoyés peut arriver par le même chemin.

**Règle** : le courrier se range d'après **ce qu'il est**, lu dans `role` et `folders`, jamais
d'après le seul événement (`natureDuCourrier`, `server/unipile/map.ts`) : brouillon → jamais
rangé ; indésirable, corbeille → écartés ; dossier des envoyés, ou notre adresse hors boîte de
réception → un envoi (`ingestOutboundEmail`) ; le reste → reçu. Tout webhook de courrier passe
par là avant d'ingérer quoi que ce soit, et l'ignoré se lit dans la réponse du webhook
(`ignored: "brouillon"`).

### #70 — Un canal pré-créé pour la page du fournisseur reste « En attente » si l'utilisateur en revient : l'état doit redevenir un geste

**Symptôme** : en recette, un testeur ajoute une boîte, la page du fournisseur s'ouvre, il
revient en arrière avec son navigateur. Dans Canaux, la ligne dit « En attente », n'est pas
cliquable, le bouton « Connecter ma boîte e-mail » a disparu (une boîte existe), et
« Reconnecter » ne vient pas (aucun compte chez le fournisseur). Seule issue : supprimer le canal.

**Cause** : la connexion pré-crée le canal et sa configuration `pending` AVANT d'ouvrir la page
du fournisseur — c'est son identifiant qui revient dans le webhook `notify`. Si l'utilisateur ne
va pas au bout, rien ne revient, et le canal est un orphelin : ni connecté, ni reconnectable, et
il occupe la place unique de son type.

**Règle** : un canal **jamais connecté** (`isNeverConnected` : pas de compte externe) n'est pas
une boîte, c'est un geste à reprendre. Il ne se montre nulle part et ne compte nulle part ; le
geste qui relie — « Relier une boîte e-mail », « Relier WhatsApp », dans la fiche d'une
activité — **reprend** l'orphelin au lieu d'en créer un second ou de refuser
(`prepareChannelConnection`). Juste au retour du fournisseur (`?connected=1`, deux minutes),
la fiche se rafraîchit le temps que son webhook passe (`messagerieEnRoute`, `server/boites.ts`)
— jamais « Relier » sous les yeux de quelqu'un qui vient de le faire. Même famille que #53 : l'état stocké n'est jamais la vérité, et un état sans issue est un
bug de parcours, pas un état.

### #71 — Effacer tout un tenant par la cascade d'une transaction interactive Prisma échoue en silence sur un compte réel

**Symptôme** : en recette, l'administrateur supprime un compte qui a lu deux semaines de courrier.
L'écran ne dit rien d'utile, le journal de production montre une réponse **500** sur la fiche
du compte, et le compte est toujours là — alors que son compte chez l'agrégateur, supprimé
AVANT la base, a disparu : la tentative suivante reçoit un 404 de l'agrégateur.

**Cause** : la suppression tenait dans `adminDb.$transaction(async tx => …)` — trace chez
l'administrateur, puis `account.delete` et sa cascade sur seize tables, chaque pièce jointe
effacée passant par le déclencheur qui enfile sa clé de fichier. Une transaction interactive
Prisma expire à **cinq secondes** par défaut ; sur un compte de démonstration c'est instantané,
sur un compte réel derrière Neon ce ne l'est pas. L'erreur n'était pas une `DomainError`, donc
`tryAction` la relançait, et l'action répondait 500 sans un mot.

**Règle** : **jamais la cascade d'un tenant entier dans une transaction interactive.** Le gros
s'efface d'abord, table par table, par des `deleteMany` bornés au compte, hors transaction,
chacun idempotent — une suppression interrompue se reprend en la relançant ; la transaction
finale ne porte que la trace et la ligne du compte, avec un `timeout` explicite. Et une action
d'administration **attrape** l'erreur qu'elle ne sait pas nommer : elle la journalise avec le
compte visé et répond en langage client, jamais un 500 muet. Même famille que « mutations à
requêtes constantes » (Neon, latence par requête).

## Si une MAJEURE a bougé

| Majeure | Revérifier |
|---|---|
| **Next** | #5, #5b, #5c, #14, #45, #48, #60 |
| **Prisma** | #1, #2, #4, #19, #33, #35, #36, #37, #47, #61 |
| **Auth.js** | #5c, #6, #7, #21 |
| **Tailwind** | #15, #79 |
| **AWS SDK** | #8, #9, #10, #11 |
| **pnpm** | #29, #46 |
| **Registre de composants** | #16, #40, #51, #52 |
| **Vitest / Vite** | #22, #34 |
| **Base UI** | #40 |
| **Zod** | #42 |
| **React** | #41 |
| **WebKit (iOS)** | #65, #74, #77 |
| **Chrome headless** | #67 |

Les pièges **#3, #12, #13, #17, #24, #25, #26** relèvent de la **plateforme de déploiement**, pas
d'un paquet : ils changent sans qu'aucun numéro de version ne bouge. Les revérifier dans la
documentation de la plateforme, jamais de mémoire. Le piège **#54** relève du **navigateur du
téléphone** : il se périme avec la version de Chrome, dans le bon sens.

Les pièges **#18, #20, #23, #27, #28, #30, #45, #50, #53, #55, #58, #59, #68, #70, #75, #78** sont des **règles de conception ou d'hygiène** :
ils ne se périment pas.

> **Quand un piège devient faux, le corriger ici au moment où on s'en aperçoit** — et
> **supprimer l'ancienne formulation** plutôt que de la surcharger d'un avertissement daté. Ce
> fichier décrit ce qui est vrai, pas ce qui l'a été.

### #72 — En développement, `nextUrl.hostname` dit `localhost` quel que soit l'en-tête `Host` ; les règles `has: host` de `next.config`, elles, le lisent

**Symptôme** : le routage par hôte (M24.10) se vérifie en local avec `curl -H "Host: relvo.net"` :
les redirections et la réécriture de `next.config.ts` répondent juste, mais le proxy renvoie la
racine du site vers la connexion — comme si l'hôte n'était pas le bon. En production, derrière
Vercel, le même code aurait marché, et le défaut ne se serait vu nulle part.

**Cause** : `request.nextUrl` est construit depuis l'adresse sur laquelle le serveur de
développement écoute, pas depuis l'en-tête `Host` de la requête ; les conditions `has` de la
configuration, elles, lisent l'en-tête. Deux lectures de « l'hôte », deux réponses.

**Règle** : l'hôte d'une requête se lit **dans l'en-tête `Host`** d'abord (`lib/hotes.ts`,
`hoteDe`), `nextUrl` en repli ; et toute règle par hôte se vérifie en local au `curl -H Host:`
sur les **deux** chemins — la configuration et le proxy — avant de pousser.

### #73 — Importer une valeur de `@relvo/db` dans un module testé sans base instancie le client Prisma à l'import

**Symptôme** : un test unitaire de l'application (`apps/web/test`, sans base par construction)
échoue à la collecte avec « DATABASE_URL est absente : impossible d'initialiser le client
Prisma » — alors que le module testé ne touche pas la base. Il importait `DomainError` depuis
`@relvo/db`.

**Cause** : l'index du paquet crée le client Prisma au chargement du module (singleton). Un
`import type` est effacé à la compilation et ne coûte rien ; un import de **valeur** — une
classe, une constante — charge l'index entier, donc le client, donc la variable.

**Règle** : un module que l'on veut tester sans base n'importe de `@relvo/db` que des **types**.
Ce qu'il lui faut en valeur vient d'un **sous-chemin sans Prisma** du paquet : `@relvo/db/temps`
(les dates), `@relvo/db/erreurs` (`DomainError`, `isDomainError`). Un nouveau besoin ouvre un
sous-chemin dans `packages/db/package.json`, jamais un second index.

### #74 — Une hauteur de cadre calculée en JS fait passer le dock sous la barre d'outils de Safari

**Symptôme** : un testeur ouvre `app.relvo.net` dans Safari sur iPhone, sans l'avoir installée
sur l'écran d'accueil : le dock n'est **nulle part**. Le contenu défile jusque sous la barre
d'outils flottante du navigateur, et rien ne dépasse. En PWA installée, tout est en place.

**Cause** : `ViewportHeight` posait `--app-height` comme le **maximum** de plusieurs mesures
(`innerHeight`, `clientHeight`, `visualViewport.height`). Ce `max` est le bon remède au bug du
lancement à froid en standalone (#65) ; dans un navigateur, où les barres d'outils se replient et
se déplient, il ne peut que retenir une hauteur **plus grande** que l'aire visible — et le dock,
ancré au bas du cadre, part sous la barre d'outils.

**Règle** : hors standalone, **aucune hauteur pilotée par JS** : `MobileFrame` retombe sur
`100dvh`, que le navigateur tient à jour par construction, et `--app-height` est effacée. Le
`max`, `screen.height` compris, n'existe qu'en PWA installée. Toute vérification du cadre se fait
**dans les deux modes** : Safari (onglet) et écran d'accueil.

### #75 — Un message sortant WhatsApp sans interlocuteur crée une conversation fantôme

**Symptôme** : une réponse WhatsApp écrite depuis Relvo part bien (le contact la reçoit, l'écho de
l'agrégateur ne la duplique pas) mais **n'apparaît jamais dans le fil** de la conversation ; la
réponse écrite depuis le téléphone, elle, s'affiche.

**Cause** : la clé d'une conversation directe est l'**interlocuteur** (`wa-direct:<numéro brut>`),
et seule la messagerie le connaît sous cette forme. L'envoi ne transmettait ni l'interlocuteur ni
le contact : `createMessage` retombait sur `wa-direct:thread:<chat_id>`, une **seconde**
conversation sur le même fil, invisible, où le dirigeant se parle tout seul. Un contact passé par
l'écran n'aurait pas suffi : son téléphone enregistré n'a pas la forme brute de l'agrégateur.

**Cause bis — le fantôme, une fois là, se fait passer pour le fil.** Un fil qui porte déjà un
fantôme a **deux** conversations sous le même `chat_id`. Une recherche « la première qui vient »
(`findFirst` sans ordre) rend le fantôme dès que la vraie conversation a bougé — et elle bouge à
chaque message reçu. Le fantôme n'a pas d'interlocuteur : le sortant y retombe, et le correctif
semble n'avoir rien changé. Les tests passaient : une base neuve rend la vraie en premier.

**Règle** : un sortant WhatsApp va dans **la conversation que l'écran désigne** (`conversationId`)
et, à défaut, dans celle que `conversationDuFil` tranche — jamais une clé `wa-direct:thread:`
quand une autre existe. C'est elle qui donne l'interlocuteur, le contact et la nature de groupe à
`createMessage` — pour l'envoi depuis Relvo comme pour l'écho d'une réponse du téléphone
(`ingestOutboundWhatsApp`). Toute nouvelle voie d'envoi s'éprouve par un test qui vérifie que le
sortant **retombe dans la conversation de l'entrant, un fantôme étant présent et la vraie
conversation ayant reçu des messages depuis**. Les fantômes se fondent par
`pnpm --filter web wa:reparer <e-mail>` (`reparerConversationsFantomes`) — mais le code doit tenir
sans ce geste : le dirigeant peut choisir de ne pas réécrire l'historique.

### #76 — Une modification de `globals.css` n'est pas servie par le serveur de dev en cours

**Symptôme** : un composant neuf se rend (le DOM est là, les classes sont posées) mais ses règles
écrites dans `globals.css` n'arrivent pas : fond absent, animation `none`. Les fichiers `.tsx`,
eux, se rechargent — on cherche une erreur de CSS qui n'existe pas.

**Cause** : le serveur `next dev` (Turbopack) garde sa feuille globale dans un cache **sur
disque** (`.next/dev`), qui survit au redémarrage. Une modification de `globals.css` — une règle,
ou un simple token dans `:root` — peut donc ne jamais être servie, serveur en cours ou
fraîchement relancé, `touch` compris. Un token absent ne lève rien : `var(--…)` indéfini rend la
couleur héritée, et le composant paraît juste « sans couleur ».

**Règle** : avant de douter d'une règle CSS, comparer la feuille **servie** (`/_next/static/…css`)
au fichier. Si elle est en retard : arrêter le serveur, **supprimer `apps/web/.next/dev`**, le
relancer (`PORT=3100 AUTH_URL=http://localhost:3100 pnpm dev`). Redémarrer sans vider le cache ne
suffit pas toujours. Toute vérification visuelle d'un changement de `globals.css` passe par là.

---

### #77 — Envoyer au navigateur un fichier qu'il ne sait pas afficher ouvre une page blanche ; et la page ne peut pas lire le stockage

**Symptôme** : sur iPhone, en application installée, un testeur touche un classeur Excel reçu par
e-mail. Le volet de navigation s'ouvre sur l'adresse du stockage, la barre de chargement se fige,
la page reste blanche. À la fermeture du volet, l'application elle-même reste blanche plusieurs
secondes. Aucune erreur, nulle part.

**Cause** : le visualiseur n'avait que deux cas — l'image dans l'application, **tout le reste** en
`target="_blank"` vers la route de téléchargement en affichage dans la page. Ce chemin ne vaut
que pour ce qu'un navigateur sait rendre (un PDF). Un classeur y arrive sans nom ni consigne de
téléchargement : le volet n'a rien à montrer et ne propose rien.

Le correctif naturel — que la page lise le fichier elle-même — bute sur un second fait : **le
bucket ne porte aucune règle CORS**. Une redirection suivie par `<img>` ou par une navigation
passe ; un `fetch()` de la page vers l'URL signée est refusé (pré-vol en 403, aucune origine
autorisée). Rien dans le dépôt ne le dit, et le jeton de l'application n'a pas le droit de lire la
politique : on ne le découvre qu'en sondant.

**Règle** :
- **Le navigateur n'est une issue que pour ce qu'il affiche.** Le geste d'ouverture se choisit au
  type (`genreDePiece`), et tout ce qui n'est ni image ni PDF s'ouvre **dans** l'application —
  aperçu, ou écran qui nomme le fichier et propose « Ouvrir avec… » et « Télécharger ».
- **Ce que la page doit lire passe par le serveur** (`server/pieces.ts`) : l'aperçu d'un classeur
  est calculé côté serveur et voyage en JSON ; les octets à partager sont servis sous plafond
  (dérogation bornée à #11), en type opaque et en téléchargement imposé — un fichier venu de
  l'extérieur ne s'exécute jamais sur notre origine.
- **Sur iOS, la feuille de partage exige le geste** : le fichier se charge à l'ouverture de
  l'écran, pas au tap, sinon l'appel est refusé.
- Avant de compter sur une lecture directe du stockage depuis le navigateur — la lecture comme le
  **dépôt** par URL signée —, **sonder le pré-vol** (`OPTIONS` avec `Origin` et
  `Access-Control-Request-Method`) contre le vrai bucket. Une règle CORS se pose dans la
  console du fournisseur, pas dans le code.


---

### #78 — Deux mises à jour groupées dont la seconde filtre sur ce que la première vient de changer

**Symptôme** : l'onglet Documents d'un sujet reste vide alors que ses conversations portent des
pièces jointes. Les pièces sont stockées, leur message est bien dans le sujet ; rien ne lève, les
tests passent. En production : des centaines de pièces hors de leur sujet, depuis des mois.

**Cause** : le balayage d'une conversation vers un sujet groupait deux `updateMany` dans une
transaction — les messages « encore sans sujet » reçoivent le sujet, puis les pièces « dont le
message est encore sans sujet » le reçoivent aussi. Le même filtre servait aux deux. Mais une
transaction exécute ses requêtes **dans l'ordre** : quand la seconde part, la première a déjà
retiré tous les messages du filtre. Elle met à jour zéro ligne, ce qui n'est pas une erreur. Le
test existant ne regardait que les messages.

**Règle** :
- Quand deux écritures partagent un filtre et que l'une **modifie la colonne filtrée**, celle-là
  passe **en dernier** — ou on fige d'abord les identifiants et on écrit par identifiant.
- Une valeur **recopiée** d'une table sur une autre (le sujet du message, redit sur sa pièce)
  dérive tôt ou tard : la lecture suit la relation, pas la copie.
- Un test de rattachement vérifie **tout ce qui doit suivre** — ici les pièces —, pas seulement
  l'objet principal.

### #79 — Ajouter un token au thème re-trie les classes de fichiers que le commit ne touche pas

**Symptôme** : la CI échoue à `format:check` sur un fichier que personne n'a modifié depuis des
semaines, et continue d'échouer à **chaque** push. En local tout passe : le crochet de commit
formate, les tests sont verts. Neuf jours de CI rouge, vus seulement par le courriel de GitHub.

**Cause** : le tri des classes Tailwind par Prettier dépend du **thème**. Une classe que
Tailwind ne connaît pas est rangée en tête ; une classe connue est triée parmi les utilitaires.
Déclarer `--shadow-feuille` dans le thème a fait de `shadow-feuille` un utilitaire connu : sa
place attendue a changé dans **tous** les fichiers qui l'emploient, dont un que le commit ne
touchait pas. Or le crochet de commit ne formate que les fichiers **indexés** (`lint-staged`) :
il ne peut pas voir celui-là.

**Règle** :
- Après avoir ajouté, renommé ou retiré un token dans `globals.css`, lancer `pnpm format` sur
  **tout** le dépôt, pas seulement sur ce qu'on a modifié.
- Le crochet `pre-push` lance `pnpm format:check` sur le dépôt entier : c'est lui qui rattrape
  ce que `lint-staged` ne peut pas voir.
- Un push n'est pas fini tant que la CI n'a pas répondu (`gh run list --limit 1`) — la
  Definition of Done le dit, et rien ne le rappelait.

### #80 — Une file drainée d'un lot fixe par jour ne se vide jamais après une suppression en masse

**Symptôme** : le stockage approche de son palier alors que des comptes et des canaux ont été
supprimés. La file de suppression porte plus de mille clés mises en file le **même jour**, un
mois plus tôt, toutes à zéro tentative et sans erreur : rien n'échoue, rien n'alerte.

**Cause** : le drainage prenait **un** lot de cent clés par appel, et le seul appel régulier est
le cron du matin. Cent fichiers par jour : une suppression de compte ou de canal qui en met
plusieurs milliers en file d'un coup met des semaines à sortir du stockage. La sonde
« entrées en attente » baissait chaque jour — elle avait l'air saine.

**Règle** :
- Un consommateur de file se dimensionne sur le **pire arrivage**, pas sur le flux moyen : il
  travaille dans un **budget de temps** (`drainFileDeletions`, `budgetMs`) et enchaîne les lots
  tant qu'il reste des entrées.
- Les entrées qui ont déjà échoué passent **après** les autres : sinon cent clés refusées
  bloquent la tête de la file pour toujours.
- Avant une suppression en masse (une purge, un compte), regarder la file **avant et après**,
  et la drainer à la main (`/api/cron/drain-file-deletions`) plutôt que d'attendre le matin.
- Une sonde qui baisse n'est pas une sonde saine : regarder l'**âge** de la plus vieille entrée.

### #81 — Une date écrite en dur dans un test de réception finit sous l'horizon du nettoyage

**Symptôme** : un test de réception vert depuis des semaines échoue un matin, sans qu'aucune
ligne ait changé : `recevoir…` rend `{ ecartee: true, motif: "trop-ancien" }` là où il importait.

**Cause** : la réception refuse tout message daté de plus de trente jours (le nettoyage,
`domain/nettoyage.ts`, `estTropAncienPourEntrer`). Un `receivedAt: new Date("2026-11-20…")`
passe la garde le jour où il est écrit, et tombe dessous trente jours plus tard.

**Règle** :
- Un test qui passe par `recevoir…` date ses messages **relativement à maintenant**
  (`new Date(Date.now() - n * jour)`), jamais par une date fixe.
- Un test qui a besoin d'un **vieux** message en base — pour éprouver l'expiration — le pose
  par la primitive `ingest…`, que la garde ne voit pas, et passe son `now` au nettoyage.
- Un script qui rejoue du courrier ancien (`pj:rattraper`, une relecture de trou) ne ramène
  que ce qui est déjà en base ou a moins de trente jours : ce n'est pas une panne.

### #82 — Une route de pièce va CHERCHER une référence : un `<img src>` de trop retélécharge tout

**Symptôme** : le stockage se remet à grossir au rythme d'avant, ou l'ouverture d'un fil
WhatsApp déclenche une rafale d'appels à l'agrégateur — alors que les pièces étaient bien
entrées en référence (M25.3).

**Cause** : une pièce gardée en référence se **complète à l'ouverture** — et « l'ouverture »,
c'est tout appel à `/api/attachments/<id>/download`, `/apercu` ou `/contenu`
(`resolveAttachmentFile`). Un composant qui pose `<img src="…/download?inline=1">` pour
*afficher* une pièce non stockée, un préchargement, un lien que le navigateur suit de
lui-même : chacun vaut un tap du dirigeant, et rapatrie le fichier.

**Règle** :
- Une pièce se montre selon son **état** (`etat` sur la pièce d'un fil) : une image non stockée
  montre sa **vignette** (`ImageEnReference`), jamais `/download`. Seul un geste du dirigeant
  appelle une route de pièce.
- Dans la visionneuse, l'image n'est montée **qu'à l'ouverture** (`AttachmentViewer`).
- Une requête qui additionne des poids ou liste des clés filtre `storage_key IS NOT NULL` :
  le `file_size` d'une référence est un poids **annoncé**, pas stocké.
- Jamais d'essai « pour voir » en local avec de vrais identifiants : le stockage local est le
  bucket de production, et la complétion y **écrit**.

### #83 — Une clé d'objet n'appartient plus à une seule pièce : effacer « son » fichier efface celui des autres

**Symptôme** : une pièce ne s'ouvre plus (« Ce fichier n'est plus disponible ») alors que
personne ne l'a supprimée ; au backoffice, « Absents du bucket » n'est plus à zéro.

**Cause** : depuis la déduplication (M25.8), deux pièces d'un même compte qui ont le même
contenu **partagent** leur `storage_key`. Du code qui efface l'objet d'une pièce par sa clé —
un nettoyage après un échec, un « remplacer le fichier », un script — détruit le fichier de
toutes les autres. C'est exactement le défaut qui a fait retirer la suppression automatique
des fichiers de Django en 1.3.

**Règle** :
- **Jamais** de `storage.delete(piece.storageKey)`. On supprime la **ligne** ; le déclencheur
  met la clé en file, et le drainage n'efface que ce que plus personne ne tient
  (`encoreReferencees`, `domain/file-deletions.ts`).
- Le seul effacement direct permis est celui d'un fichier qu'on vient de poser **soi-même** et
  qu'aucune ligne n'a jamais porté (`completerLaPiece`, quand `Depot.partagee` est faux).
- Une clé abandonnée **sans** suppression de ligne (le filet de la déduplication repointe des
  pièces, au cron du matin) entre en file **à la main, dans la même transaction** : le déclencheur ne la verra
  jamais partir.
- Une requête qui pèse le stockage compte par **clé distincte**, pas par pièce
  (`mesurerLesPieces`, `poidsStockeDuCompte`).


### #84 — Rejouer la réception depuis la base ne rejoue pas ce que le webhook voyait

**Symptôme** : un banc d'essai rejoue le filtre de bruit sur les messages d'une semaine, et
n'écarte **rien**, là où la production en écartait plusieurs sur les mêmes messages. Aucune
erreur : le filtre tourne, il ne conclut simplement jamais.

**Cause** : le filtre conclut d'abord sur les **en-têtes** de l'e-mail (désabonnement, envoi en
masse), que le webhook lui donne à la réception — et que la base ne garde pas. Rejoué depuis la
base, il n'a plus que le texte : ses règles les plus sûres n'ont plus rien à lire.

**Règle** : un traitement de réception ne se rejoue pas depuis la base comme s'il y trouvait
tout ce qu'il avait reçu. Quand ce qu'il a conclu est **journalisé**, on relit le journal
(`triage_verdict`, source `deterministic` — c'est ce que fait `eval:lecture`), et on ne rejoue
le traitement que là où le journal ne dit rien. Sinon, on compte ce que la production a conclu
sur la même fenêtre avant de croire le chiffre du banc.


### #85 — L'« identifiant de fil » d'un e-mail de l'agrégateur n'en est pas un

**Symptôme** : on range les e-mails par fil d'après `Message.externalThreadId`, et un même fil
s'éclate en plusieurs conversations sur certaines boîtes — pas sur d'autres. Sur le compte du
dirigeant, quatre e-mails sur cinq de la boîte reliée par l'agrégateur n'en portent aucun, et
ceux qui en portent un ont presque tous une valeur différente.

**Cause** : la colonne n'a pas le même sens selon le fournisseur. Le relais Gmail y met son
`threadId`, le même pour tous les messages d'un fil. L'agrégateur y met l'identifiant du
**message auquel on répond** (`in_reply_to`, `server/unipile/map.ts`) : absent du premier
message, différent à chaque réponse. Pour WhatsApp, la même colonne porte encore autre chose,
le fil de discussion.

**Règle** : ne jamais lire `externalThreadId` d'un e-mail sans savoir quel fournisseur l'a
écrit. Pour ranger, on demande `fournisseurDonneLeFil` (`domain/identite-email.ts`) ; quand la
réponse est non, l'objet tient lieu de fil. Une mesure sur « les e-mails qui ont un identifiant
de fil » se fait **par fournisseur**, sinon elle additionne deux choses différentes. ⚠️ Une
boîte passée de l'agrégateur au relais garde l'ancien signal sur ses anciens messages.

### #86 — Une passe du banc d'essai ne se compare pas à une autre sur un seul tirage

**Symptôme** : on change le cadre de l'appel de la lecture, on rejoue la même semaine, et le
banc annonce un tiers de tâches en moins (22 contre 33). On cherche la cause pendant quatre
passes — le nettoyage des messages, l'identité du dirigeant, la phrase des consignes, le schéma
de la tâche : retirer chacun ne change rien. L'ancien code, rejoué tel quel sur la même
fenêtre, en donne alors 28, pas 33.

**Cause** : deux bruits s'additionnent. Le modèle ne répond pas deux fois pareil ; et une passe
**dépend de son chemin** — une décision écrit l'actualité, les sujets précédents et les tâches
ouvertes que la lecture suivante reçoit, si bien qu'un écart au dixième événement déplace les
quarante suivants. Sur une semaine d'un compte, les décisions bougent de dix points d'une passe
à l'autre et les tâches de cinq, à code identique.

**Règle** : on ne conclut jamais d'**une** passe contre **une** autre. Pour comparer deux
versions : la même fenêtre exacte (`--jusqua <instant ISO>`), **plusieurs passes de chaque
côté**, et l'ancienne version rejouée le même jour — pas un chiffre relevé la veille. Un écart
plus petit que l'étendue des passes d'une même version n'est pas un effet. Ce qui se lit
sûrement d'une seule passe : le coût par appel, la taille de l'entrée, la part relue en cache.
La justesse, elle, ne se lit d'aucune : elle se juge sur des cas écrits (`--cas`) et sur des
décisions relues.

### #87 — Un banc qui recalcule une règle à sa façon mesure sa façon, pas la règle

**Symptôme** : le banc d'essai de la lecture laisse la moitié des messages sans sujet, et l'étude
bâtit ses chiffres dessus. Le jour où il passe par la règle d'identité réellement livrée, les
mêmes messages de la même semaine restent sans sujet aux deux tiers ou aux trois quarts — et
les e-mails à plusieurs presque tous.

**Cause** : le banc, parti du script de l'étude, calculait l'identité des conversations **lui-même**
— et tenait pour un identifiant de fil ce que l'agrégateur envoie (#85). La règle livrée, plus
prudente, ouvre d'autres conversations : des fils sans passé, que seule la liaison peut
rattacher. Rien n'était faux dans le banc pris seul ; il ne mesurait simplement plus ce qui
allait tourner.

**Règle** : un outil de mesure n'a **aucune règle métier à lui**. Il appelle la fonction du
produit — ici `planifierReprise` et `rangerEmail`, par `@relvo/db/reprise` — ou il ne mesure rien
d'utilisable. Quand une règle se construit après la mesure, on rebranche l'outil **avant** de
régler quoi que ce soit dessus, et on tient les chiffres d'avant pour ceux d'une autre règle.

### #88 — « Compléter » une fiche avec ce que le modèle lit, c'est la rebaptiser

**Symptôme** : dans un fil d'e-mails, un message signé par une personne s'affiche sous le nom
d'une autre, et « Répondre à » propose cette autre. Le nom que l'e-mail porte est le bon,
l'adresse aussi, la fiche liée est bien celle de l'adresse — c'est le **nom de la fiche** qui est
celui d'un tiers. Le lendemain il peut avoir changé encore.

**Cause** : la lecture rend un champ `contact` — « qui est l'interlocuteur, d'après une
signature » — et `completeContactByRelvo` l'écrivait sur toute fiche automatique dès qu'il
différait. Or le modèle lit le nom dont le message **parle** : l'auteur d'un e-mail transféré, un
tiers cité, une signature recopiée. La fiche de l'expéditeur prenait ce nom, et tous ses
messages avec lui, d'un coup, sur tous les écrans — un nom de fiche s'affiche avant le nom que
le message porte.

**Règle** : **un nom lu par le modèle ne remplace jamais un nom.** Relvo le pose là où la fiche
n'en a pas (une adresse, un numéro, un signe seul en tenait lieu) ou pour le prolonger
(`nomProlonge`), et c'est tout ; l'entreprise, seulement si elle manque. Par ordre de confiance : la main du
dirigeant, puis ce que le message porte dans son en-tête, puis ce que le modèle croit lire. Ce
qui a été rebaptisé avant la règle se défait par le journal (`contacts:rendre-noms`). Et pour
diagnostiquer un nom faux, lire le **journal de la fiche** avant de soupçonner le fournisseur ou
le rattachement : chaque écriture de Relvo y a laissé le nom d'avant.

### #89 — Un numéro de téléphone comparé caractère par caractère

**Symptôme** : le dirigeant crée une fiche avec un numéro, la personne lui écrit sur la
messagerie, et rien ne les relie. Le fil s'affiche sous le nom de profil au lieu du nom de la
fiche, Relvo ouvre une **seconde fiche** pour la même personne à l'ouverture d'un sujet, et dans
l'échange « écris à Karim » répond « aucune conversation WhatsApp avec Karim » alors que le fil
est là — ou demande lequel des deux « Karim » choisir.

**Cause** : la fiche garde le numéro comme il a été saisi (« 06 12 34 56 78 »), une signature le
porte avec des points, la messagerie le livre au format international (« +33612345678 »). Toute
comparaison de chaînes — une égalité Prisma, une clé de `Map`, un `= ANY(…)` en SQL — les tient
pour trois numéros.

**Règle** : **un numéro se compare par sa clé** (`cleNumero`, `domain/telephone.ts`), jamais par
son écriture. Chercher la fiche d'un numéro, c'est `trouverContactParNumero` ; le fil direct d'un
numéro, `filDirectDuNumero`. Avant de créer une fiche pour un expéditeur, chercher celle qui
porte déjà son adresse ou son numéro : elle a pu naître **après** le message. Un `phone: { equals
… }` ou un `interlocutorRaw: numero` écrit à la main est le bug qui revient.

**Réparer** : les fiches nées en double se fondent par `contacts:fondre` (`domain/fiches-doubles.ts`).
⚠️ **Un numéro partagé ne prouve pas une personne** : deux collègues signent avec le même
standard, et le numéro lu dans une signature se pose sur les deux fiches. Deux fiches ne se
fondent que si leurs noms s'accordent en plus (`memePersonne`) ; ce qui partage sans s'accorder
reste deux fiches.

### #90 — Un calque de transition de vue sur le parent d'un verre : le flou ne floute plus rien

**Symptôme** : une barre en verre (`.verre`, `backdrop-filter`) laisse lire **net** le contenu
qui défile dessous. Le style calculé dit pourtant `blur(16px)`, et la même classe floute très
bien ailleurs.

**Cause** : un `view-transition-name` posé sur un **ancêtre** du verre en fait la racine de son
arrière-plan. Le flou ne voit plus que ce que cet ancêtre peint derrière lui — rien, s'il est
transparent — et plus la page. Il en va de même d'un ancêtre qui porte un `filter`, une
opacité sous 1, un masque ou un autre `backdrop-filter`.

**Règle** : **le calque de transition se pose sur l'élément en verre lui-même, jamais sur un
parent qui l'enveloppe** (le dock : `layout/bottom-tab-bar.tsx`). Un écran entier peut porter
un calque — il peint son propre fond, et ses cartes en verre floutent ce fond-là. Un verre se
juge **avec du contenu derrière** : sur un fond uni, le défaut ne se voit pas.

### #91 — Une réponse de Relvo enregistrée sans identifiant : deux tours que l'écran confond

**Symptôme** : un échange relu, puis repris, fait dire à React « two children with the same
key » — et un tour de Relvo peut s'afficher deux fois, ou pas du tout. Tant que l'échange vit
sur l'écran où il est né, rien ne se voit.

**Cause** : le flux de la réponse reçoit `originalMessages` pour que le tour fini revienne
entier à l'enregistrement, mais **le message de la réponse n'a d'identifiant que si le serveur
lui en donne un** (`generateMessageId`). Sans lui, il s'enregistre avec un identifiant **vide**
— le navigateur, lui, s'en était forgé un, et ne le dit à personne. Au second tour de Relvo,
l'échange gardé porte deux messages au même identifiant.

**Règle** : **un flux qui enregistre ce qu'il rend nomme sa réponse côté serveur**
(`server/ia/echange/tour.ts`). Un échange se vérifie **relu** — fermé, rouvert, continué —,
avec au moins deux tours de Relvo : sur l'écran où il est né, le défaut ne se voit pas.

### #92 — Un bandeau posé à 16 px du haut : derrière l'heure, et flou

**Symptôme** : sur l'iPhone, dans l'application installée, le bandeau qui suit un geste
(« Tâche terminée », « Annuler ») ne se lit pas : son titre est sous l'heure, et son texte est
flou. Dans un navigateur, sur ordinateur, tout va bien.

**Cause** : installée, Relvo occupe tout l'écran, barre d'état comprise (`black-translucent`,
`viewportFit: "cover"`). Sonner place son bandeau à `offset` du haut de l'écran et ne connaît
pas la zone de l'heure : 16 px le posent dessous, là où le téléphone floute ce qui passe.
Chaque en-tête se cale sur `env(safe-area-inset-top)` ; le bandeau, monté une fois dans la
coquille, avait été oublié. Hors de l'application installée, la zone vaut zéro : le défaut ne
se voit que sur le téléphone.

**Règle** : **ce qui se pose en haut de l'écran ajoute `env(safe-area-inset-top)`**, bandeau
compris (`ui/sonner.tsx`, tenu par `composants-communs.test.ts`). Le décalage de Sonner se
donne **côté par côté** : une seule valeur s'applique aussi à gauche et à droite. Un élément
fixe se vérifie dans l'application installée, pas dans un onglet.

### #93 — `touch-action` sur un parent : le glissé ne passe pas dans une zone qui défile

**Symptôme** : dans un parcours, glisser de côté tourne la page sur les écrans dessinés et ne
fait rien sur les écrans à réglages. Aucune erreur : le geste commence, puis s'éteint.

**Cause** : `touch-action: pan-y` posé sur le cadre dit au navigateur « le doigt de côté est à
moi ». Mais ce que dit un parent **ne traverse pas une zone qui défile** : à l'intérieur d'un
`overflow-y-auto`, le navigateur ne regarde que de l'élément touché jusqu'à cette zone. Le
corps des écrans à réglages défile ; le doigt de côté y redevenait celui du navigateur, qui
annule le geste (`pointercancel`) pour un défilement horizontal qui n'existe pas.

**Règle** : **`touch-action` se pose sur chaque zone qui défile, pas seulement sur le cadre**
(`parcours/ecran.tsx`, tenu par `parcours.test.ts`). Un geste se vérifie sur un écran qui
défile et sur un qui ne défile pas.

### #94 — Une attente écrite pour un fournisseur, appliquée à un autre : la lecture d'une boîte Gmail ne finissait pas

**Symptôme** : après avoir relié une boîte par le relais Gmail, l'écran de la lecture reste sur
« 71 messages reçus, la boîte se synchronise » pendant dix minutes et plus. Les chiffres ne
bougent plus, aucune erreur, et la lecture n'annonce sa fin que bien après avoir tout lu.

**Cause** : le rattrapage ferme son import quand plusieurs passes vides se suivent **et** que
la demande a dix minutes — parce que l'agrégateur synchronise l'historique en un temps qu'on
ne connaît pas. Le relais Gmail lit la boîte elle-même : sa première passe a tout. Le relais est
entré derrière la même frontière (`server/courrier/`) sans que cette attente, qui n'a de sens
que pour l'agrégateur, soit regardée : elle s'appliquait à tous.

**Règle** : **une attente dit de quel fournisseur elle protège** (`historiqueImmediat`,
`pipeline/rattrapage-regles.ts`, tenu par `ia-rattrapage.test.ts`). En branchant un fournisseur
derrière une frontière, relire chaque délai, chaque réessai, chaque « on attend que ça se
stabilise » : ils décrivent le premier fournisseur, pas le contrat. Et un écran où l'on regarde
un travail de fond **veille sur lui** (`veillerSurLesLectures`) : sinon, une tranche morte laisse
devant une lecture que plus rien ne mène.

### #95 — Deux marques pour « c'est lu » : le rattrapage relisait les mêmes conversations et ne se fermait plus

**Symptôme** : la lecture d'une boîte ne finit jamais. Tout est lu dès la première tranche —
les sujets sont ouverts, les chiffres ne bougent plus —, mais la ligne reste « en cours » :
chaque tranche « trie » les mêmes conversations en un instant, enchaîne la suivante, et ainsi
jusqu'au coupe-circuit des tranches. Le compteur des fils lus dépasse le nombre de messages.

**Cause** : le rattrapage comptait ce qui lui reste à lire d'après l'**avis de tri**
(`triagedAt`), et la lecture en cinq questions marque ce qu'elle a lu par **sa propre marque**
(`lectureUntil`). Une conversation creuse, ou une notice sans sujet, se lit sans laisser d'avis :
lue pour la lecture, encore à lire pour le rattrapage. La fenêtre ne s'épuisait jamais.

**Règle** : **« c'est lu » n'a qu'une marque, celle que pose celui qui lit**
(`candidatsDuRattrapage`, `domain/catchup.ts`, tenu par `catchup.test.ts`). Quand un travail
de fond boucle sur « ce qui reste », vérifier que **chaque issue du traitement retire son
objet de ce reste** — y compris celles qui ne font rien. Et lire le compteur : un nombre de
traités qui dépasse le nombre d'objets est une boucle.

### #96 — Une clé étrangère sans index : la cascade relit la table à chaque ligne effacée

**Symptôme** : « Retirer WhatsApp » tourne une demi-minute puis la page se casse — « This page
couldn't load ». Rien n'est retiré. Au journal : `P2028`, « A commit cannot be executed on an
expired transaction. The timeout for this transaction was 5000 ms ».

**Cause** : deux choses, l'une sur l'autre. **La cascade n'avait pas d'index** : effacer une
ligne fait relire à la base tout ce qui la pointe — pour l'effacer avec elle, ou s'en détacher
—, et un index composé qui commence par le compte ne sert pas à cette lecture, qui ne connaît
que la colonne qui pointe. Chaque message effacé relisait donc les tâches, les actions et le
journal en entier ; chaque conversation, tous les messages. **Et la transaction avait cinq
secondes**, le délai par défaut : le travail finissait, la validation était refusée, tout
était annulé. L'action relançait l'erreur, que rien n'attrapait : la page d'erreur.

**Règle** : **toute colonne qui pointe une table dont les lignes partent en nombre a un index
qui commence par elle** — conversations, messages, pièces, sujets, tâches, actions, contacts
(`index-des-cascades.test.ts` lit le catalogue de la base : une clé de plus sans index le fait
échouer). Une transaction qui efface en nombre **dit son délai** (`RETRAIT_D_UNE_MESSAGERIE`,
`domain/channels.ts`). Et **un geste qui efface beaucoup se voit travailler, et dit son
échec** : le bouton tourne et nomme ce qu'il fait, l'action rend l'échec au lieu de le lancer
(`ATTENTE_D_UN_RETRAIT`, `ECHEC_DU_RETRAIT`, `lib/construction.ts`). Une mesure sur une base
de démonstration ne voit rien de tout cela : la cascade ne coûte qu'avec du volume.

### #97 — La page d'un fournisseur dit « échec » alors que c'est fait : l'écran qui l'attendait ne le sait jamais

**Symptôme** : le code d'appairage saisi dans WhatsApp, le téléphone montre l'appareil relié —
et la page de l'agrégateur affiche « Connection failed, Network Error ». Elle ne ramène nulle
part. Fermée, le parcours est resté sur l'écran d'où l'on est parti, bouton « Recevoir mon
code » compris : il faut quitter le parcours pour voir que WhatsApp est relié.

**Cause** : pour saisir le code, on quitte la page du fournisseur ; le téléphone la met en
sommeil, et ce qu'elle attendait se perd — elle conclut à l'échec. Le compte, lui, est bien
relié : le webhook l'a dit au serveur. Le parcours ne passait à « WhatsApp est relié » que sur
l'adresse de retour (`?connected=1`), que cette page-là ne suit jamais.

**Règle** : **le compte fait foi, pas la page d'en face**. Un écran d'où l'on part chez un
fournisseur **se relit dès qu'on en est parti**, et conclut de ce que dit le compte — jamais de
la seule adresse de retour (`relier-whatsapp.tsx` : `parti`, `attendu`, la veille ;
`repriseDeWhatsApp` : relié et arrêté sur l'écran du départ, c'est le dernier écran). Un écran
d'échec ne tient pas devant un compte relié. Et l'écran du départ **dit de revenir**, quoi que
la page affiche (`CAPTURES_DE_WHATSAPP.revenir`, sa dernière capture). Tenu par
`parcours-whatsapp.test.ts`.

### #98 — Un réglage qui « borne » chez un fournisseur n'est qu'une demande : l'historique de WhatsApp arrive entier

**Symptôme** : le serveur WAHA de l'essai (M51.1) était réglé pour ne synchroniser que trois
jours d'historique et vingt messages par fil (`WAHA_GOWS_DEVICE_HISTORY_SYNC_*`). À la liaison,
il a reçu 4 930 messages sur 224 fils, le plus ancien de mars 2021, dont 1 307 dans un seul fil.

**Cause** : ces réglages ne filtrent rien. Ce sont des indications que l'appareil envoie à
WhatsApp en se reliant ; WhatsApp — ou le téléphone — en fait ce qu'il veut. La documentation
les dit « expérimentaux » ; on les a lus comme une borne.

**Règle** : **une borne se tient chez nous, là où le message entre**, jamais chez celui qui
l'envoie. « Un message de plus de trente jours ne s'importe pas » vit dans `recevoir…`
(`domain/reception.ts`) et vaut quel que soit le fournisseur ; une lecture de l'historique
borne elle-même sa fenêtre. Et ce que le fournisseur garde malgré nous se compte comme une
donnée détenue : le disque de ce serveur porte des années de messages en clair, pas seulement
de quoi se connecter.

### #99 — Dans un Caddyfile, l'ordre d'écriture n'est pas l'ordre d'exécution : une interdiction écrite en premier passait après

**Symptôme** : le proxy du serveur WhatsApp (M51.3) devait refuser deux chemins de l'API — les
réglages du serveur, qui portent la clé des webhooks, et son arrêt — et laisser passer le
reste. La règle d'interdiction était écrite **au-dessus** de celle qui laisse passer l'API. À
l'essai, avec la clé : les réglages répondaient `200`, et l'arrêt `201` — le serveur s'est
arrêté.

**Cause** : hors d'un bloc `route`, Caddy **range lui-même** ses directives, dans un ordre à
lui : `handle` passe avant `respond`, où qu'ils soient écrits. La validation du fichier ne dit
rien — il est valide.

**Règle** : dès qu'une règle doit passer avant une autre, **les écrire dans un bloc `route`**,
qui garde l'ordre tel qu'il est écrit. Et **une interdiction se vérifie par un appel**, jamais
à la lecture du fichier : après toute retouche du `Caddyfile`, repasser les appels de
`infra/whatsapp/README.md` (étape 9, et celui des réglages, qui doit répondre `404` même avec la
clé).

### #100 — Un fichier du domaine que les tests de l'application chargent « tel quel » ne doit rien importer de plus : la suite se fige, sans erreur

**Symptôme** : après un correctif d'une ligne dans `domain/channels.ts`, l'intégration continue
a tourné quinze minutes au lieu de quatre, puis a dû être arrêtée. Aucun test en échec : la
suite de l'application s'était figée sur deux fichiers (`waha-filet.test.ts`,
`waha-veille.test.ts`). Le déploiement, lui, était passé.

**Cause** : ces deux tests doublent `@relvo/db` en entier, et prennent du VRAI domaine une
seule fonction pure, en chargeant son fichier (`await import(".../domain/channels")` dans la
fabrique du double). Le correctif a fait importer à `channels.ts` un autre module du domaine,
`questions.ts`, qui en entraîne beaucoup d'autres — jusqu'au paquet lui-même, celui que la
fabrique est justement en train de doubler : elle s'attend elle-même, pour toujours. Les tests
du domaine, seuls relancés avant de pousser, ne voient rien.

**Règle** : **ce qu'un test de l'application charge du domaine reste sans dépendance** — une
fonction pure dont plusieurs modules ont besoin vit dans un fichier qui n'importe rien
(`domain/etapes-de-liaison.ts`). Et **un changement du domaine se vérifie sur les DEUX suites**
avant de pousser : `pnpm test`, pas seulement celle du paquet. Les fichiers concernés se
trouvent en cherchant `packages/db/src/domain` dans `apps/web/test`.

### #101 — `prisma migrate dev` veut remettre la base locale à zéro : une migration déjà jouée a été retouchée

**Symptôme** : pour créer la migration de M52.9, `pnpm db:migrate` a refusé — « The migration
`…_m37_passage_attendu` was modified after it was applied. We need to reset the "public"
schema » — et proposé d'effacer toute la base de développement.

**Cause** : le fichier d'une migration ancienne a été corrigé après avoir été joué en local. La
commande compare l'empreinte de chaque migration jouée à son fichier ; au premier écart, elle
ne sait plus que tout rejouer.

**Règle** : **ne pas remettre la base à zéro pour autant.** Écrire la migration à la main, dans
un dossier daté, sur le modèle de celles que l'outil produit ; la jouer par
`prisma migrate deploy`, qui ne compare pas les empreintes ; régénérer le client
(`pnpm db:generate`, #33) ; puis **prouver qu'il ne reste aucun écart** :
`prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` doit
rendre une migration vide. ⚠️ Un serveur de développement lancé avant garde l'ancien client en
mémoire : le relancer, sinon le nouveau modèle est `undefined`.

