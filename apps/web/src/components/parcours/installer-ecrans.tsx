import { RelvoLogo } from "@/components/layout/relvo-logo";
import { MOTS_D_INSTALLER as MOTS } from "@/lib/parcours-installer";
import { cn } from "@/lib/utils";

// LES DESSINS D'« INSTALLER RELVO » (M46.8, planches `B-Installer-*`) — ce que
// le téléphone montrera, redessiné : l'icône posée sur l'écran d'accueil, la
// barre de Safari, la feuille de partage. Ce qu'il faut toucher est cerné de
// violet ; le reste est gris. Décoratifs : le titre de l'écran dit le geste.

function Trait({
  taille = 24,
  epaisseur = 2,
  children,
}: {
  taille?: number;
  epaisseur?: number;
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

/** Où se pose l'icône de Relvo : la septième case de l'écran d'accueil. */
const CASES = 12;
const CASE_DE_RELVO = 6;

/** L'écran d'accueil du téléphone, l'icône de Relvo posée parmi les autres. */
export function IconeSurLEcranDAccueil() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-[repeat(4,58px)] items-start gap-x-5 gap-y-[22px]"
    >
      {Array.from({ length: CASES }, (_, i) =>
        i === CASE_DE_RELVO ? (
          <span key={i} className="flex flex-col items-center gap-1.5">
            <span className="grid size-[58px] place-items-center overflow-hidden rounded-(--rayon-champ) bg-relvo text-relvo ring-[7px] ring-relvo/15">
              <RelvoLogo size={58} title="" />
            </span>
            <span className="text-xs leading-4 font-bold">{MOTS.nom}</span>
          </span>
        ) : (
          <span key={i} className="size-[58px] rounded-xl bg-white/60" />
        ),
      )}
    </div>
  );
}

const BOUTONS_DE_SAFARI = [
  { cle: "retour", trace: <path d="M15 6l-6 6 6 6" /> },
  { cle: "avant", trace: <path d="M9 6l6 6-6 6" /> },
  {
    cle: "partager",
    trace: <path d="M12 15V4M8 7.5L12 4l4 3.5M7 11H5.5v9h13v-9H17" />,
  },
  {
    cle: "signets",
    trace: (
      <path d="M5 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H5zM19 5h-6a2 2 0 0 0-2 2" />
    ),
  },
  {
    cle: "onglets",
    trace: (
      <>
        <rect x="5" y="8" width="11" height="11" rx="2.5" />
        <path d="M9 5h8a2 2 0 0 1 2 2v8" />
      </>
    ),
  },
] as const;

/** La barre de Safari : le bouton Partager, cerné. */
export function BarreDeSafari() {
  return (
    <div aria-hidden className="flex w-full max-w-[342px] flex-col gap-2.5">
      <div className="grid h-11 place-items-center rounded-(--rayon-champ) bg-white text-[15px] font-semibold">
        {MOTS.hote}
      </div>
      <div className="flex h-[60px] items-center justify-between rounded-(--rayon-ligne) bg-white px-2">
        {BOUTONS_DE_SAFARI.map((b) => (
          <span
            key={b.cle}
            className={cn(
              "grid size-11 place-items-center rounded-full",
              b.cle === "partager"
                ? "bg-relvo-voile text-relvo ring-[3px] ring-relvo"
                : "text-contour",
            )}
          >
            <Trait>{b.trace}</Trait>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Le signe de chaque ligne de la feuille, dans l'ordre de `lignes`. */
const SIGNES_DE_LA_FEUILLE = [
  {
    trace: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2.5" />
        <path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" />
      </>
    ),
  },
  {
    trace: (
      <path d="M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7L12 17l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />
    ),
  },
  {
    trace: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <path d="M12 8.5v7M8.5 12h7" />
      </>
    ),
  },
  {
    trace: (
      <path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z" />
    ),
  },
] as const;

/** La feuille de partage : « Sur l'écran d'accueil », cerné. */
export function FeuilleDePartage() {
  return (
    <div
      aria-hidden
      className="flex w-full max-w-[326px] flex-col rounded-(--rayon-carte) bg-white p-1.5 shadow-carte"
    >
      {MOTS.ecranDAccueil.lignes.map((ligne, i, toutes) => {
        const aToucher = ligne === MOTS.ecranDAccueil.aToucher;
        return (
          <span
            key={ligne}
            className={cn(
              "flex h-13 items-center justify-between px-4 text-base",
              aToucher
                ? "rounded-(--rayon-champ) bg-relvo-voile font-extrabold text-relvo-texte ring-2 ring-relvo ring-inset"
                : "font-semibold",
              // Un filet entre deux lignes ordinaires, jamais contre la cernée.
              !aToucher &&
                i < toutes.length - 1 &&
                toutes[i + 1] !== MOTS.ecranDAccueil.aToucher &&
                "border-b border-filet",
            )}
          >
            {ligne}
            <span className={aToucher ? "text-relvo" : "text-contour"}>
              <Trait taille={22} epaisseur={1.9}>
                {SIGNES_DE_LA_FEUILLE[i]?.trace}
              </Trait>
            </span>
          </span>
        );
      })}
    </div>
  );
}
