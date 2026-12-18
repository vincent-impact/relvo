"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

// LA ZONE DE RÉPONSE d'une conversation (M42.4, planches `P-Fil`,
// `P-Brouillon`, `P-WhatsApp`) — collée en bas du fil, en verre : le champ, et
// le bouton rond qui envoie. Le bouton dit la vérité : gris tant qu'il n'y a
// rien à envoyer, violet plein dès qu'il y a quoi.
//
// ── LA RÉPONSE PRÉPARÉE ARRIVE ICI, JAMAIS DANS LE FIL ───────────────────────
// Ce que Relvo rédige pour une tâche se pose dans le champ, qui se cerne de
// violet et le dit : « Réponse préparée » — c'est le seul mot qu'on en dise.
// Elle ne part jamais seule (invariant n° 9) : le dirigeant la relit, la
// retouche s'il veut, et c'est lui qui envoie. Il peut en demander une autre,
// ou l'effacer. Sous l'étiquette, ce sur quoi Relvo s'est appuyé (05 §10.4).
//
// Ce qui précède le champ (`children`) appartient à l'e-mail : de quelle boîte
// on écrit, à qui (M42.5). Le trombone des planches revient avec l'envoi de
// pièces jointes (M20.2) : un bouton sans effet se retire.

/** La réponse que Relvo prépare pour une tâche : en rédaction, puis posée dans le champ. */
export type ReponsePreparee = {
  /** Relvo rédige : le champ attend. */
  loading: boolean;
  /** Le texte à poser dans le champ quand il arrive (une fois par valeur). */
  text: string | null;
  /** « Basé sur : … » — ce que Relvo cite (05 §10.4). */
  sources?: string[];
  onRegenerate?: () => void;
  onClear?: () => void;
};

const PETIT_BOUTON =
  "relative grid size-7 flex-none place-items-center rounded-full text-relvo-texte before:absolute before:-inset-2 before:content-[''] active:bg-relvo-pale";

export function ZoneDeReponse({
  placeholder,
  onSend,
  preparee = null,
  children,
}: {
  placeholder: string;
  /** Retourner `false` (ou une promesse de `false`) garde le texte saisi. */
  onSend: (text: string) => void | boolean | Promise<void | boolean>;
  preparee?: ReponsePreparee | null;
  children?: React.ReactNode;
}) {
  const [text, setText] = useState("");
  const champ = useRef<HTMLTextAreaElement>(null);
  // La réponse préparée se pose à son arrivée, une seule fois par texte
  // (`vue`) : on reste libre de la retoucher. `posee` dit qu'elle est DANS le
  // champ — levé à l'envoi et à l'effacement.
  const [vue, setVue] = useState<string | null>(null);
  const [posee, setPosee] = useState(false);
  const arrivee = preparee?.text ?? null;
  if (arrivee !== null && arrivee !== vue) {
    setVue(arrivee);
    setPosee(true);
    setText(arrivee);
  }
  const redige = Boolean(preparee?.loading);
  const cernee = redige || posee;
  const sources = posee && !redige ? (preparee?.sources ?? []) : [];

  // Le champ grandit avec le texte, jusqu'à un plafond — puis il défile.
  const plafond = cernee ? 220 : 160;
  useEffect(() => {
    const el = champ.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, plafond)}px`;
  }, [text, plafond, redige]);

  const [envoi, setEnvoi] = useState(false);
  const aEnvoyer = text.trim().length > 0 && !redige;
  async function envoyer() {
    if (!aEnvoyer || envoi) return;
    setEnvoi(true);
    try {
      // On ne vide le champ que si l'envoi n'a pas explicitement échoué.
      if ((await onSend(text)) !== false) {
        setText("");
        setPosee(false);
      }
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div
      className="flex flex-col gap-0.5 border-t border-white/90 bg-white/82 pt-2 pr-3 pl-4 backdrop-blur-[16px]"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 18px)" }}
    >
      {children}
      <div className="flex items-end gap-2">
        <div
          className={cn(
            "min-w-0 flex-1 bg-white",
            cernee
              ? "rounded-(--rayon-ligne) px-3.5 py-2.5 shadow-[inset_0_0_0_2px_var(--relvo)]"
              : "rounded-[22px] px-3.5",
          )}
        >
          {cernee ? (
            <div className="mb-0.5 flex items-center gap-2" aria-live="polite">
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] leading-[18px] font-extrabold text-relvo-texte">
                  {redige ? "Relvo rédige votre réponse…" : "Réponse préparée"}
                </span>
                {sources.length ? (
                  <span
                    className="block truncate text-[12px] leading-4 text-discret"
                    title={`Basé sur : ${sources.join(", ")}`}
                  >
                    Basé sur : {sources.join(", ")}
                  </span>
                ) : null}
              </span>
              {!redige && preparee?.onRegenerate ? (
                <button
                  type="button"
                  onClick={preparee.onRegenerate}
                  aria-label="Préparer une autre réponse"
                  className={PETIT_BOUTON}
                >
                  <RefreshCw className="size-[15px]" strokeWidth={2.2} />
                </button>
              ) : null}
              {!redige && preparee?.onClear ? (
                <button
                  type="button"
                  onClick={() => {
                    setText("");
                    setPosee(false);
                    preparee.onClear?.();
                  }}
                  aria-label="Effacer la réponse préparée"
                  className={PETIT_BOUTON}
                >
                  <X className="size-4" strokeWidth={2.4} />
                </button>
              ) : null}
            </div>
          ) : null}
          {redige ? (
            // Relvo rédige : des lignes qui respirent, pas un vide figé.
            <div
              role="status"
              aria-label="Relvo rédige votre réponse"
              className="space-y-2.5 py-2"
            >
              {["88%", "72%", "52%"].map((largeur) => (
                <span
                  key={largeur}
                  className="block h-[11px] animate-pulse rounded-full bg-relvo-pale"
                  style={{ width: largeur }}
                />
              ))}
            </div>
          ) : (
            <textarea
              ref={champ}
              value={text}
              rows={1}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Entrée fait une ligne ; ⌘/Ctrl+Entrée envoie.
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void envoyer();
                }
              }}
              placeholder={placeholder}
              aria-label={placeholder}
              // 16 px : en dessous, Safari zoome sur le champ au toucher.
              className={cn(
                "block w-full min-w-0 resize-none border-none bg-transparent text-[16px] leading-[22px] break-words whitespace-pre-wrap text-encre-feuille outline-none placeholder:text-indication",
                cernee ? "py-0" : "py-[11px]",
              )}
              style={{ maxHeight: plafond }}
            />
          )}
        </div>
        <button
          type="button"
          onClick={() => void envoyer()}
          disabled={!aEnvoyer || envoi}
          aria-label="Envoyer"
          className={cn(
            "grid size-11 flex-none place-items-center rounded-full transition-colors duration-(--dur-presse)",
            aEnvoyer
              ? "pressable bg-relvo text-white disabled:opacity-60"
              : "bg-encre/12 text-indication",
          )}
        >
          <ArrowRight className="size-5" strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
