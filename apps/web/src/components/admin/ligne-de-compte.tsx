import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { CompteEtSaCharge } from "@relvo/db";
import {
  MOTS_DES_ALERTES,
  adresseDuCompte,
  euros,
  largeurDeRang,
} from "@/lib/backoffice";
import { Puce } from "./cadre";
import { depuis, pluriel } from "./format";
import { Barres } from "./graphiques";

// UN COMPTE, DANS LA LISTE DE L'USAGE (M52.3, planche `Usage`) — qui c'est,
// quand il a agi pour la dernière fois, ce qui demande l'attention, ses
// quatorze jours en petit, et SA CHARGE : ses sujets en cours et son inférence
// du mois, chacun sur une barre lue face au compte le plus chargé.

/** Les initiales d'un nom, pour sa pastille. */
function initiales(nom: string): string {
  const mots = nom.split(/[\s@.]+/).filter(Boolean);
  return ((mots[0]?.[0] ?? "") + (mots[1]?.[0] ?? "")).toUpperCase() || "?";
}

function Charge({
  nom,
  dit,
  part,
}: {
  nom: string;
  dit: string;
  /** En pour cent, face au compte le plus chargé. */
  part: number;
}) {
  return (
    <span className="min-w-0 flex-1">
      <span className="flex items-baseline justify-between gap-1.5 text-xs leading-4">
        <span className="text-secondaire">{nom}</span>
        <span className="text-[13px] font-extrabold text-encre tabular-nums">
          {dit}
        </span>
      </span>
      <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-relvo/14">
        <span
          className="block h-1.5 rounded-full bg-relvo"
          style={{ width: `${part}%` }}
        />
      </span>
    </span>
  );
}

export function LigneDeCompte({
  compte: c,
  plusCharge,
  now,
}: {
  compte: CompteEtSaCharge;
  /** Le plus chargé de la liste : ce face à quoi les deux barres se lisent. */
  plusCharge: { sujets: number; coutEur: number };
  now: Date;
}) {
  const messageries = c.compte.messageries.length;
  return (
    <Link
      href={adresseDuCompte(c.compte.id)}
      className="verre block rounded-(--rayon-ligne) px-3.5 pt-[11px] pb-[13px] text-encre transition-transform duration-(--dur-presse) active:translate-y-px"
    >
      <span className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-10 flex-none place-items-center rounded-full bg-relvo-pale text-sm font-extrabold text-relvo-texte"
        >
          {initiales(c.nom)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] leading-5 font-bold">
            {c.nom}
          </span>
          <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
            {c.compte.lastActivityAt
              ? depuis(c.compte.lastActivityAt, now)
              : "jamais venu"}
            {messageries
              ? ` · ${pluriel(messageries, "messagerie", "messageries")}`
              : ""}
          </span>
          {c.alertes.length ? (
            <span className="mt-[5px] flex flex-wrap gap-1.5">
              {c.alertes.map((a) => (
                <Puce
                  key={a}
                  mot={MOTS_DES_ALERTES[a].puce}
                  ton={MOTS_DES_ALERTES[a].ton}
                />
              ))}
            </span>
          ) : null}
        </span>
        <span className="w-14 flex-none">
          <Barres
            valeurs={c.gestes}
            largeur={56}
            hauteur={26}
            ecart={2}
            dernierPlein={false}
            label="Son activité sur quatorze jours"
          />
        </span>
        <ChevronRight
          aria-hidden
          className="size-4 flex-none text-contour-doux"
          strokeWidth={2.4}
        />
      </span>
      <span className="mt-2.5 flex gap-4">
        <Charge
          nom="Sujets en cours"
          dit={String(c.sujetsEnCours)}
          part={largeurDeRang(c.sujetsEnCours, plusCharge.sujets)}
        />
        <Charge
          nom="Inférence ce mois"
          dit={euros(c.coutMoisEur)}
          part={largeurDeRang(c.coutMoisEur, plusCharge.coutEur)}
        />
      </span>
    </Link>
  );
}
