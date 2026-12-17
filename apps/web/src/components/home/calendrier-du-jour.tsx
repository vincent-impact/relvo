"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
  type Modifier,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { toast } from "sonner";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";
import { ListeDeTaches, TaskItem } from "@/components/subject/task-item";
import {
  adresseDuMois,
  chargeDuJour,
  jourAuDepart,
  jourPlus,
  libelleDuJour,
  motDesRestantes,
  renvoiVersAFaire,
  restantesDe,
  semaineDe,
} from "@/lib/accueil";
import { grilleDuMois, moisDe, moisVoisin, nomDuMois } from "@/lib/tache-date";
import type { TaskItemData } from "@/lib/task-item-data";
import { cn } from "@/lib/utils";
import { updateTaskAction } from "@/server/actions/tasks";

// LE CALENDRIER SOUS « AUJOURD'HUI » (M38.6, invariant n° 44 ; planches
// `V-Jour`, `V-Jour-Autre`, `V-Jour-Mois*`). Le calendrier n'existe qu'ici :
// une SEMAINE à faire glisser, ou un MOIS, et dessous les tâches du jour
// choisi — les mêmes lignes que partout.
//
//  - Aujourd'hui est plein, au violet de Relvo ; un autre jour choisi est
//    cerclé. Un point sous un jour qui porte encore des tâches : rouge quand
//    il est passé, violet sinon.
//  - La semaine glisse d'un doigt : trois semaines côte à côte, celle du milieu
//    à l'écran ; arrivé sur une voisine, on choisit le même jour de cette
//    semaine-là et le rail se recentre, sans que rien ne bouge à l'œil.
//  - Quand la page défile, la semaine reste collée en haut ; le mois, lui, se
//    REPLIE en une semaine — celle du jour choisi — et sa poignée le rouvre.
//  - Le serveur charge un mois et ses semaines voisines (`fenetreDuMois`) ;
//    sortir de ce mois change l'adresse (`?m=`), et le jour choisi reste ici.
//  - Une tâche se déplace sur un jour par un appui long, puis en la glissant :
//    c'est le doigt qui désigne le jour (`pointerWithin`).

type ParJour = Record<string, TaskItemData[]>;

const INITIALES = ["L", "M", "M", "J", "V", "S", "D"];

const date = (jour: string) => new Date(`${jour}T00:00:00.000Z`);
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const jourCourt = (jour: string) =>
  majuscule(
    date(jour)
      .toLocaleDateString("fr-FR", { weekday: "short", timeZone: "UTC" })
      .replace(".", ""),
  );

/** « Vendredi 18 décembre », « Vendredi 1er janvier ». */
const jourLong = (jour: string) =>
  majuscule(
    date(jour)
      .toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      })
      .replace(/ 1 /, " 1er "),
  );

function pointerCoords(e: Event): { x: number; y: number } | null {
  if (typeof TouchEvent !== "undefined" && e instanceof TouchEvent) {
    const t = e.touches[0] ?? e.changedTouches[0];
    return t ? { x: t.clientX, y: t.clientY } : null;
  }
  if ("clientX" in e) {
    const m = e as MouseEvent;
    return { x: m.clientX, y: m.clientY };
  }
  return null;
}

// Centre la MINIATURE sur le doigt, et non sur le coin de la tâche saisie.
const snapCenterToCursor: Modifier = ({
  activatorEvent,
  draggingNodeRect,
  overlayNodeRect,
  transform,
}) => {
  const rect = overlayNodeRect ?? draggingNodeRect;
  if (!rect || !draggingNodeRect || !activatorEvent) return transform;
  const c = pointerCoords(activatorEvent);
  if (!c) return transform;
  return {
    ...transform,
    x: transform.x + c.x - draggingNodeRect.left - rect.width / 2,
    y: transform.y + c.y - draggingNodeRect.top - rect.height / 2,
  };
};

// Le navigateur a pris la main : avant, une seule semaine est rendue — trois
// d'emblée montreraient la semaine d'avant le temps d'un rendu.
const abonner = () => () => {};
const useMonte = () =>
  useSyncExternalStore(
    abonner,
    () => true,
    () => false,
  );

/** Ce qu'un jour montre, d'où qu'on le lise. */
type EtatDuJour = {
  aujourdhui: string;
  choisi: string;
  parJour: ParJour;
  onChoisir: (jour: string) => void;
};

// ── Un jour de la semaine ────────────────────────────────────────────────────
function JourDeSemaine({ jour, etat }: { jour: string; etat: EtatDuJour }) {
  const { setNodeRef, isOver } = useDroppable({ id: jour });
  const estAujourdhui = jour === etat.aujourdhui;
  const estChoisi = jour === etat.choisi;
  const taches = etat.parJour[jour];
  const charge = chargeDuJour(taches, jour, etat.aujourdhui);
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-label={libelleDuJour(jour, {
        aujourdhui: etat.aujourdhui,
        choisi: etat.choisi,
        restantes: restantesDe(taches ?? []),
      })}
      aria-current={estAujourdhui ? "date" : undefined}
      aria-pressed={estChoisi}
      onClick={() => etat.onChoisir(jour)}
      className={cn(
        "flex h-[60px] flex-col items-center justify-center gap-px rounded-(--rayon-bloc)",
        estAujourdhui && "bg-relvo",
        !estAujourdhui &&
          (estChoisi || isOver) &&
          "shadow-[inset_0_0_0_2px_var(--relvo)]",
        estAujourdhui && isOver && "shadow-[0_0_0_2px_var(--relvo-filet)]",
      )}
    >
      <span
        className={cn(
          "text-[11px] font-semibold",
          estAujourdhui ? "text-white" : "text-secondaire",
        )}
      >
        {jourCourt(jour)}
      </span>
      <span
        className={cn(
          "chiffre text-[17px] font-extrabold",
          estAujourdhui ? "text-white" : "text-encre",
        )}
      >
        {date(jour).getUTCDate()}
      </span>
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          !charge
            ? "bg-transparent"
            : estAujourdhui
              ? "bg-white"
              : charge === "retard"
                ? "bg-urgent"
                : "bg-relvo",
        )}
      />
    </button>
  );
}

// ── La semaine, à faire glisser ──────────────────────────────────────────────
function Semaines({
  etat,
  onGlisser,
}: {
  etat: EtatDuJour;
  /** La semaine d'avant (-1) ou d'après (1) est arrivée à l'écran. */
  onGlisser: (pas: -1 | 1) => void;
}) {
  const monte = useMonte();
  const rail = useRef<HTMLDivElement | null>(null);
  const minuterie = useRef<number | undefined>(undefined);
  const lundi = semaineDe(etat.choisi)[0]!;
  const semaines = monte
    ? [jourPlus(lundi, -7), lundi, jourPlus(lundi, 7)]
    : [lundi];

  // La semaine du jour choisi au milieu, avant que rien ne se peigne.
  useLayoutEffect(() => {
    const el = rail.current;
    if (el && monte) el.scrollLeft = el.clientWidth;
  }, [lundi, monte]);
  useEffect(() => () => window.clearTimeout(minuterie.current), []);

  // Le rail s'est posé sur une voisine : on y passe. Le doigt encore posé à
  // mi-course ne compte pas — il n'est sur aucune semaine.
  function onScroll() {
    window.clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(() => {
      const el = rail.current;
      if (!el || el.clientWidth === 0) return;
      const page = Math.round(el.scrollLeft / el.clientWidth);
      if (Math.abs(el.scrollLeft - page * el.clientWidth) > 2) return;
      if (page === 0) onGlisser(-1);
      if (page === 2) onGlisser(1);
    }, 110);
  }

  return (
    <div
      ref={rail}
      onScroll={monte ? onScroll : undefined}
      className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
    >
      {semaines.map((debut) => (
        <nav
          key={debut}
          aria-label="Semaine, à faire glisser"
          aria-hidden={debut === lundi ? undefined : true}
          className="grid w-full flex-none snap-center snap-always grid-cols-7 gap-1"
        >
          {semaineDe(debut).map((jour) => (
            <JourDeSemaine key={jour} jour={jour} etat={etat} />
          ))}
        </nav>
      ))}
    </div>
  );
}

// ── Un jour du mois ──────────────────────────────────────────────────────────
function JourDuMois({
  jour,
  numero,
  duMois,
  etat,
}: {
  jour: string;
  numero: number;
  duMois: boolean;
  etat: EtatDuJour;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: jour });
  const estAujourdhui = jour === etat.aujourdhui;
  const estChoisi = jour === etat.choisi;
  const taches = etat.parJour[jour];
  const charge = chargeDuJour(taches, jour, etat.aujourdhui);
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-label={libelleDuJour(jour, {
        aujourdhui: etat.aujourdhui,
        choisi: etat.choisi,
        restantes: restantesDe(taches ?? []),
      })}
      aria-current={estAujourdhui ? "date" : undefined}
      aria-pressed={estChoisi}
      onClick={() => etat.onChoisir(jour)}
      className="flex h-10 flex-col items-center justify-center gap-0.5"
    >
      <span
        className={cn(
          "chiffre grid size-8 place-items-center rounded-full text-[14px]",
          estAujourdhui
            ? "bg-relvo font-extrabold text-white"
            : duMois
              ? "font-semibold text-encre"
              : "font-semibold text-contour-doux",
          !estAujourdhui &&
            (estChoisi || isOver) &&
            "shadow-[inset_0_0_0_2px_var(--relvo)]",
          estAujourdhui && isOver && "shadow-[0_0_0_2px_var(--relvo-filet)]",
        )}
      >
        {numero}
      </span>
      <span
        aria-hidden
        className={cn(
          "size-[5px] rounded-full",
          !charge
            ? "bg-transparent"
            : charge === "retard"
              ? "bg-urgent"
              : "bg-relvo",
        )}
      />
    </button>
  );
}

// ── Une tâche du jour, qui se déplace par un appui long ──────────────────────
function TacheDuJour({
  task,
  onStatusChange,
}: {
  task: TaskItemData;
  onStatusChange: (id: string, status: "open" | "done") => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn("touch-pan-y", isDragging && "opacity-30")}
    >
      <TaskItem task={task} flat dansSonJour onStatusChange={onStatusChange} />
    </div>
  );
}

type Vue = "semaine" | "mois";

export function CalendrierDuJour({
  initialTasksByDay,
  mois,
  du,
  au,
  todayKey,
  aFaire,
}: {
  initialTasksByDay: ParJour;
  /** Le mois que le serveur a chargé, et les bornes de ce qu'il a chargé. */
  mois: string;
  du: string;
  au: string;
  todayKey: string;
  /** Combien de tâches attendent sans date : ce qu'on dit sous une journée vide. */
  aFaire: number;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [parJour, setParJour] = useState<ParJour>(initialTasksByDay);
  const [choisi, setChoisi] = useState(() => jourAuDepart(mois, todayKey));
  const [vue, setVue] = useState<Vue>("semaine");
  const [replie, setReplie] = useState(false);
  const [colle, setColle] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);

  // Resynchronise avec le serveur après un rafraîchissement, sans effet : la
  // référence de `initialTasksByDay` ne change qu'à ce moment-là, l'état
  // optimiste (un glisser, une coche) n'est donc pas écrasé entre deux.
  const [lu, setLu] = useState(initialTasksByDay);
  if (initialTasksByDay !== lu) {
    setLu(initialTasksByDay);
    setParJour(initialTasksByDay);
  }

  const taches = parJour[choisi] ?? [];
  const restantes = restantesDe(taches);
  // Le jour choisi est-il dans ce que le serveur a chargé ? Sinon son mois
  // arrive : on ne dit pas « rien de prévu » d'un jour qu'on n'a pas lu.
  const charge = choisi >= du && choisi <= au;
  const estAujourdhui = choisi === todayKey;
  const moisChoisi = moisDe(choisi);

  /** Choisir un jour ; hors du mois chargé, son mois se charge. */
  function choisir(jour: string) {
    setChoisi(jour);
    if (moisDe(jour) !== mois) {
      startTransition(() => {
        router.replace(adresseDuMois(moisDe(jour), todayKey), {
          scroll: false,
        });
      });
    }
  }

  // ── Le défilement : la semaine reste collée, le mois se replie ─────────────
  const sentinelle = useRef<HTMLDivElement | null>(null);
  const bande = useRef<HTMLDivElement | null>(null);
  const etaitColle = useRef(false);
  useEffect(() => {
    const zone = sentinelle.current?.closest("main");
    if (!zone) return;
    const lire = () => {
      const repere = sentinelle.current;
      const el = bande.current;
      if (!repere || !el) return;
      const haut =
        zone.getBoundingClientRect().top +
        (Number.parseFloat(getComputedStyle(el).top) || 0);
      const estColle = repere.getBoundingClientRect().top < haut - 0.5;
      if (estColle === etaitColle.current) return;
      etaitColle.current = estColle;
      setColle(estColle);
      // Le mois ne se replie qu'en PASSANT sous le haut de l'écran ; revenu en
      // haut, il reste replié — c'est sa poignée qui le rouvre.
      if (estColle) setReplie(true);
    };
    zone.addEventListener("scroll", lire, { passive: true });
    return () => zone.removeEventListener("scroll", lire);
  }, []);

  function deplier() {
    // Le mois rouvert tient presque l'écran : on le rend en haut de la page.
    sentinelle.current?.closest("main")?.scrollTo({ top: 0 });
    setReplie(false);
  }

  const enSemaine = vue === "semaine" || replie;

  // ── Glisser une tâche sur un jour ──────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { delay: 240, tolerance: 8 },
    }),
  );

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    setActiveId(null);
    const vers = e.over ? String(e.over.id) : null;
    const depuis = choisi;
    if (!vers || vers === depuis) return;

    const task = (parJour[depuis] ?? []).find((t) => t.id === id);
    if (!task) return;

    const deplacer = (map: ParJour, to: string, from: string): ParJour => {
      // « En retard » dépend de la date : vers aujourd'hui ou plus tard, la
      // marque tombe ; vers le passé, elle revient.
      const deplacee = { ...task, overdue: to < todayKey };
      const suivant = { ...map };
      suivant[from] = (suivant[from] ?? []).filter((t) => t.id !== id);
      suivant[to] = [...(suivant[to] ?? []), deplacee].sort((a, b) =>
        (a.startTime ?? "").localeCompare(b.startTime ?? ""),
      );
      return suivant;
    };

    setParJour((m) => deplacer(m, vers, depuis)); // optimiste
    startTransition(async () => {
      const res = await updateTaskAction(id, { startDate: date(vers) });
      if (res.ok) {
        toast.success("Tâche déplacée");
        router.refresh();
      } else {
        toast.error(res.message);
        setParJour((m) => deplacer(m, depuis, vers)); // retour
      }
    });
  }

  // Cocher une tâche change son état ICI aussitôt : le point du jour et « N
  // restantes » suivent sans attendre le serveur.
  function setTaskStatus(id: string, status: "open" | "done") {
    setParJour((m) => {
      const suivant: ParJour = {};
      for (const [k, liste] of Object.entries(m)) {
        suivant[k] = liste.map((t) => (t.id === id ? { ...t, status } : t));
      }
      return suivant;
    });
  }

  const active =
    activeId != null ? taches.find((t) => t.id === activeId) : null;
  const etat: EtatDuJour = {
    aujourdhui: todayKey,
    choisi,
    parJour,
    onChoisir: choisir,
  };

  return (
    // Un `id` stable : sans lui, dnd-kit numérote ses attributs ARIA et le
    // serveur et le client ne tombent pas sur le même numéro (hydratation).
    <DndContext
      id="calendrier-du-jour"
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="flex flex-col pb-1.5">
        {/* Le mois, et le choix de la vue. */}
        <div className="mb-2 flex h-11 items-center justify-between">
          <div className="flex items-center">
            {vue === "mois" ? (
              <button
                type="button"
                aria-label="Mois précédent"
                onClick={() =>
                  choisir(jourAuDepart(moisVoisin(moisChoisi, -1), todayKey))
                }
                className="grid h-11 w-9 place-items-center text-encre"
              >
                <ChevronLeft className="size-5" strokeWidth={2.2} />
              </button>
            ) : null}
            <span
              className={cn(
                "text-[15px] font-extrabold text-encre",
                vue === "semaine" && "pl-1",
              )}
            >
              {nomDuMois(moisChoisi)}
            </span>
            {vue === "mois" ? (
              <button
                type="button"
                aria-label="Mois suivant"
                onClick={() =>
                  choisir(jourAuDepart(moisVoisin(moisChoisi, 1), todayKey))
                }
                className="grid h-11 w-9 place-items-center text-encre"
              >
                <ChevronRight className="size-5" strokeWidth={2.2} />
              </button>
            ) : null}
          </div>
          <div
            role="group"
            aria-label="Vue du calendrier"
            className="verre flex h-11 items-center gap-0.5 rounded-full p-[3px]"
          >
            {(["semaine", "mois"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={vue === v}
                onClick={() => {
                  setVue(v);
                  setReplie(false);
                }}
                className={cn(
                  "h-9 rounded-full px-3.5 text-[13px] font-bold",
                  vue === v ? "bg-relvo text-white" : "text-encre",
                )}
              >
                {v === "semaine" ? "Semaine" : "Mois"}
              </button>
            ))}
          </div>
        </div>

        {/* Ce repère passe sous le haut de l'écran : la bande est collée. */}
        <div ref={sentinelle} aria-hidden />
        <div
          ref={bande}
          className={cn(enSemaine && "sticky z-10")}
          style={
            enSemaine
              ? { top: "calc(env(safe-area-inset-top) + 8px)" }
              : undefined
          }
        >
          {/* Collée, la bande prend son verre, d'un bord à l'autre de l'écran
              et jusque sous l'heure du téléphone — sans rien déplacer. */}
          {colle && enSemaine ? (
            <div
              aria-hidden
              className="verre pointer-events-none absolute -inset-x-4 -bottom-2.5 border-x-0 border-t-0"
              style={{ top: "calc(-1 * (env(safe-area-inset-top) + 8px))" }}
            />
          ) : null}
          <div className="relative">
            {enSemaine ? (
              <Semaines
                etat={etat}
                onGlisser={(pas) => choisir(jourPlus(choisi, pas * 7))}
              />
            ) : (
              <>
                <div aria-hidden className="grid h-5 grid-cols-7">
                  {INITIALES.map((l, i) => (
                    <span
                      key={i}
                      className="text-center text-[11px] font-semibold text-secondaire"
                    >
                      {l}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {grilleDuMois(moisChoisi).map((c) => (
                    <JourDuMois
                      key={c.jour}
                      jour={c.jour}
                      numero={c.numero}
                      duMois={c.duMois}
                      etat={etat}
                    />
                  ))}
                </div>
              </>
            )}
            {vue === "mois" ? (
              <button
                type="button"
                aria-label={replie ? "Déplier le mois" : "Replier le mois"}
                aria-expanded={!replie}
                onClick={replie ? deplier : () => setReplie(true)}
                className="flex h-5 w-full items-center justify-center"
              >
                <span className="h-[5px] w-10 rounded-[3px] bg-contour-doux" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Le jour choisi : son nom, ce qu'il reste ; « Ajouter une tâche » en
            première ligne ; ses tâches. */}
        <div className="flex items-baseline justify-between px-1 pt-3.5 pb-1.5">
          <h2 className="text-[13px] leading-[18px] font-extrabold text-secondaire">
            {estAujourdhui ? "Aujourd'hui" : jourLong(choisi)}
          </h2>
          {restantes > 0 ? (
            <span className="text-[12px] leading-[18px] text-secondaire">
              {motDesRestantes(restantes)}
            </span>
          ) : null}
        </div>
        <LigneAjouter onClick={() => setAjout(true)} className="mb-1.5">
          Ajouter une tâche
        </LigneAjouter>
        {!charge ? (
          <div
            aria-hidden
            className="verre h-[68px] animate-pulse rounded-(--rayon-ligne)"
          />
        ) : taches.length === 0 ? (
          <ListeVide
            titre={
              estAujourdhui
                ? "Rien de prévu aujourd'hui."
                : "Rien de prévu ce jour-là."
            }
            detail={renvoiVersAFaire(aFaire)}
          />
        ) : (
          <ListeDeTaches>
            {taches.map((t) => (
              <TacheDuJour key={t.id} task={t} onStatusChange={setTaskStatus} />
            ))}
          </ListeDeTaches>
        )}
        {estAujourdhui ? null : (
          <button
            type="button"
            onClick={() => choisir(todayKey)}
            className="mt-1.5 h-11 self-start px-1 text-[14px] font-bold text-relvo-texte"
          >
            Revenir à aujourd’hui
          </button>
        )}
        {ajout ? (
          <NouvelleTache
            open
            onOpenChange={setAjout}
            initial={{ date: choisi }}
          />
        ) : null}
      </div>

      {/* La miniature qui suit le doigt (planche `V-Glisser`) : la case et
          l'intitulé, sur du blanc, soulevée et un peu penchée. */}
      <DragOverlay modifiers={[snapCenterToCursor]}>
        {active ? (
          <div className="flex h-[46px] w-max max-w-[280px] -rotate-2 items-center gap-2.5 rounded-full bg-white pr-[18px] pl-3 shadow-souleve">
            <span
              aria-hidden
              className="size-[22px] flex-none rounded-[6px] border-2 border-contour"
            />
            <span className="min-w-0 truncate text-[15px] leading-5 font-bold text-encre-feuille">
              {active.title}
            </span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
