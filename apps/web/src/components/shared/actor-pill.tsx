import type { Actor } from "@relvo/db";
import { RelvoEtoile } from "@/components/layout/relvo-logo";
import { cn } from "@/lib/utils";

// Triptyque d'acteurs Moi / Relvo / Externe (invariant produit n°2).
// Badge avec pastille : M (bleu) / l'étoile de Relvo (violet) / E (ambre).
// `system` est rare en UI ; on le rend comme Relvo (voix de l'agent).

const ACTOR_CONFIG: Record<
  Actor,
  { letter: string | null; label: string; pill: string; avatar: string }
> = {
  user: {
    letter: "M",
    label: "Moi",
    pill: "bg-(--blue-50) text-(--blue-800)",
    avatar: "bg-brand",
  },
  ai: {
    letter: null,
    label: "Relvo",
    pill: "bg-relvo-bg text-relvo",
    avatar: "bg-relvo",
  },
  contact: {
    letter: "E",
    label: "Externe",
    pill: "bg-(--amber-50) text-(--amber-800)",
    avatar: "bg-(--amber-600)",
  },
  system: {
    letter: null,
    label: "Relvo",
    pill: "bg-relvo-bg text-relvo",
    avatar: "bg-relvo",
  },
};

export function ActorPill({
  actor,
  label,
  className,
}: {
  actor: Actor;
  /** Libellé affiché (défaut : Moi / Relvo / Externe). */
  label?: string;
  className?: string;
}) {
  const cfg = ACTOR_CONFIG[actor];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-[7px] py-0.5 text-[11px] font-semibold",
        cfg.pill,
        className,
      )}
    >
      <span
        className={cn(
          "chiffre grid size-4 place-items-center rounded-full text-[11px] leading-none text-white",
          cfg.avatar,
        )}
      >
        {cfg.letter ?? <RelvoEtoile size={10} />}
      </span>
      {label ?? cfg.label}
    </span>
  );
}
