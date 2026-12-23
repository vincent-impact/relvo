import { TRACE_DU_CHEMIN } from "@/components/parcours/icones";
import type { IconeParametres } from "@/lib/parametres";
import { cn } from "@/lib/utils";

// Les icônes de la page Paramètres, au trait (planche `M-Menu`) : 24 px, trait
// de 1,8, bouts ronds. Décoratives — le nom de l'entrée est écrit à côté.
// Une boutique pour les activités — ce sont des entreprises —, un robot pour
// l'assistant : tranché par le dirigeant, la planche ne fait plus foi sur elles.

const TRACES: Record<IconeParametres, React.ReactNode> = {
  activites: (
    <>
      <path d="M4.5 4h15L21 9.5H3zM3 9.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M5 12.3V20h14v-7.7M10 20v-4.5h4V20" />
    </>
  ),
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
      <rect x="4.5" y="8" width="15" height="11.5" rx="3" />
      <path d="M12 8V4.6M2.5 12.6v2.6M21.5 12.6v2.6M9.4 12.6v1.8M14.6 12.6v1.8M9.8 16.6h4.4" />
      <circle cx="12" cy="3.6" r="1" />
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
