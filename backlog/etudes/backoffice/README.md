# Étude — Le backoffice : les services, l'usage, le compte

> **Ce dossier garde les planches du 2026-12-28, sur lesquelles le dirigeant a tranché ce que
> le backoffice doit dire.** Il ne fait pas foi : ce qui est livré passe dans `conception/`, et
> ce dossier reste comme la trace de ce qui a été voulu.
>
> - **Le quoi construire** : l'épique [`M52`](../../epics/M52-backoffice-services-usage-compte.md).
> - **Le pourquoi** : [`ecarts-et-propositions.md`](../../ecarts-et-propositions.md), « Le
>   backoffice passe devant : l'état des serveurs et des utilisateurs ».

| Fichier | Ce que c'est |
|---|---|
| Ce fichier | Le chemin entre les écrans, d'où vient chaque chiffre, et les choix tranchés |
| [`maquettes/`](maquettes/) | Les sept planches (`*.dc.html`, `canvas.json`), telles que le dirigeant les a vues. Elles ne se buildent pas ; leurs chiffres et leurs noms sont des exemples |

## Le chemin

```mermaid
flowchart LR
  P[Paramètres] --> A[Backoffice<br/>cinq widgets]
  A --> U[Usage<br/>l'activité, à regarder,<br/>les comptes et leur charge]
  A --> I[Inférence]
  A --> S[Stockage]
  A --> V[Serveur]
  A --> W[WhatsApp]
  U --> C[Un compte]
  I -. « Voir tous les comptes » .-> U
```

Chaque widget dit **un état en un mot** — vert, ambre, rouge —, **un chiffre** et **un petit
graphique**. Ce qui se décide (une demande à ouvrir) passe devant.

## D'où vient chaque chiffre

| Écran | Ce qu'il montre | D'où cela vient |
|---|---|---|
| Usage | comptes actifs, jour par jour | le journal : un compte est actif le jour où son dirigeant y a agi |
| Usage | messages lus, tâches arrivées et faites, sujets terminés | le relevé quotidien de chaque compte — celui du Bilan —, additionné |
| Usage | « À regarder » | les règles que l'application applique déjà au dirigeant : messagerie à reconnecter, lecture du courrier en panne, compte sans messagerie |
| Usage, compte | la charge : sujets en cours, inférence du mois | les sujets du compte ; le journal des appels au modèle |
| Compte | efficacité, performance, ce que Relvo a fait | `lireLeBilan`, lu pour ce compte |
| Inférence | par jour, par ce que Relvo fait, par compte, les échecs | le journal des appels au modèle ; le plafond est celui de la clé, une configuration |
| Stockage | le poids, par type, par compte, le ménage | la mesure du stockage (M25.1) et la simulation du nettoyage |
| Stockage | la courbe du poids | **à noter chaque jour** — rien ne le garde |
| Serveur | ce qui arrive, heure par heure | les messages reçus |
| Serveur | les échecs, le poids de la base | le journal ; la base elle-même |
| Serveur | les deux crons, jour par jour | **à noter à chaque passage** — rien ne le garde |
| WhatsApp | l'état, la version, les messageries | la veille du serveur (M51.13) |
| WhatsApp | ce qu'il reçoit ; le passage | les messages reçus par ses messageries ; les messageries que l'agrégateur sert encore |
| WhatsApp | a-t-il répondu, jour par jour | **à noter aux deux crons** — rien ne le garde |

## Ce qui a été tranché

Par le dirigeant, le 2026-12-28 (« c'est parfait ») :

1. **L'usage est en tête de l'accueil**, les quatre services dessous.
2. **« Serveur »**, c'est l'application et la base ensemble.
3. **Les deux crons notent** ce qui manque aux trois graphiques : le poids du stockage, chaque
   passage, la réponse du serveur WhatsApp.
4. **Le montant de l'inférence est celui que Relvo compte**, pas la facture du fournisseur.
5. **La fiche d'un compte** perd le journal, les questions ouvertes, les rattrapages, les
   silencieux, les sollicitations — et les corrections. Les gestes passent dans son menu.
6. **Ni l'agrégateur ni Google n'ont de widget.**
7. **Le cadre reste celui du téléphone** : un outil dédié viendra plus tard.

Il a ajouté, le même jour : **chaque compte doit dire sa charge** — « le nombre de sujets est un
bon indicateur, et son coût IA aussi ». Les planches Usage et Compte la portent.
