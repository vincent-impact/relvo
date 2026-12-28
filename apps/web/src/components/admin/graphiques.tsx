import {
  type Ton,
  TON_DU_JOUR,
  anneau,
  barres,
  courbe,
  empilees,
  initialeDuJour,
  largeurDeRang,
} from "@/lib/backoffice";
import { cn } from "@/lib/utils";
import { POINT } from "./cadre";

// LES GRAPHIQUES DU BACKOFFICE (M52.1) — du SVG rendu par le serveur, sans
// bibliothèque : leur géométrie est pure (`lib/backoffice.ts`), ils ne font
// que la peindre. Chacun dit ce qu'il montre à qui ne le voit pas (`label`).

const SVG = "block h-auto w-full";

/** Des barres : le dernier pas plein, les autres adoucis ; `rouges` les peint en rouge. */
export function Barres({
  valeurs,
  label,
  largeur = 330,
  hauteur = 72,
  ecart,
  moyenne = false,
  dernierPlein = true,
  rouges = false,
}: {
  valeurs: readonly number[];
  label: string;
  largeur?: number;
  hauteur?: number;
  ecart?: number;
  /** Le trait de la moyenne, en pointillé. */
  moyenne?: boolean;
  dernierPlein?: boolean;
  /** Ce qui se compte est un échec : une barre non nulle est rouge. */
  rouges?: boolean;
}) {
  const g = barres(valeurs, { largeur, hauteur, ecart });
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${largeur} ${hauteur}`}
      className={SVG}
    >
      {g.barres.map((b, i) => {
        const rouge = rouges && valeurs[i] > 0;
        const plein =
          rouge || (!rouges && dernierPlein && i === valeurs.length - 1);
        return (
          <rect
            key={i}
            x={b.x}
            y={b.y}
            width={b.l}
            height={b.h}
            rx={b.rayon}
            className={
              rouge
                ? "fill-urgent"
                : rouges
                  ? "fill-contour-doux"
                  : "fill-relvo"
            }
            fillOpacity={plein ? 1 : 0.42}
          />
        );
      })}
      {moyenne ? (
        <path
          d={`M0 ${g.moyenne}H${largeur}`}
          className="stroke-encre"
          strokeOpacity={0.45}
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
      ) : null}
    </svg>
  );
}

/** Deux séries empilées par pas : la première en violet plein, la seconde en clair. */
export function Empilees({
  dessous,
  dessus,
  label,
  largeur = 330,
  hauteur = 80,
}: {
  dessous: readonly number[];
  dessus: readonly number[];
  label: string;
  largeur?: number;
  hauteur?: number;
}) {
  const pas = empilees(dessous, dessus, { largeur, hauteur });
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${largeur} ${hauteur}`}
      className={SVG}
    >
      {pas.map((p, i) =>
        p.vide ? (
          <rect
            key={i}
            x={p.x}
            y={hauteur - 2}
            width={p.l}
            height={2}
            rx={1}
            className="fill-contour-doux"
          />
        ) : (
          <g key={i}>
            {p.bas.h > 0 ? (
              <rect
                x={p.x}
                y={p.bas.y}
                width={p.l}
                height={p.bas.h}
                rx={1.5}
                className="fill-relvo"
              />
            ) : null}
            {p.haut.h > 0 ? (
              <rect
                x={p.x}
                y={p.haut.y}
                width={p.l}
                height={p.haut.h}
                rx={1.5}
                className="fill-relvo-filet"
              />
            ) : null}
          </g>
        ),
      )}
    </svg>
  );
}

/** Deux courbes à la même échelle : ce qui arrive en orange, ce qui est fait en violet. */
export function Courbes({
  arrive,
  fait,
  label,
  largeur = 330,
  hauteur = 88,
}: {
  arrive: readonly number[];
  fait: readonly number[];
  label: string;
  largeur?: number;
  hauteur?: number;
}) {
  const max = Math.max(...arrive, ...fait, 0);
  const a = courbe(arrive, max, { largeur, hauteur });
  const f = courbe(fait, max, { largeur, hauteur });
  const TRAIT = {
    fill: "none",
    strokeWidth: 2.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${largeur} ${hauteur}`}
      className={SVG}
    >
      <path d={`M0 ${hauteur - 1}H${largeur}`} className="stroke-(--filet)" />
      <path d={a.trace} {...TRAIT} className="stroke-(--bilan-pression)" />
      <path d={f.trace} {...TRAIT} className="stroke-relvo" />
      <circle
        cx={a.fin.x}
        cy={a.fin.y}
        r={4}
        className="fill-white stroke-(--bilan-pression)"
        strokeWidth={2.6}
      />
      <circle
        cx={f.fin.x}
        cy={f.fin.y}
        r={4}
        className="fill-white stroke-relvo"
        strokeWidth={2.6}
      />
    </svg>
  );
}

/** Une surface : une mesure jour après jour, la ligne et ce qu'elle couvre. */
export function Surface({
  valeurs,
  label,
  largeur = 330,
  hauteur = 84,
}: {
  valeurs: readonly number[];
  label: string;
  largeur?: number;
  hauteur?: number;
}) {
  const c = courbe(valeurs, Math.max(...valeurs, 0) * 1.15, {
    largeur,
    hauteur,
    marge: 4,
  });
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${largeur} ${hauteur}`}
      className={SVG}
    >
      <path
        d={`${c.trace}L${c.fin.x} ${hauteur}L4 ${hauteur}Z`}
        className="fill-relvo"
        fillOpacity={0.12}
      />
      <path
        d={c.trace}
        fill="none"
        className="stroke-relvo"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={c.fin.x}
        cy={c.fin.y}
        r={4}
        className="fill-white stroke-relvo"
        strokeWidth={2.6}
      />
    </svg>
  );
}

const TRAIT_D_ANNEAU: Record<Ton, string> = {
  fait: "stroke-relvo",
  neutre: "stroke-relvo",
  attente: "stroke-(--bilan-pression)",
  urgent: "stroke-urgent",
};

/** Un anneau : une part d'un tout, et ce qu'on écrit en son centre. */
export function Anneau({
  part,
  label,
  cote = 116,
  trait = 12,
  ton = "fait",
  children,
}: {
  part: number;
  label: string;
  cote?: number;
  trait?: number;
  /** Violet tant que tout va ; ambre ou rouge quand l'état le dit. */
  ton?: Ton;
  children: React.ReactNode;
}) {
  const g = anneau(part, cote, trait);
  const c = cote / 2;
  return (
    <span
      role="img"
      aria-label={label}
      className="relative block flex-none"
      style={{ width: cote, height: cote }}
    >
      <svg
        aria-hidden
        width={cote}
        height={cote}
        viewBox={`0 0 ${cote} ${cote}`}
      >
        <circle
          cx={c}
          cy={c}
          r={g.rayon}
          fill="none"
          className="stroke-relvo/14"
          strokeWidth={trait}
        />
        {g.plein > 0 ? (
          <circle
            cx={c}
            cy={c}
            r={g.rayon}
            fill="none"
            className={TRAIT_D_ANNEAU[ton]}
            strokeWidth={trait}
            strokeLinecap="round"
            strokeDasharray={`${g.plein} ${g.tour}`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        ) : null}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </span>
    </span>
  );
}

/** Une jauge : une part, sur une piste. */
export function Jauge({ part, ton = "fait" }: { part: number; ton?: Ton }) {
  return (
    <span aria-hidden className="block h-[7px] rounded-full bg-relvo/14">
      <span
        className={cn(
          "block h-[7px] rounded-full",
          ton === "attente"
            ? "bg-(--bilan-pression)"
            : ton === "urgent"
              ? "bg-urgent"
              : "bg-relvo",
        )}
        style={{
          width: `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%`,
        }}
      />
    </span>
  );
}

// Du plus foncé au plus clair : cinq parts se distinguent par leur valeur.
const NUANCES = [
  "bg-relvo-nuit",
  "bg-relvo",
  "bg-relvo/55",
  "bg-relvo-filet",
  "bg-contour-doux",
];

/** Une bande partagée en parts, et sa légende en montants — jamais en pour cent. */
export function Partage({
  parts,
  label,
}: {
  parts: readonly { nom: string; valeur: number; dit: string }[];
  label: string;
}) {
  return (
    <>
      <div
        role="img"
        aria-label={`${label} : ${parts.map((p) => `${p.nom} ${p.dit}`).join(", ")}`}
        className="mt-2.5 flex h-3.5 gap-0.5 overflow-hidden rounded-full"
      >
        {parts.map((p, i) => (
          <span
            key={p.nom}
            className={NUANCES[i % NUANCES.length]}
            style={{ flex: `${p.valeur} 0 0` }}
          />
        ))}
      </div>
      <ul className="mt-2">
        {parts.map((p, i) => (
          <li
            key={p.nom}
            className="flex items-center gap-2 py-[5px] text-[13.5px] leading-[18px] text-encre"
          >
            <span
              aria-hidden
              className={cn(
                "size-2.5 flex-none rounded-[3px]",
                NUANCES[i % NUANCES.length],
              )}
            />
            <span className="min-w-0 flex-1">{p.nom}</span>
            <span className="font-bold tabular-nums">{p.dit}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Des rangs : un nom, son montant, et sa barre lue face au plus grand. */
export function Rangs({
  lignes,
  max,
}: {
  lignes: readonly {
    cle: string;
    nom: string;
    valeur: number;
    dit: string;
    ton?: Ton;
  }[];
  /** Ce face à quoi les barres se lisent ; par défaut, le plus grand des rangs. */
  max?: number;
}) {
  const plafond = max ?? Math.max(...lignes.map((l) => l.valeur), 0);
  return (
    <ul className="mt-2 flex flex-col gap-[9px]">
      {lignes.map((l) => (
        <li key={l.cle}>
          <p className="flex justify-between gap-2.5 text-[13.5px] leading-[18px] text-encre">
            <span className="min-w-0 truncate">{l.nom}</span>
            <span className="flex-none font-bold tabular-nums">{l.dit}</span>
          </p>
          <span
            aria-hidden
            className="mt-1 block h-[7px] rounded-full bg-relvo/14"
          >
            <span
              className={cn(
                "block h-[7px] rounded-full",
                l.ton === "attente" ? "bg-(--bilan-pression)" : "bg-relvo",
              )}
              style={{ width: `${largeurDeRang(l.valeur, plafond)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Une pastille par chose, à la couleur de son état. */
export function Pastilles({
  tons,
  label,
  taille = 16,
}: {
  tons: readonly Ton[];
  label: string;
  taille?: number;
}) {
  return (
    <span role="img" aria-label={label} className="flex flex-wrap gap-[5px]">
      {tons.map((t, i) => (
        <span
          key={i}
          className={cn("rounded-full", POINT[t])}
          style={{ width: taille, height: taille }}
        />
      ))}
    </span>
  );
}

/** Une légende : un carré de couleur, un mot. */
export function Legende({
  entrees,
}: {
  entrees: readonly { mot: string; couleur: string }[];
}) {
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] leading-[17px] text-secondaire">
      {entrees.map((e) => (
        <span key={e.mot} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("size-2.5 rounded-[3px]", e.couleur)}
          />
          {e.mot}
        </span>
      ))}
    </p>
  );
}

const CASE: Record<Ton, string> = {
  fait: "bg-fait",
  attente: "bg-(--bilan-pression)",
  urgent: "bg-urgent",
  neutre: "bg-relvo/14",
};

/**
 * Un semainier : une ligne par chose suivie, une case par jour — verte quand
 * c'est passé, ambre quand c'est passé à moitié, rouge quand c'est manqué,
 * éteinte quand on n'en sait rien.
 */
export function Semainier({
  lignes,
}: {
  lignes: readonly {
    nom: string;
    label: string;
    jours: readonly { jour: string; etat: string }[];
  }[];
}) {
  const jours = lignes[0]?.jours ?? [];
  const COLONNES = {
    gridTemplateColumns: `repeat(${jours.length}, minmax(0, 1fr))`,
  };
  return (
    <div className="mt-1">
      {lignes.map((l) => (
        <div key={l.nom} className="mt-2.5 flex items-center gap-2.5">
          <span className="w-[92px] flex-none text-[13.5px] leading-[18px] text-encre">
            {l.nom}
          </span>
          <span
            role="img"
            aria-label={l.label}
            className="grid flex-1 gap-[5px]"
            style={COLONNES}
          >
            {l.jours.map((j) => (
              <span
                key={j.jour}
                className={cn(
                  "aspect-square rounded-[6px]",
                  CASE[TON_DU_JOUR[j.etat] ?? "neutre"],
                )}
              />
            ))}
          </span>
        </div>
      ))}
      <p
        aria-hidden
        className="mt-1 ml-[102px] grid gap-[5px] text-center text-xs leading-4 text-secondaire"
        style={COLONNES}
      >
        {jours.map((j) => (
          <span key={j.jour}>{initialeDuJour(j.jour)}</span>
        ))}
      </p>
    </div>
  );
}
