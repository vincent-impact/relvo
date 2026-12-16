# M34 — Les groupes à la lecture

**Objectif** — qu'un message de groupe WhatsApp entre sans sujet et soit rangé sur preuve par
la lecture en cinq questions, comme un e-mail ou un message d'une personne ; et que l'ancienne
chaîne — tri sur mention, jugement, lectures du jour, structuration, relecture, écoute — quitte
le dépôt. **Dépendances** : M31 (la lecture), M29 (les mentions, les deux lectures du jour),
M30 (l'actualité, la tâche portée par la conversation).

**Pourquoi.** L'ancien chemin range sans preuve à deux endroits : l'écoute fait entrer d'office
tout message d'un groupe dans le sujet qui l'écoute, et la lecture du jour rend un seul verdict
pour tout ce qui s'est dit depuis la dernière fois. Décision : `ecarts`, « Les groupes de
messagerie passent à la lecture : huit points ». Le chemin est dessiné dans
[`etudes/groupes-et-lecture/`](../etudes/groupes-et-lecture/README.md).

**Ce qui ne change pas.** Un groupe ignoré n'importe plus rien. L'historique d'avant la
connexion du numéro ne se lit pas. Une lecture montre au plus les quarante derniers messages.
Les sujets nés du matin ou de la mi-journée font une seule notification par compte. Une
conversation personnelle n'ouvre jamais de sujet. Un groupe ne crée jamais de contact.

**Le chemin retenu.** Un message de groupe entre sans sujet. Relvo le lit aussitôt quand le
dirigeant est mentionné ou qu'on répond à l'un de ses messages ; à la fin de la salve quand le
groupe porte un sujet en cours ou une tâche ouverte ; sinon le matin et à la mi-journée. Une
lecture, un appel : tout ce qui s'est dit depuis la dernière lecture, les cinq questions, et
**les messages que Relvo désigne** — eux seuls rejoignent le sujet. Une tâche dit quel message
la demande, et le suit.

| #     | Item | État |
| ----- | ---- | ---- |
| M34.1 | **La lecture d'un groupe, pour le banc seul.** Le cœur de la lecture sait lire un groupe : son titre et sa taille en tête, les messages numérotés avec leur auteur, une consigne qui s'ajoute aux cinq questions (une chose par lecture, les messages désignés, une tâche seulement pour ce qui est demandé au dirigeant, la nature du groupe), et la décision du code — pas de message désigné, pas de rattachement ; une tâche suit son message ; rien d'autre n'est emporté. Rien ne lit encore un groupe à la réception. **Livré, non branché** : le genre « groupe » du contexte (`contexteLecture`), `CONSIGNE_GROUPE` ajoutée aux cinq questions pour lui seul — le texte commun ne change pas d'un caractère —, la sortie `SortieLectureGroupe` (les messages désignés, le message de chaque tâche), l'appel `lireGroupe`, et dans `deciderLecture` les règles du groupe, tenues par une table de cas (`test/banc-groupes.test.ts`). L'avis « un membre a quitté le groupe » de l'agrégateur est une notice : il ne se lit pas | ✅ |
| M34.2 | **Le banc d'essai s'étend aux groupes.** `eval:lecture --groupes` rejoue sept jours au plus des groupes d'un compte, sans rien écrire : le moment de chaque lecture (mention, salve d'un groupe qui porte un sujet en cours ou une tâche ouverte, matin et mi-journée), le garde-fou de six sujets, le groupe ignoré à sa première lecture ou après trois lectures hors du champ professionnel. Il n'imprime que des agrégats, contre ce que la production a fait des mêmes messages ; le détail reste réservé au compte d'un administrateur. **Livré** : `scripts/evaluation/lecture/{donnees-groupes,groupes,rapport-groupes}.ts`. Les messages sont lus comme Relvo les lit — mentions résolues, réponse au dirigeant rappelée. Deux limites dites dans le code : la taille d'un groupe n'est pas en base, et le courrier des personnes n'est pas rejoué dans la même passe | ✅ |
| M34.3 | **La mesure.** Sept jours rejoués sur le compte du dirigeant, puis sur ceux des testeurs avec l'accord de chacun, en agrégats seuls : le coût d'un groupe lu à la salve, le nombre de sujets contre l'ancien tri, la justesse des messages désignés. Le garde-fou se relit sur ces chiffres. **Fait** : deux passes sur le compte du dirigeant, le 2026-12-15 — la mécanique tient de bout en bout, mais quatre groupes y ont parlé en sept jours : trop peu pour répondre (`ecarts`, « Le banc d'essai lit les groupes »). Puis trois passes de trois jours sur les comptes des testeurs, sur son accord : le coût tient, les sujets ne tenaient pas (72 à 82 contre 6 pour l'ancien chemin) — d'où la règle « un sujet ne s'ouvre que si le dirigeant est concerné », qui les ramène à 21 sur une passe (`ecarts`, « Dans un groupe, un sujet ne s'ouvre que si le dirigeant est concerné »). Le dirigeant a lu ce chiffre et a dit de poursuivre. **Reste** : la justesse des messages désignés, qui ne se lit que sur le détail — donc sur son compte, une fois la lecture en production | ✅ |
| M34.4 | **La lecture des groupes en production.** L'événement d'un groupe se lit du domaine (mentions lisibles, réponse au dirigeant rappelée), la décision s'écrit — les messages désignés entrent seuls, chaque tâche sur son message —, les deux crons et la mention passent par la lecture, la première lecture reçoit la taille du groupe. **Construit** : `getLectureGroupe`, `listGroupesDus`, `reserverLecture` (domaine) ; `appliquerLecture` range les seuls messages désignés et pose chaque tâche sur le sien ; `pipeline/lecture-groupe.ts` (`lireGroupeALaReception`, `lireGroupeDuJour`) — le moment se décide par la même fonction que le banc (`raisonDeLireAussitot`) ; les deux crons passent par elle (`lireLesGroupesDus`, le garde-fou de six sujets) ; `trierConversation` lui passe un groupe | ✅ |
| M34.5 | **Le passage, pour tous les comptes à la fois.** Plus rien n'entre d'office dans un sujet : un sujet qui écoutait garde ses messages, et le groupe prend son titre et son résumé comme actualité de départ. Ce que le dirigeant envoie dans un groupe se lit comme le reste. **Construit avec M34.4**, parce que l'un ne part pas sans l'autre (`ecarts`, « La lecture des groupes et la fin de l'entrée d'office partent ensemble ») : `createMessage` ne fait plus entrer un message dans le sujet qui écoutait, l'assemblage prend le sujet en cours du groupe comme actualité de départ, le webhook lit ce que le dirigeant envoie dans un groupe. ⚠️ L'écran et `04` parlent encore de l'écoute — M34.6 | ✅ |
| M34.6 | **Le retrait.** Le tri sur mention, le jugement à part, la lecture du jour d'avant, la structuration, la relecture, l'écoute dans le domaine et dans la base, leurs consignes, leurs schémas, leurs tests, leurs commandes (`groupes:juger`, `groupes:lire`) ; les colonnes devenues mortes, en deux déploiements. `05-ia.md` décrit la lecture, seule. **En trois tranches** (`ecarts`) : ce qui n'avait plus d'appelant est retiré ; l'écoute aussi, sur quatre décisions du dirigeant (« en cours » = sujet ouvert, plus de borne, plus de groupe attaché en bloc, lecture dès l'envoi) ; ses deux bornes sont sorties de la base | ✅ |

**Close le 2026-12-16** — validée par le dirigeant. Ce qui reste hors épique est dit au
démarrage à froid de `sprints/2026-12-m34-groupes-a-la-lecture.md`.

**À mesurer avant le passage** (M34.3) : rien de ce qui est retenu n'est mesuré à la date de la
décision — le banc d'essai laissait les groupes de côté.
