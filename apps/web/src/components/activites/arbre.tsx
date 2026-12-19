"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import type { ActiviteAConstruire } from "@relvo/db";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import {
  ChangerDActivite,
  type DossierADeplacer,
  NouveauDossier,
  useDeplacement,
} from "@/components/activites/dossiers";
import { LigneDeDossier } from "@/components/activites/ligne-de-dossier";
import {
  ConsigneDeGlisser,
  Miniature,
  PRENABLE,
  sousLeDoigt,
  useGlisser,
} from "@/components/home/glisser";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { FolderTrait } from "@/components/shared/picto";
import { useIdsRetenus } from "@/hooks/use-ids-retenus";
import { couleurActivite } from "@/lib/activites";
import {
  CLE_DES_PLIS,
  consigneDuDossier,
  direDeLActivite,
  estDepliee,
  etiquetteDeLActivite,
  ficheDeLActivite,
  motDeLaPoignee,
  motDuPli,
  NOUVEAU_DOSSIER,
  sujetsDuDossier,
} from "@/lib/construction";
import { cn } from "@/lib/utils";

// L'ARBORESCENCE ACTIVITÉS › DOSSIERS (M45.1, planches `A-Arbre`,
// `A-Arbre-Plie`) — deux niveaux, et rien d'autre : une BANDE par activité,
// teintée à sa couleur, puis ses dossiers en lignes de verre, le long d'un
// filet de la même couleur. La bande ouvre la fiche de l'activité, son chevron
// replie ses dossiers ; toucher un dossier ouvre la page Sujets filtrée sur
// lui. Tout peut se replier, et l'appareil le retient. Une activité que rien
// ne relie porte « À relier » (M45.2, `A-Arbre-Relier`).
//
// La couleur est à l'activité, l'icône au dossier (`A-Couleur`) : la tranche
// d'un dossier porte la couleur de son activité et son icône à lui.
//
// ON Y CONSTRUIT (M45.7) : sous les dossiers d'une activité dépliée, « Ajouter
// un dossier » ; et, dès qu'il y a plusieurs activités, UN DOSSIER SE GLISSE de
// l'une à l'autre (planche `A-Glisser`) — maintenu, il se soulève, sa place
// reste en pointillé, la consigne dit où il ira, la bande survolée se cerne de
// violet. Sa poignée ouvre la même chose en feuille (`A-Deplacer`). Les
// capteurs sont ceux du glisser de l'accueil (`home/glisser`).

/** Un dossier qui se prend. Pris, il laisse sa place en pointillé. */
function DossierGlissable({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      // Le menu du téléphone ne s'ouvre pas sur la ligne qu'on maintient.
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        PRENABLE,
        "rounded-(--rayon-ligne)",
        isDragging &&
          "outline-[1.5px] -outline-offset-[1.5px] outline-contour-doux outline-dashed",
      )}
    >
      <div className={cn(isDragging && "invisible")}>{children}</div>
    </div>
  );
}

/** La bande d'une activité : elle reçoit un dossier venu d'une autre. */
function BandeDActivite({
  activite: a,
  couleur,
  depliee,
  recoit,
  onPli,
}: {
  activite: ActiviteAConstruire;
  couleur: string;
  depliee: boolean;
  /** Un dossier d'une AUTRE activité est tenu : celle-ci peut le recevoir. */
  recoit: boolean;
  onPli: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: a.id, disabled: !recoit });
  const Pli = depliee ? ChevronDown : ChevronRight;
  const etiquette = etiquetteDeLActivite(a);
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex h-[58px] items-center gap-2.5 rounded-(--rayon-ligne) border pl-3.5",
        isOver && "shadow-[0_0_0_2px_var(--relvo)]",
      )}
      style={{
        background: `color-mix(in srgb, ${couleur} 14%, transparent)`,
        borderColor: `color-mix(in srgb, ${couleur} 24%, transparent)`,
      }}
    >
      <span
        aria-hidden
        className="size-3.5 flex-none rounded-full"
        style={{ background: couleur }}
      />
      <Link
        href={ficheDeLActivite(a.id)}
        transitionTypes={[ECRAN_POUSSE]}
        className="flex h-14 min-w-0 flex-1 flex-col justify-center"
      >
        <span className="truncate text-[19px] leading-6 font-extrabold tracking-[-0.01em] text-encre">
          {a.name}
        </span>
        <span className="truncate text-[12px] leading-4 text-secondaire">
          {direDeLActivite({
            boites: a.boites,
            whatsapp: a.whatsapp,
            dossiers: a.dossiers.length,
          })}
        </span>
      </Link>
      {/* Sans boîte ni WhatsApp, ou une boîte à reconnecter : elle le dit,
          sans rien bloquer (M45.2, M45.5). */}
      {etiquette ? (
        <span className="flex h-6 flex-none items-center rounded-full bg-attente-fond px-[9px] text-[11.5px] font-extrabold text-attente-texte">
          {etiquette}
        </span>
      ) : null}
      <button
        type="button"
        aria-label={motDuPli(a.name, depliee)}
        aria-expanded={depliee}
        onClick={onPli}
        className="grid size-11 flex-none place-items-center text-encre"
      >
        <Pli className="size-5" strokeWidth={2.4} />
      </button>
    </div>
  );
}

export function ArbreDesActivites({
  activites,
}: {
  activites: readonly ActiviteAConstruire[];
}) {
  const { ids: basculees, bascule } = useIdsRetenus(CLE_DES_PLIS);
  const premiere = activites[0]?.id ?? null;
  // Un dossier ne change d'activité que s'il y en a une autre.
  const plusieurs = activites.length > 1;

  // Les deux feuilles : ce qu'on crée, ce qu'on déplace. Leur sujet reste
  // nommé pendant qu'elles se ferment.
  const [ajout, setAjout] = useState<string | null>(null);
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [deplace, setDeplace] = useState<DossierADeplacer | null>(null);
  const [deplaceOuvert, setDeplaceOuvert] = useState(false);

  const dossiers: DossierADeplacer[] = activites.flatMap((a) =>
    a.dossiers.map((d) => ({
      id: d.id,
      name: d.name,
      sujets: d.sujets,
      activityId: a.id,
    })),
  );
  const { deplacer } = useDeplacement(activites);
  const glisser = useGlisser((id, vers) => {
    const dossier = dossiers.find((d) => d.id === id);
    if (dossier) deplacer(dossier, vers);
  });
  const pris = glisser.pris
    ? (dossiers.find((d) => d.id === glisser.pris) ?? null)
    : null;
  const survolee = activites.find((a) => a.id === glisser.survol);

  return (
    // Un `id` stable, pour l'hydratation (PITFALLS #62). La page défile sous
    // le doigt qui s'approche d'un bord : une activité peut être plus bas.
    <DndContext id="activites" {...glisser.contexte} autoScroll>
      {/* Le temps du geste, la consigne se pose par-dessus le haut de la
          liste, sans rien déplacer sous le doigt. */}
      {pris ? (
        <div
          className="sticky z-20 h-0"
          style={{ top: "calc(max(env(safe-area-inset-top), 0px) + 8px)" }}
        >
          <div className="absolute inset-x-0 top-0 rounded-(--rayon-bloc) bg-white px-3.5 shadow-souleve">
            <ConsigneDeGlisser picto={FolderTrait}>
              {consigneDuDossier(survolee?.name ?? null)}
            </ConsigneDeGlisser>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5" onClickCapture={glisser.garde}>
        {activites.map((a) => {
          const couleur = couleurActivite(a.color) ?? "var(--contour)";
          const depliee = estDepliee(a.id, premiere, basculees);
          return (
            <section key={a.id} aria-label={a.name} className="contents">
              <BandeDActivite
                activite={a}
                couleur={couleur}
                depliee={depliee}
                recoit={pris != null && pris.activityId !== a.id}
                onPli={() => bascule(a.id)}
              />
              {depliee ? (
                <div
                  className="mb-1 ml-1.5 flex flex-col gap-1.5 border-l-2 pl-3"
                  style={{
                    borderColor: `color-mix(in srgb, ${couleur} 40%, transparent)`,
                  }}
                >
                  {a.dossiers.map((d) => {
                    const ligne = (
                      <LigneDeDossier
                        href={sujetsDuDossier(a.id, d.id)}
                        nom={d.name}
                        icone={d.icon}
                        couleur={couleur}
                        enCours={d.enCours}
                        poignee={
                          plusieurs
                            ? {
                                mot: motDeLaPoignee(d.name),
                                onToucher: () => {
                                  setDeplace({
                                    id: d.id,
                                    name: d.name,
                                    sujets: d.sujets,
                                    activityId: a.id,
                                  });
                                  setDeplaceOuvert(true);
                                },
                              }
                            : undefined
                        }
                      />
                    );
                    return plusieurs ? (
                      <DossierGlissable key={d.id} id={d.id}>
                        {ligne}
                      </DossierGlissable>
                    ) : (
                      <div key={d.id}>{ligne}</div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setAjout(a.id);
                      setAjoutOuvert(true);
                    }}
                    className="flex h-11 items-center gap-2 self-start pr-3 pl-2 text-[15px] font-bold text-relvo-texte"
                  >
                    <Plus aria-hidden className="size-5" strokeWidth={2.4} />
                    {NOUVEAU_DOSSIER.geste}
                  </button>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <NouveauDossier
        open={ajoutOuvert}
        onOpenChange={setAjoutOuvert}
        activites={activites}
        activityId={ajout}
      />
      <ChangerDActivite
        open={deplaceOuvert}
        onOpenChange={setDeplaceOuvert}
        dossier={deplace}
        activites={activites}
      />

      <DragOverlay modifiers={[sousLeDoigt]}>
        {pris ? <Miniature nue titre={pris.name} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
