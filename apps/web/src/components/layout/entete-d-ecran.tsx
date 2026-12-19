import { RetourDeFiche } from "@/components/subject/fiche-entete";
import { cn } from "@/lib/utils";

// L'EN-TÊTE D'UN ÉCRAN POUSSÉ (M43.2, planches `R-Echange`, `M-Assistant`) —
// un échange de Relvo, l'historique, les instructions, et chaque page ouverte
// depuis Paramètres : la flèche, qui fait repartir l'écran vers la droite, puis
// le NOM de ce qu'on regarde et, dessous, où on en est. Sans ciel, posé sur le
// fond de la page.

export function EnteteDEcran({
  retour,
  titre,
  etat,
  action,
  grand = false,
}: {
  retour: string;
  titre: string;
  /** Le nom en grand : l'écran n'a que lui en tête (planche `M-Bilan`). */
  grand?: boolean;
  /** Où on en est, en deux ou trois mots : « Question 2 sur 2 », « Terminé ». */
  etat?: string | null;
  /** Un bouton d'en-tête à droite (`BOUTON_D_ENTETE`). */
  action?: React.ReactNode;
}) {
  return (
    <header
      className={cn(
        "flex flex-none items-center",
        grand ? "gap-3 px-5 pb-2.5" : "gap-2.5 px-4",
      )}
      style={{
        paddingTop: `calc(max(env(safe-area-inset-top), 0px) + ${grand ? 22 : 14}px)`,
      }}
    >
      <RetourDeFiche href={retour} />
      <div className="min-w-0 flex-1">
        <h1
          className={cn(
            "truncate font-extrabold text-encre",
            grand
              ? "text-[26px] leading-8 tracking-[-0.02em]"
              : "text-[17px] leading-[22px]",
          )}
        >
          {titre}
        </h1>
        {etat ? (
          <p className="truncate text-[13px] leading-[18px] text-secondaire">
            {etat}
          </p>
        ) : null}
      </div>
      {action}
    </header>
  );
}
