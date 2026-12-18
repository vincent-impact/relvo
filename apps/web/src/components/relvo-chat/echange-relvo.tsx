"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { EchangeRelvo as EchangeRelvoData, OpenQuestion } from "@relvo/db";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { CeQuiEnEstSorti } from "@/components/relvo-chat/ce-qui-en-est-sorti";
import { EchangeEntete } from "@/components/relvo-chat/echange-entete";
import { LectureDeRelvo } from "@/components/relvo-chat/lecture-vivante";
import {
  QuestionsRelvoVue,
  useQuestionsRelvo,
} from "@/components/relvo-chat/questions-relvo";
import { SaisieRelvo } from "@/components/relvo-chat/saisie-relvo";
import {
  BulleDuDirigeant,
  Phrase,
  TourDeRelvo,
} from "@/components/relvo-chat/tour";
import type { CarteVivanteData } from "@/components/shared/carte-vivante";
import { PollRefresh } from "@/components/shared/poll-refresh";
import type { SubjectRowData } from "@/components/shared/subject-row";
import { etatDeLEchange, motDuRetour } from "@/lib/echange-relvo";
import { urlEchangeDicte } from "@/lib/echanges-regles";
import type { QuestionPassee } from "@/server/echanges-relvo";

// UN ÉCHANGE DE RELVO (M43.2, planches `R-Echange`, `R-Echange-Fin`,
// `R-Lecture`, 05 §11.12) : une chose que Relvo a à dire, à part de la
// discussion du dirigeant — la prise en main, la lecture d'une boîte, une
// question née d'un sujet, les dossiers que propose le courrier, une boîte à
// relier. NOMMÉ dans son en-tête, avec où on en est dessous. Le fil montre ce
// qui a déjà été répondu — la question de Relvo, la réponse en bulle —, puis
// la question en cours en formulaire. Quand la dernière est répondue, il dit
// ce qu'il en a fait, que c'était la dernière, et rend la page d'où l'on vient.
//
// La saisie reste là, toujours : tant qu'une question attend une réponse qui
// s'écrit, ce qu'on y écrit EST la réponse ; sinon c'est à Relvo qu'on parle,
// et un échange à soi s'ouvre sur ces mots.
//
// TERMINÉ, il rejoint l'historique, et se RELIT ici (M43.4, planche
// `R-Relu-Lecture`) : ce qui en est sorti d'abord, puis ce que Relvo en dit et
// ce qui s'y est répondu.

/** La pilule qui mène ailleurs depuis le fil : en verre, comme ce qui se liste. */
const PILULE_DE_VERRE =
  "verre inline-flex min-h-11 max-w-full items-center gap-1.5 self-start rounded-full px-3.5 text-[14px] leading-5 font-bold text-encre transition-transform duration-(--dur-presse) active:translate-y-px";

export function EchangeRelvo({
  echange,
  backHref,
  ouvertes,
  passees,
  lecture,
  sujets,
  sujet,
  relu = null,
}: {
  /** L'échange, ou null quand plus rien ne l'attend ici. */
  echange: EchangeRelvoData | null;
  backHref: string;
  /** Les questions ouvertes de cet échange, dans l'ordre où l'on y répond. */
  ouvertes: OpenQuestion[];
  /** Les questions déjà répondues ou écartées, les plus anciennes d'abord. */
  passees: QuestionPassee[];
  /** La lecture du courrier que cet échange suit, ou null. */
  lecture: CarteVivanteData | null;
  /** Les sujets nés de cette lecture. */
  sujets: SubjectRowData[];
  /** Le sujet dont l'échange parle, pour y mener. */
  sujet: { id: string; title: string } | null;
  /** L'échange est terminé et relu depuis l'historique. */
  relu?: {
    titre: string;
    /** Quand, et ce qui en est sorti : « Hier · terminée ». */
    etat: string;
    resultats: { texte: string; href: string | null }[];
    /** Ce que Relvo en dit, en tête du fil. */
    intro: string[];
  } | null;
}) {
  const router = useRouter();
  const champ = useRef<HTMLTextAreaElement>(null);
  const q = useQuestionsRelvo(ouvertes, {
    onEcrire: () => champ.current?.focus(),
  });
  // Le nom reste quand l'échange se termine sous les yeux : la dernière
  // réponse donnée, le serveur ne le liste plus.
  const [titre] = useState(echange?.titre ?? relu?.titre ?? "Relvo");
  const lectureEnCours =
    lecture?.status === "pending" || lecture?.status === "running";
  const rien = !echange && !relu && !q.reponduEn;
  const rang = q.question
    ? ouvertes.findIndex((o) => o.id === q.question?.id)
    : -1;
  const etat =
    relu?.etat ??
    etatDeLEchange(
      echange
        ? {
            nature: echange.nature,
            sousTitre: echange.sousTitre,
            enCours: echange.enCours,
            ouvertes: ouvertes.length,
            passees: passees.length,
            rang: rang === -1 ? null : rang,
          }
        : null,
    );
  // Plus rien à faire ici : la page d'où l'on vient est à un appui.
  const termine = !q.question && !lectureEnCours && !relu;

  return (
    <MobileFrame>
      <EchangeEntete retour={backHref} titre={titre} etat={etat} />
      <main className="entre-ecran min-h-0 flex-1 overflow-y-auto px-4 pt-3.5 pb-6">
        <div className="flex flex-col gap-4">
          {relu ? <CeQuiEnEstSorti resultats={relu.resultats} /> : null}
          {relu && relu.intro.length > 0 ? (
            <TourDeRelvo>
              {relu.intro.map((p) => (
                <Phrase key={p}>{p}</Phrase>
              ))}
            </TourDeRelvo>
          ) : null}
          {sujet ? (
            <Link href={`/sujets/${sujet.id}`} className={PILULE_DE_VERRE}>
              <span className="truncate">Voir le sujet</span>
              <ChevronRight
                className="size-4 flex-none text-relvo-texte"
                strokeWidth={2.4}
                aria-hidden
              />
            </Link>
          ) : null}

          {lecture ? (
            <>
              <LectureDeRelvo lecture={lecture} sujets={sujets} />
              {lectureEnCours ? <PollRefresh intervalMs={20_000} /> : null}
            </>
          ) : null}

          {passees.map((p) => (
            <div key={p.id} className="flex flex-col gap-4">
              <TourDeRelvo>
                <Phrase>{p.text}</Phrase>
              </TourDeRelvo>
              {p.ecartee ? (
                <p className="self-end text-[13px] leading-[18px] text-secondaire">
                  Vous n’avez plus voulu de cette question.
                </p>
              ) : p.answer ? (
                <BulleDuDirigeant>{p.answer}</BulleDuDirigeant>
              ) : null}
            </div>
          ))}

          <QuestionsRelvoVue
            q={q}
            derniere={!lectureEnCours && (echange?.ouvertes.length ?? 0) === 0}
          />

          {rien ? (
            <TourDeRelvo>
              <Phrase>
                Rien ne vous attend ici : c’est réglé, ou ce n’était pas pour
                vous.
              </Phrase>
            </TourDeRelvo>
          ) : null}
          {termine ? (
            <Link href={backHref} className={PILULE_DE_VERRE}>
              <ChevronLeft
                className="-ml-1 size-[18px] flex-none"
                strokeWidth={2.4}
                aria-hidden
              />
              {motDuRetour(backHref)}
            </Link>
          ) : null}
        </div>
      </main>

      <SaisieRelvo
        champ={champ}
        onSend={(texte) => {
          if (q.question && q.accepteTexteLibre) return q.repondreLibre(texte);
          // Aucune question n'attend ces mots : c'est à Relvo qu'on parle.
          const url = urlEchangeDicte(texte, backHref);
          if (!url) return false;
          router.push(url);
          return true;
        }}
      />
    </MobileFrame>
  );
}
