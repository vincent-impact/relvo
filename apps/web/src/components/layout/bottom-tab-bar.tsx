"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ConversationsIcon,
  HouseIcon,
  SettingsIcon,
  SubjectsIcon,
} from "@/components/layout/dock-icons";
import { RelvoDockButton } from "@/components/layout/relvo-dock-button";
import {
  DOCK_COLONNES,
  DOCK_DROITE,
  DOCK_GAUCHE,
  libelleAffiche,
  type PlaceDuDock,
} from "@/lib/dock";
import { cn } from "@/lib/utils";

// Le dock — CINQ places, et rien de plus : Accueil · Sujets · Relvo ·
// Conversations · Paramètres (`lib/dock`). Une pilule EN VERRE, flottante,
// décollée du bas et des bords. Relvo au centre, sans libellé : un disque
// violet, l'accès à l'échange au même endroit sur toutes les pages, sous le
// pouce. Une entrée ne s'ajoute pas au dock, elle en remplace une.
//
// Chaque onglet porte son icône au trait fin et son libellé ÉCRIT EN ENTIER.
// L'onglet ouvert se lit à trois choses à la fois : le violet, la graisse du
// mot, le trait de l'icône qui s'épaissit.
//
// Les colonnes sont en miroir autour du disque (`DOCK_COLONNES`). Quand un
// libellé ne tient plus dans la sienne — téléphone étroit, grands caractères —,
// « Conversations » et « Paramètres » se replient ensemble en « Conv. » et
// « Params. » ; le nom dit au lecteur d'écran reste entier.

const ICONES = {
  "/": HouseIcon,
  "/fil": SubjectsIcon,
  "/conversations": ConversationsIcon,
  "/parametres": SettingsIcon,
} as const;

function Onglet({
  place,
  chemin,
  deborde,
}: {
  place: PlaceDuDock;
  chemin: string;
  deborde: boolean;
}) {
  const ouvert = place.ouvre(chemin);
  const Icone = ICONES[place.href as keyof typeof ICONES];
  return (
    <Link
      href={place.href}
      aria-current={ouvert ? "page" : undefined}
      aria-label={place.label}
      data-onglet
      className={cn(
        "flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[10.5px] leading-[14px] tracking-[-0.02em] whitespace-nowrap transition-colors",
        ouvert ? "font-bold text-relvo-texte" : "font-semibold text-secondaire",
      )}
    >
      <Icone ouvert={ouvert} />
      <span data-libelle>{libelleAffiche(place, deborde)}</span>
    </Link>
  );
}

// Ce qu'un libellé garde de vide dans sa colonne, deux pixels de chaque côté :
// deux mots voisins qui se frôlent se lisent comme une phrase.
const RESERVE = 4;

/**
 * Vrai dès qu'un libellé ENTIER ne tient plus dans sa colonne avec sa réserve.
 * On mesure les mots entiers sur des doubles invisibles : mesurer ce qui est
 * affiché ferait osciller la barre entre le mot et son repli.
 */
function useDebordement() {
  const barre = useRef<HTMLElement>(null);
  const [deborde, setDeborde] = useState(false);
  useEffect(() => {
    const el = barre.current;
    if (!el) return;
    const mesurer = () => {
      const trop = [...el.querySelectorAll<HTMLElement>("[data-mesure]")].some(
        (m) =>
          m.getBoundingClientRect().width + RESERVE >
          (m.parentElement?.getBoundingClientRect().width ?? 0),
      );
      setDeborde(trop);
    };
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    // La police arrive après le premier rendu : le mot change de largeur.
    void document.fonts?.ready.then(mesurer);
    return () => observateur.disconnect();
  }, []);
  return { barre, deborde };
}

export function BottomTabBar({
  pendingQuestions = 0,
  reading = false,
}: {
  pendingQuestions?: number;
  /** Relvo lit le courrier : des ondes partent du disque. */
  reading?: boolean;
}) {
  const pathname = usePathname();
  const { barre, deborde } = useDebordement();
  const places = [...DOCK_GAUCHE, null, ...DOCK_DROITE];

  return (
    <nav
      ref={barre}
      aria-label="Navigation principale"
      className="verre relative grid h-(--dock-h) items-center rounded-(--rayon-dock) px-1.5"
      style={{
        gridTemplateColumns: DOCK_COLONNES.map((c) => `${c}fr`).join(" "),
        // Le dock ne bouge pas pendant qu'un écran entre ou repart (M28.4) :
        // il a son propre calque dans la transition, au-dessus des écrans.
        // ⚠️ Ce calque se pose sur la barre EN VERRE, jamais sur un parent :
        // un parent qui le porte coupe l'arrière-plan, et le flou ne floute
        // plus rien (PITFALLS #90).
        viewTransitionName: "dock",
      }}
    >
      {places.map((place) =>
        place ? (
          <div key={place.href} className="relative min-w-0">
            <Onglet place={place} chemin={pathname} deborde={deborde} />
            {/* Le double invisible du libellé entier, à la graisse la plus
                large : c'est lui qu'on mesure. */}
            <span
              aria-hidden
              data-mesure
              className="pointer-events-none invisible absolute top-0 left-0 text-[10.5px] leading-[14px] font-bold tracking-[-0.02em] whitespace-nowrap"
            >
              {place.label}
            </span>
          </div>
        ) : (
          // La place centrale : le disque, dans l'axe du dock.
          <div key="relvo" className="flex items-center justify-center">
            <RelvoDockButton pending={pendingQuestions} reading={reading} />
          </div>
        ),
      )}
    </nav>
  );
}
