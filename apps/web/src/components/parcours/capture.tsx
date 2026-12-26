import Image from "next/image";
import { cn } from "@/lib/utils";

// UNE CAPTURE D'ÉCRAN DANS UN PARCOURS (M46.5, M46.7) — l'écran d'en face, tel
// qu'il s'affichera : une vraie capture, le geste à faire désigné dessus. Elle
// tient la place d'un dessin. Écrite une fois pour les pages de Google et pour
// celles de WhatsApp ; les images sont dans `public/parcours/`, toutes à la
// même taille.

export type CaptureDeParcours = {
  /** L'image, dans `public/parcours/`. */
  image: string;
  /** Ce qu'elle montre, pour qui ne la voit pas. */
  dit: string;
};

export function Capture({
  capture,
  premiere = false,
  petite = false,
}: {
  capture: CaptureDeParcours;
  /** La première se voit dès l'écran d'avant : elle arrive sans attendre. */
  premiere?: boolean;
  /**
   * À côté d'un texte, pas à la place d'un dessin (M51.11) : on la reconnaît,
   * on ne la lit pas.
   */
  petite?: boolean;
}) {
  return (
    <Image
      src={capture.image}
      alt={capture.dit}
      width={660}
      height={953}
      priority={premiere}
      className={cn(
        "h-auto shadow-souleve ring-1 ring-encre/15",
        petite
          ? "w-[104px] flex-none rounded-[10px]"
          : "max-h-full w-auto max-w-[286px] rounded-[22px]",
      )}
    />
  );
}
