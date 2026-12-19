"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { PointDActivite } from "@/components/activites/feuille-de-boite";
import { CARTE_DE_CHOIX, LigneDeChoix } from "@/components/shared/choix";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { Folder } from "@/components/shared/picto";
import { couleurActivite } from "@/lib/activites";
import {
  bandeauDuDeplacement,
  CHANGER_D_ACTIVITE,
  NOM_DE_DOSSIER_MAX,
  NOUVEAU_DOSSIER,
  nouveauDossier,
  suiteDuDeplacement,
} from "@/lib/construction";
import { FOLDER_ICONS, folderVisual } from "@/lib/folders";
import { cn } from "@/lib/utils";
import {
  changerDActiviteAction,
  creerUnDossierAction,
} from "@/server/actions/activites";

// LES DOSSIERS D'UNE ACTIVITÉ SE CONSTRUISENT ICI (M45.7, planches
// `A-Creer-Dossier`, `A-Deplacer`) — deux feuilles du bas, les mêmes depuis
// l'arborescence et depuis la fiche d'une activité :
//
// • « NOUVEAU DOSSIER » : son nom derrière la tuile de son icône, à la couleur
//   de l'activité choisie ; l'activité en lignes de choix, celle d'où l'on
//   vient déjà prise ; l'icône dans une grille. Un dossier n'a pas de couleur.
//
// • « CHANGER D'ACTIVITÉ » : ce que le déplacement emporte — le dossier prend la
//   couleur de sa nouvelle activité, ses sujets le suivent —, puis les
//   activités en lignes de choix. Le geste est aussi celui du glisser, écrit
//   une fois (`useDeplacement`) : un bandeau annule.

type Activite = { id: string; name: string; color: string };

/** Un dossier qu'on déplace : de quoi le nommer et dire ce qui le suit. */
export type DossierADeplacer = {
  id: string;
  name: string;
  /** Tous ses sujets : ils le suivent. */
  sujets: number;
  /** L'activité où il est. */
  activityId: string;
};

/** Les activités, en lignes de choix : un rond, le point de l'activité, son nom. */
export function ChoixDActivite({
  nom,
  activites,
  prise,
  onChoisir,
}: {
  /** Ce que le groupe choisit, pour un lecteur d'écran. */
  nom: string;
  activites: readonly Activite[];
  prise: string | null;
  onChoisir: (id: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={nom} className={CARTE_DE_CHOIX}>
      {activites.map((a) => (
        <LigneDeChoix
          key={a.id}
          pris={a.id === prise}
          onChoisir={() => onChoisir(a.id)}
          tuile={<PointDActivite couleur={a.color} className="size-3.5" />}
        >
          {a.name}
        </LigneDeChoix>
      ))}
    </div>
  );
}

const SOUS_TITRE = "text-[12px] leading-4 font-bold text-secondaire";

export function NouveauDossier({
  open,
  onOpenChange,
  activites,
  activityId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Toutes les activités du compte, dans leur ordre. */
  activites: readonly Activite[];
  /** L'activité d'où l'on ajoute : elle est déjà prise. */
  activityId: string | null;
}) {
  const [nom, setNom] = useState("");
  const [choisie, setChoisie] = useState<string | null>(null);
  const [icone, setIcone] = useState<string | null>(null);
  const [enCours, depart] = useTransition();
  const prise = choisie ?? activityId ?? activites[0]?.id ?? null;
  const couleur =
    couleurActivite(activites.find((a) => a.id === prise)?.color) ??
    "var(--contour)";
  const Icone = icone ? folderVisual({ icon: icone }).icon : Folder;
  const pret = nouveauDossier({ nom, activityId: prise, icone });

  function creer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret) return;
    depart(async () => {
      const r = await creerUnDossierAction(pret);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast.success(NOUVEAU_DOSSIER.fait, { description: r.data.name });
      onOpenChange(false);
    });
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !enCours && onOpenChange(o)}
      // Refermée, elle se rouvrira vide.
      onOpenChangeComplete={(o) => {
        if (o) return;
        setNom("");
        setChoisie(null);
        setIcone(null);
      }}
    >
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="overflow-y-auto"
      >
        <SheetDescription className="sr-only">
          Donnez un nom au dossier, choisissez son activité et son icône.
        </SheetDescription>
        <form onSubmit={creer} className="flex flex-col gap-3.5">
          <TeteDeFeuille titre={NOUVEAU_DOSSIER.titre} />
          {/* Pas de mise au point d'office : le clavier recouvrirait la feuille. */}
          <label className="flex h-14 items-center overflow-hidden rounded-(--rayon-bloc) border-2 border-relvo bg-white">
            <span
              aria-hidden
              className="grid w-[52px] flex-none place-items-center self-stretch text-white"
              style={{ background: couleur }}
            >
              <Icone className="size-5" />
            </span>
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder={NOUVEAU_DOSSIER.nom}
              aria-label={NOUVEAU_DOSSIER.nom}
              maxLength={NOM_DE_DOSSIER_MAX}
              enterKeyHint="done"
              className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[18px] font-bold text-encre-feuille outline-none placeholder:font-semibold placeholder:text-contour"
            />
          </label>

          {activites.length > 1 ? (
            <div className="flex flex-col gap-2">
              <p className={SOUS_TITRE}>{NOUVEAU_DOSSIER.activite}</p>
              <ChoixDActivite
                nom={NOUVEAU_DOSSIER.activite}
                activites={activites}
                prise={prise}
                onChoisir={setChoisie}
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <p className={SOUS_TITRE}>{NOUVEAU_DOSSIER.icone}</p>
            <div className="grid grid-cols-6 gap-2">
              {FOLDER_ICONS.map((i) => {
                const Glyphe = i.icon;
                const prise = i.key === icone;
                return (
                  <button
                    key={i.key}
                    type="button"
                    aria-label={i.nom}
                    aria-pressed={prise}
                    // Retoucher l'icône prise la retire : un dossier peut ne pas en avoir.
                    onClick={() => setIcone(prise ? null : i.key)}
                    className={cn(
                      "grid h-[46px] place-items-center rounded-(--rayon-champ)",
                      prise ? "text-white" : "bg-fond-puce text-encre-feuille",
                    )}
                    style={prise ? { background: couleur } : undefined}
                  >
                    <Glyphe aria-hidden className="size-[22px]" />
                  </button>
                );
              })}
            </div>
          </div>

          <Button type="submit" disabled={enCours || !pret}>
            <Plus aria-hidden className="size-5" strokeWidth={2.4} />
            {NOUVEAU_DOSSIER.bouton}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Le déplacement d'un dossier, d'où qu'il parte — la feuille, le glisser : il
 * passe dans l'activité, et le bandeau le ramène d'où il vient.
 */
export function useDeplacement(activites: readonly Activite[]) {
  const [enCours, depart] = useTransition();
  function deplacer(
    dossier: Pick<DossierADeplacer, "id" | "name" | "activityId">,
    vers: string,
    apres?: () => void,
  ) {
    if (vers === dossier.activityId) return;
    const arrivee = activites.find((a) => a.id === vers);
    depart(async () => {
      const r = await changerDActiviteAction(dossier.id, vers);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      apres?.();
      toast(bandeauDuDeplacement(arrivee?.name ?? ""), {
        description: dossier.name,
        duration: 8000,
        action: {
          label: "Annuler",
          onClick: () => {
            void changerDActiviteAction(dossier.id, dossier.activityId).then(
              (retour) => {
                if (!retour.ok) toast.error(retour.message);
              },
            );
          },
        },
      });
    });
  }
  return { enCours, deplacer };
}

export function ChangerDActivite({
  open,
  onOpenChange,
  dossier,
  activites,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Le dossier qu'on déplace ; il reste nommé pendant que la feuille se ferme. */
  dossier: DossierADeplacer | null;
  activites: readonly Activite[];
}) {
  const [choisie, setChoisie] = useState<string | null>(null);
  const { enCours, deplacer } = useDeplacement(activites);
  if (!dossier) return null;
  const prise = choisie ?? dossier.activityId;
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !enCours && onOpenChange(o)}
      onOpenChangeComplete={(o) => !o && setChoisie(null)}
    >
      <SheetContent side="bottom" showCloseButton={false}>
        <div className="flex flex-col gap-3.5">
          <TeteDeFeuille titre={CHANGER_D_ACTIVITE.titre} />
          <SheetDescription className="text-[13.5px] leading-[19px] text-secondaire">
            Le dossier{" "}
            <b className="font-extrabold text-encre-feuille">{dossier.name}</b>{" "}
            {suiteDuDeplacement(dossier.sujets)}
          </SheetDescription>
          <ChoixDActivite
            nom={CHANGER_D_ACTIVITE.titre}
            activites={activites}
            prise={prise}
            onChoisir={setChoisie}
          />
          <Button
            disabled={enCours || prise === dossier.activityId}
            onClick={() => deplacer(dossier, prise, () => onOpenChange(false))}
          >
            {CHANGER_D_ACTIVITE.bouton}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
