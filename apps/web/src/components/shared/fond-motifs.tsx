import { useId } from "react";

// Le fond à motifs : l'icône de l'onglet ouvert, en grand, répétée en gris très
// clair derrière le contenu, presque absente en haut de page. Il dit dans quel
// onglet on se trouve sans rien ajouter à lire. Réservé à la fiche d'un sujet
// et à la page d'une conversation — les deux écrans à onglets où l'on reste.
//
// Il ne défile pas : il enveloppe la zone de défilement, qu'il porte devant
// lui, et se cale sur le BAS de l'écran, à la hauteur de l'écran — le fondu se
// mesure donc à l'écran entier, même quand un en-tête fixe tient le haut.

/** Un motif par onglet : le tracé de son icône, dans une boîte de 24. */
export const MOTIFS = {
  taches: "M4 7l2 2 3-4M4 15l2 2 3-4M13 7h7M13 16h7",
  conversations:
    "M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  documents:
    "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5",
  sujets:
    "M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.5a3.5 3.5 0 0 0 7 0H20",
} as const;

export type Motif = keyof typeof MOTIFS;

// La trame : un carreau de 132, penché de douze degrés, deux icônes en quinconce.
const CARREAU = 132;
const ECHELLE = 1.85;
const PLACES = [
  [12, 12],
  [78, 78],
] as const;

export function FondMotifs({
  motif,
  children,
}: {
  motif: Motif;
  /** La zone de défilement : transparente, et en `relative` pour passer devant. */
  children?: React.ReactNode;
}) {
  const id = useId();
  const trame = `${id}-trame`;
  const voile = `${id}-voile`;
  const fondu = `${id}-fondu`;
  return (
    // Le cadre prend la place de la zone de défilement et porte le fond opaque
    // (un écran qui glisse sur un autre ne laisse rien voir dessous) ; ce qui
    // dépasse en haut — sous un en-tête fixe — est coupé.
    <div className="fond-halos relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <svg
        aria-hidden="true"
        data-motif={motif}
        className="pointer-events-none absolute bottom-0 left-0 w-full text-encre"
        style={{ height: "var(--app-height, 100dvh)" }}
      >
        <defs>
          <pattern
            id={trame}
            width={CARREAU}
            height={CARREAU}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-12)"
          >
            <g
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.06"
              strokeWidth="0.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {PLACES.map(([x, y]) => (
                <g key={x} transform={`translate(${x} ${y}) scale(${ECHELLE})`}>
                  <path d={MOTIFS[motif]} />
                </g>
              ))}
            </g>
          </pattern>
          {/* Le fondu : rien en haut, presque rien au tiers, tout à partir des
              six dixièmes — le titre et les onglets se lisent sur un fond nu. */}
          <linearGradient id={voile} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.3" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="0.6" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          <mask id={fondu} maskContentUnits="objectBoundingBox">
            <rect width="1" height="1" fill={`url(#${voile})`} />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill={`url(#${trame})`}
          mask={`url(#${fondu})`}
        />
      </svg>
      {children}
    </div>
  );
}
