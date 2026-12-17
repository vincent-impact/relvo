"use client";

import { Plus } from "lucide-react";
import { type Picto, LinkSimple } from "@/components/shared/picto";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// OÙ VONT LES MESSAGES CHOISIS (M32.9) — la pop-up qui suit la sélection de
// messages dans le fil d'une conversation : un nouveau sujet, ou un sujet
// existant. Les deux sont à PARITÉ (invariant n°13bis), côte à côte.
//
// ⚠️ Elle ne DÉCIDE de rien : elle appelle les callbacks du parent. Seuls les
// messages choisis rejoignent le sujet, sur l'e-mail comme sur la messagerie.

function Choice({
  icon: Icon,
  label,
  hint,
  onSelect,
}: {
  icon: Picto;
  label: string;
  hint: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-center gap-3 rounded-xl border border-(--border) px-3.5 py-3 text-left transition-colors active:bg-relvo-bg"
    >
      <span className="grid size-9 flex-none place-items-center rounded-full bg-relvo-bg text-relvo">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-bold text-(--text-primary)">
          {label}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-[1.35] text-(--text-tertiary)">
          {hint}
        </span>
      </span>
    </button>
  );
}

export function ConversationTriageDialog({
  open,
  onOpenChange,
  hasSubjects = true,
  onCreate,
  onLink,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Y a-t-il un sujet ouvert où attacher ? L'indice le dit. */
  hasSubjects?: boolean;
  onCreate: () => void;
  onLink: () => void;
}) {
  function pick(fn: () => void) {
    onOpenChange(false);
    fn();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 p-5">
        <DialogHeader>
          <DialogTitle>Classer ces messages</DialogTitle>
          <DialogDescription>
            Seuls les messages choisis rejoindront le sujet.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Choice
            icon={Plus}
            label="Nouveau sujet"
            hint="Ouvrir un sujet avec ces messages."
            onSelect={() => pick(onCreate)}
          />
          <Choice
            icon={LinkSimple}
            label="Lier à un sujet existant"
            hint={
              hasSubjects
                ? "Les attacher à un sujet déjà suivi."
                : "Aucun sujet en cours pour l'instant."
            }
            onSelect={() => pick(onLink)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
