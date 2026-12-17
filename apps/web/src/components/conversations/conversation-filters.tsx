"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import type { ConversationRangs } from "@relvo/db";
import { IndicatorTabs } from "@/components/shared/indicator-tabs";
import {
  type Picto,
  ChatsCircle,
  Envelope,
  Tag,
  Tray,
  WhatsappLogo,
} from "@/components/shared/picto";
import {
  CONVERSATION_NATURE_SLUGS,
  NATURE_LABELS,
  type ConversationChannelSlug,
  type ConversationFilterSlug,
  type ConversationNatureSlug,
  type ConversationSujetSlug,
} from "@/lib/conversation-row";
import { cn } from "@/lib/utils";

// Filtres de /conversations (M32.1). DEUX niveaux, tous deux portés par l'URL :
//   1. LE GRAND SÉLECTEUR, à trois positions — À traiter (la conversation porte
//      une tâche ouverte) / À classer (toutes les autres) / Ignorées : la carte
//      d'INDICATEURS qui chevauche le ciel, l'actif cerclé (IndicatorTabs).
//   2. LE SÉLECTEUR FIN, qui croise le CANAL, la NATURE et le SUJET (avec ou
//      sans sujet en cours) : trois puces qui ouvrent chacune un choix. Chacune
//      porte son pictogramme, à gauche : on les distingue avant de les lire.
//      Une puce qui filtre est noire pleine.
//
// LES COMPTEURS sont des TOTAUX : ce que chaque rang contient, sous le
// sélecteur fin du moment. Ils ne retombent pas à zéro quand on a regardé —
// regarder n'est pas traiter.
//
// L'URL est la source de vérité : la page reste linkable et c'est la base qui
// filtre. Rendu HORS du <Suspense> de la liste → il s'affiche immédiatement.

const CANAUX: { value: ConversationChannelSlug; label: string }[] = [
  { value: "tous", label: "Toutes les messageries" },
  { value: "email", label: "E-mail" },
  { value: "whatsapp", label: "WhatsApp" },
];

/** Le pictogramme de la puce « Canal » : celui du canal choisi, sinon le fil. */
const PICTO_DU_CANAL: Record<ConversationChannelSlug, Picto> = {
  tous: ChatsCircle,
  email: Envelope,
  whatsapp: WhatsappLogo,
};

const SUJETS: { value: ConversationSujetSlug; label: string }[] = [
  { value: "tous", label: "Avec ou sans sujet" },
  { value: "avec", label: "Avec sujet" },
  { value: "sans", label: "Sans sujet" },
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
  icon: Icon,
  value,
  neutre,
  options,
  onChange,
}: {
  repos: string;
  icon: Picto;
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
        "pressable relative inline-flex h-9 min-w-0 items-center gap-1 rounded-(--rayon-pilule) border pr-2 pl-2.5 text-[12px] whitespace-nowrap transition-colors before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
        active
          ? "border-noir bg-noir font-medium text-white"
          : "border-(--filet) bg-white font-normal text-noir",
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "mr-0.5 size-[15px] flex-none",
          active ? "text-white" : "text-relvo",
        )}
      />
      <span className="truncate">{active ? courant?.label : repos}</span>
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
  sujet,
  rangs,
}: {
  filter: ConversationFilterSlug;
  channel: ConversationChannelSlug;
  nature: ConversationNatureSlug;
  sujet: ConversationSujetSlug;
  rangs: ConversationRangs;
}) {
  const router = useRouter();

  function go(next: {
    filter?: ConversationFilterSlug;
    channel?: ConversationChannelSlug;
    nature?: ConversationNatureSlug;
    sujet?: ConversationSujetSlug;
  }) {
    const params = new URLSearchParams({ filtre: next.filter ?? filter });
    const c = next.channel ?? channel;
    const n = next.nature ?? nature;
    const s = next.sujet ?? sujet;
    if (c !== "tous") params.set("canal", c);
    if (n !== "toutes") params.set("nature", n);
    if (s !== "tous") params.set("sujet", s);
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
          repos="Messagerie"
          icon={PICTO_DU_CANAL[channel]}
          value={channel}
          neutre="tous"
          options={CANAUX}
          onChange={(v) => go({ channel: v })}
        />
        <PuceChoix
          repos="Nature"
          icon={Tag}
          value={nature}
          neutre="toutes"
          options={NATURES}
          onChange={(v) => go({ nature: v })}
        />
        <PuceChoix
          repos="Sujet"
          icon={Tray}
          value={sujet}
          neutre="tous"
          options={SUJETS}
          onChange={(v) => go({ sujet: v })}
        />
      </div>
    </>
  );
}
