"use client";

import { useState } from "react";
import { NouveauDossier } from "@/components/activites/dossiers";
import { LigneDeDossier } from "@/components/activites/ligne-de-dossier";
import {
  MenuDeDossier,
  useMenuDeDossier,
} from "@/components/activites/menu-de-dossier";
import { PRENABLE } from "@/components/home/glisser";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { useAppuiLong } from "@/hooks/use-appui-long";
import {
  MOT_DES_DOSSIERS,
  MOT_DU_MAINTIEN,
  motDeLaPoignee,
  NOUVEAU_DOSSIER,
  sujetsDuDossier,
} from "@/lib/construction";

// L'ONGLET DOSSIERS de la fiche d'une activité (M45.3, M45.7 ; planche
// `A-Fiche-Dossiers`) — ses dossiers, la ligne de l'arbre, puis « Ajouter un
// dossier » à la suite. Une ligne MAINTENUE ouvre le menu du dossier (M45.11) :
// le modifier, le changer d'activité, le supprimer. Dès qu'il y a une autre
// activité, sa poignée ouvre directement « Changer d'activité » — ici rien ne
// se glisse, il n'y a qu'une activité à l'écran.

type Activite = { id: string; name: string; color: string };
type Dossier = {
  id: string;
  name: string;
  icon: string | null;
  enCours: number;
  sujets: number;
};

function Dossier({
  dossier: d,
  activityId,
  couleur,
  onMenu,
  onDeplacer,
}: {
  dossier: Dossier;
  activityId: string;
  couleur: string;
  /** La ligne maintenue : son menu. */
  onMenu: () => void;
  /** Rien quand il n'y a pas d'autre activité où aller. */
  onDeplacer?: () => void;
}) {
  const maintien = useAppuiLong(onMenu);
  return (
    <div {...maintien} className={PRENABLE}>
      <LigneDeDossier
        href={sujetsDuDossier(activityId, d.id)}
        nom={d.name}
        icone={d.icon}
        couleur={couleur}
        enCours={d.enCours}
        poignee={
          onDeplacer
            ? { mot: motDeLaPoignee(d.name), onToucher: onDeplacer }
            : undefined
        }
      />
    </div>
  );
}

export function DossiersDeFiche({
  activityId,
  couleur,
  dossiers,
  activites,
}: {
  activityId: string;
  /** La couleur de l'activité : celle de la tranche de ses dossiers. */
  couleur: string;
  dossiers: readonly Dossier[];
  /** Toutes les activités du compte, dans leur ordre. */
  activites: readonly Activite[];
}) {
  const plusieurs = activites.length > 1;
  const [ajout, setAjout] = useState(false);
  const menu = useMenuDeDossier();
  return (
    <>
      <p className="px-1 pb-1.5 text-[13px] leading-[19px] text-secondaire">
        {MOT_DES_DOSSIERS}
        {dossiers.length > 0 ? ` ${MOT_DU_MAINTIEN}` : null}
      </p>
      <div className="flex flex-col gap-1.5">
        {dossiers.map((d) => {
          const dossier = {
            id: d.id,
            name: d.name,
            icon: d.icon,
            sujets: d.sujets,
            activityId,
          };
          return (
            <Dossier
              key={d.id}
              dossier={d}
              activityId={activityId}
              couleur={couleur}
              onMenu={() => menu.ouvrir(dossier)}
              onDeplacer={
                plusieurs ? () => menu.ouvrir(dossier, "deplacer") : undefined
              }
            />
          );
        })}
      </div>
      <LigneAjouter className="mt-3" onClick={() => setAjout(true)}>
        {NOUVEAU_DOSSIER.geste}
      </LigneAjouter>
      <NouveauDossier
        open={ajout}
        onOpenChange={setAjout}
        activites={activites}
        activityId={activityId}
      />
      <MenuDeDossier {...menu.props} activites={activites} />
    </>
  );
}
