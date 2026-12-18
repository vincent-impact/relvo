"use client";

import { Folder, Tray } from "@/components/shared/picto";
import { couleurActivite } from "@/lib/activites";
import { initialsFor } from "@/lib/display";
import { folderVisual } from "@/lib/folders";
import type { Suggestion } from "@/lib/sujets";

// CE QUE LA RECHERCHE PROPOSE (M39.5, M41.3 ; planches `W-Recherche`,
// `C-Recherche`) — une carte en verre sous le champ, pendant qu'on tape : des
// dossiers, des contacts, des sujets. Chaque ligne dit ce qu'elle est, à
// droite ; un dossier vient avec son activité, à sa couleur. La même carte
// sur la page Sujets et sur la page Conversations ; les règles sont dans
// `lib/sujets.ts` (`suggestions`).

const TUILE =
  "grid size-[30px] flex-none place-items-center text-[11px] font-extrabold";

function Tuile({ suggestion }: { suggestion: Suggestion }) {
  if (suggestion.genre === "dossier") {
    const Icone = suggestion.icon
      ? folderVisual({ icon: suggestion.icon }).icon
      : Folder;
    return (
      <span
        aria-hidden
        className={`${TUILE} rounded-[9px] text-white`}
        style={{
          background:
            couleurActivite(suggestion.activite.color) ?? "var(--contour)",
        }}
      >
        <Icone className="size-4" />
      </span>
    );
  }
  if (suggestion.genre === "contact") {
    return (
      <span
        aria-hidden
        className={`${TUILE} rounded-full bg-relvo-pale text-relvo-texte`}
      >
        {initialsFor(suggestion.nom) ?? "?"}
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`${TUILE} rounded-[9px] bg-relvo-pale text-relvo-texte`}
    >
      <Tray className="size-4" />
    </span>
  );
}

const genreDe = (s: Suggestion) =>
  s.genre === "dossier"
    ? `Dossier · ${s.activite.name}`
    : s.genre === "contact"
      ? "Contact"
      : "Sujet";

export function SuggestionsDeRecherche({
  suggestions,
  onChoisir,
}: {
  suggestions: readonly Suggestion[];
  onChoisir: (suggestion: Suggestion) => void;
}) {
  if (suggestions.length === 0) return null;
  return (
    <div
      role="listbox"
      aria-label="Suggestions"
      className="verre mb-3.5 overflow-hidden rounded-(--rayon-ligne)"
    >
      {suggestions.map((s) => (
        <button
          key={`${s.genre}:${s.id}`}
          type="button"
          role="option"
          aria-selected={false}
          onClick={() => onChoisir(s)}
          className="flex h-[50px] w-full items-center gap-3 border-t border-(--filet) pr-3.5 pl-3 text-left first:border-t-0 active:bg-white/60"
        >
          <Tuile suggestion={s} />
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-encre">
            {s.nom}
          </span>
          <span className="max-w-[48%] flex-none truncate text-[12px] text-secondaire">
            {genreDe(s)}
          </span>
        </button>
      ))}
    </div>
  );
}
