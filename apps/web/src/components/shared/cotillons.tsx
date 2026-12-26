import { cn } from "@/lib/utils";

// LES COTILLONS (M51.11) — la fête d'un parcours abouti : quelques morceaux de
// couleur qui partent du milieu du dessin, s'écartent et retombent. Une fois, à
// l'arrivée de l'écran. Décoratifs : rien à lire, rien à toucher ; qui a
// demandé moins de mouvement ne les voit pas, et le dessin reste.
//
// Tout est écrit d'avance — pas de hasard au rendu, le serveur et le
// navigateur dessinent les mêmes. Le mouvement est dans `globals.css`
// (`@keyframes cotillon`) : ici, seulement où va chaque morceau.

// Les couleurs des dessins à main levée, et le violet de Relvo.
const COULEURS = [
  "var(--relvo)",
  "var(--dessin-crayon)",
  "var(--fait)",
  "var(--dessin-lilas)",
] as const;

/** Où va chaque morceau (px), de combien il tourne (deg), et quand il part (ms). */
const MORCEAUX: readonly [
  x: number,
  y: number,
  tour: number,
  depart: number,
][] = [
  [-104, -58, -160, 0],
  [-78, -92, 120, 40],
  [-44, -112, -90, 90],
  [-12, -124, 200, 20],
  [26, -118, -140, 70],
  [60, -100, 110, 30],
  [92, -72, -200, 100],
  [112, -34, 150, 50],
  [-118, -20, 90, 80],
  [-90, 14, -120, 110],
  [96, 6, 170, 60],
  [-58, -64, 220, 120],
  [44, -70, -110, 10],
  [8, -84, 130, 100],
  [-28, -40, -180, 60],
  [74, -44, 100, 130],
];

/** Trois formes, tour à tour : un ruban, un carré, un rond. */
const FORMES = [
  "h-2.5 w-1.5 rounded-[2px]",
  "size-2 rounded-[2px]",
  "size-1.5 rounded-full",
] as const;

export function Cotillons({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "cotillons pointer-events-none absolute inset-0",
        className,
      )}
    >
      {MORCEAUX.map(([x, y, tour, depart], i) => (
        <span
          key={i}
          className={cn("absolute top-1/2 left-1/2 block", FORMES[i % 3])}
          style={
            {
              background: COULEURS[i % COULEURS.length],
              "--cx": `${x}px`,
              "--cy": `${y}px`,
              "--cr": `${tour}deg`,
              // Après l'entrée de l'écran : la fête suit le titre, elle ne le devance pas.
              "--cd": `${240 + depart}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}
