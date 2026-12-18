"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { resumeDesDemandes, type LigneDeDemande } from "@/lib/relvo-portail";
import { cn } from "@/lib/utils";

// « RELVO VOUS DEMANDE » (M43.1, planches `R-Nouveau`, `R-Fil`) — ce que Relvo
// a à dire ne se mêle jamais à ce qu'on lui demande (05 §11.12) : c'est une
// LIGNE PAR ÉCHANGE, violette cernée, qui ouvre l'échange à part. Une ligne
// qui attend dit combien de questions ; une ligne où Relvo TRAVAILLE (une
// lecture qui tourne) est vivante — trois points, et la barre de ce qui est
// fait quand il le sait. Dans l'échange vide, les lignes sont en tête ; dès
// qu'on lui parle, elles se replient en UNE ligne épinglée sous l'en-tête
// (`DemandesRepliees`) — la pastille rouge de ce qui attend, les points s'il
// travaille —, qui se déplie d'un appui. Elles n'entrent jamais dans le fil.

/** Trois points violets : Relvo y travaille. */
function Points({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "respire inline-flex flex-none items-center gap-1 text-relvo",
        className,
      )}
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 rounded-full bg-current" />
      ))}
    </span>
  );
}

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
        <span
          role="progressbar"
          aria-label={`${ligne.titre} : ${ligne.sousTitre}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ligne.part * 100)}
          className="mt-1.5 mb-0.5 block h-[5px] overflow-hidden rounded-full bg-relvo/18"
        >
          <span
            className="block h-full rounded-full bg-relvo"
            style={{ width: `${Math.round(ligne.part * 100)}%` }}
          />
        </span>
      ) : null}
    </Link>
  );
}

const TITRE = "text-[13px] leading-[18px] font-extrabold text-secondaire";

/** En tête de l'échange vide : toutes les lignes, sous leur titre. */
export function RelvoVousDemande({
  lignes,
  className,
}: {
  lignes: LigneDeDemande[];
  className?: string;
}) {
  if (lignes.length === 0) return null;
  return (
    <section aria-labelledby="relvo-vous-demande" className={className}>
      <h2 id="relvo-vous-demande" className={cn(TITRE, "px-1")}>
        Relvo vous demande
      </h2>
      <div className="mt-2 flex flex-col gap-1.5">
        {lignes.map((l) => (
          <Ligne key={l.cle} ligne={l} />
        ))}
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
          Relvo vous demande
        </span>
        {attendent > 0 ? (
          <span
            className="chiffre grid h-5 min-w-5 flex-none place-items-center rounded-full bg-urgent px-1.5 text-[12px] leading-none font-extrabold text-white tabular-nums"
            aria-label={`${attendent} ${attendent > 1 ? "échanges attendent" : "échange attend"} votre réponse`}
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
