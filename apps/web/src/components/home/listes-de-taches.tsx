"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DndContext, DragOverlay } from "@dnd-kit/core";
import { toast } from "sonner";
import {
  HAUT_DES_PASTILLES,
  PICTOS_DES_CASES,
} from "@/components/home/cases-de-taches";
import {
  Consigne,
  type EtatDuJour,
  JourDeSemaine,
  Miniature,
  TacheGlissable,
  sousLeDoigt,
  useGlisser,
} from "@/components/home/glisser";
import { useAjout } from "@/components/shared/bouton-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";
import { ListeDeTaches, TaskItem } from "@/components/subject/task-item";
import {
  bandeauDuGlisser,
  motDesAutres,
  repliDe,
  semaineDe,
} from "@/lib/accueil";
import type { TaskItemData } from "@/lib/task-item-data";
import { updateTaskAction } from "@/server/actions/tasks";

// « À FAIRE » ET « EN RETARD » (M38.7 ; planches `V-AFaire`, `V-AFaire-Vide`,
// `V-AFaire-Beaucoup`, `V-Retard`, `V-Retard-Vide`). Deux listes de l'accueil,
// les mêmes lignes que partout :
//  - À faire   : les tâches ouvertes SANS DATE, les plus récentes d'abord ;
//                « Ajouter une tâche » en première ligne. Une tâche sans date
//                est toujours visible ici — nulle part elle ne se perd. Elle
//                se DATE en la glissant sur un jour : la semaine apparaît le
//                temps du geste (M38.9, planche `V-Glisser-AFaire`).
//  - En retard : celles dont la date est passée, de la plus récente à la plus
//                ancienne ; on n'y ajoute rien.
// Une longue liste montre ses premières tâches, puis « N autres tâches… ».

/** Ce qu'une liste dit d'elle-même, au-dessus de sa première ligne. */
function SousTitre({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-1 pb-2.5 text-[12px] leading-[18px] text-secondaire">
      {children}
    </p>
  );
}

/** Les tâches d'une liste, repliées au-delà des premières. */
function Taches({
  taches,
  glissables = false,
}: {
  taches: TaskItemData[];
  /** Elles se prennent d'un appui long, pour être glissées sur un jour. */
  glissables?: boolean;
}) {
  const [toutes, setToutes] = useState(false);
  const { visibles, autres } = repliDe(taches, toutes);
  return (
    <>
      <ListeDeTaches>
        {visibles.map((t) =>
          glissables ? (
            <TacheGlissable key={t.id} task={t} />
          ) : (
            <TaskItem key={t.id} task={t} flat />
          ),
        )}
      </ListeDeTaches>
      {autres > 0 ? (
        <button
          type="button"
          onClick={() => setToutes(true)}
          className="mt-1.5 ml-[46px] h-11 self-start text-left text-[14px] font-bold text-relvo-texte active:opacity-70"
        >
          {motDesAutres(autres)}
        </button>
      ) : null}
    </>
  );
}

const date = (jour: string) => new Date(`${jour}T00:00:00.000Z`);

export function ListeAFaire({
  taches,
  todayKey,
  parJour = {},
}: {
  taches: TaskItemData[];
  todayKey: string;
  /** Les tâches datées déjà chargées : les points de la semaine où l'on date. */
  parJour?: Record<string, TaskItemData[]>;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [ajout, setAjout] = useState(false);
  // Le « + » de l'en-tête : la tâche naît sans date, dans cette liste.
  useAjout(() => setAjout(true));
  // Celles qu'on vient de dater : elles quittent la liste sans attendre le
  // serveur, et y reviennent s'il refuse ou si l'on annule.
  const [parties, setParties] = useState<ReadonlySet<string>>(new Set());
  const retenir = (id: string, partie: boolean) =>
    setParties((avant) => {
      const suivant = new Set(avant);
      if (partie) suivant.add(id);
      else suivant.delete(id);
      return suivant;
    });

  // ── Glisser une tâche sur un jour : elle prend cette date ─────────────────
  function dater(id: string, vers: string) {
    const task = taches.find((t) => t.id === id);
    if (!task) return;
    retenir(id, true); // optimiste
    startTransition(async () => {
      const res = await updateTaskAction(id, { startDate: date(vers) });
      if (!res.ok) {
        toast.error(res.message);
        retenir(id, false);
        return;
      }
      router.refresh();
      toast(bandeauDuGlisser("dater", vers), {
        description: task.title,
        action: {
          label: "Annuler",
          onClick: () => {
            void updateTaskAction(id, {
              startDate: null,
              startTime: null,
            }).then((r) => {
              if (!r.ok) return void toast.error(r.message);
              retenir(id, false);
              router.refresh();
            });
          },
        },
      });
    });
  }
  const glisser = useGlisser(dater);

  const restantes = taches.filter((t) => !parties.has(t.id));
  const prise =
    glisser.pris != null ? taches.find((t) => t.id === glisser.pris) : null;
  const etat: EtatDuJour = { aujourdhui: todayKey, choisi: null, parJour };

  return (
    // Un `id` stable, pour l'hydratation (PITFALLS #62).
    <DndContext id="a-faire" {...glisser.contexte}>
      {/* Le temps du geste, la semaine apparaît par-dessus le haut de la
          liste, sous les pastilles si la page a défilé — sans rien déplacer. */}
      {glisser.pris ? (
        <div
          className="sticky z-20 h-0"
          style={{ top: `calc(${HAUT_DES_PASTILLES} + 8px)` }}
        >
          <div className="absolute -inset-x-1.5 top-0 rounded-(--rayon-carte) bg-white px-1.5 pt-2 pb-3 shadow-souleve">
            <Consigne
              geste="dater"
              vers={glisser.survol}
              className="mb-0.5 pl-2.5"
            />
            <div className="grid grid-cols-7 gap-1">
              {semaineDe(todayKey).map((jour) => (
                <JourDeSemaine key={jour} jour={jour} etat={etat} />
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <SousTitre>Sans date, les plus récentes d’abord</SousTitre>
      {restantes.length === 0 ? (
        <ListeVide
          ample
          picto={PICTOS_DES_CASES.afaire}
          titre="Rien à faire sans date."
          detail="Les tâches que Relvo relève dans vos messages arrivent ici."
        />
      ) : (
        <div className="flex flex-col" onClickCapture={glisser.garde}>
          <Taches taches={restantes} glissables />
        </div>
      )}
      {ajout ? <NouvelleTache open onOpenChange={setAjout} /> : null}

      <DragOverlay modifiers={[sousLeDoigt]}>
        {prise ? <Miniature titre={prise.title} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

export function ListeEnRetard({ taches }: { taches: TaskItemData[] }) {
  // Le « + » de l'en-tête répond ici aussi : la tâche naît sans date.
  const [ajout, setAjout] = useState(false);
  useAjout(() => setAjout(true));
  return (
    <>
      {taches.length === 0 ? (
        <ListeVide
          ample
          picto={PICTOS_DES_CASES.retard}
          titre="Aucune tâche en retard."
        />
      ) : (
        <>
          <SousTitre>De la plus récente à la plus ancienne</SousTitre>
          <Taches taches={taches} />
        </>
      )}
      {ajout ? <NouvelleTache open onOpenChange={setAjout} /> : null}
    </>
  );
}
