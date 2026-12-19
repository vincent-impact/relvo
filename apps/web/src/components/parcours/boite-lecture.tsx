"use client";

import { LectureVivante } from "@/components/relvo-chat/lecture-vivante";
import type { CarteVivanteData } from "@/components/shared/carte-vivante";
import {
  ListeDeTaches,
  TaskItem,
  type TaskItemData,
} from "@/components/subject/task-item";
import { MOTS_DE_LA_BOITE as MOTS } from "@/lib/parcours-boite";

// LE DERNIER ÉCRAN DE « RELIER UNE BOÎTE E-MAIL » (M46.5, planche `B-Email-7`).

/**
 * Relvo lit la boîte : la carte vivante de sa lecture — celle de son échange
 * —, puis les premières tâches qu'il en tire, telles qu'elles sont partout.
 */
export function LectureDeLaBoite({
  lecture,
  taches,
}: {
  lecture: CarteVivanteData;
  taches: readonly TaskItemData[];
}) {
  return (
    <>
      <LectureVivante data={{ ...lecture, channelName: null }} />
      {taches.length > 0 ? (
        <section aria-label={MOTS.lecture.taches} className="flex flex-col">
          <h2 className="px-1.5 pb-2 text-[13px] leading-[18px] font-extrabold text-secondaire">
            {MOTS.lecture.taches}
          </h2>
          <ListeDeTaches>
            {taches.map((t) => (
              <TaskItem key={t.id} task={t} flat />
            ))}
          </ListeDeTaches>
        </section>
      ) : null}
    </>
  );
}
