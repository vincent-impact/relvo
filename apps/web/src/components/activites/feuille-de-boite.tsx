"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { EnvelopeTrait } from "@/components/shared/picto";
import { couleurActivite } from "@/lib/activites";
import {
  aChangeDActivites,
  type BoiteDeFiche,
  type EtatDeBoite,
  etatDeLaBoite,
  FEUILLE_DE_BOITE,
  motDeLaReconnexion,
  nomsDesActivites,
  relierAvecGoogleDepuis,
  ECHEC_DU_RETRAIT,
  retraitDeLaBoite,
  titreDuSertA,
} from "@/lib/construction";
import { MOTS_DU_RELAIS } from "@/lib/parcours-relais";
import { cn } from "@/lib/utils";
import {
  reconnecterUneBoiteAction,
  servirLesActivitesAction,
} from "@/server/actions/activites";
import { deleteChannelAction } from "@/server/actions/channels";

// LA FEUILLE D'UNE BOÎTE (M45.4, planches `A-Boite`, `A-Boite-Changer`,
// `A-Boite-Retirer`) — ce qu'ouvre une boîte e-mail, sur la fiche d'une
// activité : SON ÉTAT (un point, un mot, ce qu'on sait d'elle de plus récent),
// CE QU'ELLE SERT — une carte qui nomme ses activités, et « Modifier » —, et en
// pied, en rouge, « Retirer cette boîte ».
//
// « Modifier » change la feuille en place : un interrupteur par activité du
// compte, la règle de rangement dite par Relvo, « Enregistrer ». Le jeu part
// EN ENTIER, d'un geste ; ce qui est déjà rangé ne bouge pas.
//
// Retirer efface les messages et les pièces de la boîte et ne se défait pas :
// c'est la feuille de confirmation qui le dit, bouton rouge.
//
// À RECONNECTER (M45.5, planche `A-Boite-Reconnecter`) : le point passe à
// l'ambre, Relvo dit qui ne le laisse plus lire et depuis quand, et le bouton
// plein rouvre la boîte chez son fournisseur — « Reconnecter avec Google » pour
// le relais. Rien n'est supprimé ; le retour ramène à la fiche.
//
// À RELIER AVEC GOOGLE (M45.10, planche `A-Boite-Google`) : la boîte est
// connectée, et Relvo a proposé de la relier à nouveau pour la lire lui-même.
// Sous son état, un bloc violet le dit dans sa voix, et le bouton plein LANCE
// LE PARCOURS « Relier une boîte e-mail » pour cette boîte — jamais Google
// directement : le parcours montre d'abord ce que Google demandera.

type Activite = { id: string; name: string; color: string };

/** Une boîte de la fiche : de quoi la nommer, dire son état et ce qu'elle sert. */
export type BoiteMontree = Omit<BoiteDeFiche, "activites"> & {
  id: string;
  /** Le numéro de WhatsApp, lisible ; rien pour une boîte e-mail. */
  numero: string | null;
  activites: readonly Activite[];
};

/**
 * Les deux gestes qu'une boîte e-mail et WhatsApp ont en commun, écrits une
 * fois : la RECONNECTER chez son fournisseur — le retour ramène à la fiche, ou
 * à la page Activités pour un compte qui n'a pas encore d'activité —,
 * et la RETIRER, ce qui efface ses messages et ses pièces.
 */
export function useGestesDeBoite(activityId: string | null) {
  const [enCours, depart] = useTransition();
  return {
    enCours,
    depart,
    reconnecter(channelId: string) {
      depart(async () => {
        const r = await reconnecterUneBoiteAction(channelId, activityId);
        if (r.ok) {
          window.location.href = r.data.url;
          return;
        }
        toast.error(r.message);
      });
    },
    retirer(channelId: string, fait: string, apres: () => void) {
      depart(async () => {
        try {
          const r = await deleteChannelAction(channelId);
          apres();
          if (r.ok) toast.success(fait);
          else toast.error(r.message);
        } catch {
          // La réponse n'est pas revenue — le réseau, un délai : l'écran ne se
          // casse pas, il le dit.
          apres();
          toast.error(ECHEC_DU_RETRAIT);
        }
      });
    },
  };
}

/** Le point d'une activité, à sa couleur. */
export function PointDActivite({
  couleur,
  className,
}: {
  couleur: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("flex-none rounded-full", className)}
      style={{ background: couleurActivite(couleur) ?? "var(--contour)" }}
    />
  );
}

/** L'état, en carte : un point vert ou ambre, un mot, une phrase. */
export function CarteDEtat({ etat }: { etat: EtatDeBoite }) {
  return (
    <div className="flex items-center gap-3 rounded-(--rayon-bloc) bg-fond-puce px-3.5 py-3">
      <span
        aria-hidden
        className={cn(
          "size-3 flex-none rounded-full",
          etat.ton === "ok"
            ? "bg-fait"
            : etat.ton === "neutre"
              ? "bg-secondaire"
              : "bg-attente",
        )}
      />
      <span className="min-w-0">
        <span className="block text-[15px] leading-[21px] font-extrabold text-encre-feuille">
          {etat.titre}
        </span>
        {etat.phrase ? (
          <span className="block text-[13px] leading-[18px] text-secondaire">
            {etat.phrase}
          </span>
        ) : null}
      </span>
    </div>
  );
}

/**
 * Un interrupteur par activité du compte, dans un cadre : le point de
 * l'activité, son nom, l'interrupteur. Écrit une fois, pour une boîte e-mail
 * et pour WhatsApp.
 */
export function InterrupteursDActivites({
  activites,
  allumees,
  onBasculer,
  disabled = false,
}: {
  activites: readonly Activite[];
  allumees: ReadonlySet<string>;
  onBasculer: (id: string, sert: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <ul className="overflow-hidden rounded-(--rayon-bloc) border border-filet">
      {activites.map((a) => (
        <li
          key={a.id}
          className="flex h-[54px] items-center gap-3 border-t border-filet pr-3 pl-3.5 first:border-t-0"
        >
          <PointDActivite couleur={a.color} className="size-3.5" />
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-encre-feuille">
            {a.name}
          </span>
          <Switch
            aria-label={a.name}
            checked={allumees.has(a.id)}
            disabled={disabled}
            onCheckedChange={(sert) => onBasculer(a.id, sert)}
          />
        </li>
      ))}
    </ul>
  );
}

export function FeuilleDeBoite({
  activityId,
  boite,
  activites,
  maintenant,
  open,
  onOpenChange,
}: {
  /** La fiche d'où l'on regarde : une reconnexion y ramène. */
  activityId: string;
  /** La boîte qu'on regarde ; elle reste pendant que la feuille se ferme. */
  boite: BoiteMontree | null;
  /** Toutes les activités du compte, dans leur ordre. */
  activites: readonly Activite[];
  maintenant: Date;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [vue, setVue] = useState<"etat" | "changer">("etat");
  const [allumees, setAllumees] = useState<ReadonlySet<string>>(new Set());
  const [retrait, setRetrait] = useState(false);
  const { enCours, depart, reconnecter, retirer } =
    useGestesDeBoite(activityId);
  if (!boite) return null;
  const actuelles = boite.activites.map((a) => a.id);
  const mots = retraitDeLaBoite(boite.nom);
  const etat = etatDeLaBoite(boite, maintenant);

  function modifier() {
    setAllumees(new Set(actuelles));
    setVue("changer");
  }

  function basculer(id: string, sert: boolean) {
    const suite = new Set(allumees);
    if (sert) suite.add(id);
    else suite.delete(id);
    setAllumees(suite);
  }

  function enregistrer(b: BoiteMontree) {
    depart(async () => {
      const r = await servirLesActivitesAction(b.id, [...allumees]);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      onOpenChange(false);
    });
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(o) => !enCours && onOpenChange(o)}
        // Refermée, elle se rouvrira sur l'état — pas pendant qu'elle descend.
        onOpenChangeComplete={(o) => !o && setVue("etat")}
      >
        <SheetContent side="bottom" showCloseButton={false}>
          {vue === "etat" ? (
            <div className="flex flex-col gap-3.5">
              <SheetDescription className="sr-only">
                L’état de cette boîte, les activités qu’elle sert, et de quoi la
                retirer.
              </SheetDescription>
              <TeteDeFeuille titre={boite.nom} entier />
              <CarteDEtat etat={etat} />
              {etat.aReconnecter ? (
                <Button
                  disabled={enCours}
                  onClick={() => reconnecter(boite.id)}
                >
                  <EnvelopeTrait className="size-5" />
                  {enCours ? "Ouverture…" : motDeLaReconnexion(boite)}
                </Button>
              ) : boite.aPasserAuRelais ? (
                <>
                  <div className="rounded-(--rayon-bloc) border-[1.5px] border-relvo-filet bg-relvo-voile px-3.5 py-3">
                    <p className="text-[15px] leading-[21px] font-extrabold text-encre-feuille">
                      {MOTS_DU_RELAIS.aRelier}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-[18px] text-encre-feuille">
                      {MOTS_DU_RELAIS.feuille.phrase}
                    </p>
                  </div>
                  {/* Un lien vers un parcours ne se précharge pas : l'ouvrir le note. */}
                  <Link
                    href={relierAvecGoogleDepuis(activityId, boite.id)}
                    prefetch={false}
                    className={buttonVariants()}
                  >
                    <EnvelopeTrait className="size-5" />
                    {MOTS_DU_RELAIS.feuille.geste}
                  </Link>
                </>
              ) : null}
              <button
                type="button"
                onClick={modifier}
                className="flex min-h-14 w-full items-center gap-2.5 rounded-(--rayon-bloc) border border-filet py-2 pr-3 pl-3.5 text-left active:bg-fond-puce"
              >
                {boite.activites.length > 0 ? (
                  <span aria-hidden className="flex flex-none -space-x-1">
                    {boite.activites.map((a) => (
                      <PointDActivite
                        key={a.id}
                        couleur={a.color}
                        className="size-3 ring-2 ring-white"
                      />
                    ))}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] leading-4 font-bold text-secondaire">
                    {FEUILLE_DE_BOITE.sertA}
                  </span>
                  <span
                    className={cn(
                      "block text-[15px] leading-[21px] font-bold",
                      boite.activites.length > 0
                        ? "text-encre-feuille"
                        : "text-attente-texte",
                    )}
                  >
                    {nomsDesActivites(boite.activites)}
                  </span>
                </span>
                <span className="flex-none text-[13.5px] font-extrabold text-relvo-texte">
                  {FEUILLE_DE_BOITE.modifier}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  setRetrait(true);
                }}
                className="h-11 self-center px-4 text-[14px] font-bold text-urgent"
              >
                {FEUILLE_DE_BOITE.retirer}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              <SheetDescription className="sr-only">
                Un interrupteur par activité : celles que cette boîte sert.
              </SheetDescription>
              <TeteDeFeuille titre={titreDuSertA(boite.nom)} entier />
              <InterrupteursDActivites
                activites={activites}
                allumees={allumees}
                onBasculer={basculer}
                disabled={enCours}
              />
              <p className="-mt-1 text-[13px] leading-[19px] text-secondaire">
                {FEUILLE_DE_BOITE.regle}
              </p>
              <Button
                disabled={enCours || !aChangeDActivites(actuelles, allumees)}
                onClick={() => enregistrer(boite)}
              >
                {FEUILLE_DE_BOITE.enregistrer}
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
      <FeuilleDeConfirmation
        open={retrait}
        onOpenChange={(o) => !enCours && setRetrait(o)}
        question={mots.question}
        phrase={mots.phrase}
        confirmer={mots.confirmer}
        garder={mots.garder}
        ton="efface"
        enCours={enCours}
        enCoursMot={mots.enCours}
        attente={mots.attente}
        onConfirmer={() =>
          retirer(boite.id, mots.fait, () => setRetrait(false))
        }
      />
    </>
  );
}
