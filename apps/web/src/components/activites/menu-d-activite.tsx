"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { ChoixDeCouleur } from "@/components/activites/choix-de-couleur";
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
  ECHEC_DE_LA_SUPPRESSION,
  type CeQuiSEfface,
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
// SUPPRIMER EFFACE TOUT CE QU'ELLE PORTE : la feuille le dit avant, COMPTÉ —
// ses dossiers, ses sujets, ses tâches, ses conversations, ses contacts, ses
// instructions, et les messageries qui ne servent qu'elle, retirées avec
// elle. Rien ne se déplace : qui veut garder quelque chose le déplace avant,
// à la main, et la feuille le rappelle. Le bouton est rouge parce que le geste
// ne s'annule pas ; on revient ensuite à l'arborescence. La dernière activité
// d'un compte se supprime comme les autres.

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
  /** Ce qu'elle porte : ce que la suppression EFFACE. */
  contenu: CeQuiSEfface;
  /** Les métiers proposés, tels que le domaine les donne. */
  metiers: readonly MetierPropose[];
}) {
  const router = useRouter();
  const [feuille, setFeuille] = useState<"menu" | "modifier" | null>(null);
  const [modification, setModification] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [enCours, depart] = useTransition();
  const mots = suppressionDeLActivite(activite.name, contenu);

  function choisir(geste: GesteDActivite) {
    if (geste === "modifier") {
      setFeuille("modifier");
      return;
    }
    setFeuille(null);
    setSuppression(true);
  }

  function supprimer() {
    depart(async () => {
      let r: Awaited<ReturnType<typeof supprimerLActiviteAction>>;
      try {
        r = await supprimerLActiviteAction(activite.id);
      } catch {
        // La réponse n'est pas revenue : l'écran ne se casse pas, il le dit.
        toast.error(ECHEC_DE_LA_SUPPRESSION);
        return;
      }
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      const bandeau = bandeauDeLaSuppression(r.data.nom);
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
                  lignes={gestesDeLActivite().map((geste) => ({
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
            <SheetDescription className="text-[15px] leading-[21px] font-bold text-urgent-texte">
              {mots.avertissement}
            </SheetDescription>
            {mots.efface.length > 0 ? (
              // Ce qui part, compté : rien n'y est caché.
              <ul
                aria-label="Ce qui est effacé"
                className="flex flex-wrap gap-1.5"
              >
                {mots.efface.map((ligne) => (
                  <li
                    key={ligne}
                    className="chiffre flex h-8 items-center rounded-full bg-urgent/8 px-3 text-[13.5px] font-bold text-urgent-texte"
                  >
                    {ligne}
                  </li>
                ))}
              </ul>
            ) : null}
            {mots.messageries ? (
              <p className="text-[13.5px] leading-[19px] text-encre-feuille">
                {mots.messageries}
              </p>
            ) : null}
            {mots.avant ? (
              <p className="text-[13.5px] leading-[19px] text-secondaire">
                {mots.avant}
              </p>
            ) : null}
            <div className="flex flex-col">
              <Button
                disabled={enCours}
                aria-busy={enCours}
                onClick={supprimer}
                className="bg-urgent"
              >
                {enCours ? (
                  <Loader2Icon aria-hidden className="animate-spin" />
                ) : null}
                {enCours ? mots.enCours : mots.confirmer}
              </Button>
              {enCours ? (
                // Un geste long dit d'attendre : on ne renonce plus à ce qui est parti.
                <p
                  role="status"
                  className="flex min-h-12 items-center justify-center px-2 text-center text-[13.5px] leading-[19px] text-secondaire"
                >
                  {mots.attente}
                </p>
              ) : (
                <Button
                  variant="link"
                  onClick={() => setSuppression(false)}
                  className="h-12 text-[15px]"
                >
                  {mots.garder}
                </Button>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
