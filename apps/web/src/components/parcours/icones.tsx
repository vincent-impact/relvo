import type { IconeDeParcours } from "@/lib/parcours";

// Les icônes des parcours, au trait (planches `B-Retrouver-Plus`,
// `B-Decouvrir-6`) : trait de 1,8, bouts ronds. Décoratives — le nom du
// parcours est écrit à côté.

const TRACES: Record<IconeDeParcours, React.ReactNode> = {
  decouvrir: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  activite: <path d="M5 21V4M5 5h12l-2.5 3.5L17 12H5" />,
  boite: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  whatsapp: (
    <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
  ),
  installer: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 17.5h2" />
    </>
  ),
  nouveaute: (
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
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

export function IconeDeParcours({
  icone,
  taille = 24,
}: {
  icone: IconeDeParcours;
  taille?: number;
}) {
  return (
    <Trait taille={taille} epaisseur={1.8}>
      {TRACES[icone]}
    </Trait>
  );
}

/** Un chemin entre deux points : le tracé du signe des parcours. */
export const TRACE_DU_CHEMIN = (
  <>
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="6" r="2.5" />
    <path d="M8.5 18H14a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h5.5" />
  </>
);

/** Le signe des parcours — un chemin entre deux points —, devant leur nom. */
export function SigneDeParcours() {
  return (
    <Trait taille={16} epaisseur={2.2}>
      {TRACE_DU_CHEMIN}
    </Trait>
  );
}
