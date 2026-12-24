"use client";

import { RelvoLogo } from "@/components/layout/relvo-logo";
import { LectureVivante } from "@/components/relvo-chat/lecture-vivante";
import {
  type PrendreUneProposition,
  PropositionsDeLecture,
} from "@/components/relvo-chat/propositions-de-lecture";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import type { CarteVivanteData } from "@/lib/carte-vivante";
import { MOTS_DE_LA_BOITE as MOTS } from "@/lib/parcours-boite";
import type { PropositionsDeLaLecture } from "@/lib/propositions-de-lecture";
import { cn } from "@/lib/utils";

// LE DERNIER ÉCRAN DE « RELIER UNE BOÎTE E-MAIL » (M46.5, planche `B-Email-7`)
// — on y REGARDE Relvo lire, jusqu'au bout : son disque respire tant qu'il
// réfléchit, sa carte compte ce qu'il trouve, les sujets qu'il ouvre se
// posent dessous ; et, la lecture finie, il dit ce qu'il a compris de
// l'activité et propose de l'ajuster (`relvo-chat/propositions-de-lecture.tsx`).
// C'est là qu'on le voit comprendre.

/**
 * RELVO RÉFLÉCHIT : son disque, et deux anneaux qui respirent — le geste de
 * l'écoute (`voile-ecoute.tsx`), plus lent. La lecture finie, ils se posent.
 */
export function RelvoQuiLit({ tourne }: { tourne: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "lecture-respire relative mx-auto grid size-[124px] flex-none place-items-center",
        !tourne && "lecture-repos",
      )}
    >
      <span className="absolute inset-0 rounded-full bg-relvo/10" />
      <span className="absolute inset-[17px] rounded-full bg-relvo/16" />
      <RelvoLogo size={62} title="" className="relative text-relvo" />
    </span>
  );
}

/**
 * Relvo lit la boîte : son disque, la carte vivante de sa lecture — celle de
 * son échange —, les sujets qu'il en ouvre, tels qu'ils sont partout, puis
 * les dossiers qu'il propose une fois qu'il a tout lu.
 */
export function LectureDeLaBoite({
  lecture,
  finie,
  sujets,
  propositions,
  onPrendre,
}: {
  lecture: CarteVivanteData;
  /** Plus rien ne la reprendra : on ne la regarde plus, on lit ce qu'elle a donné. */
  finie: boolean;
  sujets: readonly SubjectRowData[];
  /** Ce qu'elle propose pour l'activité ; rien tant qu'elle n'a pas fini. */
  propositions: PropositionsDeLaLecture;
  onPrendre: PrendreUneProposition;
}) {
  const tourne = lecture.status === "pending" || lecture.status === "running";
  return (
    <>
      {/* Il respire tant qu'il réfléchit ; la lecture finie, sa place revient
          à ce qu'elle a donné. */}
      {finie ? null : <RelvoQuiLit tourne={tourne} />}
      <LectureVivante
        data={{ ...lecture, channelName: null }}
        className="flex-none"
      />
      {/* Ce qu'il propose passe devant ce qu'il a ouvert : c'est ce qui se
          décide ici. */}
      <PropositionsDeLecture
        propositions={propositions}
        onPrendre={onPrendre}
      />
      {sujets.length > 0 ? (
        <section
          aria-label={MOTS.lecture.sujetsOuverts}
          className="flex flex-none flex-col"
        >
          <h2 className="px-1.5 pb-2 text-[13px] leading-[18px] font-extrabold text-secondaire">
            {finie ? MOTS.lecture.sujetsOuverts : MOTS.lecture.sujets}
          </h2>
          {/* À lire, pas à ouvrir : toucher un sujet sortirait du parcours
              sans le finir. */}
          <ListeDeSujets>
            {sujets.map((s) => (
              <SubjectRow key={s.id} data={s} linkable={false} />
            ))}
          </ListeDeSujets>
        </section>
      ) : null}
    </>
  );
}
