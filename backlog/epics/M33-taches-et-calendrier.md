---
id: M33
public: true
ordre_public: 30
titre_client: Vos tâches, d'un coup d'œil
resume_client: >
  Une tâche s'ouvre sur l'essentiel : ce qu'il faut faire, pour quand, de quelle conversation
  elle vient, et la réponse que Relvo vous suggère. Le calendrier se resserre sur trois vues —
  aujourd'hui, à faire, en retard — et « à faire » rassemble enfin toutes vos tâches sans date.
statut: a-faire
---

# M33 — Les tâches et le calendrier

**Objectif** — que les tâches sans sujet et sans date aient une place, et que la feuille d'une
tâche se lise sans effort. **Dépendances** : M30 (la tâche porte sa conversation), M31 (les
tâches sans sujet que la lecture crée), M32.7 (la tâche sous son message).

**Pourquoi.** Le calendrier ne lit aujourd'hui que les tâches datées : 958 des 1 398 tâches
ouvertes n'ont pas de date et n'y apparaissent nulle part (mesuré le 2026-12-01). La lecture de
M31 va créer des tâches sans sujet — 249 sur une semaine simulée. Et la feuille d'une tâche est
jugée trop complexe par le dirigeant. Décision : `ecarts`, « Une tâche suit son message, et peut
vivre sans sujet ». Maquettes : `etudes/conversations-et-sujets/schemas/modele.html`, section 6.

**Ce qui ne change pas.** Le Calendrier reste la page des tâches. La vue Mois. Le déplacement
d'une tâche d'un jour à l'autre. « En retard » se dérive de la date.

| #     | Item | État |
| ----- | ---- | ---- |
| M33.1 | **La feuille d'une tâche, simplifiée.** Le titre, la date et l'heure se modifient, et chaque changement s'enregistre aussitôt, sans bouton d'enregistrement. Le reste se lit : son sujet s'il en a un, sa conversation, le résumé de Relvo, le lien vers le message. Un bouton « Décider et répondre » quand une réponse est suggérée. Une tâche créée à la main garde en plus le choix de son sujet. **Livré** : `components/subject/task-sheet.tsx` ; la case de la feuille coche la tâche ; « Répondre » ou « Décider et répondre » quand un fil sait porter la réponse ; la création garde sa propre feuille (`task-modal.tsx`). **Retouché à la première recette en production** : la feuille tient dans l'écran quel que soit son contenu — un titre long revient à la ligne, un sujet long se tronque, et une feuille trop haute défile. **Redessinée sur le choix du dirigeant** : un en-tête ciel (le sujet en pastille, le crayon, la croix, le titre en grand), la date et l'heure en deux tuiles à pictogramme qui ne demandent rien à lire, ce que Relvo dit dans son bloc, et la conversation en une ligne qui ouvre le message — plus aucun libellé | ✅ |
| M33.2 | **Trois indicateurs au calendrier** : Aujourd'hui, À faire, En retard. « Rendez-vous » disparaît : un rendez-vous du jour se lit dans Aujourd'hui, à son heure. Le rail des jours reste sous Aujourd'hui. **Livré** | ✅ |
| M33.3 | **À faire est une liste** : toutes les tâches ouvertes sans date, les plus récentes en tête. Poser une date fait sortir la tâche de la liste. **Livré** : trente lignes d'abord, « N autres tâches… » déplie le reste | ✅ |
| M33.4 | **Une tâche sans sujet se situe par sa conversation** : là où une tâche montre le badge de son sujet, une tâche sans sujet montre le nom de sa conversation. Aucun badge « sans sujet », aucune alerte. **Livré** : le nom de la conversation et son canal, sur la ligne et dans la feuille, mènent à la conversation. **Retouché** : le sujet d'une tâche est précédé de la pastille de couleur de son dossier, sur toute ligne de tâche | ✅ |
| M33.5 | **Le brief et l'échange connaissent les tâches sans sujet** : l'accueil les compte dans « aujourd'hui » et « en attente de vous », et les outils de l'échange les listent, les créent et les terminent comme les autres. **Livré** : « en attente de vous » montre aussi ce qui attend sans sujet — une carte par conversation active, qui ouvre la conversation — et les compteurs du matin le comptent ; l'échange rend le nom de la conversation d'une tâche sans sujet | ✅ |

**À juger à l'usage** : la longueur de la liste « À faire » (63 tâches sans date par compte en
médiane, 320 au plus, le 2026-12-01), que le retrait à deux mois (M30.6) et la résolution
(M31.8) doivent tenir courte.
