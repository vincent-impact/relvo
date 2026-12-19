"use client";

import { useState } from "react";
import { LigneDeDossier } from "@/components/activites/arbre";
import type { BoiteMontree } from "@/components/activites/feuille-de-boite";
import { Messageries } from "@/components/activites/messageries";
import { RetourDeFiche } from "@/components/subject/fiche-entete";
import { Instructions } from "@/components/shared/instructions";
import { SegTabs } from "@/components/shared/seg-tabs";
import { couleurActivite } from "@/lib/activites";
import {
  ACTIVITES,
  ficheDeLActivite,
  MOT_DES_DOSSIERS,
  MOT_DES_INSTRUCTIONS,
  type OngletDActivite,
  ongletsDeLActivite,
  sujetsDuDossier,
} from "@/lib/construction";
import type { InstructionData } from "@/lib/instructions";

// LA FICHE D'UNE ACTIVITÉ (M45.3, planches `A-Fiche-*`) — un écran poussé
// depuis l'arborescence : le retour, puis qui elle est — un carré à sa
// couleur, son nom, son métier s'il y en a un —, et TROIS ONGLETS soulignés,
// chacun avec son compte : Messageries (ce qui la relie) · Dossiers (ce qui la
// range) · Instructions (ce que Relvo doit savoir ou faire pour elle). Chaque
// onglet dit en une phrase ce qu'il tient, et son ajout suit sa liste.
//
// L'onglet ouvert s'écrit dans l'adresse (`?onglet=`), sans recharger la page :
// on y revient, et un lien peut y mener.

export type ActiviteMontree = {
  id: string;
  name: string;
  color: string;
  metier: string | null;
};

export function FicheDActivite({
  activite,
  activites,
  boites,
  whatsapp,
  dossiers,
  instructions,
  peutRelierUneBoite,
  ongletOuvert,
  maintenant,
  action,
}: {
  activite: ActiviteMontree;
  /** Toutes les activités du compte, dans leur ordre. */
  activites: readonly { id: string; name: string; color: string }[];
  boites: readonly BoiteMontree[];
  whatsapp: BoiteMontree | null;
  dossiers: readonly {
    id: string;
    name: string;
    icon: string | null;
    enCours: number;
  }[];
  instructions: InstructionData[];
  peutRelierUneBoite: boolean;
  ongletOuvert: OngletDActivite;
  maintenant: Date;
  /** Le bouton de droite de l'en-tête : les autres actions. */
  action?: React.ReactNode;
}) {
  const [onglet, setOnglet] = useState<OngletDActivite>(ongletOuvert);
  const couleur = couleurActivite(activite.color) ?? "var(--contour)";
  const onglets = ongletsDeLActivite(
    { boites, whatsapp, dossiers, instructions },
    activite.id,
  );

  function ouvrir(cle: OngletDActivite) {
    setOnglet(cle);
    window.history.replaceState(null, "", ficheDeLActivite(activite.id, cle));
  }

  return (
    <>
      <header
        className="px-4"
        style={{
          paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)",
        }}
      >
        <div className="flex justify-between">
          <RetourDeFiche href={ACTIVITES} />
          {action}
        </div>
        <div className="flex items-center gap-3 px-1 pt-3.5 pb-3">
          <span
            aria-hidden
            className="size-11 flex-none rounded-(--rayon-champ)"
            style={{ background: couleur }}
          />
          <div className="min-w-0">
            <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.01em] wrap-anywhere text-encre">
              {activite.name}
            </h1>
            {activite.metier ? (
              <p className="truncate text-[13px] leading-[18px] text-secondaire">
                {activite.metier}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      {/* Les mots à leur largeur : « Messageries » ne tient pas dans un tiers. */}
      <SegTabs
        etale
        libelle="Contenu de l'activité"
        className="mx-5"
        value={onglet}
        onValueChange={(v) => ouvrir(v as OngletDActivite)}
        options={onglets.map((o) => ({
          value: o.cle,
          label: o.mot,
          count: o.compte,
        }))}
      />

      <div className="px-4 pt-4">
        {onglet === "messageries" ? (
          <Messageries
            activityId={activite.id}
            activites={activites}
            boites={boites}
            whatsapp={whatsapp}
            peutRelierUneBoite={peutRelierUneBoite}
            maintenant={maintenant}
          />
        ) : onglet === "dossiers" ? (
          <>
            <p className="px-1 pb-1.5 text-[13px] leading-[19px] text-secondaire">
              {MOT_DES_DOSSIERS}
            </p>
            <div className="flex flex-col gap-1.5">
              {dossiers.map((d) => (
                <LigneDeDossier
                  key={d.id}
                  href={sujetsDuDossier(activite.id, d.id)}
                  nom={d.name}
                  icone={d.icon}
                  couleur={couleur}
                  enCours={d.enCours}
                />
              ))}
            </div>
          </>
        ) : (
          <Instructions
            ajoutEnFin
            domicile={{ activityId: activite.id }}
            intro={MOT_DES_INSTRUCTIONS}
            instructions={instructions}
          />
        )}
      </div>
    </>
  );
}
