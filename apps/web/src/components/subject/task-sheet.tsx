"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  ArrowBendUpLeft,
  CalendarBlank,
  ChatsCircle,
  Clock,
  Envelope,
  PencilSimple,
  Trash,
  WhatsappLogo,
} from "@/components/shared/picto";
import { RelvoBlock, RelvoSentence } from "@/components/shared/relvo-block";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { listSubjectOptionsAction } from "@/server/actions/subjects";
import { deleteTaskAction, updateTaskAction } from "@/server/actions/tasks";
import { folderVisual } from "@/lib/folders";
import { libelleDuCanal } from "@/lib/canal";
import { type TaskItemData } from "@/lib/task-item-data";
import { cn } from "@/lib/utils";
import { jourDecale, jourParis } from "@relvo/db/temps";

// LA FEUILLE D'UNE TÂCHE (M33.1) — elle s'ouvre sur l'essentiel, et se lit
// sans libellé. EN TÊTE, le ciel : le sujet en pastille, le crayon, la croix,
// puis la case et le titre en grand. DESSOUS, deux TUILES : la date et l'heure.
// Vides, elles ne portent qu'un pictogramme et un « + » ; posées, elles disent
// la valeur en gros. Trois choses se modifient — le titre, la date, l'heure —
// et chaque changement s'enregistre aussitôt : il n'y a pas de bouton
// d'enregistrement. Le reste se LIT : ce que Relvo en dit, dans son bloc, et la
// conversation d'où elle vient, en une ligne qui ouvre le message. Une tâche
// née d'un message suit son message : elle ne change pas de sujet ici (c'est
// l'onglet Sujets de la conversation qui affecte). Une tâche posée à la main,
// elle, garde le choix de son sujet — sa pastille ouvre le choix.

type SubjectOption = {
  id: string;
  reference: string;
  title: string;
  folderSlug: string | null;
  folderColor: string | null;
};

/** « Aujourd'hui », « Demain », sinon le jour de la semaine : « jeudi ». */
function motDuJour(date: string): string {
  const today = jourParis(new Date());
  if (date === today) return "Aujourd'hui";
  if (date === jourParis(jourDecale(new Date(), 1))) return "Demain";
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    weekday: "long",
    timeZone: "UTC",
  });
}

/** « 10 déc. ». */
function jourEtMois(date: string): string {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Le moment de la journée d'une heure « HH:MM ». */
function momentDe(time: string): string {
  const h = Number(time.slice(0, 2));
  return h < 12 ? "Matin" : h < 18 ? "Après-midi" : "Soir";
}

/** Un disque posé sur le ciel : le crayon, la croix. */
const DISQUE_CIEL =
  "pressable relative grid size-9 flex-none place-items-center rounded-full bg-white/16 text-white before:absolute before:-inset-1 before:content-['']";
/** La pastille du sujet, sur le ciel. */
const PASTILLE_CIEL =
  "flex h-9 min-w-0 items-center gap-2 rounded-(--rayon-pilule) bg-white/16 pr-2.5 pl-3 text-[13.5px] font-medium text-white";
/** Une tuile, vide : un pictogramme et un « + », rien à lire. */
const TUILE_VIDE =
  "relative flex h-[76px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-(--rayon-carte) border-[1.5px] border-dashed border-relvo/40 bg-relvo-pale text-relvo";
/** Une tuile, posée : le mot du haut, la valeur en gros. */
const TUILE_POSEE =
  "relative flex h-[76px] min-w-0 flex-1 flex-col justify-center gap-1 rounded-(--rayon-carte) border border-(--filet) bg-white px-3.5 text-left shadow-carte";
const MOT_DE_TUILE =
  "flex items-center gap-1.5 text-[11.5px] leading-none font-semibold tracking-[0.06em] uppercase";
const VALEUR_DE_TUILE =
  "truncate font-heading text-[26px] leading-[26px] font-semibold text-noir";
const CHAMP_DE_TUILE = "absolute inset-0 size-full cursor-pointer opacity-0";

export function TaskSheet({
  open,
  onOpenChange,
  task,
  done,
  onToggle,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  task: TaskItemData;
  /** L'état coché, tenu par la ligne (optimiste). */
  done: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState(task.title);
  const [saved, setSaved] = useState(task.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [date, setDate] = useState(task.startDate ?? "");
  const [time, setTime] = useState(task.startTime ?? "");
  const [subject, setSubject] = useState<{
    id: string;
    title: string;
    folderSlug: string | null;
    folderColor: string | null;
  } | null>(
    task.subjectId && task.subjectTitle
      ? {
          id: task.subjectId,
          title: task.subjectTitle,
          folderSlug: task.folderSlug ?? null,
          folderColor: task.folderColor ?? null,
        }
      : null,
  );
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SubjectOption[] | null>(null);

  /** Enregistre un changement, aussitôt ; en cas d'échec, remet ce qui était. */
  function enregistrer(
    patch: Parameters<typeof updateTaskAction>[1],
    annuler: () => void,
  ) {
    startTransition(async () => {
      const res = await updateTaskAction(task.id, patch);
      if (res.ok) router.refresh();
      else {
        toast.error(res.message);
        annuler();
      }
    });
  }

  function validerLeTitre() {
    const propre = title.trim();
    setEditingTitle(false);
    if (!propre) {
      setTitle(saved);
      return;
    }
    if (propre === saved) return;
    const avant = saved;
    setSaved(propre);
    setTitle(propre);
    enregistrer({ title: propre }, () => {
      setSaved(avant);
      setTitle(avant);
    });
  }

  function poserLaDate(nouvelle: string, heure: string) {
    const avant = { date, time };
    const h = nouvelle ? heure : "";
    setDate(nouvelle);
    setTime(h);
    enregistrer(
      {
        startDate: nouvelle ? new Date(`${nouvelle}T00:00:00.000Z`) : null,
        startTime: nouvelle && h ? new Date(`${nouvelle}T${h}:00.000Z`) : null,
      },
      () => {
        setDate(avant.date);
        setTime(avant.time);
      },
    );
  }

  function choisirLeSujet(o: SubjectOption | null) {
    const avant = subject;
    setSubject(
      o
        ? {
            id: o.id,
            title: o.title,
            folderSlug: o.folderSlug,
            folderColor: o.folderColor,
          }
        : null,
    );
    setPicking(false);
    enregistrer({ subjectId: o?.id ?? null }, () => setSubject(avant));
  }

  function ouvrirLeChoix() {
    setPicking((p) => !p);
    setQuery("");
    if (options === null) {
      void listSubjectOptionsAction().then((res) => {
        if (res.ok) setOptions(res.data);
      });
    }
  }

  function supprimer() {
    startTransition(async () => {
      const res = await deleteTaskAction(task.id);
      if (res.ok) {
        toast.success("Tâche supprimée");
        onOpenChange(false);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  const from = encodeURIComponent(pathname);
  const decisions = task.decisions ?? [];
  const aDecider = !done && decisions.some((d) => d.reponse === null);
  const replyHref =
    task.replyConversationId && !done
      ? `/conversations/${task.replyConversationId}?repondre=${task.id}&from=${from}`
      : null;
  const messageHref = task.sourceConversationId
    ? `/conversations/${task.sourceConversationId}?${new URLSearchParams({
        ...(task.sourceMessageId ? { message: task.sourceMessageId } : {}),
        from: pathname,
      }).toString()}`
    : null;
  const canal = libelleDuCanal(task.conversationCanal);
  const conversationHref = task.conversationId
    ? `/conversations/${task.conversationId}?from=${from}`
    : null;
  const filtered = (options ?? []).filter((o) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      o.title.toLowerCase().includes(q) ||
      o.reference.toLowerCase().includes(q)
    );
  });
  const enRetard = !!date && !done && date < jourParis(new Date());
  const relvo = task.sourceActor === "ai" ? task.relvo : null;
  const pastille = subject
    ? folderVisual({ slug: subject.folderSlug, color: subject.folderColor })
        .color
    : null;
  // La ligne de la conversation : elle ouvre le message quand il y en a un,
  // sinon la conversation.
  const origineHref = messageHref ?? conversationHref;
  const PictoDuCanal =
    task.conversationCanal === "whatsapp"
      ? WhatsappLogo
      : task.conversationCanal === "email"
        ? Envelope
        : ChatsCircle;
  const origineTitre = task.conversationTitle ?? "Voir le message";
  const origineDetail = task.conversationTitle
    ? [canal, messageHref ? "voir le message" : null]
        .filter(Boolean)
        .join(" · ")
    : null;
  const origine = (
    <>
      <span
        aria-hidden
        className="grid size-10 flex-none place-items-center rounded-full bg-relvo-pale text-relvo"
      >
        <PictoDuCanal className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate text-[15px] font-semibold text-noir">
          {origineTitre}
        </span>
        {origineDetail ? (
          <span className="truncate text-[13px] text-gris">
            {origineDetail}
          </span>
        ) : null}
      </span>
    </>
  );
  const LIGNE_ORIGINE =
    "flex items-center gap-3 rounded-(--rayon-carte) border border-(--filet) px-3 py-2.5";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Une seule colonne, bornée à la largeur de la feuille : un titre de
          sujet long se tronque, une phrase de Relvo revient à la ligne — rien
          ne pousse la feuille hors de l'écran. Trop haute, elle défile. */}
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0"
      >
        {/* EN TÊTE, le ciel : le sujet, le crayon, la croix ; puis la case et
            le titre. Les trois étoiles du signe n'y sont pas : dans un en-tête
            si serré, elles tomberaient entre deux mots du titre. */}
        <div className="ciel flex flex-col gap-3.5 px-3.5 pt-3.5 pb-5 after:hidden">
          <div className="flex items-center gap-2">
            {task.manuelle ? (
              <button
                type="button"
                onClick={ouvrirLeChoix}
                aria-expanded={picking}
                className={PASTILLE_CIEL}
              >
                {subject ? (
                  <span
                    aria-hidden
                    className="size-[9px] flex-none rounded-full ring-[1.5px] ring-white"
                    style={{ background: pastille ?? undefined }}
                  />
                ) : (
                  <Plus className="size-4 flex-none" strokeWidth={2.4} />
                )}
                <span className="truncate">
                  {subject ? subject.title : "Ajouter à un sujet"}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 flex-none transition-transform",
                    picking && "rotate-180",
                  )}
                  strokeWidth={2.2}
                />
              </button>
            ) : subject ? (
              <Link
                href={`/sujets/${subject.id}?from=${from}`}
                className={PASTILLE_CIEL}
              >
                <span
                  aria-hidden
                  className="size-[9px] flex-none rounded-full ring-[1.5px] ring-white"
                  style={{ background: pastille ?? undefined }}
                />
                <span className="truncate">{subject.title}</span>
                <ChevronRight className="size-4 flex-none" strokeWidth={2.2} />
              </Link>
            ) : null}
            <span className="flex-1" />
            {editingTitle ? null : (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                aria-label="Modifier l'intitulé"
                className={DISQUE_CIEL}
              >
                <PencilSimple className="size-[18px]" />
              </button>
            )}
            <DialogClose aria-label="Fermer" className={DISQUE_CIEL}>
              <X className="size-[18px]" strokeWidth={2.2} />
            </DialogClose>
          </div>

          <div className="flex items-start gap-3">
            <button
              type="button"
              aria-label={done ? "Remettre à faire" : "Marquer comme faite"}
              onClick={onToggle}
              className={cn(
                "relative grid size-[30px] flex-none place-items-center rounded-full border-[2.5px] border-white transition-colors before:absolute before:-inset-[7px] before:content-['']",
                done ? "bg-white text-relvo" : "text-transparent",
              )}
            >
              <Check className="size-4" strokeWidth={3.2} />
            </button>
            {editingTitle ? (
              <>
                <DialogTitle className="sr-only">{saved}</DialogTitle>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={validerLeTitre}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  autoFocus
                  aria-label="Intitulé de la tâche"
                  className="min-w-0 flex-1 border-b-2 border-white bg-transparent pb-0.5 font-heading text-[25px] leading-[30px] font-semibold text-white outline-none"
                />
              </>
            ) : (
              <DialogTitle
                className={cn(
                  "min-w-0 flex-1 text-left font-heading text-[25px] leading-[30px] font-semibold wrap-anywhere text-white",
                  done && "text-white/70 line-through",
                )}
              >
                {title}
              </DialogTitle>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3.5 p-4">
          {/* Le choix du sujet d'une tâche posée à la main : sous l'en-tête,
              là où sa pastille l'a ouvert. */}
          {picking ? (
            <div className="overflow-hidden rounded-(--rayon-carte) border border-(--filet) bg-white shadow-carte">
              <div className="flex items-center gap-2 border-b border-(--filet) px-3 py-2.5">
                <Search
                  className="size-4 flex-none text-gris"
                  strokeWidth={2}
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un sujet…"
                  className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none"
                />
              </div>
              <div className="max-h-[200px] overflow-y-auto">
                {subject ? (
                  <>
                    <Link
                      href={`/sujets/${subject.id}?from=${from}`}
                      className="flex w-full items-center gap-1 border-b border-(--filet) px-3.5 py-2.5 text-[13.5px] font-medium text-relvo"
                    >
                      Ouvrir le sujet
                      <ChevronRight className="size-4" strokeWidth={2.2} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => choisirLeSujet(null)}
                      className="flex w-full items-center border-b border-(--filet) px-3.5 py-2.5 text-left text-[13.5px] text-gris"
                    >
                      Aucun sujet
                    </button>
                  </>
                ) : null}
                {options === null ? (
                  <p className="px-3.5 py-3 text-[13px] text-gris">
                    Chargement…
                  </p>
                ) : filtered.length === 0 ? (
                  <p className="px-3.5 py-3 text-[13px] text-gris">
                    Aucun sujet trouvé.
                  </p>
                ) : (
                  filtered.slice(0, 50).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => choisirLeSujet(o)}
                      className="flex w-full items-center gap-2 border-b border-(--filet) px-3.5 py-2.5 text-left text-[13.5px] last:border-b-0"
                    >
                      <span
                        aria-hidden
                        className="size-2 flex-none rounded-full"
                        style={{
                          background: folderVisual({
                            slug: o.folderSlug,
                            color: o.folderColor,
                          }).color,
                        }}
                      />
                      <span className="truncate font-medium">{o.title}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : null}

          {/* La date et l'heure : deux tuiles, qui s'enregistrent en
              changeant. Sans date, l'heure attend. */}
          <div className="flex items-center gap-2.5">
            <label className={date ? TUILE_POSEE : TUILE_VIDE}>
              {date ? (
                <>
                  <span
                    className={cn(
                      MOT_DE_TUILE,
                      enRetard ? "text-urgent" : "text-relvo",
                    )}
                  >
                    <CalendarBlank className="size-[15px] flex-none" />
                    <span className="truncate">
                      {enRetard ? "En retard" : motDuJour(date)}
                    </span>
                  </span>
                  <span className={VALEUR_DE_TUILE}>{jourEtMois(date)}</span>
                </>
              ) : (
                <>
                  <CalendarBlank className="size-[30px]" />
                  <Plus className="size-[18px]" strokeWidth={2.4} />
                </>
              )}
              <input
                type="date"
                value={date}
                aria-label={date ? "Date de la tâche" : "Ajouter une date"}
                onClick={(e) => e.currentTarget.showPicker?.()}
                onChange={(e) => poserLaDate(e.target.value, time)}
                className={CHAMP_DE_TUILE}
              />
            </label>
            {date ? (
              <label className={time ? TUILE_POSEE : TUILE_VIDE}>
                {time ? (
                  <>
                    <span className={cn(MOT_DE_TUILE, "text-relvo")}>
                      <Clock className="size-[15px] flex-none" />
                      <span className="truncate">{momentDe(time)}</span>
                    </span>
                    <span className={VALEUR_DE_TUILE}>{time}</span>
                  </>
                ) : (
                  <>
                    <Clock className="size-[30px]" />
                    <Plus className="size-[18px]" strokeWidth={2.4} />
                  </>
                )}
                <input
                  type="time"
                  value={time}
                  aria-label={time ? "Heure de la tâche" : "Ajouter une heure"}
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  onChange={(e) => poserLaDate(date, e.target.value)}
                  className={CHAMP_DE_TUILE}
                />
              </label>
            ) : (
              <span aria-hidden className={cn(TUILE_VIDE, "opacity-45")}>
                <Clock className="size-[30px]" />
                <Plus className="size-[18px]" strokeWidth={2.4} />
              </span>
            )}
            {date ? (
              <button
                type="button"
                onClick={() => poserLaDate("", "")}
                aria-label="Retirer la date"
                className="relative grid size-10 flex-none place-items-center rounded-full bg-(--fond-puce) text-gris before:absolute before:-inset-0.5 before:content-['']"
              >
                <X className="size-[17px]" strokeWidth={2.2} />
              </button>
            ) : null}
          </div>

          {/* Ce que Relvo en dit, dans son bloc. */}
          {relvo ? (
            <RelvoBlock className="shadow-none">
              {relvo.raison ? (
                <RelvoSentence className="wrap-anywhere">
                  {relvo.raison}
                </RelvoSentence>
              ) : null}
              {relvo.provenance ? (
                <p className="mt-1 text-[12.5px] leading-[17px] wrap-anywhere text-gris">
                  {relvo.provenance}
                </p>
              ) : null}
            </RelvoBlock>
          ) : null}

          {/* D'où elle vient : la conversation, en une ligne qui ouvre le
              message. */}
          {origineHref ? (
            <Link href={origineHref} className={cn(LIGNE_ORIGINE, "pressable")}>
              {origine}
              <ChevronRight
                className="size-[18px] flex-none text-(--gris-clair)"
                strokeWidth={2.2}
              />
            </Link>
          ) : task.conversationTitle ? (
            <div className={LIGNE_ORIGINE}>{origine}</div>
          ) : null}

          {replyHref ? (
            <Link
              href={replyHref}
              className="pressable flex h-11 items-center justify-center gap-2 rounded-(--rayon-pilule) bg-relvo text-[14.5px] font-medium text-white"
            >
              <ArrowBendUpLeft className="size-4" />
              {aDecider ? "Décider et répondre" : "Répondre"}
            </Link>
          ) : null}

          <button
            type="button"
            onClick={supprimer}
            disabled={pending}
            className="flex h-11 items-center gap-1.5 self-center px-3.5 text-[14px] font-medium text-urgent disabled:opacity-60"
          >
            <Trash className="size-[17px]" />
            Supprimer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
