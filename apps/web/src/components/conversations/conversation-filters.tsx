"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import type { ConversationRangs } from "@relvo/db";
import { IndicatorTabs } from "@/components/shared/indicator-tabs";
import {
  CONVERSATION_NATURE_SLUGS,
  NATURE_LABELS,
  type ConversationChannelSlug,
  type ConversationFilterSlug,
  type ConversationNatureSlug,
} from "@/lib/conversation-row";
import { cn } from "@/lib/utils";

// Filtres de /conversations (M32.1). DEUX niveaux, tous deux portés par l'URL :
//   1. LE GRAND SÉLECTEUR, à trois positions — À traiter (la conversation porte
//      une tâche ouverte) / À classer (toutes les autres) / Ignorées : la carte
//      d'INDICATEURS qui chevauche le ciel, l'actif cerclé (IndicatorTabs).
//   2. LE SÉLECTEUR FIN, qui croise le CANAL et la NATURE : deux puces qui
//      ouvrent chacune un choix. Une puce qui filtre est noire pleine.
//
// LES COMPTEURS sont des TOTAUX : ce que chaque rang contient, sous le
// sélecteur fin du moment. Ils ne retombent pas à zéro quand on a regardé —
// regarder n'est pas traiter.
//
// L'URL est la source de vérité : la page reste linkable et c'est la base qui
// filtre. Rendu HORS du <Suspense> de la liste → il s'affiche immédiatement.

const CANAUX: { value: ConversationChannelSlug; label: string }[] = [
  { value: "tous", label: "Tous les canaux" },
  { value: "email", label: "E-mail" },
  { value: "whatsapp", label: "WhatsApp" },
];

const NATURES: { value: ConversationNatureSlug; label: string }[] = (
  Object.keys(CONVERSATION_NATURE_SLUGS) as ConversationNatureSlug[]
).map((value) => {
  const cle = CONVERSATION_NATURE_SLUGS[value];
  return {
    value,
    label: !cle
      ? "Toutes les natures"
      : cle === "automatic"
        ? "Automatique"
        : NATURE_LABELS[cle],
  };
});

/**
 * Une puce qui ouvre un choix : le sélecteur du système d'exploitation, posé
 * invisible sur la puce — au pouce, c'est la roue ou la feuille que le
 * téléphone sait déjà montrer. Au repos elle dit ce qu'elle filtre (« Canal ») ;
 * active, elle dit la valeur, en noir plein.
 */
function PuceChoix<V extends string>({
  repos,
  value,
  neutre,
  options,
  onChange,
}: {
  repos: string;
  value: V;
  /** La valeur qui ne filtre rien. */
  neutre: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  const active = value !== neutre;
  const courant = options.find((o) => o.value === value);
  return (
    <label
      className={cn(
        "pressable relative inline-flex h-9 flex-none items-center gap-1 rounded-(--rayon-pilule) border pr-2.5 pl-3 text-[12px] whitespace-nowrap transition-colors before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
        active
          ? "border-noir bg-noir font-medium text-white"
          : "border-(--filet) bg-white font-normal text-noir",
      )}
    >
      {active ? courant?.label : repos}
      <ChevronDown className="size-3.5 flex-none" strokeWidth={2} />
      <select
        aria-label={repos}
        value={value}
        onChange={(e) => onChange(e.target.value as V)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ConversationFilters({
  filter,
  channel,
  nature,
  rangs,
}: {
  filter: ConversationFilterSlug;
  channel: ConversationChannelSlug;
  nature: ConversationNatureSlug;
  rangs: ConversationRangs;
}) {
  const router = useRouter();

  function go(next: {
    filter?: ConversationFilterSlug;
    channel?: ConversationChannelSlug;
    nature?: ConversationNatureSlug;
  }) {
    const params = new URLSearchParams({ filtre: next.filter ?? filter });
    const c = next.channel ?? channel;
    const n = next.nature ?? nature;
    if (c !== "tous") params.set("canal", c);
    if (n !== "toutes") params.set("nature", n);
    router.push(`/conversations?${params.toString()}`);
  }

  return (
    <>
      <IndicatorTabs<ConversationFilterSlug>
        value={filter}
        onChange={(v) => go({ filter: v })}
        tabs={[
          { key: "a-traiter", label: "à traiter", count: rangs.aTraiter },
          { key: "a-classer", label: "à classer", count: rangs.aClasser },
          { key: "ignorees", label: "ignorées", count: rangs.ignorees },
        ]}
      />

      <div
        role="group"
        aria-label="Affiner"
        className="flex gap-2 px-4 pt-3 pb-0.5"
      >
        <PuceChoix
          repos="Canal"
          value={channel}
          neutre="tous"
          options={CANAUX}
          onChange={(v) => go({ channel: v })}
        />
        <PuceChoix
          repos="Nature"
          value={nature}
          neutre="toutes"
          options={NATURES}
          onChange={(v) => go({ nature: v })}
        />
      </div>
    </>
  );
}
