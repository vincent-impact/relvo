"use client";

import { ChevronDown } from "lucide-react";
import { ChoixDeFiltre, TitreDeFiltre } from "@/components/shared/recherche";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  AQuiRepondre,
  BoiteQuiEcrit,
  DestinataireDeReponse,
  ObjetDeReponse,
} from "@/lib/conversation-page";
import { cn } from "@/lib/utils";

// « DE … · À … » — ce que la zone de réponse d'un E-MAIL dit toujours (M42.5,
// planches `P-Fil`, `P-Plusieurs`) : de quelle boîte on écrit, à qui ça part.
// La ligne se touche : elle ouvre la feuille où l'on change la boîte, les
// destinataires et l'objet. Dans un fil à plusieurs, le choix le plus fréquent
// — à tous, ou à celui qui vient d'écrire — reste sous le pouce, en segment.

/** La ligne au-dessus du champ. Elle ne dit l'objet que s'il n'est pas celui qu'on attend. */
export function LigneDeA({
  ligne,
  onChanger,
}: {
  ligne: { de: string; a: string; objet: string | null; aLire: string };
  onChanger: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ligne.aLire}
      onClick={onChanger}
      className="flex h-8 max-w-full items-center gap-1.5 self-start text-[12.5px] text-secondaire"
    >
      <span className="max-w-[58%] min-w-0 flex-none truncate">
        De <b className="font-extrabold text-encre">{ligne.de}</b>
      </span>
      <span aria-hidden>·</span>
      <span className="min-w-0 truncate">
        À <b className="font-extrabold text-encre">{ligne.a}</b>
      </span>
      {ligne.objet ? (
        <>
          <span aria-hidden>·</span>
          <b className="max-w-[40%] flex-none truncate font-extrabold text-relvo-texte">
            {ligne.objet}
          </b>
        </>
      ) : null}
      <ChevronDown
        aria-hidden
        className="size-3.5 flex-none"
        strokeWidth={2.4}
      />
    </button>
  );
}

/** Dans un fil à plusieurs : « Répondre à tous », ou à un seul. */
export function SegmentDeDestinataires({
  choix,
  valeur,
  onChange,
}: {
  choix: { cle: AQuiRepondre; mot: string }[];
  valeur: AQuiRepondre;
  onChange: (valeur: AQuiRepondre) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Destinataires de la réponse"
      className="mt-0.5 mb-1.5 grid h-10 grid-cols-2 gap-0.5 rounded-xl bg-encre/8 p-[3px]"
    >
      {choix.map((c) => (
        <button
          key={c.cle}
          type="button"
          role="radio"
          aria-checked={valeur === c.cle}
          onClick={() => onChange(c.cle)}
          className={cn(
            "min-w-0 truncate rounded-[9px] px-2 text-[13px]",
            valeur === c.cle
              ? "bg-white font-extrabold text-encre shadow-[0_1px_4px_rgba(27,26,36,0.16)]"
              : "font-semibold text-secondaire",
          )}
        >
          {c.mot}
        </button>
      ))}
    </div>
  );
}

/** Un destinataire : son nom, et l'adresse dessous — c'est elle qui dit où ça part. */
function Destinataire({ d }: { d: DestinataireDeReponse }) {
  return (
    <li className="min-w-0">
      <span className="block truncate text-[15px] leading-5 font-bold text-encre-feuille">
        {d.nom}
      </span>
      {d.adresse && d.adresse !== d.nom ? (
        <span className="block truncate text-[13px] leading-[18px] text-discret">
          {d.adresse}
        </span>
      ) : null}
    </li>
  );
}

/**
 * La feuille qu'ouvre « De … · À … » : la boîte qui écrit, à qui, et — avec une
 * personne, où plusieurs objets s'enchaînent — dans quel objet. Chaque choix
 * vaut aussitôt ; « Terminé » referme.
 */
export function FeuilleDeReponse({
  open,
  onOpenChange,
  boites,
  boite,
  onBoite,
  destinataires,
  choix,
  aQui,
  onAQui,
  objets,
  objet,
  onObjet,
  nouvelObjet,
  onNouvelObjet,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Les boîtes qui peuvent écrire — avec une seule, on ne choisit pas. */
  boites: BoiteQuiEcrit[];
  boite: string;
  onBoite: (id: string) => void;
  destinataires: DestinataireDeReponse[];
  /** Fil à plusieurs : à tous, ou à un seul ; vide sinon. */
  choix: { cle: AQuiRepondre; mot: string }[];
  aQui: AQuiRepondre;
  onAQui: (valeur: AQuiRepondre) => void;
  /** Les objets en cours avec cette personne ; `null` : l'objet est celui du fil. */
  objets: ObjetDeReponse[] | null;
  objet: string;
  onObjet: (cle: string) => void;
  nouvelObjet: string;
  onNouvelObjet: (texte: string) => void;
}) {
  const laBoite = boites.find((b) => b.id === boite) ?? boites[0];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto">
        <div className="flex min-h-11 items-center pr-14">
          <SheetTitle>Votre réponse</SheetTitle>
          <SheetDescription className="sr-only">
            Choisir la boîte qui écrit, à qui la réponse part, et son objet
          </SheetDescription>
        </div>

        <TitreDeFiltre>De</TitreDeFiltre>
        {boites.length > 1 ? (
          <div
            role="radiogroup"
            aria-label="La boîte qui écrit"
            className="flex flex-wrap gap-2"
          >
            {boites.map((b) => (
              <ChoixDeFiltre
                key={b.id}
                pris={b.id === boite}
                onClick={() => onBoite(b.id)}
              >
                {b.adresse}
              </ChoixDeFiltre>
            ))}
          </div>
        ) : (
          <p className="truncate text-[15px] leading-5 font-bold text-encre-feuille">
            {laBoite?.adresse}
          </p>
        )}

        <TitreDeFiltre>À</TitreDeFiltre>
        {choix.length > 1 ? (
          <div
            role="radiogroup"
            aria-label="Destinataires de la réponse"
            className="flex flex-wrap gap-2"
          >
            {choix.map((c) => (
              <ChoixDeFiltre
                key={c.cle}
                pris={aQui === c.cle}
                onClick={() => onAQui(c.cle)}
              >
                {c.mot}
              </ChoixDeFiltre>
            ))}
          </div>
        ) : null}
        <ul className="flex flex-col gap-2">
          {destinataires.map((d) => (
            <Destinataire key={d.adresse ?? d.nom} d={d} />
          ))}
        </ul>

        {objets ? (
          <>
            <TitreDeFiltre>Objet</TitreDeFiltre>
            <div
              role="radiogroup"
              aria-label="L'objet de la réponse"
              className="flex flex-wrap gap-2"
            >
              {objets.map((o) => (
                <ChoixDeFiltre
                  key={o.cle}
                  pris={objet === o.cle}
                  onClick={() => onObjet(o.cle)}
                >
                  <span className="max-w-[70vw] truncate">Re: {o.libelle}</span>
                </ChoixDeFiltre>
              ))}
              <ChoixDeFiltre
                pris={objet === "nouveau"}
                onClick={() => onObjet("nouveau")}
              >
                Nouvel objet
              </ChoixDeFiltre>
            </div>
            {objet === "nouveau" ? (
              // Pas de mise au point d'office : dans une feuille du bas, le
              // clavier la recouvrirait. 16 px : en dessous, Safari zoome.
              <input
                value={nouvelObjet}
                onChange={(e) => onNouvelObjet(e.target.value)}
                placeholder="Objet du nouvel e-mail"
                aria-label="Objet du nouvel e-mail"
                maxLength={200}
                className="h-11 w-full rounded-(--rayon-champ) bg-fond-puce px-3.5 text-[16px] text-encre-feuille outline-none placeholder:text-indication focus:shadow-[inset_0_0_0_2px_var(--relvo)]"
              />
            ) : null}
          </>
        ) : null}

        <Button className="mt-1" onClick={() => onOpenChange(false)}>
          Terminé
        </Button>
      </SheetContent>
    </Sheet>
  );
}
