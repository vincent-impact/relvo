import { RetourDeFiche } from "@/components/subject/fiche-entete";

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
}: {
  retour: string;
  titre: string;
  /** Où on en est, en deux ou trois mots : « Question 2 sur 2 », « Terminé ». */
  etat?: string | null;
  /** Un bouton d'en-tête à droite (`BOUTON_D_ENTETE`). */
  action?: React.ReactNode;
}) {
  return (
    <header
      className="flex flex-none items-center gap-2.5 px-4"
      style={{ paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)" }}
    >
      <RetourDeFiche href={retour} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] leading-[22px] font-extrabold text-encre">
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
