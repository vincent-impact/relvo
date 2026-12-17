import { cn } from "@/lib/utils";

// Le logo de Relvo — VECTORISÉ. Un R dessiné, ENTIER, et une étoile à cinq
// branches centrée sur son coin supérieur gauche. L'étoile a la couleur de la
// lettre et un LISERÉ de la couleur du fond, qui la détache de la lettre sans
// l'entamer : violet sur le disque violet, blanc sur fond blanc.
//
// Le logo vit TOUJOURS dans son disque — c'est le disque qui donne au liseré
// sa couleur. Deux variantes, selon ce qu'il a derrière lui :
//   • `full`     — disque en `currentColor`, logo blanc. Fonds CLAIRS : c'est
//                  le logo par défaut, celui du dock.
//   • `inverted` — disque blanc, logo en `currentColor`. La version claire,
//                  pour un fond violet.
// Posé dans un élément `text-relvo`, le logo suit le token.
//
// Sous 20 px le R ne se lit plus : c'est l'étoile seule qui signe (`RelvoEtoile`).
//
// Les icônes de l'application (`public/relvo-icon-*.png`, apple-touch, le
// favicon, `relvo-logo.svg`) se GÉNÈRENT depuis ce même tracé : `pnpm icons`
// (scripts/generate-icons.mjs lit ce fichier).

export const RELVO_LOGO = {
  /** Le fût et la boucle du R, au trait. */
  lettre: "M38 76V31H55A12.5 12.5 0 0 1 55 56H38",
  /** L'épaisseur de ce trait, dans une boîte de 100. */
  trait: 11,
  /** La jambe du R, pleine. */
  jambe: "48,56 60.5,56 73.5,76 61,76",
  /** L'étoile à cinq branches, centrée sur l'angle du R. */
  etoile:
    "M37.00,14.00L41.33,24.05L52.22,25.06L44.00,32.27L46.40,42.94L37.00,37.36L27.60,42.94L30.00,32.27L21.78,25.06L32.67,24.05Z",
  /** L'épaisseur du liseré qui détache l'étoile de la lettre. */
  lisere: 6,
} as const;

const BLANC = "#ffffff";

/** Le R et son étoile, dans une boîte de 100 : `encre` dessine, `fond` détache. */
export function RelvoLogoTrace({
  encre,
  fond,
  etoileClassName,
}: {
  encre: string;
  fond: string;
  /** Pour animer l'étoile seule (le disque du dock, à l'écoute). */
  etoileClassName?: string;
}) {
  return (
    <>
      <path
        d={RELVO_LOGO.lettre}
        fill="none"
        stroke={encre}
        strokeWidth={RELVO_LOGO.trait}
        strokeLinejoin="miter"
      />
      <polygon points={RELVO_LOGO.jambe} fill={encre} />
      {/* Le liseré d'abord, l'étoile par-dessus : le trait ne mord pas sur elle. */}
      <path
        d={RELVO_LOGO.etoile}
        fill={fond}
        stroke={fond}
        strokeWidth={RELVO_LOGO.lisere}
        strokeLinejoin="miter"
        strokeMiterlimit={6}
      />
      <g className={etoileClassName}>
        <path d={RELVO_LOGO.etoile} fill={encre} />
      </g>
    </>
  );
}

export type RelvoLogoVariant = "full" | "inverted";

export function RelvoLogo({
  size = 32,
  variant = "full",
  className,
  title = "Relvo",
}: {
  size?: number;
  variant?: RelvoLogoVariant;
  className?: string;
  /** Libellé accessible ; `""` pour un logo purement décoratif. */
  title?: string;
}) {
  const disque = variant === "full" ? "currentColor" : BLANC;
  const encre = variant === "full" ? BLANC : "currentColor";
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <circle cx="50" cy="50" r="50" fill={disque} />
      <RelvoLogoTrace encre={encre} fond={disque} />
    </svg>
  );
}

/**
 * L'étoile du logo, seule, en `currentColor` : le signe de Relvo là où le logo
 * entier ne se lirait pas — dans une puce, à côté d'un mot, sous 20 px.
 * Toujours décorative : c'est le mot à côté d'elle qui dit « Relvo ».
 */
export function RelvoEtoile({
  size = 12,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="21.5 13 31 31"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path d={RELVO_LOGO.etoile} />
    </svg>
  );
}
