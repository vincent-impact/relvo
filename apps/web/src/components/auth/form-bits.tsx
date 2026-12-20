"use client";

import { Loader2Icon } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Bouton de soumission qui reflète l'état `pending` du formulaire parent
// (React 19 useFormStatus). À utiliser à l'intérieur d'un <form action={…}>.
export function SubmitButton({
  children,
  className,
  variant,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      variant={variant}
      className={className}
    >
      {pending && <Loader2Icon className="animate-spin" />}
      {children}
    </Button>
  );
}

/** Affiche la première erreur Zod d'un champ, le cas échéant. */
export function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="text-sm text-destructive">{messages[0]}</p>;
}

/**
 * Le bandeau d'un formulaire (planches `E-Connexion-Erreur`, `E-Connexion-
 * Attente`) : ce qui est refusé, en rouge ; ce qui attend sans être une faute,
 * en ambre ; ce qui est fait, en vert. Un signe, une phrase.
 */
export function FormBanner({
  status,
  message,
  attente = false,
}: {
  status: "idle" | "error" | "success";
  message?: string;
  /** Un refus qui n'est pas une faute : l'accès n'est pas encore ouvert. */
  attente?: boolean;
}) {
  if (!message || status === "idle") return null;
  const fait = status === "success";
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-(--rayon-bloc) border-[1.5px] px-3.5 py-3",
        fait
          ? "border-fait/30 bg-[color-mix(in_srgb,var(--fait-fond)_60%,white)] text-fait-texte"
          : attente
            ? "border-attente/45 bg-[color-mix(in_srgb,var(--attente-fond)_50%,white)] text-attente-texte"
            : "border-urgent/30 bg-[color-mix(in_srgb,var(--urgent)_9%,white)] text-urgent-texte",
      )}
    >
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mt-px flex-none"
      >
        <circle cx="12" cy="12" r="9" />
        {fait ? (
          <path d="M8.4 12.3l2.4 2.4 4.8-5" />
        ) : (
          <path d="M12 7.5v5M12 16h.01" />
        )}
      </svg>
      <p className="text-[14px] leading-5 font-bold">{message}</p>
    </div>
  );
}
