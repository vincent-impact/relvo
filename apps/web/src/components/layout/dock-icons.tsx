// Les icônes du dock — Accueil, Sujets, Conversations, Paramètres — au trait
// fin, telles que les planches du rendu les dessinent. Le trait s'épaissit sur
// l'onglet ouvert (1,8 → 2,2) : c'est, avec la couleur et la graisse du
// libellé, ce qui le désigne. 24 px, bouts ronds, jamais de remplissage.

type IconProps = { className?: string; ouvert?: boolean };

function Trait({
  ouvert = false,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={ouvert ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export function HouseIcon(props: IconProps) {
  return (
    <Trait {...props}>
      <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
    </Trait>
  );
}

export function SubjectsIcon(props: IconProps) {
  return (
    <Trait {...props}>
      <path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.5a3.5 3.5 0 0 0 7 0H20" />
    </Trait>
  );
}

export function ConversationsIcon(props: IconProps) {
  return (
    <Trait {...props}>
      <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
    </Trait>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <Trait {...props}>
      <path d="M10.21 5.34L10.63 2.80L13.37 2.80L13.79 5.34L15.45 6.02L17.53 4.52L19.48 6.47L17.98 8.55L18.66 10.21L21.20 10.63L21.20 13.37L18.66 13.79L17.98 15.45L19.48 17.53L17.53 19.48L15.45 17.98L13.79 18.66L13.37 21.20L10.63 21.20L10.21 18.66L8.55 17.98L6.47 19.48L4.52 17.53L6.02 15.45L5.34 13.79L2.80 13.37L2.80 10.63L5.34 10.21L6.02 8.55L4.52 6.47L6.47 4.52L8.55 6.02Z" />
      <circle cx="12" cy="12" r="3.1" />
    </Trait>
  );
}
