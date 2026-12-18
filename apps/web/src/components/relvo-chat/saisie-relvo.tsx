"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Microphone, PaperPlaneRight } from "@/components/shared/picto";
import {
  pointDeChute,
  PointsQuiRespirent,
  VoileEcoute,
  type PointDeChute,
} from "@/components/shared/voile-ecoute";
import { useDictee } from "@/hooks/use-dictee";
import { formatDuree, PHRASES_DICTEE } from "@/lib/dictee-regles";
import { cn } from "@/lib/utils";

// LA SAISIE DU PORTAIL (M43.1, planches `R-Nouveau`, `R-Fil`) — collée en bas
// de l'échange : le champ « Écrire à Relvo », blanc, et le disque violet. Le
// disque est le MICRO tant que le champ est vide — on le MAINTIENT pour
// parler, on RELÂCHE et la dictée part, sans relecture (M22.3) —, l'avion dès
// qu'on écrit. Sans micro sur l'appareil, il reste l'avion : un bouton sans
// effet se retire, et la ligne qui explique le geste avec lui.
//
// Un tour à la fois : `onSend` rend `false` tant que Relvo écrit, et le texte
// reste alors dans le champ — une dictée refusée s'y pose plutôt que de se
// perdre.

export function SaisieRelvo({
  defaultValue = "",
  onSend,
  champ: champExterne,
}: {
  /** Une suggestion touchée : posée dans le champ, jamais envoyée seule. */
  defaultValue?: string;
  /** Rendre `false` garde le texte dans le champ. */
  onSend: (texte: string) => boolean;
  /** Le champ, pour qu'un geste de l'écran y amène le curseur (« Je vous l'écris »). */
  champ?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const [texte, setTexte] = useState(defaultValue);
  const champInterne = useRef<HTMLTextAreaElement>(null);
  const champ = champExterne ?? champInterne;
  const aEnvoyer = texte.trim().length > 0;

  const onSendRef = useRef(onSend);
  useEffect(() => {
    onSendRef.current = onSend;
  }, [onSend]);
  const d = useDictee({
    onTexte: (dicte) => {
      if (onSendRef.current(dicte)) return;
      setTexte(dicte);
      requestAnimationFrame(() => {
        const el = champ.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      });
    },
  });
  const enregistre = d.etat === "enregistre";
  const ecoute = d.etat === "transcrit";
  // Le point de chute des ondes du voile : le micro, mesuré à l'appui.
  const disque = useRef<HTMLButtonElement>(null);
  const [origine, setOrigine] = useState<PointDeChute | null>(null);
  useEffect(() => {
    if (enregistre) setOrigine(pointDeChute(disque.current));
  }, [enregistre]);
  // La phrase d'un échec de dictée se masque d'une croix, ou dès qu'on écrit.
  const [masquee, setMasquee] = useState<string | null>(null);
  const phrase = d.phrase && d.phrase !== masquee ? d.phrase : null;

  // Le champ grandit avec le texte, jusqu'à un plafond — puis il défile.
  useEffect(() => {
    const el = champ.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [champ, texte, enregistre]);

  function envoyer() {
    if (!aEnvoyer || enregistre || ecoute) return;
    d.effacerPhrase();
    if (onSend(texte)) setTexte("");
  }

  const micro = d.disponible && (enregistre || ecoute || !aEnvoyer);
  const DISQUE =
    "grid size-[52px] flex-none place-items-center rounded-full bg-relvo text-white transition-transform duration-(--dur-presse) active:scale-[0.97] disabled:opacity-60";

  return (
    <div
      className="flex flex-none flex-col gap-1 border-t border-white/90 bg-white/82 pt-2.5 pr-3.5 pl-4 backdrop-blur-[16px]"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 8px)" }}
    >
      {d.disponible ? (
        <VoileEcoute
          etat={d.etat}
          dureeS={d.dureeS}
          dureeMaxS={d.dureeMaxS}
          origine={origine}
        />
      ) : null}
      {phrase ? (
        <div
          className="mb-1 flex items-center gap-2 rounded-(--rayon-champ) bg-relvo-voile py-1.5 pr-1.5 pl-3.5 text-[13px] leading-[18px] font-semibold text-relvo-texte"
          aria-live="polite"
        >
          <span className="flex min-w-0 flex-1 items-center">
            {phrase}
            {ecoute ? <PointsQuiRespirent className="ml-1.5" /> : null}
          </span>
          {!ecoute ? (
            <button
              type="button"
              onClick={() => setMasquee(d.phrase)}
              aria-label="Masquer"
              className="relative grid size-7 flex-none place-items-center rounded-full before:absolute before:-inset-2 before:content-['']"
            >
              <X className="size-4" strokeWidth={2.4} />
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="flex items-end gap-2.5">
        <div className="flex min-h-12 min-w-0 flex-1 items-center rounded-3xl bg-white px-4 py-2.5">
          {enregistre ? (
            // On enregistre : le compteur, et le geste pour envoyer.
            <p
              role="status"
              aria-label="Enregistrement en cours"
              className="min-w-0 flex-1 text-[16px] leading-[22px] text-encre"
            >
              <span
                className={cn(
                  "chiffre",
                  d.dureeS >= d.dureeMaxS - 10 && "text-urgent-texte",
                )}
              >
                {formatDuree(d.dureeS)}
              </span>
              <span className="text-secondaire">
                {" "}
                · {PHRASES_DICTEE.enregistre}
              </span>
            </p>
          ) : (
            <textarea
              ref={champ}
              rows={1}
              value={texte}
              onChange={(e) => {
                setTexte(e.target.value);
                if (d.phrase) setMasquee(d.phrase);
              }}
              onKeyDown={(e) => {
                // Sur un clavier d'ordinateur, Entrée envoie ; Maj + Entrée va à la ligne.
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  window.matchMedia("(pointer: fine)").matches
                ) {
                  e.preventDefault();
                  envoyer();
                }
              }}
              placeholder="Écrire à Relvo"
              aria-label="Écrire à Relvo"
              disabled={ecoute}
              className="block max-h-40 min-w-0 flex-1 resize-none bg-transparent text-[16px] leading-[22px] break-words text-encre outline-none placeholder:text-indication"
            />
          )}
        </div>
        {micro ? (
          // On le MAINTIENT : la capture du pointeur garde le relâcher sur le
          // bouton même si le doigt glisse ; `touch-action: none` et le menu
          // contextuel coupé empêchent le défilement et l'appui long d'iOS de
          // voler le geste.
          <button
            ref={disque}
            type="button"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              void d.appuyer();
            }}
            onPointerUp={() => d.relacher()}
            onPointerCancel={() => d.relacher()}
            onContextMenu={(e) => e.preventDefault()}
            disabled={ecoute || !d.pret}
            aria-label={
              enregistre ? "Relâchez pour envoyer" : "Maintenir pour dicter"
            }
            className={cn(
              DISQUE,
              "touch-none select-none [-webkit-touch-callout:none]",
              enregistre && "scale-110",
            )}
          >
            <Microphone className="size-6" />
          </button>
        ) : (
          <button
            type="button"
            onClick={envoyer}
            disabled={!aEnvoyer}
            aria-label="Envoyer"
            className={DISQUE}
          >
            <PaperPlaneRight className="size-[22px]" />
          </button>
        )}
      </div>
      {d.disponible ? (
        <p className="text-right text-[11.5px] leading-4 text-secondaire">
          Maintenez le micro pour dicter
        </p>
      ) : null}
    </div>
  );
}
