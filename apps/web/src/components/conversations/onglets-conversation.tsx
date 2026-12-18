"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  ListeDeTaches,
  TaskItem,
  type TaskItemData,
} from "@/components/subject/task-item";
import { Switch } from "@/components/ui/switch";
import { ListeVide } from "@/components/shared/liste-vide";
import { CheckCircle, ListChecks } from "@/components/shared/picto";
import { compteDesTaches } from "@/lib/conversation-page";
import {
  annulerDeliaisonAction,
  delierConversationAction,
} from "@/server/actions/subject-conversations";
import { folderVisual } from "@/lib/folders";

// LES ONGLETS « TÂCHES » ET « SUJETS » D'UNE CONVERSATION (M32.8, M32.9).
//
//   · TÂCHES (M42.2, planche `P-Taches`) : ce que la conversation porte à
//     faire, sujet ou non — la ligne de tâche de toutes les pages. En tête,
//     combien, dont combien de faites, et un interrupteur pour les masquer.
//   · SUJETS : LE SEUL ENDROIT OÙ L'ON AFFECTE. Les sujets ouverts et validés
//     de la conversation, ce qui n'a pas de sujet, « Délier » — un toast
//     annule — et, EN TÊTE comme tout ajout, « Ajouter à un sujet », qui fait
//     choisir les messages dans le fil.

export type SujetDeConversationData = {
  id: string;
  title: string;
  status: "open" | "validated";
  folderSlug: string | null;
  folderColor: string | null;
  messages: number;
  taches: number;
};

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export function OngletTaches({ taches }: { taches: TaskItemData[] }) {
  const [masquer, setMasquer] = useState(false);
  const faites = taches.filter((t) => t.status === "done").length;
  const visibles = masquer ? taches.filter((t) => t.status !== "done") : taches;
  if (taches.length === 0) {
    return (
      <div className="px-4 pt-3.5">
        <ListeVide
          picto={ListChecks}
          titre="Aucune tâche."
          detail="Relvo en ajoute une dès qu'un message demande quelque chose."
        />
      </div>
    );
  }
  return (
    <div className="px-4 pt-3.5">
      {/* Ce que la liste porte, et de quoi cacher ce qui est fait. */}
      <div className="flex min-h-9 items-center justify-between gap-3 px-1 pb-2.5">
        <span className="text-[12px] text-secondaire">
          {compteDesTaches(taches.length, faites)}
        </span>
        {faites > 0 ? (
          <label className="flex items-center gap-2 text-[13px] font-bold text-encre">
            Masquer les faites
            <Switch checked={masquer} onCheckedChange={setMasquer} />
          </label>
        ) : null}
      </div>
      {visibles.length === 0 ? (
        <ListeVide picto={CheckCircle} titre="Tout est fait." />
      ) : (
        <ListeDeTaches>
          {visibles.map((t) => (
            <TaskItem key={t.id} task={t} flat dansSaConversation />
          ))}
        </ListeDeTaches>
      )}
    </div>
  );
}

export function OngletSujets({
  conversationId,
  sujets,
  sansSujet,
  ignoree,
  onAttacher,
}: {
  conversationId: string;
  sujets: SujetDeConversationData[];
  sansSujet: { messages: number; taches: number };
  /** Une conversation ignorée n'affecte rien : elle se réactive d'abord. */
  ignoree: boolean;
  /** Passe le fil en choix des messages à attacher. */
  onAttacher: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const from = encodeURIComponent(`/conversations/${conversationId}`);

  function delier(s: SujetDeConversationData) {
    startTransition(async () => {
      const res = await delierConversationAction({
        subjectId: s.id,
        conversationId,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      const d = res.data;
      router.refresh();
      toast.success(
        d.sujetCree
          ? `Déliée de « ${s.title} » — un sujet s'ouvre pour ce qui en sort`
          : `Déliée de « ${s.title} »`,
        {
          action: {
            label: "Annuler",
            onClick: () => {
              void annulerDeliaisonAction({
                subjectId: d.subjectId,
                conversationId: d.conversationId,
                messageIds: d.messageIds,
                taskIds: d.taskIds,
                sujetCreeId: d.sujetCree?.id ?? null,
                actualiteReprise: d.actualiteReprise,
                lien: d.lien,
              }).then((r) => {
                if (r.ok) router.refresh();
                else toast.error(r.message);
              });
            },
          },
        },
      );
    });
  }

  const rien = sansSujet.messages === 0 && sansSujet.taches === 0;
  return (
    <div className="space-y-2.5 px-4 pt-3">
      {/* L'ajout, en tête et dans le dessin de tous les ajouts : le « + » dans
          son disque, puis le mot. Il passe le fil en choix des messages. */}
      {ignoree ? null : (
        <button
          type="button"
          onClick={onAttacher}
          className="flex w-full items-center gap-2.5 rounded-(--rayon-carte) border border-(--filet) bg-white px-3.5 py-3 text-left text-[14px] font-medium text-relvo shadow-carte active:bg-relvo-pale"
        >
          <span className="grid size-6 flex-none place-items-center rounded-full bg-relvo-pale">
            <Plus className="size-[15px]" strokeWidth={2.4} />
          </span>
          Ajouter à un sujet
        </button>
      )}
      {sujets.map((s) => {
        const v = folderVisual({ slug: s.folderSlug, color: s.folderColor });
        return (
          <div
            key={s.id}
            className="flex items-stretch overflow-hidden rounded-(--rayon-carte) border border-(--filet) bg-white shadow-carte"
          >
            <span
              aria-hidden
              className="bande-carte"
              style={{ background: v.color }}
            />
            <Link
              href={`/sujets/${s.id}?from=${from}`}
              className="min-w-0 flex-1 px-3 py-2.5 active:bg-(--fond-enfonce)"
            >
              <div className="truncate text-[14.5px] leading-[18px] font-medium text-noir">
                {s.title}
              </div>
              <div className="mt-0.5 text-[12px] text-gris">
                {s.status === "validated" ? "Terminé" : "En cours"} ·{" "}
                {pluriel(s.messages, "message")} · {pluriel(s.taches, "tâche")}
              </div>
            </Link>
            {s.messages > 0 ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => delier(s)}
                className="flex-none self-center px-3.5 py-3 text-[13px] font-medium text-relvo disabled:opacity-50"
              >
                Délier
              </button>
            ) : null}
          </div>
        );
      })}

      {/* Ce qui n'a pas de sujet se compte, sans alerte : c'est ce qui peut s'attacher. */}
      {rien ? null : (
        <div className="rounded-(--rayon-carte) border border-dashed border-(--gris-clair) px-3.5 py-2.5">
          <div className="text-[14.5px] leading-[18px] font-medium text-noir">
            Sans sujet
          </div>
          <div className="mt-0.5 text-[12px] text-gris">
            {pluriel(sansSujet.messages, "message")} ·{" "}
            {pluriel(sansSujet.taches, "tâche")}
          </div>
        </div>
      )}

      {sujets.length === 0 && rien ? (
        <p className="px-2 py-6 text-center text-[14px] font-light text-gris">
          Aucun sujet ne porte cette conversation.
        </p>
      ) : null}
    </div>
  );
}
