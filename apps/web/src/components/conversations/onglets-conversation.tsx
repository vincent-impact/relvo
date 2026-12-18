"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ListeDeTaches,
  TaskItem,
  type TaskItemData,
} from "@/components/subject/task-item";
import { Switch } from "@/components/ui/switch";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import {
  CheckCircle,
  Folder,
  ListChecks,
  MinusCircle,
} from "@/components/shared/picto";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import { SwipeRow } from "@/components/shared/swipe-row";
import { useDeliaison } from "@/hooks/use-deliaison";
import {
  compteDesTaches,
  messagesDansLeSujet,
  noteDesSujets,
} from "@/lib/conversation-page";

// LES ONGLETS « TÂCHES » ET « SUJETS » D'UNE CONVERSATION (M32.8, M32.9).
//
//   · TÂCHES (M42.2, planche `P-Taches`) : ce que la conversation porte à
//     faire, sujet ou non — la ligne de tâche de toutes les pages. En tête,
//     combien, dont combien de faites, et un interrupteur pour les masquer.
//   · SUJETS (M42.7, planches `P-Sujets`, `P-Delier`) : LE SEUL ENDROIT OÙ
//     L'ON RANGE. EN TÊTE comme tout ajout, « Ajouter à un sujet », qui fait
//     cocher les messages dans le fil ; puis les sujets que la conversation
//     nourrit — la ligne de sujet de toutes les pages, qui dit combien de ses
//     messages y sont. Un BALAYAGE délie, sur un ton neutre : rien n'est
//     effacé, et le bandeau annule (`hooks/use-deliaison`). Dessous, une
//     phrase dit ce qu'il reste à ranger.

export type SujetDeConversationData = {
  id: string;
  title: string;
  status: "open" | "validated";
  /** Ce que cette conversation a rangé dans le sujet. */
  messages: number;
  taches: number;
  /** Sa ligne, la même que partout où un sujet se liste. */
  ligne: SubjectRowData;
};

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
  /** Passe le fil en choix des messages à ranger. */
  onAttacher: () => void;
}) {
  const router = useRouter();
  const deliaison = useDeliaison();
  const from = encodeURIComponent(`/conversations/${conversationId}`);
  const note = noteDesSujets({
    sujets: sujets.length,
    sansSujet: sansSujet.messages,
  });
  return (
    <div className="px-4 pt-3.5">
      {/* On ajoute en première ligne : le geste fait cocher les messages. */}
      {ignoree ? null : (
        <LigneAjouter className="mb-1.5" onClick={onAttacher}>
          Ajouter à un sujet
        </LigneAjouter>
      )}
      {sujets.length === 0 ? (
        <ListeVide
          picto={Folder}
          titre="Aucun sujet."
          detail="Aucun sujet ne se nourrit de cette conversation."
        />
      ) : (
        <ListeDeSujets>
          {sujets.map((s) => {
            const href = `/sujets/${s.id}?from=${from}`;
            const precision = messagesDansLeSujet(s.messages);
            // Rien à délier d'un sujet qui ne tient aucun de ses messages.
            if (s.messages === 0) {
              return (
                <Link key={s.id} href={href} className="block">
                  <SubjectRow
                    data={s.ligne}
                    linkable={false}
                    precision={precision}
                  />
                </Link>
              );
            }
            return (
              <SwipeRow
                key={s.id}
                verre
                onTap={() => router.push(href)}
                left={{
                  onAct: () =>
                    deliaison.delier({
                      subjectId: s.id,
                      conversationId,
                      mot: "Conversation déliée du sujet",
                      nom: s.title,
                    }),
                  label: "Délier",
                  icon: MinusCircle,
                  tone: "neutre",
                }}
              >
                <SubjectRow
                  data={s.ligne}
                  linkable={false}
                  precision={precision}
                />
              </SwipeRow>
            );
          })}
        </ListeDeSujets>
      )}
      {note ? (
        <p className="px-1 pt-3.5 text-[13px] leading-[19px] text-secondaire">
          {note}
        </p>
      ) : null}
    </div>
  );
}
