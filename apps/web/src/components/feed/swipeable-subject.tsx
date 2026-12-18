"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Trash } from "@/components/shared/picto";
import { toast } from "sonner";
import {
  closeSubjectAction,
  reopenSubjectAction,
  validateSubjectAction,
} from "@/server/actions/subjects";
import { ignoreConversationAction } from "@/server/actions/conversations";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { cn } from "@/lib/utils";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import { resteAFaire } from "@/lib/sujets";

// La corbeille se défait trente jours durant, puis le sujet s'efface (le
// nettoyage) : le geste le dit au moment où il est fait, pas trente jours après.
const SUJET_FERME = NETTOYAGE_ACTIF
  ? "À la corbeille pour trente jours"
  : "À la corbeille";

// UN SUJET EN COURS SE BALAIE (M39.6, planches `S-Geste-*`) :
//  - vers la DROITE, le terminer — fond violet, « Terminer » à gauche ;
//  - vers la GAUCHE, la corbeille — fond rouge, « Corbeille » à droite ;
//  - un toucher franc ouvre sa fiche.
// Au lâcher, la ligne se retire aussitôt ; LE BANDEAU DIT CE QUI VIENT D'ÊTRE
// FAIT, SUR QUEL SUJET, ET L'ANNULE : c'est ainsi qu'un geste se défait, jamais
// par une confirmation avant.
//
// ⚠️ SAUF QUAND LE GESTE COÛTE : terminer ou jeter un sujet dont des tâches
// restent à faire les retire de ce qu'il y a à faire — et un sujet est le seul
// endroit où vivent ses tâches (invariant n° 39). Une feuille s'ouvre alors,
// la ligne restant ouverte sur son geste, et elle DIT COMBIEN il en reste : une
// confirmation sans information se clique sans être lue (invariant n° 8). Le
// reste du temps le balayage garde son coût de zéro toucher.
//
// La gestuelle est en pointer-events. La ligne est en verre : au repos rien ne
// se pose derrière elle ; dès qu'elle glisse, elle devient opaque et son fond
// d'action paraît, aux mêmes coins.

/** Ce que la ligne laisse voir de son fond : la colonne du geste. */
const COLONNE = 104;

const THRESHOLD = 80;

export function SwipeableSubject({
  subjectId,
  titre,
  canClose,
  openTasks = 0,
  gele,
  children,
}: {
  subjectId: string;
  /** L'intitulé du sujet : le bandeau et la confirmation le nomment. */
  titre: string;
  canClose: boolean;
  /** Tâches encore à faire — > 0 déclenche la confirmation avant de terminer. */
  openTasks?: number;
  /**
   * Le geste est-il GELÉ ? Vrai tant qu'un autre geste tient la ligne : le
   * balayage ne suit plus le doigt et le lâcher n'ouvre ni ne termine rien —
   * un seul geste parle à la fois.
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

  /** « Annuler », sur le bandeau : le sujet revient en cours. */
  const annuler = {
    label: "Annuler",
    onClick: () => {
      void reopenSubjectAction(subjectId).then((r) => {
        if (!r.ok) return void toast.error(r.message);
        router.refresh();
      });
    },
  };

  function commitValidate() {
    setLeaving(true); // retrait optimiste immédiat (collapse)
    startTransition(async () => {
      const res = await validateSubjectAction(subjectId);
      if (!res.ok) return rollback(res.message);
      toast("Sujet terminé", { description: titre, action: annuler });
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
        // main, ou fil déjà ignoré) — le bandeau annule, comme après tout geste.
        toast(SUJET_FERME, { description: titre, action: annuler });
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
   * Des tâches restent à faire → la ligne RESTE OUVERTE sur son geste et la
   * confirmation prend le relais (on ne fait pas disparaître une ligne dont le
   * sort n'est pas tranché). Sinon le geste part tout de suite : il garde son
   * coût de zéro toucher.
   */
  function askOrRun(intent: "validate" | "close") {
    if (openTasks > 0) {
      setX(intent === "validate" ? COLONNE : -COLONNE, true);
      setConfirm(intent);
      return;
    }
    setX(intent === "validate" ? window.innerWidth : -window.innerWidth, true);
    if (intent === "validate") commitValidate();
    else commitClose();
  }

  /** On garde le sujet en cours : la ligne se referme. */
  function garder() {
    setConfirm(null);
    setDir(0);
    setX(0, true);
  }

  /** Confirmation acceptée : le geste s'achève, animation comprise. */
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
      <div
        className={cn(
          "relative overflow-hidden rounded-(--rayon-ligne)",
          dir > 0 && "bg-relvo",
          dir < 0 && "bg-urgent",
        )}
      >
        {/* La colonne du geste : son pictogramme, son mot dessous. Une seule
            à la fois, du côté que la ligne découvre. */}
        {dir !== 0 ? (
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-0 flex flex-col items-center justify-center gap-0.5 text-[12px] font-extrabold text-white",
              dir > 0 ? "left-0" : "right-0",
            )}
            style={{ width: COLONNE }}
          >
            {dir > 0 ? (
              <Check className="size-[22px]" strokeWidth={2.4} />
            ) : (
              <Trash className="size-[22px]" />
            )}
            {dir > 0 ? "Terminer" : "Corbeille"}
          </span>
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

      <FeuilleDeConfirmation
        open={confirm != null}
        onOpenChange={(o) => {
          if (!o) garder();
        }}
        question={
          confirm === "close"
            ? `Mettre « ${titre} » à la corbeille ?`
            : `Terminer « ${titre} » ?`
        }
        phrase={resteAFaire(openTasks)}
        confirmer={
          confirm === "close" ? "Mettre à la corbeille" : "Terminer le sujet"
        }
        garder="Garder en cours"
        onConfirmer={confirmed}
      />
    </div>
  );
}
