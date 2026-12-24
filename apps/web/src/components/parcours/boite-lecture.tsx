"use client";

import { useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { IconeDeDossier } from "@/components/activites/saisie-de-dossier";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { LectureVivante } from "@/components/relvo-chat/lecture-vivante";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import { couleurActivite } from "@/lib/activites";
import type { CarteVivanteData } from "@/lib/carte-vivante";
import {
  MOTS_DE_LA_BOITE as MOTS,
  porteeDuDossier,
} from "@/lib/parcours-boite";
import { cn } from "@/lib/utils";

// LE DERNIER ÉCRAN DE « RELIER UNE BOÎTE E-MAIL » (M46.5, planche `B-Email-7`)
// — on y REGARDE Relvo lire, jusqu'au bout : son disque respire tant qu'il
// réfléchit, sa carte compte ce qu'il trouve, les sujets qu'il ouvre se
// posent dessous ; et, la lecture finie, il propose les dossiers qui manquent
// à l'activité. C'est là qu'on le voit comprendre.

/** Un dossier que la lecture suggère (`dossiersSuggeres`, dans le domaine). */
export type DossierPropose = {
  name: string;
  slug: string;
  count: number;
  activityId: string;
  activite: string;
  couleur: string;
  icone: string | null;
};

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

/** Prendre un dossier proposé : le geste vient du parcours, qui tient l'action. */
export type PrendreUnDossier = (
  d: DossierPropose,
) => Promise<{ ok: true } | { ok: false; message: string }>;

/** Les dossiers proposés : chacun se crée d'un toucher, et dit qu'il l'est. */
function DossiersProposes({
  dossiers,
  plusieursActivites,
  onPrendre,
}: {
  dossiers: readonly DossierPropose[];
  plusieursActivites: boolean;
  onPrendre: PrendreUnDossier;
}) {
  // Un dossier créé n'est plus une proposition : la page qui se relit ne le
  // rend plus. Il reste à l'écran, coché — on voit ce qu'on vient de faire.
  const [crees, setCrees] = useState<readonly DossierPropose[]>([]);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [, partir] = useTransition();
  const cle = (d: DossierPropose) => `${d.activityId}/${d.slug}`;
  const faits = new Set(crees.map(cle));
  const tous = [...crees, ...dossiers.filter((d) => !faits.has(cle(d)))];

  function creer(d: DossierPropose) {
    setEnCours(cle(d));
    partir(async () => {
      const r = await onPrendre(d);
      setEnCours(null);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      setCrees((avant) => [...avant, d]);
    });
  }

  if (tous.length === 0) return null;
  return (
    <section
      aria-label={MOTS.lecture.dossiers.titre}
      className="flex flex-none flex-col"
    >
      <h2 className="px-1.5 text-[13px] leading-[18px] font-extrabold text-secondaire">
        {MOTS.lecture.dossiers.titre}
      </h2>
      <p className="px-1.5 pb-2 text-[13px] leading-[19px] text-secondaire">
        {MOTS.lecture.dossiers.texte}
      </p>
      <ul className="flex flex-col gap-1.5">
        {tous.map((d) => {
          const cree = faits.has(cle(d));
          return (
            <li
              key={cle(d)}
              className="verre flex min-h-[58px] items-center gap-3 rounded-(--rayon-bloc) py-2 pr-2 pl-2.5"
            >
              <span
                aria-hidden
                className="grid size-9 flex-none place-items-center rounded-[10px] text-white"
                style={{
                  background: couleurActivite(d.couleur) ?? "var(--contour)",
                }}
              >
                <IconeDeDossier cle={d.icone} className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] leading-5 font-bold">
                  {d.name}
                </span>
                <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
                  {porteeDuDossier(d, plusieursActivites)}
                </span>
              </span>
              {cree ? (
                <span className="flex h-9 flex-none items-center gap-1 px-2.5 text-[13px] font-extrabold text-fait-texte">
                  <Check aria-hidden className="size-4" strokeWidth={3} />
                  {MOTS.lecture.dossiers.cree}
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={`${MOTS.lecture.dossiers.creer} le dossier ${d.name}`}
                  disabled={enCours !== null}
                  onClick={() => creer(d)}
                  className="flex h-9 flex-none items-center gap-1 rounded-full bg-relvo-pale px-3 text-[13px] font-extrabold text-relvo-texte transition-transform duration-(--dur-presse) enabled:active:translate-y-px disabled:opacity-50"
                >
                  <Plus aria-hidden className="size-4" strokeWidth={2.8} />
                  {MOTS.lecture.dossiers.creer}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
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
  dossiers,
  plusieursActivites,
  onPrendre,
}: {
  lecture: CarteVivanteData;
  /** Plus rien ne la reprendra : on ne la regarde plus, on lit ce qu'elle a donné. */
  finie: boolean;
  sujets: readonly SubjectRowData[];
  /** Ce que la lecture suggère ; vide tant qu'elle n'a pas fini. */
  dossiers: readonly DossierPropose[];
  plusieursActivites: boolean;
  onPrendre: PrendreUnDossier;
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
      <DossiersProposes
        dossiers={dossiers}
        plusieursActivites={plusieursActivites}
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
