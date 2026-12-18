"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { ArrowBendUpLeft } from "@/components/shared/picto";
import { useFeuilleDeTache } from "@/components/subject/feuille-de-tache";
import { Checkbox } from "@/components/ui/checkbox";
import {
  type DecisionDuFil,
  type ReponseDeLaTache,
  decisionsAPrendre,
  motDeLaTache,
  piedDeLaTache,
} from "@/lib/conversation-page";
import type { TaskItemData } from "@/lib/task-item-data";
import {
  answerTaskDecisionAction,
  completeTaskAction,
  reopenTaskAction,
} from "@/server/actions/tasks";
import { cn } from "@/lib/utils";

// LA TÂCHE DANS LE FIL (M42.3, planches `P-Fil`, `P-Decision`, `P-Decidee`,
// `P-Brouillon`) — UN SEUL COMPOSANT, TOUJOURS VIOLET, sous le message qui l'a
// fait naître. Le violet pâle est la voix de Relvo : ce bloc ne se confond
// jamais avec un message du fil.
//
//   • En tête : sa case, son intitulé, sa date en un mot. La case coche sans
//     rien ouvrir ; l'intitulé ouvre la feuille de la tâche.
//   • Dessous, quand le message demande de trancher : « N décisions à
//     prendre », chaque question avec ses choix en pilules et « Autre… » pour
//     une réponse libre. Répondre est immédiat et journalisé. Décidée, la
//     question se replie en « Décision prise ✓ … », et « Changer » la rouvre.
//     C'est ICI, et ici seulement, qu'une tâche montre ses décisions.
//   • Au pied, quand elle se répond dans cette conversation : « Rédiger la
//     réponse », éteint tant qu'une décision manque. La réponse préparée ne
//     vit pas ici : elle arrive dans la zone de réponse, et ce bloc le dit.
//
// Écrire soi-même reste libre : l'envoi coche la tâche par correspondance.

export type TacheDuFilData = {
  id: string;
  title: string;
  /** `done` : faite ; tout autre état se coche. */
  status: string;
  startDate?: string | null;
  overdue?: boolean;
};

const PILULE =
  "pressable inline-flex min-h-10 items-center rounded-full px-3.5 py-1.5 text-left text-[14px] font-bold";
const PILULE_LIBRE =
  "bg-white text-encre-feuille shadow-[inset_0_0_0_1.5px_var(--relvo-filet)]";
const PILULE_CHOISIE = "bg-relvo text-white";

export function TacheDuFil({
  task,
  fiche,
  decisions: initiales = [],
  reponse = "aucune",
  occupe = false,
  onRediger,
  className,
}: {
  task: TacheDuFilData;
  /** La tâche entière, quand la page la porte : son intitulé ouvre sa feuille. */
  fiche?: TaskItemData;
  decisions?: DecisionDuFil[];
  /** Où en est sa réponse — `aucune` : elle ne se répond pas ici. */
  reponse?: ReponseDeLaTache;
  /** Relvo rédige déjà, pour elle ou pour une autre. */
  occupe?: boolean;
  /** `refaire` : une décision a changé, la réponse préparée ne vaut plus. */
  onRediger?: (refaire: boolean) => void;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const ouvrirLaFeuille = useFeuilleDeTache();
  const [faite, setFaite] = useState(task.status === "done");
  const [decisions, setDecisions] = useState(initiales);
  // Les décisions prises que « Changer » a rouvertes.
  const [rouvertes, setRouvertes] = useState<ReadonlySet<string>>(new Set());
  const [changee, setChangee] = useState(false);

  function basculer(suivant = !faite) {
    setFaite(suivant);
    startTransition(async () => {
      const res = suivant
        ? await completeTaskAction(task.id)
        : await reopenTaskAction(task.id);
      if (res.ok) router.refresh();
      else {
        toast.error(res.message);
        setFaite(!suivant);
      }
    });
  }

  function rouvrir(id: string, ouverte: boolean) {
    setRouvertes((r) => {
      const s = new Set(r);
      if (ouverte) s.add(id);
      else s.delete(id);
      return s;
    });
  }

  function repondre(decisionId: string, valeur: string) {
    const avant = decisions;
    rouvrir(decisionId, false);
    if (avant.find((d) => d.id === decisionId)?.reponse === valeur) return;
    setDecisions((ds) =>
      ds.map((d) => (d.id === decisionId ? { ...d, reponse: valeur } : d)),
    );
    if (reponse === "preparee") setChangee(true);
    startTransition(async () => {
      const res = await answerTaskDecisionAction({
        taskId: task.id,
        decisionId,
        reponse: valeur,
      });
      if (!res.ok) {
        setDecisions(avant);
        toast.error(res.message);
      }
    });
  }

  // Faite, elle ne montre que ce qui a été décidé : plus rien n'est à trancher.
  const montrees = faite
    ? decisions.filter((d) => d.reponse !== null)
    : decisions;
  const aPrendre = faite ? null : decisionsAPrendre(decisions);
  const premiereAPrendre = montrees.findIndex((d) => d.reponse === null);
  const pied = piedDeLaTache({ faite, reponse, decisions, changee });
  const mot = motDeLaTache(task, faite, new Date());

  return (
    <section
      aria-label={`Tâche : ${task.title}`}
      className={cn(
        "rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile",
        className,
      )}
    >
      <div className="flex min-h-12 items-center gap-1 pr-3.5">
        <span className="flex size-11 flex-none items-center justify-center">
          <Checkbox
            aria-label={
              faite
                ? `Remettre à faire : ${task.title}`
                : `Marquer comme faite : ${task.title}`
            }
            checked={faite}
            disabled={pending}
            onCheckedChange={() => basculer()}
          />
        </span>
        <button
          type="button"
          disabled={!fiche}
          onClick={() =>
            fiche ? ouvrirLaFeuille(fiche, { done: faite, basculer }) : null
          }
          className={cn(
            "min-w-0 flex-1 py-1 text-left text-[15px] leading-5 font-bold wrap-anywhere",
            faite ? "text-secondaire line-through" : "text-encre",
          )}
        >
          {task.title}
        </button>
        <span
          className={cn(
            "flex-none text-[12px] font-bold",
            mot === "en retard" ? "text-urgent" : "text-secondaire",
          )}
        >
          {mot}
        </span>
      </div>

      {montrees.length > 0 || pied !== "rien" ? (
        <>
          <div aria-hidden className="mx-3.5 h-px bg-relvo-filet/70" />
          <div className="flex flex-col gap-3 px-3.5 pt-3 pb-3.5">
            {montrees.map((d, i) =>
              d.reponse !== null && (faite || !rouvertes.has(d.id)) ? (
                <DecisionPrise
                  key={d.id}
                  decision={d}
                  // À plusieurs, c'est la question qui dit laquelle.
                  seule={decisions.length === 1}
                  onChanger={faite ? undefined : () => rouvrir(d.id, true)}
                />
              ) : (
                <DecisionAPrendre
                  key={d.id}
                  decision={d}
                  // Le compte de ce qu'il reste coiffe la première à prendre.
                  titre={i === premiereAPrendre ? aPrendre : null}
                  disabled={pending}
                  onRepondre={(v) => repondre(d.id, v)}
                />
              ),
            )}
            {pied === "preparee" ? (
              <p className="-mt-1 text-[13px] leading-[18px] text-secondaire">
                La réponse préparée est dans la zone de réponse.
              </p>
            ) : pied !== "rien" ? (
              <button
                type="button"
                disabled={pied !== "rediger" || occupe || pending}
                onClick={() => {
                  onRediger?.(changee);
                  setChangee(false);
                }}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-extrabold",
                  pied === "rediger"
                    ? "pressable bg-relvo text-white disabled:opacity-60"
                    : "bg-encre/10 text-indication",
                )}
              >
                <ArrowBendUpLeft aria-hidden className="size-[18px]" />
                {pied === "redige" ? "Relvo rédige…" : "Rédiger la réponse"}
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

/** Une décision prise : ce qui a été retenu, et de quoi le changer. */
function DecisionPrise({
  decision,
  seule,
  onChanger,
}: {
  decision: DecisionDuFil;
  seule: boolean;
  onChanger?: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] leading-4 font-extrabold text-relvo-texte">
          {seule ? "Décision prise" : decision.question}
        </span>
        <span className="flex items-start gap-1.5 text-[15px] leading-[22px] font-extrabold wrap-anywhere text-encre">
          <Check
            aria-hidden
            className="mt-[3px] size-4 flex-none text-relvo"
            strokeWidth={3}
          />
          {decision.reponse}
        </span>
      </span>
      {onChanger ? (
        <button
          type="button"
          onClick={onChanger}
          className="pressable h-10 flex-none rounded-xl bg-white px-3 text-[13px] font-bold text-encre-feuille"
        >
          Changer
        </button>
      ) : null}
    </div>
  );
}

/** Une décision à prendre : la question, sa précision, ses choix — et « Autre… ». */
function DecisionAPrendre({
  decision,
  titre,
  disabled,
  onRepondre,
}: {
  decision: DecisionDuFil;
  /** « 2 décisions à prendre », au-dessus de la première. */
  titre: string | null;
  disabled: boolean;
  onRepondre: (reponse: string) => void;
}) {
  const libre =
    decision.reponse !== null && !decision.options.includes(decision.reponse);
  const [texte, setTexte] = useState(libre ? decision.reponse! : "");
  const [saisie, setSaisie] = useState(libre);
  return (
    <div>
      {titre ? (
        <p className="text-[12px] leading-[18px] font-extrabold text-relvo-texte">
          {titre}
        </p>
      ) : null}
      <p className="text-[15px] leading-[21px] font-extrabold wrap-anywhere text-encre">
        {decision.question}
      </p>
      {decision.precision ? (
        <p className="text-[13px] leading-[18px] wrap-anywhere text-secondaire">
          {decision.precision}
        </p>
      ) : null}
      <div
        role="group"
        aria-label={decision.question}
        className="mt-2.5 flex flex-wrap gap-2"
      >
        {decision.options.map((option) => {
          const choisie = decision.reponse === option;
          return (
            <button
              key={option}
              type="button"
              disabled={disabled}
              aria-pressed={choisie}
              onClick={() => onRepondre(option)}
              className={cn(PILULE, choisie ? PILULE_CHOISIE : PILULE_LIBRE)}
            >
              {option}
            </button>
          );
        })}
        <button
          type="button"
          disabled={disabled}
          aria-pressed={saisie}
          aria-expanded={saisie}
          onClick={() => setSaisie((s) => !s)}
          className={cn(PILULE, libre ? PILULE_CHOISIE : PILULE_LIBRE)}
        >
          Autre…
        </button>
      </div>
      {saisie ? (
        <form
          className="mt-2.5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = texte.trim();
            if (v) onRepondre(v);
          }}
        >
          <input
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            autoFocus
            maxLength={200}
            aria-label={`Votre réponse : ${decision.question}`}
            placeholder="Votre réponse"
            // 16 px : en dessous, Safari zoome sur le champ au toucher.
            className="h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-[16px] text-encre-feuille shadow-[inset_0_0_0_1.5px_var(--relvo-filet)] outline-none placeholder:text-indication focus:shadow-[inset_0_0_0_2px_var(--relvo)]"
          />
          <button
            type="submit"
            disabled={disabled || !texte.trim()}
            className="pressable h-11 flex-none rounded-full bg-relvo px-4 text-[14px] font-extrabold text-white disabled:bg-encre/10 disabled:text-indication"
          >
            Valider
          </button>
        </form>
      ) : null}
    </div>
  );
}
