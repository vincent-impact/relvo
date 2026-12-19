"use client";

import { useEffect } from "react";
import { ecouterLInstallation } from "@/lib/installation";

// L'offre d'installer du navigateur arrive une fois, au chargement : la
// coquille la garde pour le parcours « Installer Relvo » (`lib/installation.ts`).

export function EcouteInstallation() {
  useEffect(() => ecouterLInstallation(), []);
  return null;
}
