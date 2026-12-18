import Link from "next/link";
import type { EchangeDeLHistorique } from "@/lib/relvo-portail";

// UN ÉCHANGE PASSÉ, EN UNE LIGNE (M43.1, M43.4, planches `R-Calme`,
// `R-Historique`) — la même sous « Derniers échanges » du portail et dans
// l'historique : son nom, ce qui en est sorti dessous, et quand, à droite. Un
// appui le rouvre pour le relire.

export function LigneDEchange({ echange }: { echange: EchangeDeLHistorique }) {
  return (
    <Link
      href={echange.href}
      className="verre flex min-h-[58px] items-center gap-3 rounded-(--rayon-ligne) py-[9px] pr-3 pl-3.5 transition-transform duration-(--dur-presse) active:translate-y-px"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-5 font-bold text-encre">
          {echange.titre}
        </span>
        <span className="block truncate text-[12px] leading-[17px] text-secondaire">
          {echange.resume}
        </span>
      </span>
      <span className="flex-none text-[12px] leading-4 text-secondaire">
        {echange.quand}
      </span>
    </Link>
  );
}

/** Une suite d'échanges passés. */
export function ListeDEchanges({
  echanges,
  className,
}: {
  echanges: EchangeDeLHistorique[];
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      {echanges.map((e) => (
        <LigneDEchange key={e.cle} echange={e} />
      ))}
    </div>
  );
}
