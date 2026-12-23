"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";

// Le BANDEAU (02-composants, « Le bandeau qui suit un geste »). Un `toast()`
// se rend en haut de l'écran, en aplat d'encre : ce qui vient d'être fait en
// gras, ce sur quoi le geste a porté dessous (`description`), et « Annuler » à
// droite (`action`). C'est le seul aplat sombre de l'écran, et il n'y en a
// qu'un style : une réussite, une erreur, une information se disent par leur
// phrase, pas par une couleur de fond.
//
// `theme="dark"` n'est pas le thème de l'application (elle est claire, et
// seulement claire) : c'est la matière du bandeau lui-même, posée en dur pour
// que Sonner ne la résolve pas contre le réglage du téléphone (PITFALLS #51).
//
// ⚠️ Il se pose SOUS LA BARRE D'ÉTAT, jamais derrière elle : installée, Relvo
// occupe tout l'écran, et Sonner ne connaît pas la zone de l'heure — à 16 px
// du haut, le bandeau se lisait derrière l'heure, dans le flou que le
// téléphone y pose (PITFALLS #92). Le décalage se donne côté par côté : une
// seule valeur irait aussi à gauche et à droite.
const SOUS_LA_BARRE_D_ETAT = "calc(env(safe-area-inset-top, 0px) + 16px)";
const DECALAGE = { top: SOUS_LA_BARRE_D_ETAT, right: 16, bottom: 16, left: 16 };

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      offset={DECALAGE}
      mobileOffset={DECALAGE}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--encre)",
          "--normal-text": "var(--blanc)",
          "--normal-border": "transparent",
          "--border-radius": "var(--rayon-ligne)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "bandeau",
          title: "bandeau-titre",
          description: "bandeau-detail",
          actionButton: "bandeau-action",
          cancelButton: "bandeau-action",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
