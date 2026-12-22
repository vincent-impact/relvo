import { TRACE_DU_CHEMIN } from "@/components/parcours/icones";
import type { IconeParametres } from "@/lib/parametres";
import { cn } from "@/lib/utils";

// Les icônes de la page Paramètres, au trait (planche `M-Menu`) : 24 px, trait
// de 1,8, bouts ronds. Décoratives — le nom de l'entrée est écrit à côté.

const TRACES: Record<IconeParametres, React.ReactNode> = {
  activites: <path d="M5 21V4M5 5h12l-2.5 3.5L17 12H5" />,
  contacts: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M17.5 13.6A6 6 0 0 1 21 19" />
    </>
  ),
  bilan: <path d="M5 20V11M12 20V4M19 20v-6" />,
  parcours: TRACE_DU_CHEMIN,
  assistant: (
    <>
      <path d="M5 7h9M18 7h1M5 17h1M10 17h9" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  backoffice: (
    <path d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9.5-4.1-1.9-7-5.3-7-9.5V6zM9 12l2.2 2.2L15 10.5" />
  ),
};

function Trait({
  taille,
  epaisseur,
  children,
}: {
  taille: number;
  epaisseur: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="flex-none"
    >
      {children}
    </svg>
  );
}

export function IconeDeParametres({ icone }: { icone: IconeParametres }) {
  return (
    <Trait taille={24} epaisseur={1.8}>
      {TRACES[icone]}
    </Trait>
  );
}

/** Le chevron d'une ligne qui ouvre une page. */
export function Chevron({ className }: { className?: string } = {}) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex flex-none text-secondaire", className)}
    >
      <Trait taille={20} epaisseur={2.2}>
        <path d="M9 6l6 6-6 6" />
      </Trait>
    </span>
  );
}

/** La clé de la ligne « Mot de passe » du Profil (planche `M-Profil`). */
export function IconeCle() {
  return (
    <Trait taille={22} epaisseur={1.8}>
      <path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17v3h3l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2-2z" />
    </Trait>
  );
}

export function IconeDeconnexion() {
  return (
    <Trait taille={18} epaisseur={2}>
      <path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h9" />
    </Trait>
  );
}
