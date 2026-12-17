# M27 — Dossiers et sujets

**Objectif** — faire lire l'arbre des dossiers tel qu'il est (M23 l'a construit, l'écran le
montrait à plat), et aligner le vocabulaire du produit sur celui que les clients maîtrisent : la
gestion de fichiers. **Un sujet se range dans un dossier.** **Dépendances** : M23 (l'arbre), M19
(la direction, les onglets à icône de la fiche d'un sujet). **Touche** M11 (le dépôt d'une
connaissance), M10 (les outils et les phrases de l'échange).

**Pourquoi.** Sur la page Mémoire, rien ne disait qu'on avait un arbre sous les yeux : des
lignes à plat, Général en dernier comme un dossier parmi d'autres. Le dirigeant a tranché sur
maquettes (`ecarts`, « Un sujet se range dans un dossier ») : la structure « arbre déplié »,
une fiche de dossier en quatre onglets, et le mot « sujet » à la place d'« affaire », parce que
« fichier dans un dossier » est le modèle mental de ses clients.

**Ce qui ne change pas.** Le modèle (`Folder`, `Subject`, `KnowledgeDocument`), les routes
(`/memoire`, `/sujets`, `/fil`), la portée d'un dossier (la chaîne des pères), la couleur du
premier niveau, les invariants sous leurs numéros. Un nom de code n'est pas un mot du client.

| #     | Item                                                                                                                                                                                                                                                                                                             |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M27.1 | **Le mot** : « sujet » partout où le dirigeant lit ou entend « affaire » (interface, phrases de Relvo, journal, erreurs, diapositives, suivi) ; « Dossiers » à la place de « Mémoire » (menu, titre) ; « connaissance » à la place de « document » pour les fichiers d'un dossier ; l'onglet du dock « Sujets » avec sa propre icône, le dossier restant le dessin des dossiers. Le socle des consignes ne force plus « affaire ». La conception se récrit en place |
| M27.2 | **La page Dossiers en arbre** : une carte, tout l'arbre, Général en tête (« la racine — tout est dedans »), un triangle à gauche qui déplie ou replie une branche (son état retenu sur l'appareil), la ligne qui entre ; le compte de sujets au bout de chaque ligne, « Sans dossier » au pied, l'ajout en bas  |
| M27.3 | **La fiche d'un dossier** : sa description en première carte (« Relvo s'en sert pour ranger les sujets ici », invite en pointillé quand elle manque), puis quatre onglets à icône — Dossiers (l'arbre du dossier, même mécanique), Sujets (les siens et ceux de ses fils), Instructions, Connaissances — et **un ajout en première ligne de chaque onglet** |
| M27.4 | **Ranger dans…** : une feuille qui monte du bas avec le même arbre (Général grisé, « Sans dossier » possible), ouverte en glissant une ligne de sujet vers la droite dans un dossier, ou en tapant le dossier dans le ciel de la fiche d'un sujet ; un tap range, un toast annule. La même feuille déplace un dossier |
| M27.5 | **Déposer une connaissance** : l'ajout de l'onglet Connaissances envoie un fichier au stockage (M4.3) et l'inscrit dans le dossier ; sa lecture par Relvo reste M11                                                                                                                                                  |

> **La règle du mot.** Le dirigeant lit « sujet », « dossier », « connaissance ». Le code garde
> `Subject`, `Folder`, `KnowledgeDocument` et leurs routes ; les consignes du modèle parlent déjà
> de « sujet ». Ce qui change de mot se récrit **en place**, jamais par une note « on dit
> maintenant sujet ».

**La refonte garde le mot et change la fiche** (2026-12-17) : « sujet » et « dossier » restent,
« activité » s'ajoute au-dessus. La page Dossiers en arbre (M27.2) et la fiche d'un dossier en
quatre onglets (M27.3) cèdent la place à [M45](M45-activites-espace-de-construction.md) ;
« Ranger dans… » (M27.4) à M40.7. Ce que deviennent la **description** d'un dossier et le dépôt
d'une **connaissance** (M27.5) est à trancher : [M36.13](M36-activites.md).
