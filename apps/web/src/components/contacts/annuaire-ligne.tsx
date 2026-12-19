import type { PointDActivite } from "@/lib/contacts";

// LES PIÈCES D'UNE LIGNE DE L'ANNUAIRE (M44.5, M44.6) — un contact et un
// groupe ont la même ligne : un disque violet pâle, un nom en gras, une ligne
// dessous, et au bout ce qui la situe — des points d'activité, une étiquette.

/** Les points d'activité au bout d'une ligne ; leurs noms pour qui ne les voit pas. */
export function PointsDActivite({ points }: { points: PointDActivite[] }) {
  if (points.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={points.map((p) => p.nom).join(", ")}
      className="flex flex-none gap-1"
    >
      {points.map((p) => (
        <span
          key={p.nom}
          className="size-2.5 rounded-full"
          style={{ background: p.couleur }}
        />
      ))}
    </span>
  );
}

/** La ligne d'un contact ou d'un groupe : un disque, un nom, une ligne dessous, ce qui la termine. */
export const LIGNE_D_ANNUAIRE =
  "flex min-h-[58px] w-full items-center gap-3 border-t border-filet px-3 py-2 text-left first:border-t-0";

/** Une étiquette au bout d'une ligne : « À compléter », « Ignoré ». Elle dit un état, elle ne se touche pas. */
export const ETIQUETTE_D_ANNUAIRE =
  "flex h-6 flex-none items-center rounded-full bg-fond-puce px-[9px] text-[12px] font-bold text-secondaire";

export const DISQUE_D_ANNUAIRE =
  "grid size-10 flex-none place-items-center rounded-full bg-relvo-pale text-[14px] font-extrabold text-relvo-texte";
