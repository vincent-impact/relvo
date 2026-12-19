import { RelvoLogo } from "@/components/layout/relvo-logo";
import { cn } from "@/lib/utils";

// UN DESSIN À MAIN LEVÉE (M46.3, 01-tokens « Les dessins à main levée ») — le
// trait d'encre un peu tremblé et les aplats décalés des parcours. Les tracés
// sont REPRIS DES PLANCHES de l'étude, tels quels (`dessins/*.ts`) : leur
// tremblé vient d'une graine fixe, on ne les retouche pas à la main. Seules
// leurs couleurs ont changé de forme — ce sont les tokens du rendu.
//
// Le logo, quand un dessin le porte, n'est pas dans le tracé : il se pose
// par-dessus, depuis son seul composant.

export type Dessin = {
  /** Ce que le dessin montre, pour qui ne le voit pas. */
  dire: string;
  /** Sa boîte (`viewBox`). */
  cadre: string;
  /** Où poser le logo de Relvo, dans les unités de la boîte. */
  logo?: { x: number; y: number; taille: number };
  /** Le tracé : le contenu du `<svg>`, repris de la planche. */
  trace: string;
};

export function DessinALaMain({
  dessin,
  className,
}: {
  dessin: Dessin;
  className?: string;
}) {
  return (
    <svg
      role="img"
      aria-label={dessin.dire}
      viewBox={dessin.cadre}
      className={cn("block h-auto max-h-full w-full", className)}
    >
      <g dangerouslySetInnerHTML={{ __html: dessin.trace }} />
      {dessin.logo ? (
        <g transform={`translate(${dessin.logo.x} ${dessin.logo.y})`}>
          <RelvoLogo
            size={dessin.logo.taille}
            title=""
            className="text-relvo"
          />
        </g>
      ) : null}
    </svg>
  );
}
