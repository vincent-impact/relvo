import { CarteDeReglage } from "@/components/parametres/carte";
import { carteDeLEspace } from "@/lib/assistant";
import { cn } from "@/lib/utils";

// L'ESPACE (M25.7 ; M44.3, planches `M-Assistant`, `M-Assistant-Limites`) — ce
// que les pièces gardées occupent, contre le quota du compte : un pourcentage,
// jamais des octets ni des euros (invariant n° 38). Plein, le chiffre et la
// jauge passent au rouge, et la phrase dit ce qui change : rien ne se perd,
// les nouvelles pièces ne sont plus gardées d'office.

export function CarteEspace({
  espace,
}: {
  /** La part du quota de stockage consommée — la mesure de la garde. */
  espace: { pourcent: number; plein: boolean };
}) {
  const carte = carteDeLEspace(espace);
  return (
    <CarteDeReglage
      titre="Espace"
      mot={carte.mot}
      className="pr-4"
      reglage={
        <p
          className={cn(
            "chiffre flex-none text-[15px] leading-[22px] font-extrabold",
            carte.plein ? "text-urgent" : "text-relvo-texte",
          )}
        >
          {carte.chiffre}
        </p>
      }
    >
      <span
        role="img"
        aria-label={carte.dire}
        className="mt-2 block h-1.5 overflow-hidden rounded-full bg-relvo/18"
      >
        <span
          className={cn(
            "block h-full rounded-full",
            carte.plein ? "bg-urgent" : "bg-relvo",
          )}
          style={{ width: `${carte.pourcent}%` }}
        />
      </span>
    </CarteDeReglage>
  );
}
