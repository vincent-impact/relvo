import {
  type Picto,
  Bank,
  Briefcase,
  Buildings,
  Calculator,
  CalendarDots,
  ChartBar,
  ClipboardText,
  Factory,
  Files,
  Flask,
  Folder,
  ForkKnife,
  Gavel,
  Gear,
  Gift,
  GlobeHemisphereWest,
  GraduationCap,
  Handshake,
  HardHat,
  Heart,
  House,
  IdentificationBadge,
  Key,
  Laptop,
  Lifebuoy,
  Lightbulb,
  MapPin,
  Megaphone,
  Money,
  Package,
  Receipt,
  Rocket,
  Scales,
  ShareNetwork,
  ShieldCheck,
  ShoppingCart,
  Snowflake,
  Storefront,
  Target,
  Truck,
  Users,
  Warning,
  Wrench,
} from "@/components/shared/picto";
import { iconeDuNom } from "@relvo/db/icone-de-dossier";
import {
  PREFIXE_COULEUR_ACTIVITE,
  couleurActivite,
  estCouleurDActivite,
} from "@/lib/activites";

// Présentation des domaines (« domaines de la mémoire de Relvo ») : couleur de
// rail/icône et glyphe (Direction B, règle « colour = domain »).
//
// Source de vérité : les clés `color` / `icon` stockées sur le Folder (logo
// choisi par l'utilisateur, cf. palette + icônes curées ci-dessous). À défaut,
// repli sur le mapping par slug (domaines du seed), puis sur un neutre.

export type FolderVisual = {
  /** La BANDE du domaine (CSS, vive) : sur la tranche d'une carte ou d'une ligne. */
  color: string;
  /** Le TEXTE du domaine (CSS, foncé, ≥ 4.5:1 sur blanc) : son nom en capitales condensées. */
  text: string;
  icon: Picto;
};

// ── Palette curée (8 teintes) — clés stockées en base ────────────────────────
// Les VALEURS vivent dans globals.css (`--domaine-<clé>`, et `--domaine-<clé>-texte`
// pour le nom du domaine sur blanc) : ici, seules les clés stockées en base.
// Aucun domaine n'est violet — la livrée est violette, la clé « purple » rend
// une prune — pour ne pas confondre un domaine avec Relvo.
export const FOLDER_COLORS: { key: string; value: string }[] = [
  { key: "blue", value: "var(--domaine-blue)" },
  { key: "teal", value: "var(--domaine-teal)" },
  { key: "green", value: "var(--domaine-green)" },
  { key: "lime", value: "var(--domaine-lime)" },
  { key: "amber", value: "var(--domaine-amber)" },
  { key: "red", value: "var(--domaine-red)" },
  { key: "purple", value: "var(--domaine-purple)" },
  { key: "pink", value: "var(--domaine-pink)" },
];
const COLOR_BY_KEY: Record<string, string> = Object.fromEntries(
  FOLDER_COLORS.map((c) => [c.key, c.value]),
);

// ── Jeu d'icônes curé — clés stockées en base ────────────────────────────────
// Une grille pleine, sept par rangée, rangée par famille : les gens, l'argent
// et le droit, les marchandises et les lieux, la technique, la conduite, le
// reste. Un dossier auquel on n'a pas choisi
// d'icône reçoit celle que son titre appelle (`iconeDuNom`, dans le domaine) :
// toute clé que cette règle rend est ici — tenu par `construction.test.ts`.
export const FOLDER_ICONS: { key: string; icon: Picto; nom: string }[] = [
  { key: "files", icon: Files, nom: "Papiers" },
  { key: "users", icon: Users, nom: "Personnes" },
  { key: "badge", icon: IdentificationBadge, nom: "Badge" },
  { key: "handshake", icon: Handshake, nom: "Poignée de main" },
  { key: "briefcase", icon: Briefcase, nom: "Mallette" },
  { key: "target", icon: Target, nom: "Cible" },
  { key: "megaphone", icon: Megaphone, nom: "Mégaphone" },
  { key: "banknote", icon: Money, nom: "Billet" },
  { key: "calculator", icon: Calculator, nom: "Calculatrice" },
  { key: "receipt", icon: Receipt, nom: "Reçu" },
  { key: "bank", icon: Bank, nom: "Banque" },
  { key: "scale", icon: Scales, nom: "Balance" },
  { key: "gavel", icon: Gavel, nom: "Marteau" },
  { key: "shield", icon: ShieldCheck, nom: "Bouclier" },
  { key: "boxes", icon: Package, nom: "Colis" },
  { key: "cart", icon: ShoppingCart, nom: "Chariot" },
  { key: "truck", icon: Truck, nom: "Camion" },
  { key: "storefront", icon: Storefront, nom: "Boutique" },
  { key: "pin", icon: MapPin, nom: "Repère" },
  { key: "building", icon: Buildings, nom: "Immeubles" },
  { key: "key", icon: Key, nom: "Clé" },
  { key: "gear", icon: Gear, nom: "Roue dentée" },
  { key: "wrench", icon: Wrench, nom: "Clé à molette" },
  { key: "hardhat", icon: HardHat, nom: "Casque de chantier" },
  { key: "factory", icon: Factory, nom: "Usine" },
  { key: "utensils", icon: ForkKnife, nom: "Couverts" },
  { key: "snowflake", icon: Snowflake, nom: "Flocon" },
  { key: "flask", icon: Flask, nom: "Fiole" },
  { key: "laptop", icon: Laptop, nom: "Ordinateur" },
  { key: "chart", icon: ChartBar, nom: "Graphique" },
  { key: "clipboard", icon: ClipboardText, nom: "Relevé" },
  { key: "rocket", icon: Rocket, nom: "Fusée" },
  { key: "lightbulb", icon: Lightbulb, nom: "Ampoule" },
  { key: "graduation", icon: GraduationCap, nom: "Toque" },
  { key: "network", icon: ShareNetwork, nom: "Réseau" },
  { key: "calendar", icon: CalendarDots, nom: "Calendrier" },
  { key: "globe", icon: GlobeHemisphereWest, nom: "Globe" },
  { key: "lifebuoy", icon: Lifebuoy, nom: "Bouée" },
  { key: "warning", icon: Warning, nom: "Alerte" },
  { key: "heart", icon: Heart, nom: "Cœur" },
  { key: "house", icon: House, nom: "Maison" },
  { key: "gift", icon: Gift, nom: "Cadeau" },
];
const ICON_BY_KEY: Record<string, Picto> = Object.fromEntries(
  FOLDER_ICONS.map((i) => [i.key, i.icon]),
);

/**
 * L'icône d'un dossier qu'on est en train d'écrire : celle qu'on a touchée
 * dans la grille, sinon celle que son titre appelle — la même que le domaine
 * posera à sa création.
 */
export function iconeDuDossierEcrit(
  nom: string,
  choisie: string | null,
): string | null {
  return choisie ?? iconeDuNom(nom);
}

// Repli par slug (domaines du seed sans logo explicite) — les couleurs de la
// direction : Fournisseurs orange, Équipe vert, Administration bleu, Clients
// rouge, Production sarcelle, Communication rose.
const BY_SLUG: Record<string, { color: string; icon: Picto }> = {
  fournisseurs: { color: "var(--domaine-orange)", icon: Package },
  rh: { color: COLOR_BY_KEY.green, icon: Users },
  juridique: { color: COLOR_BY_KEY.blue, icon: Gavel },
  business: { color: COLOR_BY_KEY.red, icon: Buildings },
  production: { color: COLOR_BY_KEY.teal, icon: Snowflake },
  communication: { color: COLOR_BY_KEY.pink, icon: Megaphone },
  general: { color: "var(--domaine-neutre)", icon: Folder },
};

const FALLBACK = { color: "var(--domaine-neutre)", icon: Folder };

/**
 * La variante TEXTE d'une couleur de bande : `var(--domaine-x)` →
 * `var(--domaine-x-texte)`. Une couleur d'ACTIVITÉ n'est jamais un texte
 * (`01-tokens.md`) : son nom s'écrit à l'encre.
 */
export function folderTextColor(color: string): string {
  if (estCouleurDActivite(color)) return "var(--encre)";
  return color.replace(/^var\((--domaine-[a-z]+)\)$/, "var($1-texte)");
}

/**
 * Couleur résolue depuis une clé de palette (ou null si inconnue/absente). La
 * clé d'une ACTIVITÉ arrive préfixée (M36.11) : ce qu'on présente a alors une
 * activité, et sa couleur est la sienne — jamais la teinte d'un dossier qui
 * porterait la même clé.
 */
export function folderColorFromKey(key?: string | null): string | null {
  if (!key) return null;
  if (key.startsWith(PREFIXE_COULEUR_ACTIVITE)) {
    return couleurActivite(key.slice(PREFIXE_COULEUR_ACTIVITE.length));
  }
  return COLOR_BY_KEY[key] ?? null;
}

type FolderLike = {
  slug?: string | null;
  color?: string | null;
  icon?: string | null;
};

/**
 * Visuel d'un domaine. Accepte soit un slug (rétrocompat), soit un objet
 * `{ slug, color, icon }` portant les clés stockées (logo personnalisé).
 */
export function folderVisual(arg?: string | null | FolderLike): FolderVisual {
  const f: FolderLike =
    typeof arg === "string" || arg == null ? { slug: arg } : arg;
  const color =
    folderColorFromKey(f.color) ??
    (f.slug ? BY_SLUG[f.slug]?.color : undefined) ??
    FALLBACK.color;
  const icon =
    (f.icon ? ICON_BY_KEY[f.icon] : undefined) ??
    (f.slug ? BY_SLUG[f.slug]?.icon : undefined) ??
    FALLBACK.icon;
  return { color, text: folderTextColor(color), icon };
}
