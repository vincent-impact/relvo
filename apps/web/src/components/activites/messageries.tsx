"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  type BoiteMontree,
  FeuilleDeBoite,
} from "@/components/activites/feuille-de-boite";
import {
  FeuilleWhatsApp,
  useBranchements,
} from "@/components/activites/feuille-whatsapp";
import { Chevron } from "@/components/parametres/icones";
import { CorpsDeLigne } from "@/components/parametres/ligne";
import {
  LigneAjouterContenu,
  ligneAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import {
  ChatTrait,
  EnvelopeTrait,
  WarningCircleTrait,
} from "@/components/shared/picto";
import {
  type DireDUneBoite,
  direDeLaBoite,
  direDeWhatsApp,
  FEUILLE_DE_WHATSAPP,
  MOT_A_RECONNECTER,
  MOT_BLOQUE,
  MOT_INTERROMPU,
  motDeLInterrupteur,
  MOT_DES_MESSAGERIES,
  PLUS_DE_PLACE,
  RELIER_UNE_BOITE,
  relierUneBoiteDepuis,
  relierWhatsAppDepuis,
  SANS_MESSAGERIE,
} from "@/lib/construction";
import { MOTS_DU_RELAIS } from "@/lib/parcours-relais";
import { MOTS_DU_PASSAGE } from "@/lib/parcours-whatsapp";
import { cn } from "@/lib/utils";

// LES MESSAGERIES D'UNE ACTIVITÉ (M45.3, planche `A-Fiche-Messageries`) — ce
// qui relie une activité : une ligne de verre par boîte
// e-mail qui la sert, puis WhatsApp — unique, donc montré sur chaque fiche —,
// et « Relier une boîte e-mail » à la suite. Ce qui arrive par une boîte d'ici
// est rangé dans cette activité ; une boîte partagée le dit (« sert aussi à… »).
//
// SANS MESSAGERIE (M45.2, planche `A-Fiche-Relier`) : ni boîte ni WhatsApp ne
// sert l'activité. Une carte ambre le dit à la place de la phrase, dans la voix
// de Relvo, avec le geste qui y remédie en bouton plein. Rien n'est bloqué.

// UNE BOÎTE S'OUVRE (M45.4) : sa ligne porte un chevron, et ouvre sa feuille —
// son état, ce qu'elle sert, de quoi la retirer (`feuille-de-boite.tsx`).

//
// WHATSAPP (M45.6, planche `A-WhatsApp`) : sa ligne porte L'INTERRUPTEUR de
// l'activité qu'on regarde, et le reste de la ligne ouvre sa feuille — un
// interrupteur par activité. Tant qu'il n'est pas relié, « Relier WhatsApp »
// tient sa place, en pointillé : relié d'ici, il sert cette activité.
//
// UNE BOÎTE À RECONNECTER (M45.5, planche `A-Boite-Alerte`) le dit dans la
// liste : « À reconnecter », seul en ambre et en gras, puis depuis quand elle se
// tait ; le point d'exclamation cerclé remplace le chevron.
//
// UNE BOÎTE À RELIER AVEC GOOGLE (M45.10, planche `A-Boite-Google-Liste`) le
// dit de la même façon, en VIOLET : c'est une invitation, pas une alerte — elle
// est toujours lue. Son chevron passe au violet, et sa feuille porte le geste.

export const LIGNE =
  "verre flex min-h-[60px] w-full items-center gap-3 rounded-(--rayon-ligne) px-3 py-2 text-left";

/**
 * La phrase d'une ligne — précédée de « À reconnecter » quand la boîte se
 * tait, de « À relier avec Google » quand Relvo l'a proposé.
 */
export function DireDeLigne({ d }: { d: DireDUneBoite }) {
  if (!d.aReconnecter && !d.avecGoogle && !d.aNouveau && !d.empeche) {
    return d.dire;
  }
  // Bloqué par WhatsApp : en ambre, comme ce qui se tait. Service
  // interrompu : en gris — ce n'est pas au dirigeant d'y faire quelque chose
  // (M51.10).
  const mot =
    d.empeche === "bloque"
      ? MOT_BLOQUE
      : d.empeche === "interrompu"
        ? MOT_INTERROMPU
        : d.aReconnecter
          ? MOT_A_RECONNECTER
          : d.aNouveau
            ? MOTS_DU_PASSAGE.aRelier
            : MOTS_DU_RELAIS.aRelier;
  return (
    <>
      <span
        className={cn(
          "font-extrabold",
          d.empeche === "interrompu"
            ? "text-secondaire"
            : d.empeche === "bloque" || d.aReconnecter
              ? "text-attente-texte"
              : "text-relvo-texte",
        )}
      >
        {mot}
      </span>
      {d.dire ? ` · ${d.dire}` : null}
    </>
  );
}

export function Messageries({
  activityId,
  activites,
  boites,
  whatsapp,
  peutRelierUneBoite,
  maintenant,
}: {
  activityId: string;
  /** Toutes les activités du compte : ce qu'une boîte peut servir. */
  activites: readonly { id: string; name: string; color: string }[];
  boites: readonly BoiteMontree[];
  whatsapp: BoiteMontree | null;
  peutRelierUneBoite: boolean;
  /** L'instant de la lecture : les dates se disent par rapport à lui. */
  maintenant: Date;
}) {
  // La boîte qu'on a ouverte reste nommée pendant que sa feuille se ferme.
  const [choisie, setChoisie] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState(false);
  const [feuilleWhatsApp, setFeuilleWhatsApp] = useState(false);
  const [, depart] = useTransition();
  // Ce que WhatsApp sert, à l'instant : la ligne et la feuille le partagent.
  const { allumees, brancher } = useBranchements(whatsapp);
  const activite = activites.find((a) => a.id === activityId);
  const dW = whatsapp
    ? direDeWhatsApp(
        {
          ...whatsapp,
          activites: activites.filter((a) => allumees.has(a.id)),
        },
        activityId,
        maintenant,
      )
    : null;
  // Rien ne la relie : aucune de ces boîtes ne la sert, WhatsApp non plus.
  const aRelier =
    !dW?.sert &&
    !boites.some((b) => b.activites.some((a) => a.id === activityId));
  return (
    <>
      {aRelier ? (
        <div className="mb-3 flex flex-col gap-3 rounded-(--rayon-ligne) border-[1.5px] border-attente/40 bg-attente-fond/50 p-4">
          <div>
            <p className="text-[15px] leading-[21px] font-extrabold text-encre">
              {SANS_MESSAGERIE.titre}
            </p>
            <p className="mt-1 text-[13.5px] leading-[19px] text-encre">
              {SANS_MESSAGERIE.phrase}
            </p>
          </div>
          {peutRelierUneBoite ? (
            // Un lien vers un parcours ne se précharge pas : l'ouvrir le note.
            <Link
              href={relierUneBoiteDepuis(activityId)}
              prefetch={false}
              className={buttonVariants()}
            >
              <EnvelopeTrait className="size-5" />
              {RELIER_UNE_BOITE.geste}
            </Link>
          ) : (
            <p className="text-[13px] leading-[19px] text-encre">
              {PLUS_DE_PLACE}
            </p>
          )}
        </div>
      ) : (
        <p className="px-1 pb-1.5 text-[13px] leading-[19px] text-secondaire">
          {MOT_DES_MESSAGERIES}
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {boites.map((b) => {
          const d = direDeLaBoite(b, activityId, maintenant);
          return (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => {
                  setChoisie(b.id);
                  setOuverte(true);
                }}
                className={cn(LIGNE, "pressable")}
              >
                <CorpsDeLigne
                  serree
                  icone={<EnvelopeTrait className="size-[22px]" />}
                  label={b.nom}
                  dire={<DireDeLigne d={d} />}
                  alerte={d.alerte}
                />
                {/* À reconnecter : le point d'exclamation prend la place du chevron. */}
                {d.aReconnecter ? (
                  <WarningCircleTrait
                    aria-hidden
                    className="size-[22px] flex-none text-attente-texte"
                  />
                ) : (
                  <Chevron
                    className={d.avecGoogle ? "text-relvo-texte" : undefined}
                  />
                )}
              </button>
            </li>
          );
        })}
        {whatsapp && dW ? (
          // Deux gestes sur une ligne : la ligne ouvre la feuille, l'interrupteur
          // branche l'activité — il est posé à côté du bouton, jamais dedans.
          <li className={cn(LIGNE, "relative")}>
            <button
              type="button"
              onClick={() => setFeuilleWhatsApp(true)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left after:absolute after:inset-0 after:rounded-(--rayon-ligne)"
            >
              <CorpsDeLigne
                serree
                icone={<ChatTrait className="size-[22px]" />}
                label="WhatsApp"
                dire={<DireDeLigne d={dW} />}
                alerte={dW.alerte}
                // « Bloqué par WhatsApp · jusqu’à demain 14 h » ne tient pas
                // à côté de l'interrupteur : l'échéance se lit en entier.
                entiere={dW.empeche === "bloque"}
              />
            </button>
            <Switch
              className="z-10"
              aria-label={motDeLInterrupteur(activite?.name ?? "")}
              checked={dW.sert}
              onCheckedChange={(sert) =>
                depart(() => brancher(activityId, sert))
              }
            />
          </li>
        ) : null}
      </ul>
      {/* Sans messagerie, le geste est déjà dans la carte. */}
      {aRelier ? null : peutRelierUneBoite ? (
        <Link
          href={relierUneBoiteDepuis(activityId)}
          prefetch={false}
          className={cn(ligneAjouterClasses, "mt-3")}
        >
          <LigneAjouterContenu>{RELIER_UNE_BOITE.geste}</LigneAjouterContenu>
        </Link>
      ) : (
        <p className="mt-3 px-1 text-[13px] leading-[19px] text-secondaire">
          {PLUS_DE_PLACE}
        </p>
      )}
      {whatsapp ? null : <RelierWhatsApp activityId={activityId} />}
      {whatsapp ? (
        <FeuilleWhatsApp
          activityId={activityId}
          whatsapp={whatsapp}
          activites={activites}
          allumees={allumees}
          onBrancher={(id, sert) => depart(() => brancher(id, sert))}
          maintenant={maintenant}
          open={feuilleWhatsApp}
          onOpenChange={setFeuilleWhatsApp}
        />
      ) : null}
      <FeuilleDeBoite
        activityId={activityId}
        boite={boites.find((b) => b.id === choisie) ?? null}
        activites={activites}
        maintenant={maintenant}
        open={ouverte}
        onOpenChange={setOuverte}
      />
    </>
  );
}

/**
 * Sans WhatsApp relié, la ligne qui le relie : elle lance son parcours (M46.7),
 * qui sait de quelle activité on part — WhatsApp la servira — et y ramène.
 */
function RelierWhatsApp({ activityId }: { activityId: string }) {
  return (
    <Link
      href={relierWhatsAppDepuis(activityId)}
      prefetch={false}
      className={cn(ligneAjouterClasses, "mt-2")}
    >
      <LigneAjouterContenu>{FEUILLE_DE_WHATSAPP.relier}</LigneAjouterContenu>
    </Link>
  );
}
