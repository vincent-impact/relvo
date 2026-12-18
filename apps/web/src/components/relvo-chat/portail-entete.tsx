import Link from "next/link";
import { X } from "lucide-react";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { Clock, SlidersHorizontal } from "@/components/shared/picto";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";

// L'EN-TÊTE DU PORTAIL DE RELVO (M43.1, planches `R-Nouveau`, `R-Fil`) — posé
// sur le fond de la page, sans ciel : la croix referme l'échange et rend la
// page d'où l'on vient, puis le signe de Relvo et son nom, et à droite les
// deux pages qu'on ouvre d'ici — l'historique et les instructions qui valent
// partout. Rien d'autre : un nouvel échange se commence depuis l'historique.

export function PortailEntete({ fermer }: { fermer: string }) {
  return (
    <header
      className="flex flex-none items-center gap-2 px-4"
      style={{ paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)" }}
    >
      <Link
        href={fermer}
        aria-label="Fermer l’échange"
        className={BOUTON_D_ENTETE}
      >
        <X className="size-[22px]" strokeWidth={2.4} />
      </Link>
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <RelvoLogo size={32} className="text-relvo" title="" />
        <h1 className="truncate text-[17px] leading-[22px] font-extrabold text-encre">
          Relvo
        </h1>
      </span>
      <Link
        href="/relvo/historique"
        aria-label="Historique"
        className={BOUTON_D_ENTETE}
      >
        <Clock className="size-[22px]" />
      </Link>
      <Link
        href="/relvo/instructions"
        aria-label="Vos instructions"
        className={BOUTON_D_ENTETE}
      >
        <SlidersHorizontal className="size-[22px]" />
      </Link>
    </header>
  );
}
