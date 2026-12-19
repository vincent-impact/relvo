import type { Efficacite, Elan, Performance } from "@relvo/db";
import {
  ANNEAU,
  JAUGE,
  MOTS_DU_BILAN,
  aiguilleDeLaJauge,
  avecSigne,
  barresDeLElan,
  direDeLElan,
  direDeLHabitude,
  direDePlusTard,
  direDesFaites,
  direDuRythme,
  estAJour,
  tourDeLAnneau,
} from "@/lib/bilan";
import { cn } from "@/lib/utils";

// LES TROIS INDICATEURS DU BILAN (M47.7, planches `M-Bilan`, `M-Bilan-AJour`,
// `M-Bilan-Largue`) — l'efficacité en anneau, la performance en jauge, l'élan
// en six barres. Purs : ils rendent ce que le domaine a mesuré (`lireLeBilan`),
// et leurs mots et leur géométrie viennent de `lib/bilan.ts`.
//
// Sans matière, une carte dit ce qui lui manque et ne montre AUCUN chiffre
// (M47.9) : un anneau à zéro serait un chiffre.
//
// Les trois couleurs qui ne servent qu'ici : `--bilan-pression`,
// `--bilan-avance`, `--bilan-etoile`.

const CARTE = "verre rounded-(--rayon-ligne)";
const NOM = "text-[15px] leading-5 font-extrabold text-encre";
const SOUS = "text-xs leading-[17px] text-secondaire";
const CHIFFRE =
  "text-[25px] font-extrabold tracking-[-0.02em] text-encre tabular-nums";

/** Ce qui manque à une carte, à la place de son chiffre. */
function Manque({ children }: { children: string }) {
  return (
    <p className="mt-3 text-[13px] leading-[19px] text-secondaire">
      {children}
    </p>
  );
}

function Indicateur({
  nom,
  sous,
  children,
}: {
  nom: string;
  sous: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        CARTE,
        "flex flex-col items-center px-2.5 py-3 text-center",
      )}
    >
      <h2 className={NOM}>{nom}</h2>
      <p className={SOUS}>{sous}</p>
      {children}
    </section>
  );
}

/** L'efficacité : la part faite en anneau — verte quand on est à jour. */
export function CarteEfficacite({ efficacite }: { efficacite: Efficacite }) {
  const m = MOTS_DU_BILAN.efficacite;
  if (efficacite.part === null) {
    return (
      <Indicateur nom={m.nom} sous={m.sous}>
        <Manque>{m.manque}</Manque>
      </Indicateur>
    );
  }
  const { trace, tour } = tourDeLAnneau(efficacite.part);
  const centre = ANNEAU.cote / 2;
  const plusTard = direDePlusTard(efficacite);
  return (
    <Indicateur nom={m.nom} sous={m.sous}>
      <span
        role="img"
        aria-label={`${m.nom} : ${efficacite.part} % du travail achevé`}
        className="relative mt-2 block size-[104px] flex-none"
      >
        <svg
          aria-hidden="true"
          width={ANNEAU.cote}
          height={ANNEAU.cote}
          viewBox={`0 0 ${ANNEAU.cote} ${ANNEAU.cote}`}
        >
          <circle
            cx={centre}
            cy={centre}
            r={ANNEAU.rayon}
            fill="none"
            className="stroke-relvo/15"
            strokeWidth={ANNEAU.trait}
          />
          {trace > 0 ? (
            <circle
              cx={centre}
              cy={centre}
              r={ANNEAU.rayon}
              fill="none"
              stroke={
                estAJour(efficacite.part)
                  ? "var(--bilan-avance)"
                  : "var(--relvo)"
              }
              strokeWidth={ANNEAU.trait}
              strokeLinecap="round"
              strokeDasharray={`${trace.toFixed(1)} ${tour.toFixed(1)}`}
              transform={`rotate(-90 ${centre} ${centre})`}
            />
          ) : null}
        </svg>
        <span
          className={cn(CHIFFRE, "absolute inset-0 grid place-items-center")}
        >
          <span>
            {efficacite.part}
            <span className="ml-0.5 text-sm">%</span>
          </span>
        </span>
      </span>
      <p className="mt-2 text-[13px] leading-[18px] font-bold text-encre">
        {direDesFaites(efficacite)}
      </p>
      {plusTard ? <p className={SOUS}>{plusTard}</p> : null}
    </Indicateur>
  );
}

/** La performance : l'écart à sa propre moyenne, en jauge — orangée quand on est en deçà. */
export function CartePerformance({
  performance,
}: {
  performance: Performance | null;
}) {
  const m = MOTS_DU_BILAN.performance;
  if (!performance) {
    return (
      <Indicateur nom={m.nom} sous={m.sous}>
        <Manque>{m.manque}</Manque>
      </Indicateur>
    );
  }
  const aiguille = aiguilleDeLaJauge(performance.ecart);
  const couleur =
    performance.ecart < 0 ? "var(--bilan-pression)" : "var(--relvo)";
  const haut = JAUGE.cy - JAUGE.rayon;
  const ecart = avecSigne(performance.ecart);
  return (
    <Indicateur nom={m.nom} sous={m.sous}>
      <span
        role="img"
        aria-label={`${m.nom} : ${ecart} % par rapport à votre moyenne`}
        className="relative mt-2 block h-[104px] w-[124px] flex-none"
      >
        <svg
          aria-hidden="true"
          width={JAUGE.largeur}
          height={JAUGE.hauteur}
          viewBox={`0 0 ${JAUGE.largeur} ${JAUGE.hauteur}`}
        >
          <path
            d={`M${JAUGE.cx - JAUGE.rayon} ${JAUGE.cy}A${JAUGE.rayon} ${JAUGE.rayon} 0 0 1 ${JAUGE.cx + JAUGE.rayon} ${JAUGE.cy}`}
            fill="none"
            className="stroke-relvo/15"
            strokeWidth="11"
            strokeLinecap="round"
          />
          {performance.ecart !== 0 ? (
            <path
              d={`M${JAUGE.cx} ${haut}A${JAUGE.rayon} ${JAUGE.rayon} 0 0 ${aiguille.sens} ${aiguille.x} ${aiguille.y}`}
              fill="none"
              stroke={couleur}
              strokeWidth="11"
              strokeLinecap="round"
            />
          ) : null}
          {/* Le repère : votre moyenne. */}
          <path
            d={`M${JAUGE.cx} ${haut - 9}V${haut + 9}`}
            className="stroke-encre"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            cx={aiguille.x}
            cy={aiguille.y}
            r="7.5"
            className="fill-white"
            stroke={couleur}
            strokeWidth="3.4"
          />
        </svg>
        <span
          className={cn(
            CHIFFRE,
            "absolute inset-x-0 top-[52px] text-center leading-[30px]",
          )}
        >
          {ecart}
          <span className="ml-0.5 text-sm">%</span>
        </span>
      </span>
      <p className="mt-2 text-[13px] leading-[18px] font-bold text-encre">
        {direDuRythme(performance)}
      </p>
      <p className={SOUS}>{direDeLHabitude(performance)}</p>
    </Indicateur>
  );
}

const ETOILE =
  "M12.00 2.60L14.70 8.88L21.51 9.51L16.37 14.02L17.88 20.69L12.00 17.20L6.12 20.69L7.63 14.02L2.49 9.51L9.30 8.88Z";

/** L'étoile d'une semaine finie sans retard. */
export function Etoile({ taille }: { taille: number }) {
  return (
    <svg
      aria-hidden="true"
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      className="flex-none"
      fill="var(--bilan-etoile)"
      stroke="var(--bilan-etoile)"
      strokeWidth={1.8}
      strokeLinejoin="round"
    >
      <path d={ETOILE} />
    </svg>
  );
}

/** La moyenne : un trait en tirets — tracé, pas un bord (le pointillé est la ligne « Ajouter »). */
export function Tirets({
  className,
  style,
}: {
  className: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg aria-hidden="true" height="2" className={className} style={style}>
      <line
        x1="0"
        y1="1"
        x2="100%"
        y2="1"
        className="stroke-encre/40"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
    </svg>
  );
}

/** L'élan : six semaines de tâches résolues, leur moyenne, l'étoile. */
export function CarteElan({ elan }: { elan: Elan | null }) {
  const m = MOTS_DU_BILAN.elan;
  const tete = (
    <p className="flex items-baseline justify-between gap-3">
      <span className={NOM}>{m.nom}</span>
      <span className="text-[12.5px] text-secondaire">{m.sous}</span>
    </p>
  );
  if (!elan) {
    return (
      <section className={cn(CARTE, "px-3.5 py-3")}>
        {tete}
        <Manque>{m.manque}</Manque>
      </section>
    );
  }
  const { barres, bas } = barresDeLElan(elan);
  return (
    <section className={cn(CARTE, "px-3.5 py-3")}>
      {tete}
      <div
        role="img"
        aria-label={direDeLElan(elan)}
        className="relative mt-0.5 grid grid-cols-6"
      >
        <Tirets className="absolute inset-x-0 w-full" style={{ bottom: bas }} />
        {barres.map((b) => (
          <span
            key={b.dire}
            className="flex h-[108px] flex-col items-center justify-end gap-[3px]"
          >
            <span className="flex h-4">
              {b.etoile ? <Etoile taille={14} /> : null}
            </span>
            <span className="text-xs font-bold text-encre tabular-nums">
              {b.n}
            </span>
            <span
              className={cn(
                "w-[26px] rounded-(--rayon-case)",
                b.enCours ? "bg-relvo" : "bg-relvo/40",
              )}
              style={{ height: b.hauteur }}
            />
            <span
              className={cn(
                "text-[10.5px] leading-[14px] whitespace-nowrap",
                b.enCours ? "font-extrabold text-encre" : "text-secondaire",
              )}
            >
              {b.dire}
            </span>
          </span>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs leading-[18px] text-secondaire">
        <Etoile taille={13} />
        <span>{m.etoile}</span>
        <Tirets className="ml-auto w-[18px] flex-none" />
        <span>{m.moyenne}</span>
      </p>
    </section>
  );
}
