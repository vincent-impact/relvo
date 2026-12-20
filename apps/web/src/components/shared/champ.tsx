import { useId } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// LE CHAMP D'UN FORMULAIRE (02-composants, « Un champ nommé » ; planches
// `M-Profil`, `E-Changer`, `M-Contact-Modifier`) — son nom au-dessus, en petit
// et en gras ; le champ blanc, 52 px, cerné d'un filet qui passe au violet
// quand on y tape, au rouge quand il est refusé ; ce qu'on y écrit à 16 px
// (en dessous, Safari zoome au toucher). À droite du nom, un lien quand le
// champ en appelle un (« Oublié ? ») ; dessous, une aide ou le refus.

export const CHAMP =
  "h-13 rounded-(--rayon-bloc) border-2 border-filet-plein bg-white px-3.5 py-0 text-[16px] font-bold text-encre-feuille placeholder:font-semibold placeholder:text-contour focus-visible:border-relvo focus-visible:ring-0 aria-invalid:border-urgent aria-invalid:ring-0 md:text-[16px]";

/** Le nom d'un champ, ou d'un groupe de puces qui en tient lieu. */
export const NOM_DE_CHAMP =
  "flex items-baseline justify-between px-1 pb-1 text-[12px] leading-[17px] font-extrabold text-secondaire";

export function Champ({
  label,
  lien,
  aide,
  erreur,
  refuse = false,
  className,
  id,
  ...props
}: React.ComponentProps<"input"> & {
  label: string;
  /** À droite du nom : un lien court. */
  lien?: React.ReactNode;
  /** Sous le champ : ce qu'il attend. */
  aide?: string;
  /** Sous le champ, à la place de l'aide : pourquoi il est refusé. */
  erreur?: string | null;
  /** Refusé sans phrase à lui : un bandeau l'a déjà dit (planche `E-Connexion-Erreur`). */
  refuse?: boolean;
}) {
  const auto = useId();
  const champ = id ?? auto;
  const dessous = `${champ}-dessous`;
  return (
    <div className={cn("min-w-0 flex-1", className)}>
      <div className={NOM_DE_CHAMP}>
        <label htmlFor={champ}>{label}</label>
        {lien}
      </div>
      <Input
        id={champ}
        aria-invalid={erreur || refuse ? true : undefined}
        aria-describedby={erreur || aide ? dessous : undefined}
        className={CHAMP}
        {...props}
      />
      {erreur ? (
        <p
          id={dessous}
          role="alert"
          className="px-1 pt-1.5 text-[12.5px] leading-[18px] font-semibold text-urgent-texte"
        >
          {erreur}
        </p>
      ) : aide ? (
        <p
          id={dessous}
          className="px-1 pt-1.5 text-[12.5px] leading-[18px] text-secondaire"
        >
          {aide}
        </p>
      ) : null}
    </div>
  );
}
