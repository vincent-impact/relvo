"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import {
  ChangerDActivite,
  type DossierADeplacer,
} from "@/components/activites/dossiers";
import {
  ChampDeDossier,
  GrilleDIcones,
} from "@/components/activites/saisie-de-dossier";
import {
  FeuilleDeMenu,
  TeteDeFeuille,
} from "@/components/shared/feuille-de-menu";
import {
  Buildings,
  PencilSimple,
  type Picto,
  Trash,
} from "@/components/shared/picto";
import { couleurActivite } from "@/lib/activites";
import {
  bandeauDuDossierSupprime,
  dossierModifie,
  type GesteDeDossier,
  gestesDuDossier,
  MENU_DE_DOSSIER,
  NOM_DE_DOSSIER_MAX,
  NOUVEAU_DOSSIER,
  suppressionDuDossier,
} from "@/lib/construction";
import {
  modifierLeDossierAction,
  supprimerLeDossierAction,
} from "@/server/actions/activites";

// LE MENU D'UN DOSSIER (M45.11) — ce qu'ouvre un dossier MAINTENU, dans
// l'arborescence comme sur la fiche de son activité : la feuille de toutes les
// fiches (`shared/feuille-de-menu.tsx`), à son nom. Modifier le dossier · Changer
// d'activité · Supprimer le dossier, en rouge.
//
// • MODIFIER : son nom derrière la tuile de son icône, puis la grille — les
//   pièces de « Nouveau dossier ». Un dossier n'a pas de couleur.
// • CHANGER D'ACTIVITÉ : la feuille que sa poignée ouvre déjà.
// • SUPPRIMER N'EFFACE RIEN : ses sujets restent dans son activité, sans
//   dossier. La feuille le dit, compté ; le geste ne s'annule pas, il se
//   confirme donc toujours.
//
// Aucune planche ne le dessine : composé avec ce qui existe, tranché avec le
// dirigeant quand l'ancienne fiche d'un dossier est partie (M37.8).

type Activite = { id: string; name: string; color: string };

/** Un dossier dont on ouvre le menu : de quoi le nommer, le montrer, le compter. */
export type DossierDuMenu = DossierADeplacer & { icon: string | null };

/** La feuille ouverte : le menu, ou l'un de ses gestes. */
export type FeuilleDeDossier = "menu" | GesteDeDossier;

const LIGNES: Record<GesteDeDossier, { mot: string; picto: Picto }> = {
  modifier: { mot: MENU_DE_DOSSIER.modifier, picto: PencilSimple },
  deplacer: { mot: MENU_DE_DOSSIER.deplacer, picto: Buildings },
  supprimer: { mot: MENU_DE_DOSSIER.supprimer, picto: Trash },
};

/**
 * Ce qui tient le menu d'un dossier : lequel, et quelle feuille. Le dossier
 * reste nommé pendant que sa feuille se ferme.
 */
export function useMenuDeDossier() {
  const [dossier, setDossier] = useState<DossierDuMenu | null>(null);
  const [feuille, setFeuille] = useState<FeuilleDeDossier | null>(null);
  return {
    /** Le menu, ou directement l'un de ses gestes — la poignée déplace. */
    ouvrir(d: DossierDuMenu, sur: FeuilleDeDossier = "menu") {
      setDossier(d);
      setFeuille(sur);
    },
    props: { dossier, feuille, onFeuille: setFeuille },
  };
}

/** Le nom et l'icône : l'état naît à l'ouverture, de ce que le dossier est. */
function Modifier({
  dossier,
  couleur,
  onFait,
  onEnCours,
}: {
  dossier: DossierDuMenu;
  couleur: string;
  onFait: () => void;
  onEnCours: (enCours: boolean) => void;
}) {
  const [nom, setNom] = useState(dossier.name);
  const [icone, setIcone] = useState(dossier.icon);
  const [enCours, depart] = useTransition();
  const change = dossierModifie(dossier, { nom, icone });

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    // Rien n'a bougé : rien à écrire.
    if (!change) {
      if (nom.trim()) onFait();
      return;
    }
    onEnCours(true);
    depart(async () => {
      const r = await modifierLeDossierAction(dossier.id, change);
      onEnCours(false);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast.success(MENU_DE_DOSSIER.fait, { description: r.data.name });
      onFait();
    });
  }

  return (
    <form onSubmit={enregistrer} className="flex flex-col gap-3.5">
      <TeteDeFeuille titre={MENU_DE_DOSSIER.modifier} />
      <ChampDeDossier
        nom={nom}
        onNom={setNom}
        icone={icone}
        couleur={couleur}
        libelle={NOUVEAU_DOSSIER.nom}
        max={NOM_DE_DOSSIER_MAX}
      />
      <div className="flex flex-col gap-2">
        <p className="text-[12px] leading-4 font-bold text-secondaire">
          {NOUVEAU_DOSSIER.icone}
        </p>
        <GrilleDIcones prise={icone} couleur={couleur} onChoisir={setIcone} />
      </div>
      <Button type="submit" disabled={enCours || !nom.trim()}>
        {MENU_DE_DOSSIER.enregistrer}
      </Button>
    </form>
  );
}

export function MenuDeDossier({
  dossier,
  feuille,
  onFeuille,
  activites,
}: {
  dossier: DossierDuMenu | null;
  feuille: FeuilleDeDossier | null;
  onFeuille: (feuille: FeuilleDeDossier | null) => void;
  /** Toutes les activités du compte, dans leur ordre. */
  activites: readonly Activite[];
}) {
  const [enCours, setEnCours] = useState(false);
  const [suppression, depart] = useTransition();
  if (!dossier) return null;
  const activite = activites.find((a) => a.id === dossier.activityId);
  const couleur = couleurActivite(activite?.color) ?? "var(--contour)";
  const mots = suppressionDuDossier(
    dossier.name,
    dossier.sujets,
    activite?.name ?? "",
  );
  const occupe = enCours || suppression;
  const fermer = (o: boolean) => {
    if (!o && !occupe) onFeuille(null);
  };

  function supprimer() {
    if (!dossier) return;
    depart(async () => {
      const r = await supprimerLeDossierAction(dossier.id);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast(bandeauDuDossierSupprime(dossier.name));
      onFeuille(null);
    });
  }

  return (
    <>
      <FeuilleDeMenu
        open={feuille === "menu"}
        onOpenChange={fermer}
        titre={dossier.name}
        description="Ce que vous pouvez faire de ce dossier."
        lignes={gestesDuDossier(activites.length - 1).map((geste) => ({
          cle: geste,
          ...LIGNES[geste],
          danger: geste === "supprimer",
          onChoisir: () => onFeuille(geste),
        }))}
      />

      <Sheet open={feuille === "modifier"} onOpenChange={fermer}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="overflow-y-auto"
        >
          <SheetDescription className="sr-only">
            Changez son nom ou son icône, puis enregistrez.
          </SheetDescription>
          <Modifier
            dossier={dossier}
            couleur={couleur}
            onFait={() => onFeuille(null)}
            onEnCours={setEnCours}
          />
        </SheetContent>
      </Sheet>

      <ChangerDActivite
        open={feuille === "deplacer"}
        onOpenChange={fermer}
        dossier={dossier}
        activites={activites}
      />

      <Sheet open={feuille === "supprimer"} onOpenChange={fermer}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          role="alertdialog"
          className="gap-2.5"
        >
          <div className="flex flex-col gap-3.5">
            <TeteDeFeuille titre={mots.question} />
            <SheetDescription className="text-[13.5px] leading-[19px] text-secondaire">
              {mots.phrase}
            </SheetDescription>
            <div className="flex flex-col">
              <Button
                disabled={suppression}
                onClick={supprimer}
                className="bg-urgent"
              >
                {mots.confirmer}
              </Button>
              <Button
                variant="link"
                disabled={suppression}
                onClick={() => onFeuille(null)}
                className="h-12 text-[15px]"
              >
                {mots.garder}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
