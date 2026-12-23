import { ChevronLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconeDeParcours, SigneDeParcours } from "@/components/parcours/icones";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import {
  barreDAvancement,
  enTeteDuParcours,
  type Parcours,
} from "@/lib/parcours";
import { cn } from "@/lib/utils";

// L'ÉCRAN D'UN PARCOURS (M46.1, planches `B-*`) — le cadre de tous : plein
// écran, sans dock. En tête, la croix qui quitte (ou la flèche qui recule) et
// la barre d'avancement, puis le nom du parcours ; au milieu UNE idée ; en bas
// UNE action, et au plus un second geste qui n'engage rien.
//
// Deux dispositions, selon ce que l'écran porte :
//
// • un DESSIN — il prend la place, l'idée se lit dessous, en grand ;
// • une QUESTION — son titre en tête, ce qu'on y règle dessous, qui défile si
//   l'écran est petit.
//
// Aucun état ici : le parcours qui l'emploie sait où il en est
// (`hooks/use-parcours.ts`).

export type GesteDeParcours = {
  mot: string;
  onClick: () => void;
  /** Le geste part : le bouton attend. */
  enCours?: boolean;
  /** Rien à valider encore. */
  eteint?: boolean;
  /** Devant le mot. */
  icone?: React.ReactNode;
};

export function EcranDeParcours({
  parcours,
  courant,
  onRetour,
  onQuitter,
  dessin,
  titre,
  texte,
  children,
  suite,
  action,
  second,
  cerne = false,
}: {
  parcours: Pick<Parcours, "nom" | "ecrans">;
  /** L'écran qu'on regarde, compté de zéro. */
  courant: number;
  /** L'écran d'avant ; absent sur le premier, où la croix quitte. */
  onRetour?: () => void;
  onQuitter: () => void;
  /** Le dessin de l'écran : il prend la place, le titre passe dessous. */
  dessin?: React.ReactNode;
  titre: string;
  texte?: React.ReactNode;
  /** Ce qu'on règle sur l'écran, sous le titre. */
  children?: React.ReactNode;
  /** Le parcours suivant, au-dessus de l'action du dernier écran. */
  suite?: React.ReactNode;
  action: GesteDeParcours;
  /** Ce qui n'engage rien : « Plus tard », « Aucun dossier pour l'instant ». */
  second?: GesteDeParcours;
  /** Le second geste est un vrai choix : un bouton cerné, pas un lien. */
  cerne?: boolean;
}) {
  const barre = barreDAvancement(parcours.ecrans, courant);
  return (
    <div className="flex min-h-0 flex-1 flex-col text-encre">
      <header
        className="flex flex-none items-center gap-2 px-4"
        style={{
          paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)",
        }}
      >
        {onRetour ? (
          <button
            type="button"
            aria-label="Écran précédent"
            onClick={onRetour}
            className={BOUTON_D_ENTETE}
          >
            <ChevronLeft className="size-[22px]" strokeWidth={2.4} />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Quitter le parcours"
            onClick={onQuitter}
            className={BOUTON_D_ENTETE}
          >
            <X className="size-[22px]" strokeWidth={2.2} />
          </button>
        )}
        <span
          role="img"
          aria-label={barre.dire}
          className="flex flex-1 gap-1.5 px-2"
        >
          {barre.pleins.map((plein, i) => (
            <span
              key={i}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors duration-(--dur-moyen)",
                plein ? "bg-relvo" : "bg-relvo/20",
              )}
            />
          ))}
        </span>
        {/* La barre reste centrée : la place d'un bouton, à droite. */}
        <span aria-hidden className="size-11 flex-none" />
      </header>

      <p className="flex flex-none items-center gap-1.5 px-5 pt-3 text-[13px] leading-[18px] font-extrabold text-relvo-texte">
        <SigneDeParcours />
        {enTeteDuParcours(parcours)}
      </p>

      {/* La clé rejoue l'entrée à chaque écran : on avance, l'idée arrive. */}
      {dessin ? (
        <main
          key={courant}
          className="entre-ecran flex min-h-0 flex-1 flex-col px-6"
        >
          <div className="grid min-h-0 flex-1 place-items-center py-2">
            {dessin}
          </div>
          <div className="flex-none">
            <h1 className="text-[28px] leading-[34px] font-extrabold tracking-[-0.02em] break-words">
              {titre}
            </h1>
            {texte ? <p className="mt-2 text-base leading-6">{texte}</p> : null}
            {children}
          </div>
        </main>
      ) : (
        <main
          key={courant}
          className="entre-ecran flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-2.5 pb-2"
        >
          <div className="flex-none px-1">
            <h1 className="text-[26px] leading-8 font-extrabold tracking-[-0.02em] break-words">
              {titre}
            </h1>
            {texte ? (
              <p className="mt-1.5 text-[15px] leading-[22px] text-secondaire">
                {texte}
              </p>
            ) : null}
          </div>
          {children}
        </main>
      )}

      <footer
        className="flex flex-none flex-col gap-1.5 px-4 pt-3"
        style={{
          paddingBottom: "calc(max(env(safe-area-inset-bottom), 12px) + 16px)",
        }}
      >
        {suite ? <div className="pb-1.5">{suite}</div> : null}
        <Button
          type="button"
          onClick={action.onClick}
          disabled={action.eteint || action.enCours}
        >
          {action.icone}
          {/* Une adresse entière peut s'y lire (« Vérifier … ») : elle se coupe, le bouton tient. */}
          <span className="min-w-0 truncate">{action.mot}</span>
        </Button>
        {second ? (
          <Button
            type="button"
            variant={cerne ? "outline" : "link"}
            size={cerne ? "default" : "sm"}
            onClick={second.onClick}
            disabled={second.eteint || second.enCours}
            className={cn(
              "font-extrabold",
              // Un vrai choix : cerné de violet, comme sur les planches.
              cerne
                ? "bg-white/40 text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)]"
                : "text-[15px]",
            )}
          >
            {second.icone}
            <span className="min-w-0 truncate">{second.mot}</span>
          </Button>
        ) : null}
      </footer>
    </div>
  );
}

/**
 * LE PARCOURS SUIVANT, sur le dernier écran (planche `B-Decouvrir-6`) : un
 * bloc violet qui le nomme et dit sa taille. Il n'est pas un bouton — l'action
 * de l'écran y mène.
 */
export function ParcoursSuivant({
  parcours,
  annonce = "Ensuite",
  nom,
}: {
  parcours: Pick<Parcours, "nom" | "icone" | "taille">;
  /** Le mot au-dessus : « Ensuite », « La suite », « Pendant que je lis ». */
  annonce?: string;
  /** Un nom plus précis que celui du parcours : « Relier contact@exemple.fr… ». */
  nom?: string;
}) {
  return (
    <section
      aria-label="Parcours suivant"
      className="flex items-center gap-3 rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile px-3 py-2.5"
    >
      <span className="grid size-11 flex-none place-items-center rounded-(--rayon-champ) bg-white text-relvo">
        <IconeDeParcours icone={parcours.icone} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] leading-4 font-extrabold text-relvo-texte">
          {annonce}
        </span>
        <span className="block text-base leading-[22px] font-extrabold break-words">
          {nom ?? parcours.nom}
        </span>
        <span className="block text-[12.5px] leading-[17px] text-secondaire">
          {parcours.taille}
        </span>
      </span>
    </section>
  );
}
