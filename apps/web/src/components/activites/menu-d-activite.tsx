"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { ChoixDActivite } from "@/components/activites/dossiers";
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
  bandeauDeLaSuppression,
  type GesteDActivite,
  gestesDeLActivite,
  NOM_D_ACTIVITE_MAX,
  suppressionDeLActivite,
} from "@/lib/construction";
import {
  renommerLActiviteAction,
  supprimerLActiviteAction,
} from "@/server/actions/activites";

// LE MENU D'UNE ACTIVITÉ (M45.8) — le bouton aux trois points de sa fiche : la
// feuille de toutes les fiches (`shared/feuille-de-menu.tsx`), au nom de
// l'activité. Renommer · Supprimer l'activité, en rouge.
//
// SUPPRIMER N'EFFACE RIEN (planche `A-Supprimer`, M36.9) : la feuille dit ce
// que l'activité porte — ses dossiers, ses sujets, ses instructions, comptés —
// et demande quelle activité les reçoit. Le bouton est rouge parce que le
// geste ne s'annule pas ; on revient ensuite à l'arborescence. La dernière
// activité d'un compte ne se supprime pas : le menu ne le propose pas.

const LIGNES: Record<GesteDActivite, { mot: string; picto: Picto }> = {
  renommer: { mot: "Renommer", picto: PencilSimple },
  supprimer: { mot: "Supprimer l’activité", picto: Trash },
};

type Activite = { id: string; name: string; color: string };

export function MenuDActivite({
  activite,
  autres,
  contenu,
}: {
  activite: Activite;
  /** Les AUTRES activités du compte : celles qui peuvent recevoir. */
  autres: readonly Activite[];
  /** Ce qu'elle porte : ce que la suppression déplace. */
  contenu: { dossiers: number; sujets: number; instructions: number };
}) {
  const router = useRouter();
  const [feuille, setFeuille] = useState<"menu" | "renommer" | null>(null);
  const [nom, setNom] = useState(activite.name);
  const [suppression, setSuppression] = useState(false);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [enCours, depart] = useTransition();
  // Une seule autre activité : il n'y a rien à choisir.
  const arrivee = choisie ?? (autres.length === 1 ? autres[0]!.id : null);
  const mots = suppressionDeLActivite(activite.name, contenu);

  function choisir(geste: GesteDActivite) {
    if (geste === "renommer") {
      setNom(activite.name);
      setFeuille("renommer");
      return;
    }
    setFeuille(null);
    setChoisie(null);
    setSuppression(true);
  }

  function renommer(e: React.FormEvent) {
    e.preventDefault();
    const saisi = nom.trim();
    // Vide ou inchangé : rien à écrire — une activité sans nom n'existe pas.
    if (!saisi || saisi === activite.name) {
      setFeuille(null);
      return;
    }
    depart(async () => {
      const r = await renommerLActiviteAction(activite.id, saisi);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast("Activité renommée", { description: saisi });
      setFeuille(null);
    });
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
          onOpenChange={(o) => (o || enCours ? null : setFeuille(null))}
        >
          <SheetContent side="bottom" showCloseButton={false}>
            <SheetDescription className="sr-only">
              {feuille === "menu"
                ? "Ce que vous pouvez faire de cette activité."
                : "Changez le nom, puis enregistrez."}
            </SheetDescription>
            <div className="flex flex-col gap-3.5">
              <TeteDeFeuille
                titre={feuille === "menu" ? activite.name : "Renommer"}
              />
              {feuille === "menu" ? (
                <LignesDeMenu
                  lignes={gestesDeLActivite(autres.length).map((geste) => ({
                    cle: geste,
                    ...LIGNES[geste],
                    danger: geste === "supprimer",
                    onChoisir: () => choisir(geste),
                  }))}
                />
              ) : (
                <form onSubmit={renommer} className="flex flex-col gap-3.5">
                  {/* Pas de mise au point d'office : dans une feuille du bas,
                      le clavier d'un téléphone la recouvrirait en s'ouvrant. */}
                  <input
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="Nom de l’activité"
                    aria-label="Nom de l’activité"
                    maxLength={NOM_D_ACTIVITE_MAX}
                    enterKeyHint="done"
                    className="h-14 rounded-(--rayon-bloc) border-2 border-relvo bg-white px-3.5 text-[18px] font-bold text-encre-feuille outline-none placeholder:font-semibold placeholder:text-contour"
                  />
                  <Button
                    type="submit"
                    disabled={enCours || !nom.trim()}
                    className="font-extrabold"
                  >
                    Enregistrer
                  </Button>
                </form>
              )}
            </div>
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
