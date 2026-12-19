import type { Picto } from "@/components/shared/picto";

// CE QUE RELVO FERA, sur un écran de parcours (planches `B-Email-1`,
// `B-WhatsApp-3`) : quelques phrases, un pictogramme au trait chacune.

export function PointsDeParcours({
  points,
}: {
  points: readonly { Picto: Picto; phrase: string }[];
}) {
  return (
    <ul className="flex flex-col gap-3.5 px-1 pt-1">
      {points.map(({ Picto, phrase }) => (
        <li key={phrase} className="flex items-start gap-3">
          <Picto className="mt-0.5 size-5 flex-none text-relvo" />
          <span className="text-[15px] leading-[21px] font-bold">{phrase}</span>
        </li>
      ))}
    </ul>
  );
}
