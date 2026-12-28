import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { WidgetEnLecture } from "@/components/admin/cadre";
import {
  DemandesAOuvrir,
  WidgetInference,
  WidgetServeur,
  WidgetStockage,
  WidgetUsage,
  WidgetWhatsApp,
} from "@/components/admin/widgets";
import { Screen } from "@/components/layout/screen";
import { House } from "@/components/shared/picto";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";

export const metadata: Metadata = { title: "Backoffice — Relvo" };
export const dynamic = "force-dynamic";

// L'ACCUEIL DU BACKOFFICE (M52.2, planche `Main`) — cinq widgets : l'usage,
// puis les quatre services dont Relvo dépend. Ce qui se décide (une demande à
// ouvrir) passe devant. La page ne lit rien elle-même : chaque widget lit ce
// qu'il lui faut, derrière sa propre attente.

/** « Lundi 28 décembre », au jour civil français. */
function jourDit(at: Date): string {
  const dit = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(at);
  return dit.charAt(0).toUpperCase() + dit.slice(1);
}

export default function AdminPage() {
  return (
    <Screen bottomInset={12}>
      <header
        className="flex items-center gap-3 px-5 pb-3"
        style={{
          paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 22px)",
        }}
      >
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] leading-8 font-extrabold tracking-[-0.02em] text-encre">
            Backoffice
          </h1>
          <p className="text-[13px] leading-[18px] text-secondaire">
            {jourDit(new Date())}
          </p>
        </div>
        <Link
          href="/"
          aria-label="Retour à l'application"
          className={BOUTON_D_ENTETE}
        >
          <House className="size-[21px]" />
        </Link>
      </header>
      <div className="flex flex-col gap-2.5 px-4">
        <Suspense fallback={null}>
          <DemandesAOuvrir />
        </Suspense>
        <Suspense fallback={<WidgetEnLecture nom="Usage" />}>
          <WidgetUsage />
        </Suspense>
        <div className="grid grid-cols-2 gap-2.5">
          <Suspense fallback={<WidgetEnLecture nom="Inférence" />}>
            <WidgetInference />
          </Suspense>
          <Suspense fallback={<WidgetEnLecture nom="Stockage" />}>
            <WidgetStockage />
          </Suspense>
          <Suspense fallback={<WidgetEnLecture nom="Serveur" />}>
            <WidgetServeur />
          </Suspense>
          <Suspense fallback={<WidgetEnLecture nom="WhatsApp" />}>
            <WidgetWhatsApp />
          </Suspense>
        </div>
      </div>
    </Screen>
  );
}
