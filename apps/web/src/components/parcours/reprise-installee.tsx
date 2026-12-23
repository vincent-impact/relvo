"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { estInstallee } from "@/lib/installation";
import { adresseDeReprise, INSTALLER } from "@/lib/parcours";
import { rouvrirLInstallationAction } from "@/server/actions/parcours";

// L'APPLICATION INSTALLÉE SE FAIT CONNAÎTRE (M46.8). Ouverte depuis son icône,
// elle le dit au compte, qui le retient : « Installer Relvo » n'est plus à
// faire pour qui l'avait installé avant les parcours. Et elle ROUVRE le
// parcours, une fois, quand il est resté à finir chez elle. Sur
// iPhone, le parcours commence dans Safari et ne peut finir que dans
// l'application — c'est elle qui demande les notifications —, et elle ne
// partage rien avec Safari : ni la page, ni la session. Le compte, lui, sait
// que le parcours est commencé (`aFinirDansLApplication`) ; il ne reste qu'à
// constater, ici, qu'on est bien dans l'application.
//
// Une fois : la trace est sur le compte, avec ce que le parcours y garde.
// Navigation complète (`PITFALLS.md` #60).

export function RepriseInstallee() {
  const router = useRouter();
  useEffect(() => {
    if (!estInstallee()) return;
    let vivant = true;
    void rouvrirLInstallationAction().then((r) => {
      if (!vivant || !r.ok) return;
      if (r.data.rouvrir) {
        // Une REPRISE : le parcours s'ouvre sur sa fin, pas sur son début.
        window.location.assign(adresseDeReprise(INSTALLER.cle));
        // Ce que les listes disaient du parcours ne vaut plus : elles le relisent.
      } else if (r.data.constate) router.refresh();
    });
    return () => {
      vivant = false;
    };
  }, [router]);
  return null;
}
