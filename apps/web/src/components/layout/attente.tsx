import { cn } from "@/lib/utils";

// CE QU'ON VOIT EN ATTENDANT UN ÉCRAN — Next le montre dès le toucher, le temps
// que la page réponde. Il a la silhouette de ce qui arrive, dans SA matière :
// des formes en verre sur le fond de la page, des traits pour ce qui s'écrira.
// Un squelette qui ment fait sauter la page ; un squelette d'une autre couleur
// la fait clignoter.

/** Un bouton de tête d'écran à venir : le carré en verre de 44 px. */
export function AttenteBouton() {
  return (
    <span className="verre block size-11 flex-none rounded-(--rayon-champ)" />
  );
}

/** Une ligne de texte à venir. */
export function AttenteTrait({ className }: { className?: string }) {
  return (
    <span className={cn("block h-3.5 rounded-full bg-encre/10", className)} />
  );
}

/** Une ligne de liste à venir, en verre. */
export function AttenteLigne({ className }: { className?: string }) {
  return (
    <span
      className={cn("verre block h-16 rounded-(--rayon-ligne)", className)}
    />
  );
}

/**
 * La rangée de tête : la flèche (ou la croix), le nom de ce qu'on ouvre, et
 * les boutons de droite. Une fiche n'écrit pas son nom sur cette rangée.
 */
export function AttenteEntete({
  nom = true,
  boutons = 0,
}: {
  nom?: boolean;
  boutons?: number;
}) {
  return (
    <div
      className="flex flex-none items-center gap-2.5 px-4"
      style={{ paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)" }}
    >
      <AttenteBouton />
      {nom ? <AttenteTrait className="h-[18px] w-32" /> : null}
      <span className="flex-1" />
      {Array.from({ length: boutons }, (_, i) => (
        <AttenteBouton key={i} />
      ))}
    </div>
  );
}
