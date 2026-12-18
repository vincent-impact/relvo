"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { EyeSlash, ListChecks } from "@/components/shared/picto";
import { toast } from "sonner";
import {
  closeSubjectAction,
  validateSubjectAction,
} from "@/server/actions/subjects";
import { ignoreConversationAction } from "@/server/actions/conversations";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { cn } from "@/lib/utils";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";

// La corbeille se défait trente jours durant, puis le sujet s'efface (le
// nettoyage) : le geste le dit au moment où il est fait, pas trente jours après.
const SUJET_FERME = NETTOYAGE_ACTIF
  ? "À la corbeille pour trente jours"
  : "À la corbeille";

// Carte-sujet swipable :
//  - glisser → DROITE = Valider (fond vert, libellé à gauche)
//  - glisser ← GAUCHE = Fermer (fond rouge, libellé à droite ; off si non fermable)
//  - tap (sans glissé) = ouvrir la fiche du sujet
// Gestuelle en pointer-events (aucun primitive shadcn). Fonds PLEINE LARGEUR
// (inset-0) pour qu'un glissé ample ne révèle jamais le bord d'une colonne.
// Au lâcher validé : retrait optimiste (collapse) → pas de ligne rémanente, puis
// la Server Action revalide /fil (+ router.refresh) pour la vérité serveur.
//
// ⚠️ GARDE-FOU « tâches non terminées » (2026-09-07, retour bêta) : terminer un
// sujet dont des tâches restent ouvertes fait DISPARAÎTRE du travail encore à
// faire — et un sujet est le seul endroit où vivent ces tâches (invariant n° 39).
// Le geste ouvre donc d'abord une confirmation, qui NOMME le reste à faire.
// Deux garde-fous, hérités de la règle « une confirmation sans information se
// clique sans être lue » (invariant n°8) :
//   • elle n'apparaît QUE s'il reste effectivement des tâches ouvertes ;
//   • elle annonce leur NOMBRE, jamais « des tâches ».
// Le reste du temps le swipe garde son coût de zéro clic.

const THRESHOLD = 80;

export function SwipeableSubject({
  subjectId,
  canClose,
  openTasks = 0,
  gele,
  children,
}: {
  subjectId: string;
  canClose: boolean;
  /** Tâches encore à faire — > 0 déclenche la confirmation avant de terminer. */
  openTasks?: number;
  /**
   * Le geste est-il GELÉ ? Vrai tant qu'un glisser-déposer tient la ligne
   * (l'arbre de la page Sujets, M28.3) : le balayage ne suit plus le doigt et
   * le lâcher n'ouvre ni ne valide rien — un seul geste parle à la fois.
   */
  gele?: () => boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [, startTransition] = useTransition();
  const [dir, setDir] = useState(0); // -1 fermer · 0 repos · 1 valider
  const [leaving, setLeaving] = useState(false);
  // Intention en attente de confirmation (tâches non terminées).
  const [confirm, setConfirm] = useState<"validate" | "close" | null>(null);
  const g = useRef({
    sx: 0,
    sy: 0,
    dx: 0,
    active: false,
    decided: false,
    horiz: false,
    moved: false,
  });

  function setX(x: number, animate = false) {
    const el = cardRef.current;
    if (!el) return;
    // Le retour en place : une sortie, sur la courbe de sortie (01-tokens).
    el.style.transition = animate
      ? "transform var(--dur-moyen) var(--courbe-sortie)"
      : "none";
    el.style.transform = `translateX(${x}px)`;
  }

  /** Annule le retrait optimiste et remet la carte en place (échec serveur). */
  function rollback(message: string) {
    toast.error(message);
    setLeaving(false);
    setDir(0);
    setX(0, true);
  }

  function commitValidate() {
    setLeaving(true); // retrait optimiste immédiat (collapse)
    startTransition(async () => {
      const res = await validateSubjectAction(subjectId);
      if (!res.ok) return rollback(res.message);
      toast.success("Sujet terminé");
      router.refresh();
    });
  }

  /**
   * Fermeture (cas Q) — puis PROPOSITION d'ignorer la conversation.
   *
   * Fermer un sujet referme une fenêtre ; ça ne fait pas taire la source. Or le
   * vrai besoin derrière « ce sujet me pollue » est souvent d'ignorer le fil
   * (le « groupe WhatsApp bavard »). D'où l'enchaînement — mais NON BLOQUANT :
   * un toast avec action plutôt qu'un Dialog, parce que le geste d'origine est
   * un swipe, c'est-à-dire un geste de balayage rapide qu'une modale
   * interromprait à chaque fois. Ne rien faire vaut « non » (la conversation
   * reste active) : refuser ne coûte aucun clic, accepter en coûte un.
   */
  function commitClose() {
    setLeaving(true);
    startTransition(async () => {
      const res = await closeSubjectAction(subjectId);
      if (!res.ok) return rollback(res.message);
      router.refresh();

      const ignorable = res.data.ignorable;
      if (ignorable.length === 0) {
        // Aucune conversation encore active : rien à proposer (sujet créé à la
        // main, ou fil déjà ignoré) — on ne pose pas une question sans objet.
        toast.success(SUJET_FERME);
        return;
      }
      const plural = ignorable.length > 1;
      toast.success(SUJET_FERME, {
        description: `Souhaitez-vous aussi ignorer ${plural ? "ces conversations" : "la conversation"} ?`,
        duration: 10000,
        action: {
          label: plural ? "Ignorer les fils" : "Ignorer le fil",
          onClick: () => {
            startTransition(async () => {
              // Le sujet pouvait porter plusieurs conversations : on les fait
              // toutes taire d'un coup, puisque la question était posée pour
              // l'ensemble de la fenêtre qu'on vient de refermer.
              const results = await Promise.all(
                ignorable.map((c) => ignoreConversationAction(c.id)),
              );
              const failed = results.find((r) => !r.ok);
              if (failed && !failed.ok) {
                toast.error(failed.message);
                return;
              }
              toast.success(
                plural ? "Conversations ignorées" : "Conversation ignorée",
              );
              router.refresh();
            });
          },
        },
      });
    });
  }

  function onPointerDown(e: React.PointerEvent) {
    const s = g.current;
    s.sx = e.clientX;
    s.sy = e.clientY;
    s.dx = 0;
    s.active = true;
    s.decided = false;
    s.horiz = false;
    s.moved = false;
    cardRef.current?.setPointerCapture?.(e.pointerId);
    setX(0);
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = g.current;
    if (!s.active) return;
    if (gele?.()) {
      if (s.dx !== 0) {
        s.dx = 0;
        setDir(0);
        setX(0);
      }
      return;
    }
    const mx = e.clientX - s.sx;
    const my = e.clientY - s.sy;
    if (!s.decided && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      s.decided = true;
      s.horiz = Math.abs(mx) > Math.abs(my);
    }
    if (s.decided && s.horiz) {
      s.moved = true;
      let dx = mx;
      if (!canClose && dx < 0) dx = 0; // non fermable : pas de fermeture
      s.dx = dx;
      const nextDir = dx > 0 ? 1 : dx < 0 ? -1 : 0;
      if (nextDir !== dir) setDir(nextDir);
      setX(dx);
    }
  }

  /**
   * Des tâches restent ouvertes → la carte revient en place et la confirmation
   * prend le relais (on ne fait pas disparaître une ligne dont le sort n'est pas
   * tranché). Sinon on termine tout de suite : le geste garde son coût de zéro clic.
   */
  function askOrRun(intent: "validate" | "close") {
    if (openTasks > 0) {
      setDir(0);
      setX(0, true);
      setConfirm(intent);
      return;
    }
    setX(intent === "validate" ? window.innerWidth : -window.innerWidth, true);
    if (intent === "validate") commitValidate();
    else commitClose();
  }

  /** Confirmation acceptée : on rejoue le geste, animation comprise. */
  function confirmed() {
    const intent = confirm;
    setConfirm(null);
    if (!intent) return;
    setX(intent === "validate" ? window.innerWidth : -window.innerWidth, true);
    if (intent === "validate") commitValidate();
    else commitClose();
  }

  function onPointerEnd() {
    const s = g.current;
    if (!s.active) return;
    s.active = false;
    if (gele?.()) {
      setDir(0);
      setX(0, true);
      return;
    }
    if (s.horiz && s.dx > THRESHOLD) {
      askOrRun("validate");
    } else if (canClose && s.horiz && s.dx < -THRESHOLD) {
      askOrRun("close");
    } else {
      setDir(0);
      setX(0, true);
    }
  }

  function onClick(e: React.MouseEvent) {
    if (g.current.moved) {
      g.current.moved = false;
      e.preventDefault();
      return;
    }
    router.push(`/sujets/${subjectId}`, { transitionTypes: [ECRAN_POUSSE] });
  }

  return (
    <div
      className={cn(
        "overflow-hidden transition-[max-height,opacity] duration-(--dur-moyen) ease-sortie",
        leaving ? "max-h-0 opacity-0" : "max-h-[600px]",
      )}
    >
      {/* La ligne est en VERRE : au repos rien ne se pose derrière elle — un
          fond de couleur se lirait à travers. Dès qu'elle glisse, elle devient
          opaque et son fond d'action paraît, aux mêmes coins. */}
      <div className="relative overflow-hidden rounded-(--rayon-ligne)">
        {/* Fond Valider (vert) : révélé en glissant à droite, libellé à gauche. */}
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-start gap-2 bg-(--green-600) pl-6 text-white",
            dir <= 0 && "hidden",
          )}
        >
          <Check className="size-[22px]" strokeWidth={2.4} />
          <span className="text-[11px] font-semibold tracking-[0.3px]">
            Terminer
          </span>
        </div>
        {/* Fond Fermer (rouge) : révélé en glissant à gauche, libellé à droite. */}
        {canClose ? (
          <div
            className={cn(
              "absolute inset-0 flex items-center justify-end gap-2 bg-brand-accent pr-6 text-white",
              dir >= 0 && "hidden",
            )}
          >
            <span className="text-[11px] font-semibold tracking-[0.3px]">
              Corbeille
            </span>
            <EyeSlash className="size-[22px]" />
          </div>
        ) : null}

        <div
          ref={cardRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClick={onClick}
          className={cn(
            "relative flow-root cursor-pointer touch-pan-y",
            dir !== 0 && "rounded-(--rayon-ligne) bg-white",
          )}
        >
          {children}
        </div>
      </div>

      <ConfirmDialog
        open={confirm != null}
        onOpenChange={(o) => {
          if (!o) setConfirm(null);
        }}
        icon={ListChecks}
        title={
          confirm === "close"
            ? "Mettre à la corbeille malgré les tâches à faire ?"
            : "Terminer malgré les tâches à faire ?"
        }
        description={
          <>
            <span className="font-semibold text-(--text-primary)">
              {openTasks} tâche{openTasks > 1 ? "s" : ""}
            </span>{" "}
            {openTasks > 1 ? "restent à faire" : "reste à faire"} dans ce sujet.{" "}
            {confirm === "close"
              ? "Le mettre à la corbeille les retirera de vos actions."
              : "Le terminer les retirera de vos actions."}
          </>
        }
        confirmLabel={
          confirm === "close" ? "Mettre à la corbeille" : "Terminer le sujet"
        }
        onConfirm={confirmed}
      />
    </div>
  );
}
