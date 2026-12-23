"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import { cn } from "@/lib/utils";

// LE « + » D'UNE PAGE — ajouter se fait d'un bouton, en haut à droite de
// l'en-tête, jamais d'une ligne de plus dans la liste : une liste ne montre que
// ce qu'elle contient. Le bouton de l'en-tête (`BOUTON_D_ENTETE`), le « + » en
// violet parce qu'il se touche, et son nom pour un lecteur d'écran.
//
// Deux formes, un seul dessin :
// • avec `href`, il mène à la page ou au parcours qui crée ;
// • sans, il DEMANDE l'ajout, et c'est la liste affichée qui y répond
//   (`useAjout`) — elle seule sait ce qu'on ajoute : au jour regardé, dans la
//   liste ouverte. L'en-tête reste rendu par le serveur, la feuille reste à sa
//   liste.

const DEMANDE_D_AJOUT = "relvo:ajouter";

export function BoutonAjouter({
  libelle,
  href,
  prefetch,
}: {
  /** Ce que le bouton ajoute, pour un lecteur d'écran : « Ajouter une tâche ». */
  libelle: string;
  /** La page qui crée ; sans elle, la liste affichée répond (`useAjout`). */
  href?: string;
  prefetch?: boolean;
}) {
  const classes = cn(BOUTON_D_ENTETE, "text-relvo-texte");
  const signe = <Plus aria-hidden className="size-6" strokeWidth={2.4} />;
  if (href) {
    return (
      <Link
        href={href}
        prefetch={prefetch}
        aria-label={libelle}
        data-slot="bouton-ajouter"
        className={classes}
      >
        {signe}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={libelle}
      data-slot="bouton-ajouter"
      className={classes}
      onClick={() => window.dispatchEvent(new Event(DEMANDE_D_AJOUT))}
    >
      {signe}
    </button>
  );
}

/**
 * Répondre au « + » de l'en-tête : la liste affichée ouvre sa feuille. Une
 * seule liste répond à la fois — `actif` l'éteint pour celle qui ne se montre
 * pas.
 */
export function useAjout(ouvrir: () => void, actif = true) {
  const geste = useRef(ouvrir);
  useEffect(() => {
    geste.current = ouvrir;
  });
  useEffect(() => {
    if (!actif) return;
    const repondre = () => geste.current();
    window.addEventListener(DEMANDE_D_AJOUT, repondre);
    return () => window.removeEventListener(DEMANDE_D_AJOUT, repondre);
  }, [actif]);
}
