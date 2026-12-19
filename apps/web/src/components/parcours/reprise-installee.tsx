"use client";

import { useEffect } from "react";
import { estInstallee } from "@/lib/installation";
import { adresseDuParcours, INSTALLER } from "@/lib/parcours";
import { rouvrirLInstallationAction } from "@/server/actions/parcours";

// L'APPLICATION INSTALLÉE ROUVRE « INSTALLER RELVO » (M46.8), une fois. Sur
// iPhone, le parcours commence dans Safari et ne peut finir que dans
// l'application — c'est elle qui demande les notifications —, et elle ne
// partage rien avec Safari : ni la page, ni la session. Le compte, lui, sait
// que le parcours est commencé (`aFinirDansLApplication`) ; il ne reste qu'à
// constater, ici, qu'on est bien dans l'application.
//
// Une fois : la trace est sur le compte, avec ce que le parcours y garde.
// Navigation complète (`PITFALLS.md` #60).

export function RepriseInstallee() {
  useEffect(() => {
    if (!estInstallee()) return;
    let vivant = true;
    void rouvrirLInstallationAction().then((r) => {
      if (vivant && r.ok && r.data.rouvrir) {
        window.location.assign(adresseDuParcours(INSTALLER.cle));
      }
    });
    return () => {
      vivant = false;
    };
  }, []);
  return null;
}
