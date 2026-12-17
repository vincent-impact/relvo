import * as React from "react";
import { cn } from "@/lib/utils";

// La carte (02-composants, « Le verre »). Elle est EN VERRE — blanc translucide,
// liseré blanc, fond flouté — et ne porte pas d'ombre. `forme` dit son rayon :
// une `carte` (20 px : une zone, une case chiffrée) ou une `ligne` (18 px : une
// ligne de liste, chacune sa carte). Sans marge intérieure par défaut : c'est
// ce qu'elle porte qui la pose (`size` la donne quand on veut l'en-tête et le
// contenu du registre).
function Card({
  className,
  size,
  forme = "carte",
  ...props
}: React.ComponentProps<"div"> & {
  size?: "default" | "sm";
  forme?: "carte" | "ligne";
}) {
  return (
    <div
      data-slot="card"
      data-size={size}
      data-forme={forme}
      className={cn(
        "group/card verre flex flex-col overflow-hidden text-encre data-[forme=carte]:rounded-(--rayon-carte) data-[forme=ligne]:rounded-(--rayon-ligne) data-[size=default]:gap-(--card-spacing) data-[size=default]:py-(--card-spacing) data-[size=default]:[--card-spacing:--spacing(5)] data-[size=sm]:gap-(--card-spacing) data-[size=sm]:py-(--card-spacing) data-[size=sm]:[--card-spacing:--spacing(3.5)]",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-2 rounded-t-xl px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("font-heading text-base font-medium", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-(--card-spacing)", className)}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center rounded-b-xl px-(--card-spacing) [.border-t]:pt-(--card-spacing)",
        className,
      )}
      {...props}
    />
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
};
