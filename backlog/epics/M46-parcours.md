# M46 — Les parcours

**Objectif** — que Relvo explique, demande et annonce par des parcours. **Dépendances** : M43,
M45 ; M46.9 après M37. **Débloque** la mise en service.

**Pourquoi.** Les utilisateurs sont peu familiers des SaaS ; les deux pas de Google où l'on se
perd doivent être montrés ; toute mise à jour doit s'annoncer. Décisions : `ecarts`, « Les
parcours, un nouveau type d'interaction », « Le parcours « Créer une activité » », « Le parcours
« Relier une boîte e-mail » montre les écrans de Google », « Toute mise à jour se présente comme
un parcours », « Les illustrations à main levée ». Étude :
[`etudes/refonte/`](../etudes/refonte/README.md) — `refonte-specifications.md` §6.
Planches : `B-*` ; les quatre captures de Google sont dans `etudes/refonte/captures-google/`.

**Ce qui ne change pas.** Rien ne part sans l'accord du dirigeant. La première lecture d'une
boîte porte sur les deux dernières semaines, par tranches, et continue Relvo fermé (M7.19,
M24.4). La permission de notifier se demande sur un geste. Une trace « vu » vit dans le domaine,
jamais dans le stockage du navigateur.

**Ce qu'elle reprend.**

- **M13.2**, livrée : la prise en main scriptée dans l'échange (`SCRIPT_PRISE_EN_MAIN`,
  `domain/questions.ts` — métier, dossiers, première règle, la boîte en dernier) → M46.4 et
  M46.5 ; `05` §11.11 se récrit avec M46.1.
- **M19.9**, livrée : les six diapositives de `/bienvenue` (`welcome_seen_at`) → M46.3.
- **M13.6**, jamais construite, dont la source — le journal client et le pied `Client:` — a été
  retirée le 2026-12-15 : elle trouve ici sa redéfinition. Ce qui a changé se dit par un
  parcours écrit à la main (M46.9), et tout parcours de mise à jour se propose une fois à
  chaque compte (M46.10).
- La carte vivante de la lecture et l'échange `lecture:<id>` (M10.16) restent : la fin d'une
  lecture s'annonce comme un échange (M46.6).

| #      | Item | Fait quand | État |
| ------ | ---- | ---------- | ---- |
| M46.1  | **Le moteur d'un parcours** : plein écran, sans dock, une idée par écran, une action en bas, la barre d'avancement, quitter et reprendre ; le dernier écran propose le suivant. État par compte : à faire, fait. `05` §11.11 réécrit | Un parcours quitté reprend où il en était | 🟡 sur la branche — l'état par compte (`AccountParcours`, `domain/parcours.ts`), les règles (`lib/parcours.ts`), le cadre d'un écran (`parcours/ecran.tsx`), l'état à l'écran (`hooks/use-parcours.ts`), la route `/parcours/<clé>` hors dock ; `welcome_seen_at` est reprise, sa colonne part avec M49.8 |
| M46.2  | **Où les retrouver** : Paramètres › Parcours (faits, à faire, « Rejouer ») ; chez Relvo, une ligne pour le prochain ; dans un échange, Relvo propose le parcours | `B-Retrouver-Plus`, `B-Retrouver-Relvo`, `B-Retrouver-Echange` | ⬜ [proposé] |
| M46.3  | **Découvrir Relvo**, six écrans, illustrations à main levée (SVG repris des planches). Remplace les six diapositives de `/bienvenue` | `B-Decouvrir-1` à `-6` | 🟡 sur la branche — six écrans (`parcours/decouvrir.tsx`, mots dans `lib/parcours-decouvrir.ts`), les dessins repris des planches (`parcours/dessins/`), la garde de première connexion (`parcoursAOuvrir`) ; `/bienvenue`, ses diapositives et `markWelcomeSeen` sont retirés, l'adresse mène au parcours. Voir « Écarts de construction » |
| M46.4  | **Créer une activité** : nom, couleur avec aperçu, métier, messagerie notée sans la relier, dossiers modifiables (ajouter, retirer, changer l'icône), fin à deux choix ; se rejoue pour chaque activité. Remplace le script de prise en main | `B-Activite-*` (dix planches) | ⬜ — les métiers et leurs dossiers types sont tranchés (M36.12, 2026-12-19) |
| M46.5  | **Relier une boîte e-mail** : ce que Relvo fera ; les quatre captures de Google avec le geste désigné ; l'écran « Il manque une case » ; les activités servies ; la lecture, qui continue Relvo fermé | `B-Email-*` ; au retour de Google sans les deux autorisations, l'écran d'échec s'affiche | ⬜ |
| M46.6  | **La fin d'une lecture** s'annonce comme un échange : ce qu'il y a à faire, ou rien | `B-Email-Fin`, `B-Email-Vide` | ⬜ |
| M46.7  | **Relier WhatsApp par un code à saisir** (code d'association par numéro chez l'agrégateur) ; trois captures de WhatsApp à faire | `B-WhatsApp-*` | ⬜ — **tranché le 2026-12-19** : la page de l'agrégateur, réglée sur le code seul (`ecarts`, « WhatsApp se relie par un code, sur la page de l'agrégateur ») ; le numéro et le code ne s'affichent pas dans Relvo, les trois captures ne sont plus à faire |
| M46.8  | **Installer Relvo** : iPhone, trois gestes dans Safari ; Android, un écran ; les notifications se demandent à la fin | `B-Installer-*` | ⬜ |
| M46.9  | **« Ce qui change »**, huit étapes, à la première connexion d'un compte migré ; ses activités et ses boîtes partagées viennent de M37 | `B-Change-*` ; s'ouvre une seule fois, se rejoue depuis Paramètres | ⬜ — après M37 ; son dernier écran est tranché (M49.4, M49.5, 2026-12-19) |
| M46.10 | **Toute mise à jour est un parcours** : de quoi en écrire un nouveau sans toucher au moteur, et le proposer une fois à chaque compte | Un parcours de mise à jour factice passe le test | ⬜ |
| M46.11 | **Les parcours restent proposés** tant qu'ils ne sont pas tous joués ; la chaîne Découvrir › Créer une activité › Relier › Installer | `B-Plus-Tard`, `B-Accueil-Lecture` | ⬜ [proposé] |
| M46.12 | **Les captures à refaire ou à vérifier** : si Google masque le lien derrière « Paramètres avancés » ; l'adresse floutée ; les captures WhatsApp | Chaque capture montre l'écran réel du jour | ⬜ **[ouvert]** |

**À trancher avant de construire.**

- **M46.12**, la septième des sept décisions : une capture de plus si Google masque « Accéder à
  Relvo (non sécurisée) » derrière « Paramètres avancés » ; l'adresse floutée ; les trois
  captures de WhatsApp, à faire.

**Écarts relevés à l'enregistrement** (2026-12-17) :

- **Les captures de Google.** L'adresse et la photo du compte sont floutées sur `google-3.png` ;
  l'adresse du développeur de l'application se lit en clair dans le texte de l'avertissement,
  sur `google-2.png` et `google-4.png` ; `google-1.png` montre l'ancien logo (l'éclat à quatre
  branches, M49.7). **Tranché par le dirigeant le 2026-12-17** : elles entrent au dépôt en
  l'état. Les refaire après le changement de logo dans la console reste dans M46.12.
- **L'avertissement « Google n'a pas validé cette appli »** disparaîtra avec la vérification
  (M24.7) : le parcours se raccourcit alors d'un écran, et le moteur doit le permettre sans
  refonte (M46.10 en donne le moyen).
- **Le code d'association WhatsApp n'est pas dans le code.** Le dépôt relie WhatsApp par un QR
  code ; les paramètres que l'étude nomme chez l'agrégateur (`pairing_phone_number`,
  `allow_methods`) n'y figurent nulle part. À vérifier dans la documentation de l'agrégateur
  avant de construire M46.7 — jamais de mémoire.
- **La première connexion d'un compte neuf** ouvre aujourd'hui `/bienvenue` puis le script ;
  avec M46.3 et M46.4, `welcome_seen_at` cède la place à l'état des parcours : migration et
  `02` dans le même commit.

**Écarts de construction** (branche `refonte`) :

- **Le dessin 5 dit « Réponse préparée »**, pas « Mon brouillon » (M46.3) : la planche a été
  dessinée avant que le mot soit tranché (`ecarts`, « réponse préparée »). C'est le seul mot
  changé dans un tracé repris.
- **« Plus tard », sur le dernier écran de « Découvrir Relvo »**, le tient pour fait (M46.3) :
  les six écrans ont été vus, seul le parcours suivant est remis. Sur le premier écran, il le
  laisse à faire.
- **La colonne `welcome_seen_at` reste en base** jusqu'à M49.8 (M46.1) : la retirer dans la même
  livraison casserait l'application d'avant pendant le déploiement. L'épique demandait
  « migration et `02` dans le même commit » : la migration reprend la trace, `02` ne décrit
  plus la colonne, et sa suppression est notée dans M49.8.
