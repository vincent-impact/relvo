"use client";

import { type Picto } from "@/components/shared/picto";
import { cn } from "@/lib/utils";

// SegTabs — les ONGLETS d'une page (02-composants, « Un onglet est souligné »).
// Une rangée de mots à parts égales sur un filet ; l'onglet ouvert est en gras
// et SOULIGNÉ d'un trait violet de 3 px — jamais rempli : un aplat violet est
// une action, et un onglet ne doit pas ressembler à un bouton. Un compteur suit
// le mot, dans une pastille. Présentationnel et contrôlé (l'état vit dans le
// parent).
//
// `overlap` : la rangée est posée sur le ciel d'un écran pas encore reconstruit.
// Elle y prend une carte en verre, sans quoi ses mots se liraient sur du violet.
//
// Mode `iconOnly` : l'icône et son mot dessous, pour tenir quatre entrées. Le
// compteur est un BADGE posé sur l'icône, dans son coin haut droit ; le point
// rouge du non-lu tient le coin haut gauche.
//
// Mode `fort` : l'icône à côté du mot.
//
// Mode `etale` (la fiche d'un sujet, planches `F-*`) : chaque mot garde sa
// largeur et la rangée les répartit d'un bord à l'autre, le trait sous le mot
// et son compte. Le compte fait alors partie du mot — « Document 0 » — : il se
// dit toujours, zéro compris, et un point rouge le suit quand il y a du nouveau.

export type SegTabOption = {
  value: string;
  label: string;
  count?: number;
  /**
   * Teinte du compteur. Par défaut, gris neutre : un simple dénombrement.
   * `relvo` : violet — « ce qui t'attend ici » (pastilles de Conversations),
   * qu'il s'agisse d'un stock à trier ou de ce que Relvo a rangé depuis le
   * dernier passage. Sur l'onglet actif, la teinte s'efface dans le violet.
   */
  countTone?: "neutral" | "relvo";
  /**
   * Point ROUGE « il y a du nouveau », posé sur l'icône (mode `iconOnly`) ou
   * après le compte (mode `etale`). Signal
   * indépendant du compteur : le compteur dit COMBIEN d'éléments (homogène avec
   * les autres onglets), le point dit QU'il y a du non-lu.
   */
  dot?: boolean;
  /** Icône de l'onglet — requise en mode `iconOnly`, posée à côté du mot sinon. */
  icon?: Picto;
};

export function SegTabs({
  options,
  value,
  onValueChange,
  overlap = false,
  iconOnly = false,
  fort = false,
  etale = false,
  libelle,
  className,
}: {
  options: SegTabOption[];
  value: string;
  onValueChange: (value: string) => void;
  overlap?: boolean;
  /** N'affiche que les icônes (gain d'espace horizontal — fiche Sujet). */
  iconOnly?: boolean;
  /** Les mots plus grands, la carte portée plus haut. */
  fort?: boolean;
  /** Les mots à leur largeur, répartis ; leur compte toujours dit. */
  etale?: boolean;
  /** Ce que ces onglets découpent, pour un lecteur d'écran. */
  libelle?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={libelle}
      className={cn(
        etale ? "flex justify-between" : "grid",
        overlap
          ? "verre relative z-3 mx-4 -mt-7.5 overflow-hidden rounded-(--rayon-ligne) px-1.5"
          : "border-b border-filet-fort",
        className,
      )}
      style={
        etale
          ? undefined
          : {
              gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
            }
      }
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={iconOnly ? opt.label : undefined}
            title={iconOnly ? opt.label : undefined}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              "relative flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap transition-colors",
              iconOnly
                ? "h-[58px] px-1"
                : etale
                  ? "h-[46px] flex-none"
                  : "h-11 px-1.5",
              etale ? "text-[15px]" : "text-[14.5px]",
              active
                ? "font-extrabold text-encre"
                : "font-semibold text-secondaire",
              // L'onglet ouvert est SOULIGNÉ d'un trait violet, jamais rempli.
              active && "shadow-[inset_0_-3px_0_var(--relvo)]",
            )}
          >
            {iconOnly && Icon ? (
              // L'icône, et son mot dessous : quatre icônes sans mot se devinent,
              // elles ne se lisent pas.
              <span className="flex flex-col items-center gap-1">
                <span className="relative">
                  <Icon className="size-[20px]" />
                  {/* Un compteur à ZÉRO ne s'affiche pas : un badge « 0 »
                      n'informe de rien. */}
                  {typeof opt.count === "number" && opt.count > 0 ? (
                    <span
                      className={cn(
                        "chiffre absolute -top-1.5 left-[calc(100%-7px)] flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none text-white ring-2 ring-white",
                        opt.countTone === "relvo" || active
                          ? "bg-relvo"
                          : "bg-secondaire",
                      )}
                    >
                      {opt.count}
                    </span>
                  ) : null}
                  {opt.dot ? (
                    <span className="absolute -top-1 -left-1.5 size-[9px] rounded-full bg-urgent ring-2 ring-white" />
                  ) : null}
                </span>
                <span className="text-[12px] leading-none">{opt.label}</span>
              </span>
            ) : (
              <>
                {fort && Icon ? (
                  <Icon aria-hidden className="size-[18px] flex-none" />
                ) : null}
                <span className="truncate">{opt.label}</span>
              </>
            )}
            {/* Un compteur à ZÉRO ne s'affiche pas : trois pastilles dont deux à
                « 0 » n'informent de rien et encombrent la rangée. */}
            {!iconOnly &&
            typeof opt.count === "number" &&
            (opt.count > 0 || etale) ? (
              <span
                className={cn(
                  "chiffre inline-flex h-5 min-w-5 flex-none items-center justify-center rounded-full px-1.5 text-[11.5px]",
                  opt.countTone === "relvo"
                    ? "bg-relvo text-white"
                    : active
                      ? "bg-relvo-pale text-relvo-texte"
                      : "bg-filet text-secondaire",
                )}
              >
                {opt.count}
              </span>
            ) : null}
            {etale && opt.dot ? (
              <span className="size-2 flex-none rounded-full bg-urgent">
                <span className="sr-only">Du nouveau</span>
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
