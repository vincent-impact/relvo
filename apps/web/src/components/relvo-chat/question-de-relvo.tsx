"use client";

import { useState } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import { BLOC_VIOLET } from "@/components/relvo-chat/tour";
import { cn } from "@/lib/utils";

// UNE QUESTION DE RELVO, EN FORMULAIRE (M43.2, planche `R-Echange`, 05
// §11.11) — dans son bloc violet cerné : la question, courte et en gras, puis
// des réponses COMPLÈTES, jamais un choix dans le texte. Deux formes :
//   · on en choisit UNE (`QuestionAChoix`) : chaque réponse est une ligne
//     blanche, qui répond d'un appui ;
//   · on en garde PLUSIEURS (`QuestionACocher`) : des cases, puis un bouton
//     plein qui dit ce qu'il va faire de ce qui est coché.
// Sous les réponses, ce qui n'engage rien — « Je vous l'écris », « Plus tard »
// — est un lien violet. La logique d'une réponse reste chez l'appelant.
//
// Registre interrogé : `checkbox` existe, mais la case d'une réponse de Relvo
// est la LIGNE entière (`role="checkbox"`), pas un carré à viser.

export type ReponseProposee<K extends string = string> = {
  key: K;
  label: string;
  /** Ce que la réponse engage, en une ligne. */
  hint?: string;
  /** Une réponse qui n'engage rien : un lien sous les autres. */
  secondary?: boolean;
};

const QUESTION = "text-[15px] leading-[21px] font-extrabold text-encre";
const LIEN =
  "min-h-9 px-1 text-[14px] leading-5 font-extrabold text-relvo-texte disabled:opacity-50";
const BOUTON_PLEIN =
  "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-relvo px-4 text-[15px] font-extrabold text-white transition-transform duration-(--dur-presse) active:translate-y-px disabled:opacity-50";

function Cadre({
  question,
  about,
  error,
  children,
}: {
  question: React.ReactNode;
  about?: string | null;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(BLOC_VIOLET, "px-3.5 pt-3.5 pb-2.5")}>
      {about ? (
        <p className="mb-0.5 text-[12px] leading-4 font-bold text-relvo-texte">
          À propos de {about}
        </p>
      ) : null}
      <p className={QUESTION}>{question}</p>
      {children}
      {error ? (
        <p
          role="alert"
          className="mt-2 text-[13px] leading-[18px] text-urgent-texte"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Liens<K extends string>({
  options,
  onChoose,
  disabled,
}: {
  options: ReponseProposee<K>[];
  onChoose: (key: K) => void;
  disabled: boolean;
}) {
  if (options.length === 0) return <div className="h-1" />;
  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-4">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChoose(o.key)}
          disabled={disabled}
          className={LIEN}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function QuestionAChoix<K extends string>({
  question,
  about,
  options,
  onChoose,
  busyKey = null,
  error = null,
}: {
  question: React.ReactNode;
  /** La fiche dont la question parle, pour la nommer. */
  about?: string | null;
  options: ReponseProposee<K>[];
  onChoose: (key: K) => void;
  /** La réponse en cours de traitement : les autres attendent. */
  busyKey?: K | null;
  /** Ce qui n'a pas marché, en langage client. */
  error?: string | null;
}) {
  const reponses = options.filter((o) => !o.secondary);
  const liens = options.filter((o) => o.secondary);
  const verrou = busyKey != null;
  return (
    <Cadre question={question} about={about} error={error}>
      {reponses.length > 0 ? (
        <div className="mt-3 flex flex-col gap-1.5">
          {reponses.map((o) => {
            const occupe = busyKey === o.key;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => onChoose(o.key)}
                disabled={verrou}
                className={cn(
                  "flex min-h-12 w-full items-center gap-2.5 rounded-(--rayon-champ) bg-white py-2 pr-2.5 pl-3.5 text-left transition-transform duration-(--dur-presse) active:translate-y-px disabled:opacity-60",
                  occupe && "opacity-100!",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-5 font-bold text-encre">
                    {o.label}
                  </span>
                  {o.hint ? (
                    <span className="block text-[12px] leading-4 text-secondaire">
                      {o.hint}
                    </span>
                  ) : null}
                </span>
                {occupe ? (
                  <Loader2
                    className="size-5 flex-none animate-spin text-relvo"
                    aria-label="Un instant…"
                  />
                ) : (
                  <ChevronRight
                    className="size-5 flex-none text-relvo-texte"
                    strokeWidth={2.4}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>
      ) : null}
      <Liens options={liens} onChoose={onChoose} disabled={verrou} />
    </Cadre>
  );
}

export function QuestionACocher<K extends string>({
  question,
  about,
  options,
  onChoose,
  confirmer,
  busy = false,
  error = null,
}: {
  question: React.ReactNode;
  about?: string | null;
  options: ReponseProposee<K>[];
  /** Les clés cochées (le bouton), ou une réponse secondaire seule. */
  onChoose: (keys: K[]) => void;
  /** Ce que dit le bouton, d'après le nombre de cases cochées. */
  confirmer: (coches: number) => string;
  busy?: boolean;
  error?: string | null;
}) {
  const [cochees, setCochees] = useState<ReadonlySet<K>>(() => new Set());
  const cases = options.filter((o) => !o.secondary);
  const liens = options.filter((o) => o.secondary);
  const basculer = (k: K) =>
    setCochees((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  return (
    <Cadre question={question} about={about} error={error}>
      <div className="mt-2 flex flex-col">
        {cases.map((o) => {
          const coche = cochees.has(o.key);
          return (
            <button
              key={o.key}
              type="button"
              role="checkbox"
              aria-checked={coche}
              onClick={() => basculer(o.key)}
              disabled={busy}
              className="flex min-h-12 w-full items-center gap-3 text-left disabled:opacity-60"
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-6 flex-none place-items-center rounded-[7px] border-2 transition-[background-color,border-color] duration-(--dur-presse)",
                  coche
                    ? "border-relvo bg-relvo text-white"
                    : "border-contour bg-white text-transparent",
                )}
              >
                <Check className="size-3.5" strokeWidth={3.2} />
              </span>
              <span className="min-w-0 flex-1 py-1.5">
                <span className="block text-[15px] leading-5 font-bold text-encre">
                  {o.label}
                </span>
                {o.hint ? (
                  <span className="block text-[12px] leading-4 text-secondaire">
                    {o.hint}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => onChoose([...cochees])}
        disabled={busy || cochees.size === 0}
        className={cn(BOUTON_PLEIN, "mt-2")}
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {confirmer(cochees.size)}
      </button>
      <Liens options={liens} onChoose={(k) => onChoose([k])} disabled={busy} />
    </Cadre>
  );
}
