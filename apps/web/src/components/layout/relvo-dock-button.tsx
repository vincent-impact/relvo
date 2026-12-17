"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { RELVO_LOGO_PATHS } from "@/components/layout/relvo-logo";
import {
  pointDeChute,
  VoileEcoute,
  type PointDeChute,
} from "@/components/shared/voile-ecoute";
import { useDictee } from "@/hooks/use-dictee";
import { SEUIL_MAINTIEN_MS, urlEchangeDicte } from "@/lib/echanges-regles";
import { cn } from "@/lib/utils";

// Le bouton Relvo — centre du dock, SEUL aplat violet du dock. Un disque
// plat, sans dégradé ni ombre : c'est sa couleur qui le désigne. Sa matière vit
// ICI et nulle part ailleurs.
//
// Il dit deux choses, qui se cumulent :
//   - une PASTILLE ROUGE compte les ÉCHANGES de Relvo qui attendent une
//     réponse (`RelvoQuestion`, invariant 36) — des échanges, pas des questions ;
//   - des ONDES partent de lui tant que Relvo lit le courrier (`.ondes-dock`) :
//     le travail se voit d'où qu'on soit. Aucune pastille alors, s'il n'attend
//     rien.
//
// Page-aware (invariant 26) : le bouton ouvre l'échange plein écran en
// transmettant la page d'origine (`?from=`) pour le chip de contexte, les
// prompts et le retour.
//
// Deux gestes (M22.8, recette R10). Le TAP ouvre l'échange comme toujours. Le
// MAINTIEN parle : passé le seuil, le micro s'ouvre — le même crochet que le
// disque du composer, la même route —, le téléphone vibre, et LA PAGE ENTIÈRE
// se met à l'écoute (`VoileEcoute` : le voile qui souffle depuis le disque,
// « Relvo écoute… » et la durée au milieu de l'écran) ; RELÂCHER envoie, et
// l'échange s'ouvre sur un NOUVEL échange avec la dictée déjà posée en premier
// tour. Un maintien trop court, un micro refusé : la phrase du crochet, en
// toast, et rien d'autre ne bouge. Sans micro sur l'appareil, le disque n'est
// qu'un bouton. La pastille ne change pas.

export function RelvoDockButton({
  pending = 0,
  reading = false,
  className,
}: {
  /** Échanges de Relvo qui attendent une réponse — 0 = pas de pastille. */
  pending?: number;
  /** Relvo lit le courrier en ce moment : des ondes partent du disque. */
  reading?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const href = `/relvo?from=${encodeURIComponent(pathname)}`;

  const d = useDictee({
    onTexte: (texte) => {
      const url = urlEchangeDicte(texte, pathname);
      if (url) router.push(url);
    },
  });
  const enregistre = d.etat === "enregistre";
  const ecoute = d.etat === "transcrit";

  // Le point de chute des ondes : le centre du disque, mesuré à l'ouverture
  // du micro — le dock bouge avec la zone sûre et la largeur de l'écran.
  const disque = useRef<HTMLButtonElement>(null);
  const [origine, setOrigine] = useState<PointDeChute | null>(null);
  useEffect(() => {
    if (enregistre) setOrigine(pointDeChute(disque.current));
  }, [enregistre]);

  // Ce que la dictée a à dire hors enregistrement — « Maintenez pour parler »,
  // le micro refusé, le réseau — passe en toast : le dock n'a pas de bandeau.
  const { phrase, etat, effacerPhrase } = d;
  useEffect(() => {
    if (etat !== "repos" || !phrase) return;
    toast(phrase);
    effacerPhrase();
  }, [etat, phrase, effacerPhrase]);

  // Le seuil entre le tap et le maintien : un minuteur posé à l'appui.
  const minuteur = useRef<number | null>(null);
  const maintenu = useRef(false);
  useEffect(
    () => () => {
      if (minuteur.current) window.clearTimeout(minuteur.current);
    },
    [],
  );

  function appui(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    maintenu.current = false;
    if (!d.disponible || !d.pret || ecoute) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    minuteur.current = window.setTimeout(() => {
      minuteur.current = null;
      maintenu.current = true;
      void d.appuyer();
    }, SEUIL_MAINTIEN_MS);
  }
  function fin(annule: boolean) {
    if (minuteur.current) {
      window.clearTimeout(minuteur.current);
      minuteur.current = null;
    }
    if (maintenu.current) {
      d.relacher();
      return;
    }
    if (!annule && !ecoute) router.push(href);
  }

  const label = [
    pending > 0 ? `Parler à Relvo, ${attente(pending)}` : "Parler à Relvo",
    d.disponible ? "maintenir pour dicter" : null,
    reading ? "Relvo lit votre courrier" : null,
  ]
    .filter(Boolean)
    .join(" — ");

  return (
    <span className={cn("relative size-(--disque-relvo) flex-none", className)}>
      {/* Les ondes : deux anneaux qui respirent autour du disque. */}
      {reading ? (
        <span aria-hidden className="ondes-dock pointer-events-none">
          <span className="absolute -inset-[7px] rounded-full border-2 border-relvo/40" />
          <span className="absolute -inset-[14px] rounded-full border-2 border-relvo/16" />
        </span>
      ) : null}
      <button
        ref={disque}
        type="button"
        onPointerDown={appui}
        onPointerUp={() => fin(false)}
        onPointerCancel={() => fin(true)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            router.push(href);
          }
        }}
        aria-label={enregistre ? "Relâchez pour envoyer" : label}
        aria-busy={ecoute || undefined}
        className={cn(
          "relative grid size-full place-items-center rounded-full bg-relvo text-white transition-transform duration-(--dur-presse) select-none [-webkit-touch-callout:none] active:translate-y-px active:scale-[0.97]",
          "touch-none",
          enregistre && "scale-110 active:scale-110",
        )}
      >
        <svg
          viewBox="116 104 296 296"
          width="28"
          height="28"
          aria-hidden="true"
        >
          <g
            fill="currentColor"
            className={cn((enregistre || ecoute) && "respire")}
          >
            {RELVO_LOGO_PATHS.stars.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        </svg>
      </button>
      {pending > 0 ? (
        <span
          role="img"
          aria-label={attente(pending)}
          className="chiffre absolute -top-[5px] -right-[7px] flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-white bg-urgent px-1.5 text-[12px] text-white"
        >
          {pending}
        </span>
      ) : null}
      {/* L'écoute se dit sur toute la page, pas au-dessus du disque. */}
      <VoileEcoute
        etat={d.etat}
        dureeS={d.dureeS}
        dureeMaxS={d.dureeMaxS}
        origine={origine}
      />
    </span>
  );
}

/** « 1 échange attend votre réponse », « 2 échanges attendent votre réponse ». */
export function attente(n: number): string {
  return n > 1
    ? `${n} échanges attendent votre réponse`
    : `${n} échange attend votre réponse`;
}
