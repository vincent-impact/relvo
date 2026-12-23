"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { IconeDeParcours } from "@/components/parcours/icones";
import {
  BarreDAvancement,
  PointsVivants as Points,
} from "@/components/relvo-chat/tour";
import {
  resumeDesDemandes,
  type LigneDeDemande,
  type LigneDeParcoursAFaire,
  motDeLAttente,
  titreDesNotifications,
} from "@/lib/relvo-portail";
import { cn } from "@/lib/utils";

// LES NOTIFICATIONS DE RELVO (M43.1, planches `R-Nouveau`, `R-Fil`) — ce que Relvo
// a à dire ne se mêle jamais à ce qu'on lui demande (05 §11.12) : c'est une
// LIGNE PAR ÉCHANGE, violette cernée, qui ouvre l'échange à part. Une ligne
// qui attend dit combien de questions ; une ligne où Relvo TRAVAILLE (une
// lecture qui tourne) est vivante — trois points, et la barre de ce qui est
// fait quand il le sait. Dans l'échange vide, les lignes sont en tête ; dès
// qu'on lui parle, elles se replient en UNE ligne épinglée sous l'en-tête
// (`DemandesRepliees`) — la pastille rouge de ce qui attend, les points s'il
// travaille —, qui se déplie d'un appui. Elles n'entrent jamais dans le fil.

function Ligne({ ligne }: { ligne: LigneDeDemande }) {
  return (
    <Link
      href={ligne.href}
      className="block rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile py-2 pr-2.5 pl-3.5 transition-transform duration-(--dur-presse) active:translate-y-px"
    >
      <span className="flex min-h-[38px] items-center gap-2.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] leading-5 font-bold text-encre">
            {ligne.titre}
          </span>
          <span className="block truncate text-[12px] leading-4 font-bold text-relvo-texte">
            {ligne.sousTitre}
          </span>
        </span>
        {ligne.enCours ? (
          <Points className="mr-1.5" />
        ) : (
          <ChevronRight
            className="size-5 flex-none text-relvo-texte"
            strokeWidth={2.4}
            aria-hidden
          />
        )}
      </span>
      {ligne.enCours && ligne.part !== null ? (
        <BarreDAvancement
          part={ligne.part}
          label={`${ligne.titre} : ${ligne.sousTitre}`}
          className="mt-1.5 mb-0.5"
        />
      ) : null}
    </Link>
  );
}

/**
 * Le prochain parcours à faire (M46.2, planche `B-Retrouver-Relvo`) : la même
 * ligne violette, son icône dans un carré blanc. Elle se propose — elle ne
 * compte pas dans la pastille, et ne se replie pas avec les demandes.
 */
function LigneDeParcours({ parcours }: { parcours: LigneDeParcoursAFaire }) {
  return (
    <Link
      href={parcours.href}
      prefetch={false}
      className="flex min-h-[58px] items-center gap-2.5 rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile py-2 pr-2.5 pl-2.5 transition-transform duration-(--dur-presse) active:translate-y-px"
    >
      <span className="grid size-10 flex-none place-items-center rounded-(--rayon-champ) bg-white text-relvo">
        <IconeDeParcours icone={parcours.icone} taille={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-5 font-bold text-encre">
          {parcours.nom}
        </span>
        <span className="block truncate text-[12px] leading-4 font-bold text-relvo-texte">
          {parcours.dire}
        </span>
      </span>
      <ChevronRight
        className="size-5 flex-none text-relvo-texte"
        strokeWidth={2.4}
        aria-hidden
      />
    </Link>
  );
}

const TITRE = "text-[13px] leading-[18px] font-extrabold text-secondaire";

/** En tête de l'échange vide : toutes les lignes, sous leur titre. */
export function RelvoVousDemande({
  lignes,
  parcours = null,
  className,
}: {
  lignes: LigneDeDemande[];
  /** Le prochain parcours à faire, en dernière ligne. */
  parcours?: LigneDeParcoursAFaire | null;
  className?: string;
}) {
  if (lignes.length === 0 && !parcours) return null;
  return (
    <section aria-labelledby="relvo-vous-demande" className={className}>
      <h2 id="relvo-vous-demande" className={cn(TITRE, "px-1")}>
        {titreDesNotifications(lignes.length + (parcours ? 1 : 0))}
      </h2>
      <div className="mt-2 flex flex-col gap-1.5">
        {lignes.map((l) => (
          <Ligne key={l.cle} ligne={l} />
        ))}
        {parcours ? <LigneDeParcours parcours={parcours} /> : null}
      </div>
    </section>
  );
}

/** Dès qu'on lui parle : une seule ligne sous l'en-tête, qui se déplie. */
export function DemandesRepliees({ lignes }: { lignes: LigneDeDemande[] }) {
  const [ouvert, setOuvert] = useState(false);
  if (lignes.length === 0) return null;
  const { attendent, travaille } = resumeDesDemandes(lignes);
  return (
    <div className="flex-none px-4 pt-2.5">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-controls="relvo-demandes"
        className="flex h-11 w-full items-center gap-2.5 rounded-(--rayon-champ) border-[1.5px] border-relvo-filet bg-relvo-voile pr-3 pl-3.5 text-left"
      >
        <span className="min-w-0 flex-1 truncate text-[14px] leading-5 font-extrabold text-encre">
          {titreDesNotifications(lignes.length)}
        </span>
        {attendent > 0 ? (
          <span
            className="chiffre grid h-5 min-w-5 flex-none place-items-center rounded-full bg-urgent px-1.5 text-[12px] leading-none font-extrabold text-white tabular-nums"
            aria-label={motDeLAttente(attendent)}
          >
            {attendent}
          </span>
        ) : null}
        {travaille ? <Points /> : null}
        <ChevronDown
          className={cn(
            "size-5 flex-none text-relvo-texte transition-transform duration-(--dur-presse)",
            ouvert && "rotate-180",
          )}
          strokeWidth={2.4}
          aria-hidden
        />
      </button>
      {ouvert ? (
        <div
          id="relvo-demandes"
          className="mt-1.5 flex max-h-[40vh] flex-col gap-1.5 overflow-y-auto"
        >
          {lignes.map((l) => (
            <Ligne key={l.cle} ligne={l} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
