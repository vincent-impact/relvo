"use client";

import { ArrowRight, ChevronLeft, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { IconeDeParcours, SigneDeParcours } from "@/components/parcours/icones";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import {
  barreDAvancement,
  enTeteDuParcours,
  glisseDeCote,
  MOTS_DU_PARCOURS,
  type Parcours,
  type SensDeParcours,
  sensDuGlisse,
  sensDuToucher,
} from "@/lib/parcours";
import { cn } from "@/lib/utils";

// L'ÉCRAN D'UN PARCOURS (M46.1, planches `B-*`) — le cadre de tous : plein
// écran, sans dock. En tête, la barre d'avancement et le nom du parcours ; au
// milieu UNE idée.
//
// ON Y NAVIGUE AU DOIGT. Glisser vers la gauche tire l'écran suivant, vers la
// droite ramène celui d'avant ; toucher la moitié droite avance, la gauche
// recule. En bas, une ligne le rappelle — elle se touche aussi. Les flèches du
// clavier font de même.
//
// UN BOUTON N'EXISTE QUE POUR CE QUI FAIT QUELQUE CHOSE : partir chez Google,
// créer l'activité, enregistrer un choix, finir. Aucun bouton ne sert à passer
// à l'écran suivant. Un écran qui attend son bouton ne se glisse pas vers
// l'avant (`onSuivant` absent).
//
// LA CROIX quitte, et rien d'autre — elle n'apparaît que pour un parcours déjà
// joué (`onQuitter` absent sinon) : à son premier affichage, il se parcourt.
//
// UN ÉCRAN DE FORMULAIRE NE SE GLISSE PAS (`formulaire`) : ce qu'on y saisit se
// VALIDE, d'un bouton — on ne tourne pas une page qu'on est en train de
// remplir. Rien n'y répond au doigt de côté ; une flèche, en tête, ramène à
// l'écran d'avant, et la croix passe à droite pour lui laisser sa place.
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

/** Où l'on écrit : le doigt y déplace le curseur, il ne tourne pas la page. */
const SAISIE = "input, textarea, select, [contenteditable='true']";
/** Ce qui répond déjà au toucher : il ne tourne pas la page. */
const REPOND =
  "a, button, label, summary, [role='button'], [role='switch'], [role='radio'], [role='checkbox'], [role='tab'], [data-sans-toucher]";
/** Sous le doigt, la page suit — retenue quand il n'y a rien de ce côté. */
const SUIT = 0.35;
const RETIENT = 0.1;

type Gestes = { suivant?: () => void; precedent?: () => void };

/**
 * LA NAVIGATION AU DOIGT, posée sur le cadre : le glissé partout, le toucher
 * sur le corps de l'écran — et seulement s'il ne porte rien à régler : sur un
 * écran de réglages, un toucher à côté d'un champ ne tourne pas la page.
 */
function useNavigationAuDoigt(
  racine: React.RefObject<HTMLElement | null>,
  corps: React.RefObject<HTMLElement | null>,
  gestes: Gestes,
  /** Faux sur un écran de formulaire : rien n'y répond au doigt de côté. */
  auDoigt: boolean,
) {
  const derniers = useRef(gestes);
  useEffect(() => {
    derniers.current = gestes;
  });

  useEffect(() => {
    const el = racine.current;
    if (!el || !auDoigt) return;
    let doigt: {
      id: number;
      x: number;
      y: number;
      t: number;
      deCote: boolean | null;
    } | null = null;
    // Un glissé vient de finir : le clic qui le suit n'en est pas un.
    let glisse = false;

    const aller = (sens: SensDeParcours) => {
      const geste = derniers.current[sens];
      if (!geste) return false;
      // L'écran qui arrive entre du côté d'où on le tire (`globals.css`).
      document.documentElement.dataset.parcoursSens = sens;
      geste();
      return true;
    };

    const poser = (dx: number, lache: boolean) => {
      const c = corps.current;
      if (!c) return;
      c.style.transition = lache
        ? "transform var(--dur-moyen) var(--courbe-sortie)"
        : "none";
      c.style.transform = dx === 0 ? "" : `translateX(${dx}px)`;
    };

    const debut = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const cible = e.target instanceof Element ? e.target : null;
      if (cible?.closest(`${SAISIE}, [data-sans-glisser]`)) return;
      doigt = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: e.timeStamp,
        deCote: null,
      };
    };

    const bouge = (e: PointerEvent) => {
      if (!doigt || e.pointerId !== doigt.id) return;
      const dx = e.clientX - doigt.x;
      if (doigt.deCote === null) {
        doigt.deCote = glisseDeCote(dx, e.clientY - doigt.y);
        if (doigt.deCote) el.setPointerCapture?.(doigt.id);
      }
      if (!doigt.deCote) return;
      const libre =
        dx < 0 ? derniers.current.suivant : derniers.current.precedent;
      poser(dx * (libre ? SUIT : RETIENT), false);
    };

    const fin = (e: PointerEvent) => {
      if (!doigt || e.pointerId !== doigt.id) return;
      const { deCote, x, t } = doigt;
      doigt = null;
      if (!deCote) return;
      glisse = true;
      window.setTimeout(() => (glisse = false), 400);
      const sens =
        e.type === "pointerup"
          ? sensDuGlisse(e.clientX - x, e.timeStamp - t)
          : null;
      // Parti : l'écran d'après arrive à sa place. Resté : il revient.
      if (sens && aller(sens)) poser(0, false);
      else poser(0, true);
    };

    const clic = (e: MouseEvent) => {
      if (glisse) {
        glisse = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const c = corps.current;
      const cible = e.target instanceof Element ? e.target : null;
      if (!c || !cible || !c.contains(cible)) return;
      if (cible.closest(`${REPOND}, ${SAISIE}`)) return;
      // Un écran qui porte de quoi régler ne se tourne qu'en glissant.
      if (c.querySelector(`${SAISIE}, button, [role='switch']`)) return;
      if (window.getSelection()?.toString()) return;
      const cadre = c.getBoundingClientRect();
      aller(sensDuToucher(e.clientX, cadre.left, cadre.width));
    };

    const touche = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      if (e.target instanceof Element && e.target.closest(SAISIE)) return;
      if (aller(e.key === "ArrowRight" ? "suivant" : "precedent")) {
        e.preventDefault();
      }
    };

    el.addEventListener("pointerdown", debut);
    el.addEventListener("pointermove", bouge);
    el.addEventListener("pointerup", fin);
    el.addEventListener("pointercancel", fin);
    el.addEventListener("click", clic, true);
    window.addEventListener("keydown", touche);
    return () => {
      el.removeEventListener("pointerdown", debut);
      el.removeEventListener("pointermove", bouge);
      el.removeEventListener("pointerup", fin);
      el.removeEventListener("pointercancel", fin);
      el.removeEventListener("click", clic, true);
      window.removeEventListener("keydown", touche);
    };
  }, [racine, corps, auDoigt]);
}

export function EcranDeParcours({
  parcours,
  courant,
  cle,
  onRetour,
  onSuivant,
  onQuitter,
  dessin,
  titre,
  texte,
  children,
  suite,
  action,
  second,
  cerne = false,
  formulaire = false,
}: {
  parcours: Pick<Parcours, "nom" | "ecrans">;
  /** L'écran qu'on regarde, compté de zéro. */
  courant: number;
  /**
   * Un écran À CÔTÉ de celui que la barre compte — un échec, une boîte qu'on
   * vérifie : il entre comme un écran à part.
   */
  cle?: string;
  /** L'écran d'avant ; absent sur le premier, et là où l'on ne recule plus. */
  onRetour?: () => void;
  /**
   * L'écran d'après ; absent sur le dernier, et sur un écran qui attend son
   * bouton — partir, créer, enregistrer.
   */
  onSuivant?: () => void;
  /** La croix ; absente tant que le parcours n'a jamais été joué. */
  onQuitter?: () => void;
  /** Le dessin de l'écran : il prend la place, le titre passe dessous. */
  dessin?: React.ReactNode;
  titre: string;
  texte?: React.ReactNode;
  /** Ce qu'on règle sur l'écran, sous le titre. */
  children?: React.ReactNode;
  /** Le parcours suivant, au-dessus de l'action du dernier écran. */
  suite?: React.ReactNode;
  /** Ce que l'écran FAIT ; jamais « passer à l'écran suivant ». */
  action?: GesteDeParcours;
  /** Ce qui n'engage rien : « Plus tard », « Aucun dossier pour l'instant ». */
  second?: GesteDeParcours;
  /** Le second geste est un vrai choix : un bouton cerné, pas un lien. */
  cerne?: boolean;
  /**
   * Un écran de FORMULAIRE : il ne se glisse pas, son bouton valide ce qu'on y
   * a saisi, et une flèche ramène à l'écran d'avant.
   */
  formulaire?: boolean;
}) {
  const barre = barreDAvancement(parcours.ecrans, courant);
  const racine = useRef<HTMLDivElement>(null);
  const corps = useRef<HTMLElement>(null);
  useNavigationAuDoigt(
    racine,
    corps,
    { suivant: onSuivant, precedent: onRetour },
    !formulaire,
  );
  // La clé rejoue l'entrée à chaque écran : on avance, l'idée arrive.
  const ecran = cle ?? String(courant);
  const croix = onQuitter ? (
    <button
      type="button"
      aria-label={MOTS_DU_PARCOURS.quitter}
      onClick={onQuitter}
      className={BOUTON_D_ENTETE}
    >
      <X className="size-[22px]" strokeWidth={2.2} />
    </button>
  ) : (
    // Jamais joué : il se parcourt, rien ne le quitte. La barre garde sa place.
    <span aria-hidden className="size-11 flex-none" />
  );

  return (
    <div
      ref={racine}
      // Le doigt qui va de côté est à nous ; de haut en bas, la page défile.
      className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-x-clip text-encre"
    >
      <header
        className="flex flex-none items-center gap-2 px-4"
        style={{
          paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)",
        }}
      >
        {formulaire ? (
          onRetour ? (
            <button
              type="button"
              aria-label={MOTS_DU_PARCOURS.precedent}
              onClick={onRetour}
              className={BOUTON_D_ENTETE}
            >
              <ChevronLeft className="size-[22px]" strokeWidth={2.4} />
            </button>
          ) : (
            <span aria-hidden className="size-11 flex-none" />
          )
        ) : (
          croix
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
        {/* La barre reste centrée : la place d'un bouton, à droite — celle de
            la croix sur un écran de formulaire, où la flèche tient la gauche. */}
        {formulaire ? (
          croix
        ) : (
          <span aria-hidden className="size-11 flex-none" />
        )}
        {/* Sans doigt ni clavier fléché : l'écran d'avant reste atteignable. */}
        {onRetour && !formulaire ? (
          <button type="button" onClick={onRetour} className="sr-only">
            {MOTS_DU_PARCOURS.precedent}
          </button>
        ) : null}
      </header>

      <p className="flex flex-none items-center gap-1.5 px-5 pt-3 text-[13px] leading-[18px] font-extrabold text-relvo-texte">
        <SigneDeParcours />
        {enTeteDuParcours(parcours)}
      </p>

      {dessin ? (
        <main
          ref={corps}
          key={ecran}
          className="entre-parcours flex min-h-0 flex-1 flex-col px-6"
        >
          {/* Une rangée bornée : sans elle, la hauteur d'un dessin ou d'une
              capture ne se mesure à rien, et il déborde sur le titre dès que
              l'écran est court. */}
          <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] place-items-center py-2">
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
          ref={corps}
          key={ecran}
          // Il défile : le doigt de côté doit y rester à nous aussi — ce que le
          // cadre en dit ne passe pas à l'intérieur d'une zone qui défile.
          className="entre-parcours flex min-h-0 flex-1 touch-pan-y flex-col gap-4 overflow-y-auto px-4 pt-2.5 pb-2"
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
        {action ? (
          <Button
            type="button"
            onClick={action.onClick}
            disabled={action.eteint || action.enCours}
          >
            {action.icone}
            {/* Une adresse entière peut s'y lire (« Vérifier … ») : elle se coupe, le bouton tient. */}
            <span className="min-w-0 truncate">{action.mot}</span>
          </Button>
        ) : onSuivant && !formulaire ? (
          // Le rappel du geste — pas un bouton : une ligne, qui se touche aussi.
          <button
            type="button"
            data-slot="rappel-du-geste"
            onClick={() => {
              document.documentElement.dataset.parcoursSens = "suivant";
              onSuivant();
            }}
            className="mx-auto flex h-11 flex-none items-center gap-1 px-3 text-[14px] leading-5 font-bold text-secondaire"
          >
            {MOTS_DU_PARCOURS.glisser}
            <ArrowRight
              aria-hidden
              className="rappel-du-geste size-[18px] text-relvo"
              strokeWidth={2.4}
            />
          </button>
        ) : null}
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
