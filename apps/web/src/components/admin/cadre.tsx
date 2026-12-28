import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Etat, Ton } from "@/lib/backoffice";
import { cn } from "@/lib/utils";

// LES BRIQUES DU BACKOFFICE (M52.1, planches `backlog/etudes/backoffice`) — au
// rendu de l'application : du verre posé sur le fond à halos, une encre, et un
// état qui se dit en un mot et une couleur. Rien ici ne compte : ces briques
// rendent ce que le domaine a mesuré.

/** Une carte en verre : ce qu'une page du backoffice empile. */
export function Carte({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("verre rounded-(--rayon-carte) p-3.5", className)}>
      {children}
    </section>
  );
}

/** La tête d'une carte : son nom, et à droite sur quoi elle porte. */
export function Tete({ nom, sous }: { nom: string; sous?: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-2.5">
      <h2 className="text-[15px] leading-5 font-extrabold text-encre">{nom}</h2>
      {sous ? (
        <span className="text-right text-[12.5px] leading-[17px] text-secondaire">
          {sous}
        </span>
      ) : null}
    </div>
  );
}

const FOND: Record<Ton, string> = {
  fait: "bg-fait-fond text-fait-texte",
  attente: "bg-attente-fond text-attente-texte",
  urgent: "bg-urgent/12 text-urgent-texte",
  neutre: "bg-fond-puce text-secondaire",
};
export const POINT: Record<Ton, string> = {
  fait: "bg-fait",
  attente: "bg-(--bilan-pression)",
  urgent: "bg-urgent",
  neutre: "bg-contour-doux",
};
export const TEXTE: Record<Ton, string> = {
  fait: "text-fait-texte",
  attente: "text-attente-texte",
  urgent: "text-urgent-texte",
  neutre: "text-secondaire",
};

/** Un état : un point, un mot — vert, ambre, rouge, ou gris quand il ne dit rien. */
export function Puce({ mot, ton, className }: Etat & { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-(--rayon-pilule) py-[3px] pr-2.5 pl-2 text-xs leading-4 font-bold whitespace-nowrap",
        FOND[ton],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("size-[7px] flex-none rounded-full", POINT[ton])}
      />
      {mot}
    </span>
  );
}

const TAILLES = {
  grand: "text-[34px] leading-[39px]",
  moyen: "text-[25px] leading-[30px]",
  petit: "text-[21px] leading-[26px]",
} as const;

/** Un chiffre, et son unité en plus petit. */
export function Chiffre({
  children,
  unite,
  taille = "moyen",
}: {
  children: React.ReactNode;
  unite?: string;
  taille?: keyof typeof TAILLES;
}) {
  return (
    <span
      className={cn(
        "font-extrabold tracking-[-0.02em] text-encre tabular-nums",
        TAILLES[taille],
      )}
    >
      {children}
      {unite ? <span className="ml-[3px] text-[0.56em]">{unite}</span> : null}
    </span>
  );
}

/** Une précision, sous un chiffre ou sous un graphique. */
export function Petit({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn("text-[12.5px] leading-[17px] text-secondaire", className)}
    >
      {children}
    </p>
  );
}

/** Une ligne « nom … valeur », sous un filet. */
export function LigneInfo({
  nom,
  ton,
  children,
}: {
  nom: string;
  ton?: Ton;
  children: React.ReactNode;
}) {
  return (
    <p className="flex items-baseline justify-between gap-3 border-t border-(--filet) py-[9px] text-[13.5px] leading-[18px]">
      <span className="text-secondaire">{nom}</span>
      <span
        className={cn("text-right font-bold", ton ? TEXTE[ton] : "text-encre")}
      >
        {children}
      </span>
    </p>
  );
}

/** Le début et la fin d'un axe, sous un graphique. */
export function Bornes({
  debut,
  milieu,
  fin,
}: {
  debut: string;
  milieu?: string;
  fin: string;
}) {
  return (
    <p
      aria-hidden
      className="mt-1 flex justify-between text-xs leading-4 text-secondaire"
    >
      <span>{debut}</span>
      {milieu ? <span>{milieu}</span> : null}
      <span>{fin}</span>
    </p>
  );
}

/** Ce qui manque à une carte, à la place de son graphique : aucun chiffre inventé. */
export function Manque({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2.5 text-[13px] leading-[19px] text-secondaire">
      {children}
    </p>
  );
}

/** Un widget de l'accueil : une carte entière qui s'ouvre d'un appui. */
export function Widget({
  href,
  nom,
  label,
  children,
  className,
}: {
  href: string;
  nom: string;
  /** Ce que le widget dit, en une phrase, pour qui ne le voit pas. */
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "verre flex flex-col rounded-(--rayon-carte) p-3.5 text-encre transition-transform duration-(--dur-presse) active:translate-y-px",
        className,
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-[15px] leading-5 font-extrabold">{nom}</span>
        <ChevronRight
          aria-hidden
          className="size-4 flex-none text-contour-doux"
          strokeWidth={2.4}
        />
      </span>
      {children}
    </Link>
  );
}

/** Un widget qui attend son fournisseur : son nom, et rien d'inventé. */
export function WidgetEnLecture({ nom }: { nom: string }) {
  return (
    <div className="verre flex min-h-[176px] flex-col rounded-(--rayon-carte) p-3.5">
      <span className="text-[15px] leading-5 font-extrabold text-encre">
        {nom}
      </span>
      <Petit className="mt-2">Lecture en cours…</Petit>
    </div>
  );
}
