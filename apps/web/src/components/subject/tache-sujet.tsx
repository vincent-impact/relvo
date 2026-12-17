"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { listSubjectOptionsAction } from "@/server/actions/subjects";
import { folderVisual } from "@/lib/folders";
import type { SujetDeTache } from "@/lib/tache-nouvelle";

// LE SUJET D'UNE TÂCHE, DANS SA FEUILLE (M38.3, M38.4) — deux pièces que la
// feuille d'une tâche et « Nouvelle tâche » partagent : la PASTILLE de tête,
// qui dit où la tâche se range, et le CHOIX du sujet, qu'elle ouvre pour une
// tâche posée à la main.

/** Ce que la pastille montre d'un sujet. */
export type Rangee = Pick<
  SujetDeTache,
  | "id"
  | "title"
  | "folderSlug"
  | "folderColor"
  | "folderIcon"
  | "inFolder"
  | "rangement"
>;

/** Un bouton rond d'une feuille de tâche : le crayon, la croix. */
export const BOUTON_ROND =
  "grid size-11 flex-none place-items-center rounded-full bg-fond-puce text-encre-feuille";
/** La pastille de tête : où la tâche se range. */
export const PASTILLE =
  "mr-auto flex h-11 min-w-0 items-center gap-2 rounded-full bg-fond-puce pr-3.5 pl-1.5 text-left text-encre-feuille";
/** Vide, elle invite : « Ajouter à un sujet », en pointillé. */
export const PASTILLE_VIDE =
  "mr-auto flex h-11 min-w-0 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-contour-doux px-3.5 text-left text-[13px] font-bold text-discret";

/** Ce qu'un lecteur d'écran en dit : « Le Comptoir : Fournisseur de pain ». */
export const nomDeLaRangee = (s: Rangee) =>
  [s.rangement, s.title].filter(Boolean).join(" : ");

/**
 * L'intérieur de la pastille : le disque à la couleur de l'activité — avec
 * l'icône du dossier quand le sujet en a un —, le chemin, le sujet dessous.
 */
export function RangeeDeSujet({ sujet }: { sujet: Rangee }) {
  const visuel = folderVisual({
    slug: sujet.folderSlug,
    color: sujet.folderColor,
    icon: sujet.folderIcon,
  });
  const Icone = visuel.icon;
  return (
    <>
      <span
        aria-hidden
        className="grid size-8 flex-none place-items-center rounded-full text-white"
        style={{ background: visuel.color }}
      >
        {sujet.inFolder ? <Icone className="size-4" /> : null}
      </span>
      <span className="min-w-0">
        {sujet.rangement ? (
          <span className="block truncate text-[11px] leading-[14px] font-bold text-discret">
            {sujet.rangement}
          </span>
        ) : null}
        <span className="block truncate text-[13px] leading-[17px] font-extrabold">
          {sujet.title}
        </span>
      </span>
    </>
  );
}

/**
 * Le choix du sujet d'une tâche posée à la main : sous l'en-tête, là où sa
 * pastille l'a ouvert. Les sujets en cours, les plus récents d'abord.
 */
export function ChoixDuSujet({
  actuel,
  onChoisir,
  lienDuSujet,
  onOuvrirLeSujet,
}: {
  /** Le sujet déjà choisi : on peut l'ouvrir, ou n'en vouloir aucun. */
  actuel: Rangee | null;
  onChoisir: (sujet: SujetDeTache | null) => void;
  /** Où mène « Ouvrir le sujet » ; absent, la ligne n'est pas proposée. */
  lienDuSujet?: string;
  onOuvrirLeSujet?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SujetDeTache[] | null>(null);
  useEffect(() => {
    let vivant = true;
    void listSubjectOptionsAction().then((res) => {
      if (vivant && res.ok) setOptions(res.data);
    });
    return () => {
      vivant = false;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const trouves = (options ?? []).filter(
    (o) =>
      !q ||
      o.title.toLowerCase().includes(q) ||
      o.reference.toLowerCase().includes(q),
  );

  return (
    <div className="overflow-hidden rounded-(--rayon-ligne) bg-fond-puce">
      <div className="flex h-11 items-center gap-2 border-b border-filet px-3.5">
        <Search className="size-4 flex-none text-discret" strokeWidth={2.2} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un sujet…"
          aria-label="Rechercher un sujet"
          className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-discret"
        />
      </div>
      <div className="max-h-[220px] overflow-y-auto">
        {actuel ? (
          <>
            {lienDuSujet ? (
              <Link
                href={lienDuSujet}
                onClick={onOuvrirLeSujet}
                className="flex h-11 w-full items-center gap-1 border-b border-filet px-3.5 text-[14px] font-bold text-relvo-texte"
              >
                Ouvrir le sujet
                <ChevronRight className="size-4" strokeWidth={2.4} />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => onChoisir(null)}
              className="flex h-11 w-full items-center border-b border-filet px-3.5 text-left text-[14px] text-discret"
            >
              Aucun sujet
            </button>
          </>
        ) : null}
        {options === null ? (
          <p className="px-3.5 py-3 text-[13px] text-discret">Chargement…</p>
        ) : trouves.length === 0 ? (
          <p className="px-3.5 py-3 text-[13px] text-discret">
            Aucun sujet trouvé.
          </p>
        ) : (
          trouves.slice(0, 50).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onChoisir(o)}
              className="flex h-11 w-full items-center gap-2.5 border-b border-filet px-3.5 text-left text-[14px] last:border-b-0"
            >
              <span
                aria-hidden
                className="size-2.5 flex-none rounded-full"
                style={{
                  background: folderVisual({
                    slug: o.folderSlug,
                    color: o.folderColor,
                  }).color,
                }}
              />
              <span className="truncate font-bold">{o.title}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
