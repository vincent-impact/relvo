---
id: M31
public: true
ordre_public: 28
titre_client: Relvo range message par message
resume_client: >
  Relvo ne range plus une conversation entière dans un sujet. Il lit chaque message : continue-t-il
  ce dont vous parliez, concerne-t-il un sujet déjà ouvert ailleurs, en mérite-t-il un nouveau ?
  Les sujets ne se mélangent plus, et une simple demande devient une tâche sans encombrer vos
  sujets.
statut: a-faire
---

# M31 — La lecture en cinq questions

**Objectif** — qu'une seule lecture par message (ou par salve) remplace le tri, la structuration et la relecture,
et range **message par message**. **Dépendances** : M30 (l'identité des conversations,
l'actualité, la tâche portée par la conversation), M7 (le pipeline qu'elle remplace), M23 (les
dossiers).

**Pourquoi.** Aujourd'hui « le rattachement prime » fait entrer une conversation entière dans un
sujet sur un simple titre, un fil WhatsApp s'écoute en bloc, et la confiance déclarée ne filtre
rien. Décision et mesures : `ecarts`, « Un message se range seul : cinq questions en une
lecture » et « Quatre simulations sur les mêmes sept jours ». Le chemin d'un message est
dessiné dans [`etudes/conversations-et-sujets/`](../etudes/conversations-et-sujets/README.md).

**Ce qui ne change pas.** La garde de réception. Le filtre de bruit sans modèle. La salve sur
WhatsApp. Les groupes WhatsApp (M29) tant que M31.11 n'est pas dessiné. Un sujet fermé ne se
rouvre jamais. Une conversation personnelle ou indésirable n'ouvre jamais de sujet.

**Les cinq questions**, dans l'ordre du chemin : **continuité** (continue-t-il l'actualité, ou
l'un des deux sujets précédents de la conversation ?), **liaison** (sinon, parle-t-il de la même
chose qu'un sujet ouvert ailleurs ?), **ouverture** (sinon, mérite-t-il un nouveau sujet ?),
puis, pour tout message, **action** (y a-t-il quelque chose à faire ?) et **résolution**
(règle-t-il une tâche, ou le sujet ?).

| #      | Item | État |
| ------ | ---- | ---- |
| M31.1  | **Le banc d'essai devient une commande.** Rejouer N jours d'un compte en lecture seule, sans rien écrire, et n'imprimer que des agrégats ; le détail seulement sur son propre compte. Un jeu de cas écrits (la palette, le dépannage, le RIB, la facture, l'attestation, le fil du transporteur — et, depuis M31.5 et M31.4, les tarifs, les livraisons de décembre, la suite, le thème voisin, le fil déjà rangé, le retour au sujet précédent) tient les réponses attendues. Part du script de l'étude. **Livré** : `pnpm --filter web eval:lecture` ; sept jours au plus et le détail réservé au compte d'un administrateur, refusés par le code ; le cœur de la lecture (consignes, schéma, candidats, contexte, décision) vit dans `server/ia/lecture/`, appelé par le seul banc | ✅ |
| M31.2  | **Une lecture, un appel.** Le schéma de sortie des cinq questions et de la mémoire ; les consignes ; la partie fixe (consignes, dossiers) en tête et en cache, la partie variable à la fin ; reçu ou envoyé, même chemin. **Livré, non branché** : `lireMessages` (`server/ia/lecture/appel.ts`) est le seul appel de la lecture, et le banc d'essai passe par lui. La tâche rendue a la forme que le produit sait écrire (type, date, heure, fin, raison, décisions). La partie fixe — les consignes, puis le dirigeant, ses boîtes, son secteur, ses dossiers (`getLectureAccount`) — tient dans un budget tenu par un test ; les messages sont délimités, nettoyés, à l'heure française. Les cinq questions gardent le texte de l'étude : chacune se règle dans son item. Rien ne lit encore à la réception (M31.10) | ✅ |
| M31.3  | **Ce qui ne coûte aucun appel.** Un expéditeur déjà jugé sans intérêt n'est plus relu ; un message creux suit le sujet du précédent ; le code donne les faits qu'il connaît (même fil, réponse à un message précis) ; le contexte dépend de l'état de la conversation. **Livré, non branché** : `avantLecture` (`server/ia/lecture/sans-appel.ts`) dit si un appel est utile — conversation ignorée, filtre de bruit, message creux, sinon lecture —, tenue par une table de cas. L'expéditeur déjà jugé, c'est sa conversation ignorée : pas de mémoire à part. Un message creux se reconnaît aussi par e-mail, nettoyé de ce qu'il cite, et jamais quand la conversation porte une tâche ouverte. Une salve faite seulement de notices de la messagerie — un appel vocal passé ou manqué, un message que l'agrégateur ne sait pas afficher — ou de messages vides ne se lit pas, tâche ouverte ou non : un quart des événements du compte le plus chargé. Les candidats larges partent pour un nouveau fil, et tant que l'actualité de la conversation n'a pas de sujet (M31.5). Le fait « même fil » est donné. Le banc d'essai n'a plus de règle d'identité à lui : il part du plan de la reprise et range par la fonction de la réception. **Reste** : le fait « réponse à un message précis » — la base ne garde pas le message auquel on répond (`ecarts`, « Ce qui ne coûte aucun appel… ») | ⬜ |
| M31.4  | **Continuité.** L'actualité d'abord, puis les deux sujets précédents ; forte seulement sur un lien cité ; sans actualité la question n'est pas posée. Un e-mail qui répond dans un fil déjà rangé part de ce sujet, mais n'y entre que sur une continuité forte. **Livré, non branché** : la décision n'écoute « forte » que si le lien est cité. La question des sujets précédents reste posée quand l'actualité n'a pas de sujet — sinon ils étaient hors d'atteinte, ni demandés ni candidats de la liaison — et le sujet repris emporte alors les messages de cette actualité (`ecarts`, « La continuité : une actualité sans sujet… »). `partirDuFil` (`server/ia/lecture/contexte.ts`) tient la règle du fil déjà rangé, qui vivait dans le banc. Un sujet précédent est montré avec son résumé entier et la date où il a bougé. La conversation se lit du domaine (`getLectureConversation`) : son actualité, le sujet de l'actualité, ses deux sujets précédents. Quatre cas écrits de plus, un par règle | ✅ |
| M31.5  | **Liaison.** Le code propose les candidats — même contact quel que soit le canal, mêmes participants ou même société, date, objet proche — huit au plus, et passé trente jours sans message seulement pour le même contact. Relvo juge : fort quand c'est la même chose concrète, qu'il nomme ; un lien faible ne rattache pas, il marque « proche de ». **Livré, non branché** : `proposerCandidats` (`server/ia/lecture/candidats.ts`) sépare le même contact — l'interlocuteur, ou l'expéditeur dans un fil à plusieurs — des mêmes participants, qui pèsent moins et ne partent qu'avec les candidats larges ; ceux-ci repartent tant que l'actualité de la conversation n'a pas de sujet, la liaison n'a donc plus une seule chance par fil. Un candidat est montré avec son résumé entier et les objets des e-mails qu'il porte. La décision dit pourquoi un lien dit fort ne rattache pas. Les sujets où la liaison cherche se lisent du domaine (`listLectureSubjects`). Le jeu de cas écrits tient les trois issues — fort, nul, faible —, et le banc d'essai dit le rappel : le sujet que la production avait choisi était-il montré, et qu'en a dit le modèle. Le seuil du lien fort est celui de l'étude : relues sur le compte le plus chargé, les liaisons rattachent à bon escient. Le même interlocuteur ou la même société, seuls, ne font pas un lien : c'est « nul », pas « faible » (`ecarts`, « L'ouverture, et ce que la relecture a montré »). « Proche de » n'est gardé nulle part en base : sa colonne vient avec M31.9 | ✅ |
| M31.6  | **Ouverture.** Oui si cela va se suivre, si cela engage, ou s'il y a une pièce à garder ; oui aussi, même pour une seule tâche, quand la chose est urgente et que ses conséquences peuvent être lourdes — la palette bloquée (`ecarts`, « Le banc d'essai de la lecture… ») : les consignes reprises de l'étude disent encore non, le banc le signale ; dans le doute, non. Le nouveau sujet reçoit son titre et son dossier, et emporte les messages de l'actualité qu'il continue. Les instructions du dirigeant peuvent préciser les critères. **Livré, non branché** : un quatrième critère, l'urgence, regardé avant les autres — une chose bloquée, en panne, en rupture, à l'arrêt, une échéance qui tombe — ; la palette ouvre son sujet. Les instructions que le dirigeant a écrites pour tout son compte (les notes de « Général ») ferment la partie fixe de l'appel, bornées, et priment quand elles disent ce qui mérite d'être suivi (`getLectureAccount`). Le titre, le dossier et les messages emportés étaient déjà rendus par la décision | ✅ |
| M31.7  | **Action.** Une tâche par action demandée au dirigeant, avec la décision et les réponses suggérées quand il y en a ; jamais une tâche déjà ouverte. Elle suit son message : dans son sujet, sinon dans la conversation. Le brouillon de réponse n'est plus écrit d'avance : il s'écrit quand le dirigeant le demande (M32.7) | ⬜ |
| M31.8  | **Résolution.** La lecture reçoit les tâches ouvertes : elle coche celles que le message montre accomplies, retire celles qu'il rend sans objet, et propose de valider un sujet où plus rien n'est attendu. Relvo propose, le dirigeant valide. Un sujet validé se rouvre si une tâche y naît | ⬜ |
| M31.9  | **Le code décide, et garde la preuve.** Une fonction pure applique les réponses, tenue par une table de cas. Chaque rattachement garde son chemin (continuité, précédent, liaison), son lien cité ou la chose commune nommée. L'actualité et le résumé du sujet ne sont récrits que s'ils changent | ⬜ |
| M31.10 | **La bascule, compte par compte.** Le compte du dirigeant d'abord, puis les testeurs. Une fois tous passés : le tri, la structuration, la relecture à la salve, « le rattachement prime » et l'écoute d'un fil WhatsApp sont retirés, et `05-ia.md` décrit la lecture | ⬜ |
| M31.11 | **Les groupes WhatsApp dans ce modèle.** Ils restent lus comme aujourd'hui (M29) tant que la lecture n'a pas tourné sur les conversations en tête-à-tête ; un sujet né d'un groupe est un candidat comme un autre pour la liaison. Leur actualité et leur lecture en cinq questions sont **à dessiner ensuite** | ⬜ |
| M31.12 | **Plus de second appel à l'ouverture d'un sujet.** Ce que la structuration et la relecture écrivaient à part se répartit dans la lecture. À l'**ouverture**, une fois, à la naissance du sujet : ses étiquettes, le dossier proposé quand aucun ne convient, la question de Relvo quand une information manque. À l'**action** : l'urgence. À la **résolution** : trois réponses pour un sujet — en cours, en attente d'un tiers (de qui, de quoi), réglé. À la **mémoire** : le résumé du sujet, qui tient lieu de « où on en est », et la fiche du contact, complétée pour toute conversation dont la fiche n'est pas vérifiée, sujet ou non. **Sans modèle** : la prochaine étape et l'échéance d'un sujet se lisent de ses tâches ouvertes. Les instructions des dossiers et le registre des étiquettes entrent dans la partie fixe. Les sujets validés semblables ne sont plus lus à l'ouverture : ils servent au brouillon, à la demande. Le banc d'essai (M31.1) vérifie que la lecture n'y perd pas ; sinon le second appel revient, réduit à ce qui la gêne | ⬜ |
| M31.13 | **Les corrections se comptent.** Le taux de détachement, le taux de fusion et la part des conversations réactivées se lisent au backoffice ; ils servent à régler la lecture (rejoint M17.16) | ⬜ |

**Reprend** M12.11 (un envoi se lit comme un message reçu : même chemin, M31.2).

**À mesurer en livrant** : le coût par compte contre le plafond d'inférence (sur la semaine
simulée, 1,36 € pour neuf comptes contre 2,15 € en production ; projeté sur un mois, 1,57 € pour
le compte le plus actif) ; le nombre de sujets ouverts par semaine (271 simulés contre 143 en production) ;
la part des rattachements par liaison que le dirigeant délie.

**Ce que la simulation n'a pas tranché** : la justesse. Deux points à regarder à l'usage — les
fils où Relvo ne voit aucun rapport avec ses candidats (94 sur une semaine), et l'ouverture
d'un sujet sans tâche sur le seul critère « cela va se suivre » (59).
