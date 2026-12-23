import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ECRAN_RETOUR } from "@/components/layout/ecran-transition";
import { EtiquetteDEtat } from "@/components/shared/subject-row";
import type { EtatDeSujet } from "@/lib/sujet-ligne";

// L'EN-TÊTE DE LA FICHE D'UN SUJET (M40.1, planche `F-Taches`) — posé sur le
// fond de la page, sans ciel : deux boutons en verre (le retour, les autres
// actions), puis où le sujet est rangé — un appui le change —, son intitulé,
// avec qui et par quelles boîtes, et une rangée : « Urgent », ses états, depuis
// quand. Les règles sont dans `lib/sujet-fiche.ts`.

/** Un bouton carré en verre de l'en-tête : 44 px, ce qui se touche en tête d'écran. */
export const BOUTON_D_ENTETE =
  "verre grid size-11 flex-none place-items-center rounded-(--rayon-champ) text-encre transition-transform duration-(--dur-presse) active:translate-y-px";

/** La flèche d'une fiche : l'écran repart vers la droite, la page d'avant dessous. */
export function RetourDeFiche({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Retour"
      className={BOUTON_D_ENTETE}
      transitionTypes={[ECRAN_RETOUR]}
    >
      <ChevronLeft className="size-[22px]" strokeWidth={2.4} />
    </Link>
  );
}

export function FicheEntete({
  retour,
  action,
  rangement,
  titre,
  provenance,
  urgent,
  etats,
  periode,
}: {
  /** Où la flèche ramène. */
  retour: string;
  /** Le bouton de droite : les autres actions. */
  action?: React.ReactNode;
  /** La pastille du dossier, ou l'invitation à ranger. */
  rangement: React.ReactNode;
  titre: React.ReactNode;
  /** « Atelier Lumen, Me Roche · contact@exemple.fr, direction@exemple.fr ». */
  provenance: string | null;
  /** Le bouton « Urgent ». */
  urgent: React.ReactNode;
  etats: readonly EtatDeSujet[];
  /** « depuis le 2 déc. », « du 24 nov. au 12 déc. ». */
  periode: string | null;
}) {
  return (
    <header
      className="px-4"
      style={{ paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)" }}
    >
      <div className="flex justify-between">
        <RetourDeFiche href={retour} />
        {action}
      </div>

      <div className="flex flex-col items-start gap-2 px-1 pt-3">
        {rangement}
        <div className="self-stretch">
          {titre}
          {provenance ? (
            <p className="text-[13px] leading-5 text-secondaire">
              {provenance}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5 self-stretch">
          {urgent}
          {etats.map((etat) => (
            <EtiquetteDEtat key={etat} etat={etat} className="h-7 px-[11px]" />
          ))}
          {periode ? (
            <span className="ml-auto flex-none text-[12px] text-secondaire">
              {periode}
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/** L'intitulé du sujet, tel que l'en-tête le pose. */
export const TITRE_DE_FICHE =
  "text-[26px] leading-8 font-extrabold tracking-[-0.02em] text-encre";
