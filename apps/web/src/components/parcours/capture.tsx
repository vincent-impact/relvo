import Image from "next/image";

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
}: {
  capture: CaptureDeParcours;
  /** La première se voit dès l'écran d'avant : elle arrive sans attendre. */
  premiere?: boolean;
}) {
  return (
    <Image
      src={capture.image}
      alt={capture.dit}
      width={660}
      height={953}
      priority={premiere}
      className="h-auto max-h-full w-auto max-w-[286px] rounded-[22px] shadow-souleve ring-1 ring-encre/15"
    />
  );
}
