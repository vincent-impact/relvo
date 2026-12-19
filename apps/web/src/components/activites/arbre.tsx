"use client";

import Link from "next/link";
import type { ActiviteAConstruire } from "@relvo/db";
import { ChevronDown, ChevronRight } from "lucide-react";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { Folder } from "@/components/shared/picto";
import { useIdsRetenus } from "@/hooks/use-ids-retenus";
import { couleurActivite } from "@/lib/activites";
import {
  CLE_DES_PLIS,
  direDeLActivite,
  estDepliee,
  ficheDeLActivite,
  MOT_A_RELIER,
  motDuPli,
  sansMessagerie,
  sujetsDuDossier,
} from "@/lib/construction";
import { folderVisual } from "@/lib/folders";
import { compteDeSujets } from "@/lib/sujets";

// L'ARBORESCENCE ACTIVITÉS › DOSSIERS (M45.1, planches `A-Arbre`,
// `A-Arbre-Plie`) — deux niveaux, et rien d'autre : une BANDE par activité,
// teintée à sa couleur, puis ses dossiers en lignes de verre, le long d'un
// filet de la même couleur. La bande ouvre la fiche de l'activité, son chevron
// replie ses dossiers ; toucher un dossier ouvre la page Sujets filtrée sur
// lui. Tout peut se replier, et l'appareil le retient. Une activité que rien
// ne relie porte « À relier » (M45.2, `A-Arbre-Relier`).
//
// La couleur est à l'activité, l'icône au dossier (`A-Couleur`) : la tranche
// d'un dossier porte la couleur de son activité et son icône à lui.

/** La ligne d'un dossier : sa tranche, son nom, ses sujets en cours. */
export function LigneDeDossier({
  href,
  nom,
  icone,
  couleur,
  enCours,
}: {
  href: string;
  nom: string;
  icone: string | null;
  couleur: string;
  enCours: number;
}) {
  const Icone = icone ? folderVisual({ icon: icone }).icon : Folder;
  return (
    <Link
      href={href}
      className="verre flex h-[52px] items-center gap-3 overflow-hidden rounded-(--rayon-ligne) pr-3 active:opacity-80"
    >
      <span
        aria-hidden
        className="grid w-[38px] flex-none place-items-center self-stretch text-white"
        style={{ background: couleur }}
      >
        <Icone className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[16px] font-extrabold text-encre">
        {nom}
      </span>
      <span className="flex-none text-[12px] text-secondaire">
        {compteDeSujets(enCours)}
      </span>
    </Link>
  );
}

export function ArbreDesActivites({
  activites,
}: {
  activites: readonly ActiviteAConstruire[];
}) {
  const { ids: basculees, bascule } = useIdsRetenus(CLE_DES_PLIS);
  const premiere = activites[0]?.id ?? null;
  return (
    <div className="flex flex-col gap-1.5">
      {activites.map((a) => {
        const couleur = couleurActivite(a.color) ?? "var(--contour)";
        const depliee = estDepliee(a.id, premiere, basculees);
        const Pli = depliee ? ChevronDown : ChevronRight;
        return (
          <section key={a.id} aria-label={a.name} className="contents">
            <div
              className="flex h-[58px] items-center gap-2.5 rounded-(--rayon-ligne) border pl-3.5"
              style={{
                background: `color-mix(in srgb, ${couleur} 14%, transparent)`,
                borderColor: `color-mix(in srgb, ${couleur} 24%, transparent)`,
              }}
            >
              <span
                aria-hidden
                className="size-3.5 flex-none rounded-full"
                style={{ background: couleur }}
              />
              <Link
                href={ficheDeLActivite(a.id)}
                transitionTypes={[ECRAN_POUSSE]}
                className="flex h-14 min-w-0 flex-1 flex-col justify-center"
              >
                <span className="truncate text-[19px] leading-6 font-extrabold tracking-[-0.01em] text-encre">
                  {a.name}
                </span>
                <span className="truncate text-[12px] leading-4 text-secondaire">
                  {direDeLActivite({
                    boites: a.boites,
                    whatsapp: a.whatsapp,
                    dossiers: a.dossiers.length,
                  })}
                </span>
              </Link>
              {/* Sans boîte ni WhatsApp : elle le dit, sans rien bloquer (M45.2). */}
              {sansMessagerie(a) ? (
                <span className="flex h-6 flex-none items-center rounded-full bg-attente-fond px-[9px] text-[11.5px] font-extrabold text-attente-texte">
                  {MOT_A_RELIER}
                </span>
              ) : null}
              <button
                type="button"
                aria-label={motDuPli(a.name, depliee)}
                aria-expanded={depliee}
                onClick={() => bascule(a.id)}
                className="grid size-11 flex-none place-items-center text-encre"
              >
                <Pli className="size-5" strokeWidth={2.4} />
              </button>
            </div>
            {depliee && a.dossiers.length > 0 ? (
              <div
                className="mb-1 ml-1.5 flex flex-col gap-1.5 border-l-2 pl-3"
                style={{
                  borderColor: `color-mix(in srgb, ${couleur} 40%, transparent)`,
                }}
              >
                {a.dossiers.map((d) => (
                  <LigneDeDossier
                    key={d.id}
                    href={sujetsDuDossier(a.id, d.id)}
                    nom={d.name}
                    icone={d.icon}
                    couleur={couleur}
                    enCours={d.enCours}
                  />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
