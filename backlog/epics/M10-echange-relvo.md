# M10 — L'échange avec Relvo

**Objectif** — la **surface d'action principale du produit** : un échange conscient de la page,
capable d'agir, accessible partout, avec une palette d'outils **symétrique à l'interface**.

**Dépendances** : M3, M7, M11, M19 (l'échange se construit dans la direction artistique
retenue, avec le langage de mouvement et les composants de premiers pas qu'elle livre).

**Porte aussi la tranche 5 de M18** — **M18.9** (`RelvoQuestion` élargie, badge du bouton Relvo,
ligne de l'accueil) et **M18.11** (notification push, ou M12 si le socle n'existe pas) — parce
que M10 en est le consommateur. Les identifiants ne changent pas.

> **C'est ici que se joue la posture produit.** « L'UI sert à accéder à l'info, Relvo sert à
> agir » n'est vrai que si cette épique est livrée. Tant qu'elle ne l'est pas, Relvo est un outil
> de consultation avec de l'IA dedans.

| #      | Item                                                                                                                 |
| ------ | -------------------------------------------------------------------------------------------------------------------- |
| M10.1  | Surface **plein écran**, ouverte depuis le **bouton central de la barre d'onglets** (M18), consciente de la page d'origine |
| M10.2  | Stockage local des échanges, côté client                                                                             |
| M10.3  | Sessions implicites : reprise en deçà d'un court délai                                                               |
| M10.4  | Historique des derniers échanges, titrés automatiquement                                                             |
| M10.5  | Bandeau de contexte, avec bascule en discussion générale                                                             |
| M10.6  | État vide : exemples contextuels à la page, en texte discret — **pas de fausses bulles**                             |
| M10.7  | Route d'échange orchestrant le SDK, sur le client d'inférence de M7                                                  |
| M10.8  | **Outils symétriques à l'interface** — chaque opération de l'UI a son outil, qui appelle **la même fonction métier** |
| M10.9  | Actions rendues en **blocs visuels** dans le fil                                                                     |
| M10.10 | **Annulation** d'une action, dans une courte fenêtre                                                                 |
| M10.11 | Choix du modèle selon la complexité                                                                                  |
| M10.12 | Mise en cache du prompt                                                                                              |
| M10.13 | Traçabilité de la provenance dans le journal                                                                         |
| M10.14 | Diffusion en continu des réponses                                                                                    |
| M10.15 | Gestion d'erreur explicite dans le fil                                                                               |
| M10.16 | **Échange scripté** : un fil dont Relvo tient les étapes sans le modèle — la prise en main (M13.2), la lecture du courrier à la connexion d'un canal — avec une **carte vivante** d'avancement et des questions sous forme de formulaires. Les étapes, les formulaires, la carte vivante, le script de la prise en main et sa naissance à la connexion d'un canal (M7.19) sont livrés |

> **État** : terminée — M10.1 à M10.16 livrés (sprint `2026-10-m10-echange-relvo.md`), vérifiés
> en production par le dirigeant. Le déclencheur du script à la connexion d'un canal est porté par
> M7.19. La tranche 5 de M18 est livrée ici, sauf la notification (M18.11), glissée vers M12.9.

⚠️ **M10.8 est la ligne qui décide de tout le reste.** Si un outil réimplémente une règle métier
au lieu d'appeler la fonction existante, on obtient deux comportements pour une même opération —
et c'est l'utilisateur qui découvre lequel s'applique.

⚠️ **Le brouillon ne s'envoie jamais.** Il atterrit dans la zone de rédaction. Cette limite ne
bouge pas : un envoi à tort engage la parole de l'utilisateur auprès d'un tiers, et aucune
annulation ne rattrape ça.

⚠️ **La disposition est tranchée** (`ecarts`, « La disposition générale : quatre vues, Relvo au
centre ») et livrée par **M18**, habillée par **M19** : M10 construit l'échange sur le bouton central du dock, et les
questions de Relvo (M18.9, `RelvoQuestion` élargie) y sont posées en formulaires. La surface reste
plein écran ; ce que la prise en main montre « se remplir », ce sont les composants du produit
rendus dans le fil (`01 §11`).

**La refonte l'étend** (2026-12-17, `ecarts`, « L'échange avec Relvo : un portail unique, un
historique qui garde tout ») : [M43](M43-echange-le-portail.md) fait de l'échange un portail
sans onglets et tient l'historique côté serveur — M10.2 et M10.4 changent, l'invariant n° 23 se
récrit à la livraison. La prise en main de M10.16 devient des parcours
([M46](M46-parcours.md)). Les deux avertissements ci-dessus tiennent toujours.
