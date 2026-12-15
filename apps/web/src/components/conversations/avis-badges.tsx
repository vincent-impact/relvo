import { RelvoLogo } from "@/components/layout/relvo-logo";
import {
  type Picto,
  Briefcase,
  EyeSlash,
  House,
  Megaphone,
  Question,
  Robot,
  ShieldWarning,
} from "@/components/shared/picto";
import { Badge } from "@/components/ui/badge";
import {
  libelleDeNature,
  SANS_AVIS,
  type IgnoreData,
  type NatureCle,
} from "@/lib/conversation-row";
import { compteLong } from "@/lib/trou";
import { cn } from "@/lib/utils";

// CE QUI SE DIT D'UNE CONVERSATION IGNORÉE, en BADGES — jamais en phrase dans
// une liste : QUI l'a ignorée, et sa NATURE — de quoi il s'agit, toujours
// violet plein ; c'est son pictogramme qui la distingue.
//
// La nature seule quand Relvo a ignoré ; « Ignorée par vous », en bleu (le
// triptyque d'acteurs, design-system/01-tokens), quand c'est le dirigeant —
// suivie de la nature si Relvo en avait posé une. « Sans avis », cerclé de
// violet — neutre —, quand rien n'a été posé.

const NATURE_PICTOS: Record<NatureCle, Picto> = {
  professional: Briefcase,
  personal: House,
  advertising: Megaphone,
  automatic: Robot,
  unwanted: ShieldWarning,
};

const TON = {
  /** Ce que dit Relvo : la nature. */
  relvo: "border-transparent bg-relvo-pale text-relvo",
  /** Relvo n'a rien dit : cerclé, sans fond. */
  neutre: "border-relvo-filet bg-white text-relvo",
  /** Ce que le dirigeant a fait. */
  moi: "border-transparent bg-(--blue-50) text-(--blue-600)",
  /** Sur le ciel violet, en tête du fil. */
  ciel: "border-transparent bg-white/20 text-white",
} as const;

function Etiquette({
  icon: Icon,
  ton,
  children,
}: {
  icon: Picto;
  ton: keyof typeof TON;
  children: React.ReactNode;
}) {
  return (
    <Badge className={cn("font-medium", TON[ton])}>
      <Icon aria-hidden />
      {children}
    </Badge>
  );
}

function BadgeNature({
  nature,
  canal,
  ciel = false,
}: {
  nature: NatureCle;
  /** Le canal de la conversation : la nature se dit pour lui (`libelleDeNature`). */
  canal: string;
  ciel?: boolean;
}) {
  return (
    <Etiquette icon={NATURE_PICTOS[nature]} ton={ciel ? "ciel" : "relvo"}>
      {libelleDeNature(nature, canal)}
    </Etiquette>
  );
}

/**
 * Sur une ligne de la liste des ignorées : par qui si c'est le dirigeant, puis
 * la nature — ou « Sans avis ».
 */
export function AvisBadges({
  ignore,
  canal,
  className,
}: {
  ignore: IgnoreData | null;
  /** `email` | `whatsapp` — la nature se dit pour le canal. */
  canal: string;
  className?: string;
}) {
  const rangee = cn("flex min-w-0 items-center gap-1.5", className);

  if (ignore) {
    return (
      <div className={rangee}>
        {ignore.byRelvo ? null : (
          <Etiquette icon={EyeSlash} ton="moi">
            Ignorée par vous
          </Etiquette>
        )}
        {ignore.nature ? (
          <BadgeNature nature={ignore.nature} canal={canal} />
        ) : ignore.byRelvo ? (
          // Ignorée par Relvo sans nature posée : le badge dit au moins par qui.
          <Etiquette icon={EyeSlash} ton="relvo">
            Ignorée par Relvo
          </Etiquette>
        ) : null}
      </div>
    );
  }

  return (
    <div className={rangee}>
      <Etiquette icon={Question} ton="neutre">
        {SANS_AVIS}
      </Etiquette>
    </div>
  );
}

/**
 * En tête du fil d'une conversation ignorée, sur le ciel : les mêmes badges,
 * puis la phrase qui dit pourquoi, EN ENTIER — c'est ici, et seulement ici,
 * qu'elle se lit. Le fil n'a pas d'onglet pour dire l'état : une conversation
 * ignorée le dit elle-même, et par qui, avec ce qu'elle n'importe plus (M25.10).
 */
export function AvisDuFil({
  ignore,
  canal,
}: {
  ignore: IgnoreData | null;
  /** `email` | `whatsapp` — la nature se dit pour le canal. */
  canal: string;
}) {
  if (!ignore) return null;
  const phrase = ignore.note;
  const deRelvo = ignore.byRelvo;

  return (
    <div className="space-y-1.5 text-white">
      <div className="flex flex-wrap items-center gap-1.5">
        <Etiquette icon={EyeSlash} ton="ciel">
          {ignore.byRelvo ? "Ignorée par Relvo" : "Ignorée par vous"}
        </Etiquette>
        {ignore.nature ? (
          <BadgeNature nature={ignore.nature} canal={canal} ciel />
        ) : null}
      </div>
      {phrase ? (
        <p className="flex items-start gap-1.5 text-[12.5px] leading-[1.4]">
          {deRelvo ? (
            <RelvoLogo
              size={14}
              variant="inverted"
              title=""
              className="mt-[2px] flex-none text-relvo"
            />
          ) : null}
          <span className="min-w-0">{phrase}</span>
        </p>
      ) : null}
      {ignore.unimported ? (
        <p className="text-[12.5px] leading-[1.4] text-white/90">
          {compteLong(ignore.unimported)}
        </p>
      ) : null}
    </div>
  );
}
