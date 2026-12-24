import type { ComponentType, CSSProperties } from "react";
import type { Icon } from "@phosphor-icons/react";
import * as P from "@phosphor-icons/react/dist/ssr";

// Les PICTOGRAMMES de l'application — « icônes pleines », socle verrouillé par
// le dirigeant (design-system/00-brief-da §5). Tout pictogramme vient d'ici,
// en graisse « fill » de Phosphor, jamais de lucide : un cerveau, une jauge,
// une prise ne se dessinent pas à la main, et un trait de 2 px au milieu
// d'icônes pleines se voit. Les quatre icônes du dock restent dessinées dans
// `layout/dock-icons.tsx`, telles que validées.
//
// lucide ne sert plus qu'aux GLYPHES — chevron, croix, plus, coche, flèches de
// rotation, loader — qui n'ont pas de version pleine parce qu'ils SONT un trait.
// La ligne de partage est tenue par `test/design-tokens.test.ts`.
//
// Entrée `dist/ssr` : des composants sans contexte React, rendus à l'identique
// par un Server Component et par un Client Component. La graisse est posée ICI,
// une fois : un appelant ne la choisit pas, il ne peut donc pas l'oublier.

export type PictoProps = {
  className?: string;
  /** Taille en px quand aucune classe ne la fixe ; `size-*` de Tailwind prime. */
  size?: number;
  style?: CSSProperties;
  title?: string;
  "aria-hidden"?: boolean | "true" | "false";
  "aria-label"?: string;
};

/** Le type d'une prop `icon` : un pictogramme d'ici ou un glyphe lucide. */
export type Picto = ComponentType<PictoProps>;

function plein(Forme: Icon, name: string): Picto {
  function Pictogramme(props: PictoProps) {
    return <Forme weight="fill" {...props} />;
  }
  Pictogramme.displayName = `Picto(${name})`;
  return Pictogramme;
}

/**
 * L'exception AU TRAIT, tranchée par le dirigeant pour l'arbre de la page
 * Sujets (M28) : le dossier de premier niveau est plein, ses dossiers et ses
 * sujets sont au trait — la graisse dit le niveau. La refonte y ajoute ce que
 * ses planches dessinent au trait, écran par écran.
 */
function auTrait(Forme: Icon, name: string): Picto {
  function Pictogramme(props: PictoProps) {
    return <Forme weight="bold" {...props} />;
  }
  Pictogramme.displayName = `Picto(${name}, au trait)`;
  return Pictogramme;
}
export const FolderTrait = auTrait(P.Folder, "Folder");
export const FolderDashedTrait = auTrait(P.FolderDashed, "FolderDashed");
export const FileTextTrait = auTrait(P.FileText, "FileText");
/** Le micro de l'échange (M43.8) : au trait sur les planches `R-Nouveau` et `R-Ecoute`. */
export const MicrophoneTrait = auTrait(P.Microphone, "Microphone");
/** Le crayon d'une instruction (M43.7) : au trait sur la planche `R-Instructions`. */
export const PencilSimpleTrait = auTrait(P.PencilSimple, "PencilSimple");
/** Les personnes de l'annuaire (M44.5) : au trait sur les planches `M-Contacts*`. */
export const UsersTrait = auTrait(P.Users, "Users");
/** La fiche d'un contact (M44.7) : au trait sur la planche `M-Contact`. */
export const ChatTrait = auTrait(P.Chat, "Chat");
export const EnvelopeTrait = auTrait(P.EnvelopeSimple, "EnvelopeSimple");
export const PhoneTrait = auTrait(P.Phone, "Phone");
/** Ce qui demande l'attention (M44.1) : au trait sur la planche `M-Menu-Alerte`. */
export const WarningCircleTrait = auTrait(P.WarningCircle, "WarningCircle");
export const InfoTrait = auTrait(P.Info, "Info");
export const BellTrait = auTrait(P.Bell, "Bell");
export const ClockTrait = auTrait(P.Clock, "Clock");
export const ShieldCheckTrait = auTrait(P.ShieldCheck, "ShieldCheck");
export const CheckTrait = auTrait(P.Check, "Check");

// Le chrome et le menu
export const Brain = plein(P.Brain, "Brain");
export const Users = plein(P.Users, "Users");
export const User = plein(P.User, "User");
export const Plug = plein(P.Plug, "Plug");
export const SlidersHorizontal = plein(
  P.SlidersHorizontal,
  "SlidersHorizontal",
);
export const Gauge = plein(P.Gauge, "Gauge");
export const MagnifyingGlass = plein(P.MagnifyingGlass, "MagnifyingGlass");
export const SignOut = plein(P.SignOut, "SignOut");
export const DeviceMobile = plein(P.DeviceMobile, "DeviceMobile");
export const Flask = plein(P.Flask, "Flask");
/** Le backoffice (M21) : l'entrée du menu pour les administrateurs, et le retour à l'application. */
export const ShieldCheck = plein(P.ShieldCheck, "ShieldCheck");
export const House = plein(P.House, "House");

// Les canaux et les contacts
export const Envelope = plein(P.Envelope, "Envelope");
export const Phone = plein(P.Phone, "Phone");
export const WhatsappLogo = plein(P.WhatsappLogo, "WhatsappLogo");
export const Buildings = plein(P.Buildings, "Buildings");
export const LinkSimple = plein(P.LinkSimple, "LinkSimple");
export const ArrowsMerge = plein(P.ArrowsMerge, "ArrowsMerge");
export const DotsThree = plein(P.DotsThreeOutline, "DotsThree");
/** La poignée d'une ligne qui se déplace : six points. */
export const DotsSixVertical = plein(P.DotsSixVertical, "DotsSixVertical");
export const MinusCircle = plein(P.MinusCircle, "MinusCircle");

// La fiche, les tâches, les marqueurs
export const ListChecks = plein(P.ListChecks, "ListChecks");
export const ChatsCircle = plein(P.ChatsCircle, "ChatsCircle");
/** Les actions d'une tâche (M38.3) : ouvrir le message, décider. */
export const Chat = plein(P.Chat, "Chat");
export const ArrowsSplit = plein(P.ArrowsSplit, "ArrowsSplit");
export const FileText = plein(P.FileText, "FileText");
/** Une pièce qu'on ouvre (recette R18) : le classeur, « Ouvrir avec… », « Télécharger ». */
export const Table = plein(P.Table, "Table");
export const Export = plein(P.Export, "Export");
export const DownloadSimple = plein(P.DownloadSimple, "DownloadSimple");
/** Les familles de fichiers (`PieceIcone`) : une forme par type, la couleur confirme. */
export const FilePdf = plein(P.FilePdf, "FilePdf");
export const PresentationChart = plein(
  P.PresentationChart,
  "PresentationChart",
);
export const ImageSquare = plein(P.Image, "ImageSquare");
export const Waveform = plein(P.Waveform, "Waveform");
export const FilmStrip = plein(P.FilmStrip, "FilmStrip");
export const FileZip = plein(P.FileZip, "FileZip");
export const FileBlank = plein(P.File, "FileBlank");
export const ClockCounterClockwise = plein(
  P.ClockCounterClockwise,
  "ClockCounterClockwise",
);
export const Hourglass = plein(P.Hourglass, "Hourglass");
export const Sparkle = plein(P.Sparkle, "Sparkle");
export const CalendarBlank = plein(P.CalendarBlank, "CalendarBlank");
export const CalendarDots = plein(P.CalendarDots, "CalendarDots");
export const Clock = plein(P.Clock, "Clock");
export const PencilSimple = plein(P.PencilSimple, "PencilSimple");
export const FloppyDisk = plein(P.FloppyDisk, "FloppyDisk");
export const Trash = plein(P.Trash, "Trash");
/** Ce qui se voit sans se prendre : une couleur qu'une autre activité porte. */
export const Lock = plein(P.Lock, "Lock");
export const CheckCircle = plein(P.CheckCircle, "CheckCircle");
export const EyeSlash = plein(P.EyeSlash, "EyeSlash");
export const Eye = plein(P.Eye, "Eye");
export const FolderOpen = plein(P.FolderOpen, "FolderOpen");
export const ArrowBendUpLeft = plein(P.ArrowBendUpLeft, "ArrowBendUpLeft");

// Les composers
export const Paperclip = plein(P.Paperclip, "Paperclip");
export const PaperPlaneRight = plein(P.PaperPlaneRight, "PaperPlaneRight");

// Les domaines (clés stockées sur le Folder, lib/folders.ts)
export const Package = plein(P.Package, "Package");
export const Scales = plein(P.Scales, "Scales");
export const Gavel = plein(P.Gavel, "Gavel");
export const Snowflake = plein(P.Snowflake, "Snowflake");
export const Megaphone = plein(P.Megaphone, "Megaphone");
export const Truck = plein(P.Truck, "Truck");
export const ForkKnife = plein(P.ForkKnife, "ForkKnife");
export const Money = plein(P.Money, "Money");
export const Wrench = plein(P.Wrench, "Wrench");
export const Bank = plein(P.Bank, "Bank");
export const Handshake = plein(P.Handshake, "Handshake");
export const Receipt = plein(P.Receipt, "Receipt");
export const GraduationCap = plein(P.GraduationCap, "GraduationCap");
export const GlobeHemisphereWest = plein(
  P.GlobeHemisphereWest,
  "GlobeHemisphereWest",
);
export const Storefront = plein(P.Storefront, "Storefront");
export const Gear = plein(P.Gear, "Gear");
export const ChartBar = plein(P.ChartBar, "ChartBar");
export const Warning = plein(P.Warning, "Warning");
export const Heart = plein(P.Heart, "Heart");
export const Files = plein(P.Files, "Files");
export const Laptop = plein(P.Laptop, "Laptop");
export const Calculator = plein(P.Calculator, "Calculator");
export const IdentificationBadge = plein(
  P.IdentificationBadge,
  "IdentificationBadge",
);
export const Target = plein(P.Target, "Target");
export const Lightbulb = plein(P.Lightbulb, "Lightbulb");
export const Rocket = plein(P.Rocket, "Rocket");
export const Key = plein(P.Key, "Key");
export const Lifebuoy = plein(P.Lifebuoy, "Lifebuoy");
export const ShoppingCart = plein(P.ShoppingCart, "ShoppingCart");
export const ShareNetwork = plein(P.ShareNetwork, "ShareNetwork");
export const Gift = plein(P.Gift, "Gift");
export const Factory = plein(P.Factory, "Factory");
export const HardHat = plein(P.HardHat, "HardHat");
export const ClipboardText = plein(P.ClipboardText, "ClipboardText");
export const MapPin = plein(P.MapPin, "MapPin");
export const Folder = plein(P.Folder, "Folder");
// Les onglets d'un dossier (M27.3) : ses sujets (la corbeille à courrier),
// ses instructions (la note), ses connaissances (le livre ouvert).
export const Tray = plein(P.Tray, "Tray");
export const Tag = plein(P.Tag, "Tag");
export const Note = plein(P.Note, "Note");
export const BookOpen = plein(P.BookOpen, "BookOpen");

// Ce qui se dit d'une conversation ignorée : « Sans avis », et la NATURE (de
// quoi il s'agit), chacune son pictogramme (`lib/conversation-row.ts`).
export const Question = plein(P.Question, "Question");
export const Briefcase = plein(P.Briefcase, "Briefcase");
export const Robot = plein(P.Robot, "Robot");
export const ShieldWarning = plein(P.ShieldWarning, "ShieldWarning");
