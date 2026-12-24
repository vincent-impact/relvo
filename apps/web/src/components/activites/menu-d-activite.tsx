"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { ChoixDeCouleur } from "@/components/activites/choix-de-couleur";
import { ChoixDActivite } from "@/components/activites/dossiers";
import { EcranDuMetier } from "@/components/parcours/activite-ecrans";
import { Champ, NOM_DE_CHAMP } from "@/components/shared/champ";
import {
  LignesDeMenu,
  TeteDeFeuille,
} from "@/components/shared/feuille-de-menu";
import {
  DotsThree,
  PencilSimple,
  type Picto,
  Trash,
} from "@/components/shared/picto";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import {
  ACTIVITES,
  activiteModifiee,
  activitePrete,
  bandeauDeLaSuppression,
  type GesteDActivite,
  gestesDeLActivite,
  metierSaisi,
  MODIFIER_L_ACTIVITE,
  NOM_D_ACTIVITE_MAX,
  type SaisieDActivite,
  suppressionDeLActivite,
} from "@/lib/construction";
import {
  type MetierPropose,
  MOTS_DE_L_ACTIVITE,
  nomPris,
} from "@/lib/parcours-activite";
import { cn } from "@/lib/utils";
import {
  modifierLActiviteAction,
  supprimerLActiviteAction,
} from "@/server/actions/activites";

// LE MENU D'UNE ACTIVITÉ (M45.8) — le bouton aux trois points de sa fiche : la
// feuille de toutes les fiches (`shared/feuille-de-menu.tsx`), au nom de
// l'activité. Modifier l'activité · Supprimer l'activité, en rouge.
//
// MODIFIER (M45.12, non dessiné — tranché avec le dirigeant) : son nom, sa
// couleur, son métier, dans une seule feuille, avec les pièces du parcours qui
// la crée — la palette (`ChoixDeCouleur`), les métiers en puces
// (`EcranDuMetier`). Il ne part que ce qui a changé.
//
// SUPPRIMER N'EFFACE RIEN (planche `A-Supprimer`, M36.9) : la feuille dit ce
// que l'activité porte — ses dossiers, ses sujets, ses instructions, comptés —
// et demande quelle activité les reçoit. Le bouton est rouge parce que le
// geste ne s'annule pas ; on revient ensuite à l'arborescence. La dernière
// activité d'un compte ne se supprime pas : le menu ne le propose pas.

const LIGNES: Record<GesteDActivite, { mot: string; picto: Picto }> = {
  modifier: { mot: MODIFIER_L_ACTIVITE.geste, picto: PencilSimple },
  supprimer: { mot: "Supprimer l’activité", picto: Trash },
};

type Activite = { id: string; name: string; color: string };

const NOM_DE_GROUPE = cn(NOM_DE_CHAMP, "justify-start");

/** Les trois réglages : l'état naît à l'ouverture, de ce que l'activité est. */
function Modifier({
  activite,
  autres,
  metiers,
  onFait,
  onEnCours,
}: {
  activite: Activite & { metier: string | null };
  autres: readonly Activite[];
  metiers: readonly MetierPropose[];
  onFait: () => void;
  onEnCours: (enCours: boolean) => void;
}) {
  const [saisie, setSaisie] = useState<SaisieDActivite>({
    nom: activite.name,
    couleur: activite.color,
    ...metierSaisi(activite.metier, metiers),
  });
  const [enCours, depart] = useTransition();
  const prises = autres.map((a) => a.name);
  const changer = (suite: Partial<SaisieDActivite>) =>
    setSaisie((s) => ({ ...s, ...suite }));

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    if (!activitePrete(saisie, prises)) return;
    const change = activiteModifiee(activite, saisie, metiers);
    // Rien n'a bougé : rien à écrire.
    if (!change) {
      onFait();
      return;
    }
    onEnCours(true);
    depart(async () => {
      const r = await modifierLActiviteAction(activite.id, change);
      onEnCours(false);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast.success(MODIFIER_L_ACTIVITE.fait, { description: r.data.name });
      onFait();
    });
  }

  return (
    <form onSubmit={enregistrer} className="flex flex-col gap-4">
      <TeteDeFeuille titre={MODIFIER_L_ACTIVITE.geste} />
      {/* Pas de mise au point d'office : dans une feuille du bas, le clavier
          d'un téléphone la recouvrirait en s'ouvrant. */}
      <Champ
        label={MODIFIER_L_ACTIVITE.nom}
        value={saisie.nom}
        onChange={(e) => changer({ nom: e.target.value })}
        maxLength={NOM_D_ACTIVITE_MAX}
        enterKeyHint="done"
        autoComplete="off"
        erreur={
          nomPris(saisie.nom, prises) ? MOTS_DE_L_ACTIVITE.nom.pris : null
        }
        className="flex-none"
      />
      <div>
        <p className={NOM_DE_GROUPE}>{MODIFIER_L_ACTIVITE.couleur}</p>
        <ChoixDeCouleur
          serree
          nom={MOTS_DE_L_ACTIVITE.couleur.groupe}
          couleur={saisie.couleur}
          // La sienne reste à elle, même si une autre la porte aussi.
          dejaPrises={autres
            .map((a) => a.color)
            .filter((c) => c !== activite.color)}
          onCouleur={(couleur) => changer({ couleur })}
          className="pt-1"
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className={cn(NOM_DE_GROUPE, "pb-0")}>
          {MODIFIER_L_ACTIVITE.metier}
        </p>
        <EcranDuMetier
          dansUneFeuille
          metiers={metiers}
          choix={saisie}
          changer={changer}
        />
      </div>
      <Button
        type="submit"
        disabled={enCours || !activitePrete(saisie, prises)}
        className="font-extrabold"
      >
        {MODIFIER_L_ACTIVITE.bouton}
      </Button>
    </form>
  );
}

export function MenuDActivite({
  activite,
  autres,
  contenu,
  metiers,
}: {
  activite: Activite & { metier: string | null };
  /** Les AUTRES activités du compte : celles qui peuvent recevoir. */
  autres: readonly Activite[];
  /** Ce qu'elle porte : ce que la suppression déplace. */
  contenu: { dossiers: number; sujets: number; instructions: number };
  /** Les métiers proposés, tels que le domaine les donne. */
  metiers: readonly MetierPropose[];
}) {
  const router = useRouter();
  const [feuille, setFeuille] = useState<"menu" | "modifier" | null>(null);
  const [modification, setModification] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [enCours, depart] = useTransition();
  // Une seule autre activité : il n'y a rien à choisir.
  const arrivee = choisie ?? (autres.length === 1 ? autres[0]!.id : null);
  const mots = suppressionDeLActivite(activite.name, contenu);

  function choisir(geste: GesteDActivite) {
    if (geste === "modifier") {
      setFeuille("modifier");
      return;
    }
    setFeuille(null);
    setChoisie(null);
    setSuppression(true);
  }

  function supprimer() {
    if (!arrivee) return;
    depart(async () => {
      const r = await supprimerLActiviteAction(activite.id, arrivee);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      const bandeau = bandeauDeLaSuppression(activite.name, r.data.vers);
      toast(bandeau.mot, { description: bandeau.detail, duration: 8000 });
      // Sa fiche n'existe plus : on revient à l'arborescence.
      router.replace(ACTIVITES);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setFeuille("menu")}
        aria-label="Autres actions"
        aria-haspopup="dialog"
        className={BOUTON_D_ENTETE}
      >
        <DotsThree className="size-6" />
      </button>

      {feuille ? (
        <Sheet
          open
          onOpenChange={(o) => (o || modification ? null : setFeuille(null))}
        >
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="max-h-[92dvh] overflow-y-auto"
          >
            <SheetDescription className="sr-only">
              {feuille === "menu"
                ? "Ce que vous pouvez faire de cette activité."
                : "Changez son nom, sa couleur ou son métier, puis enregistrez."}
            </SheetDescription>
            {feuille === "menu" ? (
              <div className="flex flex-col gap-3.5">
                <TeteDeFeuille titre={activite.name} />
                <LignesDeMenu
                  lignes={gestesDeLActivite(autres.length).map((geste) => ({
                    cle: geste,
                    ...LIGNES[geste],
                    danger: geste === "supprimer",
                    onChoisir: () => choisir(geste),
                  }))}
                />
              </div>
            ) : (
              <Modifier
                activite={activite}
                autres={autres}
                metiers={metiers}
                onFait={() => setFeuille(null)}
                onEnCours={setModification}
              />
            )}
          </SheetContent>
        </Sheet>
      ) : null}

      <Sheet
        open={suppression}
        onOpenChange={(o) => !enCours && setSuppression(o)}
      >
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
            <ChoixDActivite
              nom="L’activité qui reçoit"
              activites={autres}
              prise={arrivee}
              onChoisir={setChoisie}
            />
            <div className="flex flex-col">
              <Button
                disabled={enCours || !arrivee}
                onClick={supprimer}
                className="bg-urgent"
              >
                {mots.confirmer}
              </Button>
              <Button
                variant="link"
                disabled={enCours}
                onClick={() => setSuppression(false)}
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
