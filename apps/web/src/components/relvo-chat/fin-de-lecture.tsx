"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { Chevron } from "@/components/parametres/icones";
import { CorpsDeLigne, LIGNE_DE_REGLAGES } from "@/components/parametres/ligne";
import { PropositionsDeLecture } from "@/components/relvo-chat/propositions-de-lecture";
import { Chiffre } from "@/components/relvo-chat/lecture-vivante";
import { ClockTrait, EnvelopeTrait } from "@/components/shared/picto";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import {
  ListeDeTaches,
  TaskItem,
  type TaskItemData,
} from "@/components/subject/task-item";
import { buttonVariants } from "@/components/ui/button";
import { urlEchangeRelvo } from "@/lib/echanges-regles";
import {
  ACCUEIL,
  type FinDeLecture as Annonce,
  MOTS_DE_LA_FIN as MOTS,
  relierUneAutreBoite,
} from "@/lib/fin-de-lecture";
import { cn } from "@/lib/utils";
import type { PropositionsDeLaLecture } from "@/lib/propositions-de-lecture";
import { appliquerLaPropositionAction } from "@/server/actions/parcours";
import {
  lireDeuxSemainesDePlusAction,
  voirLaFinDeLectureAction,
} from "@/server/actions/relvo";

// LA FIN D'UNE LECTURE (M46.6, planches `B-Email-Fin`, `B-Email-Vide`) — la
// lecture finie, son échange n'est plus un fil : Relvo ANNONCE. Ce qu'il y a
// à faire — trois chiffres, les premières tâches —, CE QU'ELLE A DONNÉ — les
// dossiers qu'elle propose, les sujets qu'elle a ouverts : ce que montre le
// dernier écran de « Relier une boîte e-mail », les deux disent la même
// lecture — ; ou rien, et ce qu'on peut faire d'autre : lire plus loin, relier
// une autre boîte. Pas de saisie : il ne demande rien.
//
// L'OUVRIR LA CLÔT : c'est l'écran affiché qui éteint le badge, jamais une
// adresse préchargée — d'où l'effet, et non le rendu du serveur.

export function FinDeLecture({
  lectureId,
  titre,
  backHref,
  annonce,
  aVoir,
  chiffres,
  taches,
  sujets,
  propositions,
  plusLoin,
}: {
  lectureId: string;
  /** « Lecture de contact@exemple.fr ». */
  titre: string;
  backHref: string;
  annonce: Annonce;
  /** L'annonce n'a pas encore été vue : l'afficher la clôt. */
  aVoir: boolean;
  chiffres: readonly { n: number; un: string; des: string }[];
  /** Les premières tâches à faire. */
  taches: readonly TaskItemData[];
  /** Les sujets qu'elle a ouverts, les plus récents d'abord. */
  sujets: readonly SubjectRowData[];
  /** Ce qu'elle propose pour l'activité : dossiers, mots de son métier. */
  propositions: PropositionsDeLaLecture;
  /** « Lire deux semaines de plus » a encore un sens. */
  plusLoin: boolean;
}) {
  const router = useRouter();
  const [enCours, partir] = useTransition();

  useEffect(() => {
    if (aVoir) void voirLaFinDeLectureAction(lectureId);
  }, [aVoir, lectureId]);

  const lirePlusLoin = () =>
    partir(async () => {
      const r = await lireDeuxSemainesDePlusAction(lectureId);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      router.push(urlEchangeRelvo(r.data.cle, backHref));
    });

  const autreBoite = relierUneAutreBoite(backHref);

  return (
    <MobileFrame>
      <header
        className="flex flex-none items-center gap-2 px-4"
        style={{
          paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)",
        }}
      >
        <Link
          href={backHref}
          aria-label={MOTS.fermer}
          className={BOUTON_D_ENTETE}
        >
          <X className="size-[22px]" strokeWidth={2.4} />
        </Link>
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <RelvoLogo size={32} className="text-relvo" title="" />
          <p className="truncate text-[17px] leading-[22px] font-extrabold text-encre">
            {titre}
          </p>
        </span>
      </header>

      <main className="entre-ecran flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 pb-2 text-encre">
        <div className="flex-none px-1">
          <h1 className="text-[26px] leading-8 font-extrabold tracking-[-0.02em] break-words">
            {annonce.titre}
          </h1>
          <p className="mt-1.5 text-[15px] leading-[22px] text-secondaire">
            {annonce.texte}
          </p>
        </div>

        {annonce.vide ? (
          <div className="flex flex-col gap-2">
            {plusLoin ? (
              <button
                type="button"
                onClick={lirePlusLoin}
                disabled={enCours}
                className={cn(LIGNE_DE_REGLAGES, "min-h-16 px-3 py-2.5")}
              >
                <CorpsDeLigne
                  icone={<ClockTrait className="size-[22px]" />}
                  label={MOTS.plusLoin.mot}
                  dire={MOTS.plusLoin.dire}
                />
                <Chevron />
              </button>
            ) : null}
            <Link
              href={autreBoite}
              prefetch={false}
              className={cn(LIGNE_DE_REGLAGES, "min-h-16 px-3 py-2.5")}
            >
              <CorpsDeLigne
                icone={<EnvelopeTrait className="size-[22px]" />}
                label={MOTS.autreBoite.mot}
                dire={MOTS.autreBoite.dire}
                entiere
              />
              <Chevron />
            </Link>
          </div>
        ) : (
          <>
            <div className="grid flex-none grid-cols-3 gap-1.5">
              {chiffres.map((c) => (
                <Chiffre key={c.des} {...c} />
              ))}
            </div>
            {taches.length > 0 ? (
              <section aria-label={MOTS.premieres} className="flex flex-col">
                <h2 className="px-1.5 pb-2 text-[13px] leading-[18px] font-extrabold text-secondaire">
                  {MOTS.premieres}
                </h2>
                <ListeDeTaches>
                  {taches.map((t) => (
                    <TaskItem key={t.id} task={t} flat />
                  ))}
                </ListeDeTaches>
              </section>
            ) : null}
            <PropositionsDeLecture
              propositions={propositions}
              onPrendre={(p) =>
                appliquerLaPropositionAction({
                  genre: p.genre,
                  activityId: p.activityId,
                  nom: p.nom,
                  lectureId: p.lectureId,
                })
              }
            />
            {sujets.length > 0 ? (
              <section aria-label={MOTS.sujets} className="flex flex-col">
                <h2 className="px-1.5 pb-2 text-[13px] leading-[18px] font-extrabold text-secondaire">
                  {MOTS.sujets}
                </h2>
                <ListeDeSujets>
                  {sujets.map((s) => (
                    <SubjectRow key={s.id} data={s} />
                  ))}
                </ListeDeSujets>
              </section>
            ) : null}
          </>
        )}
      </main>

      <footer
        className="flex flex-none flex-col gap-1.5 px-4 pt-3"
        style={{
          paddingBottom: "calc(max(env(safe-area-inset-bottom), 12px) + 16px)",
        }}
      >
        {annonce.vide ? (
          <Link
            href={ACCUEIL}
            className={cn(
              buttonVariants({ variant: "outline" }),
              // Le seul geste de l'écran : cerné de violet, comme sur la planche.
              "bg-white/40 font-extrabold text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)]",
            )}
          >
            {MOTS.accueil}
          </Link>
        ) : (
          <>
            <Link href={ACCUEIL} className={buttonVariants()}>
              {taches.length > 0 ? MOTS.taches : MOTS.accueil}
            </Link>
            <Link
              href={autreBoite}
              prefetch={false}
              className={cn(
                buttonVariants({ variant: "link", size: "sm" }),
                "text-[15px] font-extrabold",
              )}
            >
              {MOTS.autreBoite.mot}
            </Link>
          </>
        )}
      </footer>
    </MobileFrame>
  );
}
