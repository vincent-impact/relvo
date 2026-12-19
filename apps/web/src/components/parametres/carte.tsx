import { cn } from "@/lib/utils";

// UNE CARTE DE RÉGLAGE (M44.3, planche `M-Assistant`) — en verre : son nom en
// gras, ce qui se règle à droite (un interrupteur, un chiffre), puis la phrase
// de Relvo qui dit ce que cela change. Une carte, un réglage.

export function CarteDeReglage({
  titre,
  reglage,
  mot,
  children,
  suite,
  className,
}: {
  titre: string;
  /** À droite du nom : l'interrupteur, ou le chiffre. */
  reglage?: React.ReactNode;
  /** La phrase de Relvo, sous le nom. */
  mot?: string;
  children?: React.ReactNode;
  /** Sous la phrase : le geste qu'elle appelle. */
  suite?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "verre rounded-(--rayon-ligne) py-3.5 pr-3.5 pl-4",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 flex-1 text-[16px] leading-[22px] font-extrabold text-encre">
          {titre}
        </h2>
        {reglage}
      </div>
      {children}
      {mot ? (
        <p className="mt-1.5 text-[13.5px] leading-[19px] text-secondaire">
          {mot}
        </p>
      ) : null}
      {suite ? <div className="mt-3">{suite}</div> : null}
    </section>
  );
}
