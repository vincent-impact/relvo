// L'APPAREIL ET L'INSTALLATION (M46.8), côté navigateur : Relvo est-il ouvert
// depuis son icône, et le navigateur offre-t-il d'installer d'un geste ?
//
// L'offre du navigateur (`beforeinstallprompt`, Chrome et ses cousins) arrive
// UNE FOIS, peu après le chargement, bien avant qu'on ouvre le parcours : la
// coquille l'écoute dès le départ (`layout/ecoute-installation.tsx`) et elle se
// garde ici. Safari n'en a pas — sur iPhone, ce sont trois gestes.

type Offre = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let offre: Offre | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

/** À poser une fois, au plus tôt. Rend de quoi se retirer. */
export function ecouterLInstallation(): () => void {
  const garder = (e: Event) => {
    // Sans cela, Chrome montre sa propre bannière : c'est le parcours qui propose.
    e.preventDefault();
    offre = e as Offre;
    prevenir();
  };
  const oublier = () => {
    offre = null;
    prevenir();
  };
  window.addEventListener("beforeinstallprompt", garder);
  window.addEventListener("appinstalled", oublier);
  return () => {
    window.removeEventListener("beforeinstallprompt", garder);
    window.removeEventListener("appinstalled", oublier);
  };
}

export function sAbonnerALOffre(f: () => void): () => void {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

/** Le navigateur offre d'installer d'un geste. */
export function offreDInstaller(): boolean {
  return offre != null;
}

/** Demande au téléphone d'installer. Vrai si le dirigeant a confirmé. */
export async function installer(): Promise<boolean> {
  const o = offre;
  if (!o) return false;
  await o.prompt();
  const { outcome } = await o.userChoice;
  // Une offre ne sert qu'une fois.
  offre = null;
  prevenir();
  return outcome === "accepted";
}

const MODE_INSTALLE = "(display-mode: standalone)";

/** Relvo est ouvert depuis son icône, pas dans un navigateur. */
export function estInstallee(): boolean {
  return (
    window.matchMedia?.(MODE_INSTALLE).matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function sAbonnerALInstallation(f: () => void): () => void {
  const mq = window.matchMedia?.(MODE_INSTALLE);
  mq?.addEventListener("change", f);
  return () => mq?.removeEventListener("change", f);
}
