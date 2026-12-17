"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { CalendarBlank, Clock, Trash } from "@/components/shared/picto";
import { Button } from "@/components/ui/button";
import { joursDeTachesAction } from "@/server/actions/tasks";
import {
  grilleDuMois,
  heureProposee,
  jourEnClair,
  minutesDeMolette,
  moisDe,
  moisVoisin,
  nomDuMois,
} from "@/lib/tache-date";
import { cn } from "@/lib/utils";
import { jourParis } from "@relvo/db/temps";

// LA DATE ET L'HEURE D'UNE TÂCHE (M38.3, planches `V-Tache-Feuille*`) — deux
// lignes dans un même bloc, chacune avec sa corbeille. Sous la date, un
// CALENDRIER : le mois, un point sous les jours qui portent déjà une tâche
// (rouge quand elles sont en retard). Sous l'heure, deux MOLETTES et « OK ».
// Vides, les lignes disent « Ajouter une date », « Ajouter une heure ».
//
// Supprimer la date retire l'heure : une heure ne tient pas sans son jour.
// Ajouter une heure à une tâche sans date la pose aujourd'hui.

type Charge = "retard" | "prevu";

const LIGNE = "flex h-[52px] items-center pr-1";
const BOUTON_DE_LIGNE =
  "flex h-[52px] min-w-0 flex-1 items-center gap-3 pl-3.5 text-left text-relvo-texte";
const CORBEILLE =
  "grid size-11 flex-none place-items-center rounded-(--rayon-option) text-discret active:bg-relvo-pale";

export function BlocDateHeure({
  date,
  time,
  enRetard = false,
  onChange,
  onEdition,
}: {
  /** « AAAA-MM-JJ », ou vide. */
  date: string;
  /** « HH:MM », ou vide. */
  time: string;
  enRetard?: boolean;
  onChange: (date: string, time: string) => void;
  /** Un calendrier ou des molettes sont ouverts : la feuille leur laisse la place. */
  onEdition?: (ouverte: boolean) => void;
}) {
  const [ouvert, setOuvert] = useState<"date" | "heure" | null>(null);
  // L'heure en cours de choix sur les molettes — posée à « OK ».
  const [choix, setChoix] = useState(time);

  function ouvrir(quoi: "date" | "heure" | null) {
    setOuvert(quoi);
    onEdition?.(quoi !== null);
    if (quoi === "heure") setChoix(time || heureProposee(new Date()));
  }

  const aujourdhui = jourParis(new Date());
  const clair = date ? jourEnClair(date, new Date()) : null;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="overflow-hidden rounded-(--rayon-ligne) bg-relvo-voile">
        {/* La date. */}
        {clair ? (
          <div className={LIGNE}>
            <button
              type="button"
              aria-label="Changer la date"
              aria-expanded={ouvert === "date"}
              onClick={() => ouvrir(ouvert === "date" ? null : "date")}
              className={BOUTON_DE_LIGNE}
            >
              <CalendarBlank aria-hidden className="size-5 flex-none" />
              <span className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
                <span
                  className={cn(
                    "text-[15px] leading-5 font-extrabold",
                    enRetard
                      ? "text-urgent"
                      : ouvert === "date"
                        ? "text-relvo"
                        : "text-encre-feuille",
                  )}
                >
                  {clair.mot}
                </span>
                <span className="truncate text-[13px] leading-5 text-discret">
                  {clair.detail}
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-label="Supprimer la date"
              onClick={() => {
                ouvrir(null);
                onChange("", "");
              }}
              className={CORBEILLE}
            >
              <Trash aria-hidden className="size-[18px]" />
            </button>
          </div>
        ) : (
          <LigneVide
            icone={<CalendarBlank aria-hidden className="size-5 flex-none" />}
            mot="Ajouter une date"
            ouverte={ouvert === "date"}
            onClick={() => ouvrir(ouvert === "date" ? null : "date")}
          />
        )}
        {ouvert === "date" ? (
          <Calendrier
            choisi={date}
            aujourdhui={aujourdhui}
            onChoisir={(jour) => {
              ouvrir(null);
              onChange(jour, time);
            }}
          />
        ) : null}

        <div aria-hidden className="ml-[46px] h-px bg-relvo-filet/50" />

        {/* L'heure. */}
        {time || ouvert === "heure" ? (
          <div className={LIGNE}>
            <button
              type="button"
              aria-label="Changer l'heure"
              aria-expanded={ouvert === "heure"}
              onClick={() => ouvrir(ouvert === "heure" ? null : "heure")}
              className={BOUTON_DE_LIGNE}
            >
              <Clock aria-hidden className="size-5 flex-none" />
              <span
                className={cn(
                  "chiffre text-[15px] leading-5 font-extrabold",
                  ouvert === "heure" ? "text-relvo" : "text-encre-feuille",
                )}
              >
                {ouvert === "heure" ? choix : time}
              </span>
            </button>
            {time ? (
              <button
                type="button"
                aria-label="Supprimer l'heure"
                onClick={() => {
                  ouvrir(null);
                  onChange(date, "");
                }}
                className={CORBEILLE}
              >
                <Trash aria-hidden className="size-[18px]" />
              </button>
            ) : null}
          </div>
        ) : (
          <LigneVide
            icone={<Clock aria-hidden className="size-5 flex-none" />}
            mot="Ajouter une heure"
            ouverte={false}
            onClick={() => ouvrir("heure")}
          />
        )}
        {ouvert === "heure" ? (
          <Molettes heure={choix} onChange={setChoix} />
        ) : null}
      </div>

      {ouvert === "heure" ? (
        <Button
          type="button"
          onClick={() => {
            ouvrir(null);
            // Une heure ne tient pas sans son jour : sans date, c'est aujourd'hui.
            onChange(date || aujourdhui, choix);
          }}
        >
          OK
        </Button>
      ) : null}
    </div>
  );
}

function LigneVide({
  icone,
  mot,
  ouverte,
  onClick,
}: {
  icone: React.ReactNode;
  mot: string;
  ouverte: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={ouverte}
      onClick={onClick}
      className="flex h-[52px] w-full items-center gap-3 pr-1 pl-3.5 text-left text-[15px] font-bold text-relvo-texte"
    >
      {icone}
      <span className="flex-1">{mot}</span>
      <span aria-hidden className="grid size-11 place-items-center">
        <Plus className="size-5" strokeWidth={2.4} />
      </span>
    </button>
  );
}

// ── Le calendrier ────────────────────────────────────────────────────────────

const INITIALES = ["L", "M", "M", "J", "V", "S", "D"];

export function Calendrier({
  choisi,
  aujourdhui,
  onChoisir,
}: {
  choisi: string;
  aujourdhui: string;
  onChoisir: (jour: string) => void;
}) {
  const [mois, setMois] = useState(moisDe(choisi || aujourdhui));
  const [charges, setCharges] = useState<Record<string, Charge>>({});
  const grille = grilleDuMois(mois);

  // Les points : les jours de la grille qui portent déjà une tâche ouverte.
  const du = grille[0]!.jour;
  const au = grille[grille.length - 1]!.jour;
  useEffect(() => {
    let vivant = true;
    void joursDeTachesAction(du, au).then((res) => {
      if (vivant && res.ok) setCharges(res.data);
    });
    return () => {
      vivant = false;
    };
  }, [du, au]);

  return (
    <div className="border-t border-relvo-filet/50 px-2 pb-2">
      <div className="flex h-11 items-center justify-between">
        <button
          type="button"
          aria-label="Mois précédent"
          onClick={() => setMois(moisVoisin(mois, -1))}
          className="grid size-11 place-items-center text-encre-feuille"
        >
          <ChevronLeft className="size-5" strokeWidth={2.4} />
        </button>
        <span className="text-[15px] font-extrabold text-encre-feuille">
          {nomDuMois(mois)}
        </span>
        <button
          type="button"
          aria-label="Mois suivant"
          onClick={() => setMois(moisVoisin(mois, 1))}
          className="grid size-11 place-items-center text-encre-feuille"
        >
          <ChevronRight className="size-5" strokeWidth={2.4} />
        </button>
      </div>
      <div aria-hidden className="grid h-5 grid-cols-7">
        {INITIALES.map((l, i) => (
          <span
            key={i}
            className="text-center text-[11px] font-semibold text-discret"
          >
            {l}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {grille.map((c) => {
          const estChoisi = c.jour === choisi;
          const charge = charges[c.jour];
          return (
            <button
              key={c.jour}
              type="button"
              aria-label={c.libelle}
              aria-pressed={estChoisi}
              onClick={() => onChoisir(c.jour)}
              className="flex h-10 flex-col items-center justify-center gap-0.5"
            >
              <span
                className={cn(
                  "chiffre grid size-8 place-items-center rounded-full text-[14px]",
                  estChoisi
                    ? "bg-relvo font-extrabold text-white"
                    : c.duMois
                      ? "font-semibold text-encre-feuille"
                      : "font-semibold text-contour-doux",
                  !estChoisi &&
                    c.jour === aujourdhui &&
                    "shadow-[inset_0_0_0_1.5px_var(--relvo-filet)]",
                )}
              >
                {c.numero}
              </span>
              <span
                aria-hidden
                className={cn(
                  "size-[5px] rounded-full",
                  !charge || estChoisi
                    ? "bg-transparent"
                    : charge === "retard"
                      ? "bg-urgent"
                      : "bg-relvo",
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Les molettes ─────────────────────────────────────────────────────────────

const HEURES = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const PAS = 36;

export function Molettes({
  heure,
  onChange,
}: {
  heure: string;
  onChange: (heure: string) => void;
}) {
  const [h, m] = heure.split(":") as [string, string];
  return (
    <div className="relative flex h-[180px] justify-center gap-[30px] border-t border-relvo-filet/50 text-encre-feuille">
      <span
        aria-hidden
        className="absolute inset-x-3.5 top-[72px] h-9 rounded-[10px] bg-relvo/13"
      />
      <Molette
        label="Heures"
        valeurs={HEURES}
        valeur={h}
        cote="droite"
        onChange={(v) => onChange(`${v}:${m}`)}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-[72px] grid h-9 place-items-center text-[23px] font-extrabold"
      >
        :
      </span>
      <Molette
        label="Minutes"
        valeurs={minutesDeMolette(m)}
        valeur={m}
        cote="gauche"
        onChange={(v) => onChange(`${h}:${v}`)}
      />
    </div>
  );
}

/** Une molette : la valeur du milieu est la valeur choisie. */
function Molette({
  label,
  valeurs,
  valeur,
  cote,
  onChange,
}: {
  label: string;
  valeurs: string[];
  valeur: string;
  cote: "gauche" | "droite";
  onChange: (valeur: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const index = Math.max(0, valeurs.indexOf(valeur));

  // À l'ouverture, la valeur courante vient se poser au milieu.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = index * PAS;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- à l'ouverture seulement : ensuite c'est le défilement qui décide
  }, []);

  function aller(i: number) {
    const borne = Math.min(valeurs.length - 1, Math.max(0, i));
    ref.current?.scrollTo({ top: borne * PAS, behavior: "smooth" });
  }

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={Number(valeur)}
      aria-valuetext={valeur}
      onScroll={(e) => {
        const i = Math.round(e.currentTarget.scrollTop / PAS);
        const v = valeurs[i];
        if (v !== undefined && v !== valeur) onChange(v);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") aller(index + 1);
        else if (e.key === "ArrowUp") aller(index - 1);
        else return;
        e.preventDefault();
      }}
      className="relative h-[180px] w-[84px] snap-y snap-mandatory [scrollbar-width:none] overflow-y-auto overscroll-contain py-[72px] [&::-webkit-scrollbar]:hidden"
    >
      {valeurs.map((v, i) => {
        const ecart = Math.abs(i - index);
        return (
          <button
            key={v}
            type="button"
            tabIndex={-1}
            onClick={() => aller(i)}
            className={cn(
              "chiffre flex h-9 w-full snap-center items-center",
              cote === "droite" ? "justify-end" : "justify-start",
              ecart === 0
                ? "text-[23px] font-extrabold"
                : ecart === 1
                  ? "text-[20px] font-semibold opacity-60"
                  : "text-[18px] font-semibold opacity-30",
            )}
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}
