"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import {
  LignesDeMenu,
  TeteDeFeuille,
} from "@/components/shared/feuille-de-menu";
import {
  ArrowsMerge,
  CheckCircle,
  DotsThree,
  PencilSimple,
  type Picto,
  Trash,
} from "@/components/shared/picto";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import { ChoisirPourFusionner } from "@/components/subject/sujets-proches";
import { useFinDeSujet } from "@/hooks/use-fin-de-sujet";
import { updateSubjectAction } from "@/server/actions/subjects";
import { type GesteDuMenu, gestesDuMenu } from "@/lib/sujet-fiche";
import { resteAFaire } from "@/lib/sujets";

// LE MENU DE LA FICHE D'UN SUJET (M40.6, planche `F-Menu`) — le bouton de
// droite de l'en-tête, trois points : une feuille au nom du sujet, et ce qu'on
// peut en faire, une ligne par geste (`shared/feuille-de-menu.tsx`). Renommer · Fusionner avec un autre sujet
// · Terminer le sujet · Mettre à la corbeille, ce dernier en rouge.
//
// Lesquels se proposent dépend de son état (`gestesDuMenu`). Terminer et jeter
// sont LES MÊMES gestes que le balayage de sa ligne (`useFinDeSujet`) : même
// bandeau, même « Annuler », même confirmation — seulement s'il reste des
// tâches, et elle dit combien. Après coup on reste sur la fiche, qui dit sa fin.

const LIGNES: Record<GesteDuMenu, { mot: string; picto: Picto }> = {
  renommer: { mot: "Renommer", picto: PencilSimple },
  fusionner: { mot: "Fusionner avec un autre sujet", picto: ArrowsMerge },
  terminer: { mot: "Terminer le sujet", picto: CheckCircle },
  corbeille: { mot: "Mettre à la corbeille", picto: Trash },
};

export function FicheMenu({
  subjectId,
  titre,
  status,
  tachesOuvertes,
}: {
  subjectId: string;
  titre: string;
  status: string;
  /** Tâches encore à faire — plus de zéro, terminer ou jeter se confirme. */
  tachesOuvertes: number;
}) {
  const router = useRouter();
  const gestes = gestesDuMenu(status);
  const { terminer, jeter } = useFinDeSujet(subjectId, titre);
  // Ce que la feuille montre : rien, ses lignes, ou le champ pour renommer.
  const [feuille, setFeuille] = useState<"menu" | "renommer" | null>(null);
  const [intitule, setIntitule] = useState(titre);
  const [fusion, setFusion] = useState(false);
  const [confirme, setConfirme] = useState<"terminer" | "corbeille" | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  function finir(geste: "terminer" | "corbeille") {
    if (geste === "terminer") terminer();
    else jeter();
  }

  function choisir(geste: GesteDuMenu) {
    if (geste === "renommer") {
      setIntitule(titre);
      setFeuille("renommer");
      return;
    }
    setFeuille(null);
    if (geste === "fusionner") setFusion(true);
    else if (tachesOuvertes > 0) setConfirme(geste);
    else finir(geste);
  }

  function renommer(e: React.FormEvent) {
    e.preventDefault();
    const saisi = intitule.trim();
    // Vide ou inchangé : rien à écrire — un sujet sans nom n'existe pas.
    if (!saisi || saisi === titre) {
      setFeuille(null);
      return;
    }
    startTransition(async () => {
      const res = await updateSubjectAction(subjectId, { title: saisi });
      if (res.ok) {
        toast("Sujet renommé", { description: saisi });
        setFeuille(null);
        router.refresh();
      } else toast.error(res.message);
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
        <Sheet open onOpenChange={(o) => (o ? null : setFeuille(null))}>
          <SheetContent side="bottom" showCloseButton={false}>
            <SheetDescription className="sr-only">
              {feuille === "menu"
                ? "Ce que vous pouvez faire de ce sujet."
                : "Changez l'intitulé, puis enregistrez."}
            </SheetDescription>
            <div className="flex flex-col gap-3.5">
              <TeteDeFeuille titre={feuille === "menu" ? titre : "Renommer"} />

              {feuille === "menu" ? (
                <LignesDeMenu
                  lignes={gestes.map((geste) => ({
                    cle: geste,
                    ...LIGNES[geste],
                    danger: geste === "corbeille",
                    onChoisir: () => choisir(geste),
                  }))}
                />
              ) : (
                <form onSubmit={renommer} className="flex flex-col gap-3.5">
                  {/* Pas de mise au point d'office : dans une feuille du bas,
                      le clavier d'un téléphone la recouvrirait en s'ouvrant. */}
                  <input
                    value={intitule}
                    onChange={(e) => setIntitule(e.target.value)}
                    placeholder="Intitulé du sujet"
                    aria-label="Intitulé du sujet"
                    maxLength={200}
                    enterKeyHint="done"
                    className="h-14 rounded-(--rayon-bloc) border-2 border-relvo bg-white px-3.5 text-[18px] font-bold text-encre-feuille outline-none placeholder:font-semibold placeholder:text-contour"
                  />
                  <Button
                    type="submit"
                    disabled={pending || !intitule.trim()}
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

      {gestes.includes("fusionner") ? (
        <ChoisirPourFusionner
          subjectId={subjectId}
          open={fusion}
          onOpenChange={setFusion}
        />
      ) : null}

      <FeuilleDeConfirmation
        open={confirme != null}
        onOpenChange={(o) => {
          if (!o) setConfirme(null);
        }}
        question={
          confirme === "corbeille"
            ? `Mettre « ${titre} » à la corbeille ?`
            : `Terminer « ${titre} » ?`
        }
        phrase={resteAFaire(tachesOuvertes)}
        confirmer={
          confirme === "corbeille"
            ? "Mettre à la corbeille"
            : "Terminer le sujet"
        }
        garder="Garder en cours"
        onConfirmer={() => {
          const geste = confirme;
          setConfirme(null);
          if (geste) finir(geste);
        }}
      />
    </>
  );
}
