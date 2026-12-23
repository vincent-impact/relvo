import Link from "next/link";
import type { EnrichedSubject } from "@relvo/db";
import { folderVisual } from "@/lib/folders";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import {
  type EtatDeSujet,
  MOT_ETAT_DE_SUJET,
  effaceDans,
  etatsDeLigne,
  ouvertDepuis,
  partFaite,
  termineLe,
} from "@/lib/sujet-ligne";
import { cn } from "@/lib/utils";

// SubjectRow — LA ligne d'un sujet, partout la même (M39.4, planche
// `S-Formes`). Une ligne en verre :
//   • sa TRANCHE gauche porte la couleur de son activité, et l'icône de son
//     dossier — rien quand il n'est rangé dans aucun dossier ;
//   • son intitulé, puis « le contact · la boîte » ;
//   • à droite, ses ÉTATS : Urgent, À terminer ?, En attente, Nouveau — deux
//     au plus (`lib/sujet-ligne.ts`) ;
//   • dessous, la barre de ses tâches avec leur compte, et depuis quand il est
//     ouvert.
// Terminé, il est barré et dit quand ; à la corbeille, il dit ce qu'il lui
// reste. Elle ne compte plus les messages, et ne porte aucun résumé : le
// contexte vit sur la fiche, la ligne sert à reconnaître.

export type SubjectRowData = {
  id: string;
  reference: string;
  title: string;
  /** Le résumé court — porté pour la fiche et l'échange, jamais écrit sur la ligne (R15). */
  summary?: string | null;
  /** Les clés de logo du PREMIER NIVEAU du dossier (M23.4) — la tranche. */
  folderSlug?: string | null;
  folderName?: string | null;
  /** Le chemin lisible (« Clients › Narbonne »). */
  folderPath?: string | null;
  folderColor?: string | null;
  folderIcon?: string | null;
  /** La chaîne du dossier, Général exclu : la ligne répond au filtre d'un père. */
  folderChainIds?: string[];
  /** Son activité — ce que la pastille d'activité de la page Sujets filtre (M39.2). */
  activityId?: string | null;
  /** Son premier contact, et la boîte par où il est arrivé (« rh@exemple.fr », « WhatsApp »). */
  contactName?: string | null;
  /** Tous ses contacts : ce par quoi la page Sujets cherche et filtre (M39.5). */
  contacts?: { id: string; name: string }[];
  boite?: string | null;
  /** En cours, terminé, ou à la corbeille. */
  status?: "open" | "validated" | "closed";
  /** Quand il a été ouvert, terminé ou jeté, et quand la corbeille l'effacera (ISO). */
  openedAt?: string;
  closedAt?: string | null;
  effaceLe?: string | null;
  urgent: boolean;
  /** Marqueur DÉRIVÉ « Nouveau » : jamais ouvert, et frais (domaine, `estNouveau`). */
  isNew: boolean;
  /** Marqueur DÉRIVÉ « a bougé » : nouveau, ou ses tâches ont changé en votre absence (`aBouge`). */
  moved: boolean;
  /** Tâches terminées / total → progression. */
  taskDone: number;
  taskTotal: number;
  /** Suggestions Relvo en attente — la ligne ne les montre pas. */
  suggestionCount: number;
  unreadCount: number;
  waitingForReply: boolean;
  /** Relvo suggère de terminer le sujet ; le geste reste au balayage (05 §5.5). */
  resolutionSuggested: boolean;
};

/** Une suite de sujets : une ligne en verre chacun, jamais une carte autour. */
export function ListeDeSujets({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>{children}</div>
  );
}

const TEINTE_ETAT: Record<EtatDeSujet, string> = {
  urgent: "bg-urgent text-white",
  "a-terminer": "bg-fait-fond text-fait-texte",
  attente: "bg-attente-fond text-attente-texte",
  nouveau: "bg-relvo-pale text-relvo-texte",
};

/** L'étiquette d'un état — la même sur la ligne d'un sujet et sur sa fiche. */
export function EtiquetteDEtat({
  etat,
  className,
}: {
  etat: EtatDeSujet;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex h-[22px] items-center rounded-full px-[9px] text-[11.5px] font-extrabold whitespace-nowrap",
        TEINTE_ETAT[etat],
        className,
      )}
    >
      {MOT_ETAT_DE_SUJET[etat]}
    </span>
  );
}

export function SubjectRow({
  data,
  tone = "default",
  linkable = true,
  precision,
}: {
  data: SubjectRowData;
  /** Ce que la ligne dit sous le nom, à la place du contact et de la boîte. */
  precision?: string;
  /** `done` : la ligne d'un sujet terminé ou à la corbeille. */
  tone?: "default" | "done";
  /** false : le parent gère le tap/swipe (liste balayable) — pas de lien étiré. */
  linkable?: boolean;
}) {
  const now = new Date();
  const visuel = folderVisual({
    slug: data.folderSlug,
    color: data.folderColor,
    icon: data.folderIcon,
  });
  const Icone = visuel.icon;
  const dansUnDossier = (data.folderChainIds?.length ?? 0) > 0;
  const corbeille = data.status === "closed";
  const range = tone === "done" || data.status === "validated" || corbeille;
  const etats = range ? [] : etatsDeLigne(data);
  const provenance =
    precision ?? [data.contactName, data.boite].filter(Boolean).join(" · ");
  // Ce qu'un sujet rangé dit à droite : quand il a été terminé, ou ce qu'il
  // lui reste à la corbeille — seulement si le nettoyage passe vraiment.
  const sort = !range
    ? null
    : corbeille
      ? NETTOYAGE_ACTIF
        ? effaceDans(data.effaceLe ?? null, now)
        : null
      : termineLe(data.closedAt ?? null, now);
  const depuis =
    !range && data.openedAt ? ouvertDepuis(data.openedAt, now) : null;
  // Tout est fait : la barre passe au vert — c'est là que Relvo propose de terminer.
  const tout = data.taskTotal > 0 && data.taskDone >= data.taskTotal;

  return (
    <article
      data-list-row
      className="verre relative overflow-hidden rounded-(--rayon-ligne) py-2.5 pr-3.5 pl-[52px] text-left"
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 grid w-[38px] place-items-center text-white",
          range && "opacity-45",
        )}
        style={{ background: visuel.color }}
      >
        {dansUnDossier ? <Icone className="size-[19px]" /> : null}
      </span>

      <div className="flex items-start gap-2.5">
        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              "text-[15px] leading-5 font-bold",
              range ? "text-secondaire" : "text-encre",
              range && !corbeille && "line-through",
            )}
          >
            {linkable ? (
              <Link
                href={`/sujets/${data.id}`}
                className="after:absolute after:inset-0 after:content-['']"
              >
                {data.title}
              </Link>
            ) : (
              data.title
            )}
          </h3>
          {provenance ? (
            <p className="truncate text-[12px] leading-[18px] text-secondaire">
              {provenance}
            </p>
          ) : null}
        </div>

        {etats.length > 0 ? (
          <div className="flex flex-none flex-col items-end gap-1">
            {etats.map((etat) => (
              <EtiquetteDEtat key={etat} etat={etat} />
            ))}
          </div>
        ) : null}
        {sort ? (
          <span className="flex-none text-[12px] leading-5 text-secondaire">
            {sort}
          </span>
        ) : null}
      </div>

      {range ? null : (
        <div className="mt-2 flex min-h-4 items-center justify-between gap-2">
          {data.taskTotal > 0 ? (
            <span
              role="img"
              aria-label={`${data.taskDone} tâche${data.taskDone > 1 ? "s" : ""} faite${data.taskDone > 1 ? "s" : ""} sur ${data.taskTotal}`}
              className="flex items-center gap-2"
            >
              <span className="block h-[5px] w-[110px] rounded-full bg-relvo/18">
                <span
                  className={cn(
                    "block h-[5px] rounded-full",
                    tout ? "bg-fait" : "bg-relvo",
                  )}
                  style={{
                    width: `${partFaite(data.taskDone, data.taskTotal)}%`,
                  }}
                />
              </span>
              <span className="chiffre text-[12px] leading-4 font-extrabold text-encre">
                {data.taskDone}/{data.taskTotal}
              </span>
            </span>
          ) : (
            <span />
          )}
          {depuis ? (
            <span className="flex-none text-[12px] leading-4 text-secondaire">
              {depuis}
            </span>
          ) : null}
        </div>
      )}
    </article>
  );
}

/** Mappe un sujet enrichi (couche domaine) vers les props de la SubjectRow. */
export function toSubjectRowData(e: EnrichedSubject): SubjectRowData {
  return {
    id: e.subject.id,
    reference: e.subject.reference,
    title: e.subject.title,
    summary: e.subject.summary,
    folderSlug: e.folderSlug,
    folderName: e.folderName,
    folderPath: e.folderPath,
    folderColor: e.folderColor,
    folderIcon: e.folderIcon,
    folderChainIds: e.folderChainIds,
    activityId: e.subject.activityId,
    contactName: e.contactNames[0] ?? null,
    contacts: e.contacts,
    boite: e.boite,
    status: e.subject.status,
    openedAt: e.subject.createdAt.toISOString(),
    closedAt: e.subject.closedAt?.toISOString() ?? null,
    effaceLe: e.effaceLe?.toISOString() ?? null,
    urgent: e.subject.priority === "urgent",
    isNew: e.isNew,
    moved: e.moved,
    taskDone: e.taskDone,
    taskTotal: e.taskTotal,
    suggestionCount: e.suggestionCount,
    unreadCount: e.unreadCount,
    waitingForReply: e.subject.waitingForReply,
    resolutionSuggested:
      e.subject.resolutionSuggestedAt != null && e.subject.status === "open",
  };
}
