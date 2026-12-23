import {
  type Picto,
  Envelope,
  User,
  Users,
  WhatsappLogo,
} from "@/components/shared/picto";
import { RetourDeFiche } from "@/components/subject/fiche-entete";
import {
  type GenreDeConversation,
  type QuiDeLaPage,
  disqueDeLaPage,
  ligneReduite,
  provenanceDeLaPage,
  sousTitreDeLaPage,
} from "@/lib/conversation-page";
import { type NatureCle, libelleDeNature } from "@/lib/conversation-row";
import { cn } from "@/lib/utils";

// L'EN-TÊTE DE LA PAGE D'UNE CONVERSATION (M42.1, planches `P-Fil`,
// `P-Plusieurs`, `P-WhatsApp`) — posé sur le fond de la page, sans ciel : le
// retour en verre, puis À QUI L'ON PARLE (son disque, son nom, qui c'est), PAR
// OÙ c'est arrivé (« Reçu sur contact@exemple.fr »), la NATURE que Relvo a posée, et UN
// MOT DE RELVO : de quoi parlent les derniers échanges. Le rang n'y est plus —
// la liste le dit. Les règles sont dans `lib/conversation-page.ts`.
//
// Défilée, la page n'en garde qu'une ligne (`EnteteReduit`, planche
// `P-Decision`) : le retour, le disque, le nom, et « Reçu sur … · nature ».

const BOITE: Record<string, Picto> = {
  email: Envelope,
  whatsapp: WhatsappLogo,
};

const PICTO_DU_GENRE: Record<GenreDeConversation, Picto> = {
  personne: User,
  groupe: Users,
  fil: Envelope,
};

/** Le disque de la conversation : des initiales, ou le pictogramme de son genre. */
function Disque({
  qui,
  reduit = false,
}: {
  qui: QuiDeLaPage;
  /** Dans la bande collée : plus petit, sur un fond violet pâle. */
  reduit?: boolean;
}) {
  const disque = disqueDeLaPage(qui);
  const Icone = "picto" in disque ? PICTO_DU_GENRE[disque.picto] : null;
  return (
    <span
      aria-hidden
      className={cn(
        "grid flex-none place-items-center rounded-full font-extrabold text-relvo-texte",
        reduit
          ? "size-9 bg-relvo-pale text-[13px]"
          : "size-12 bg-white text-[17px]",
      )}
    >
      {"initiales" in disque ? (
        disque.initiales
      ) : Icone ? (
        <Icone className={reduit ? "size-[18px]" : "size-[22px]"} />
      ) : null}
    </span>
  );
}

/** Une puce en verre de l'en-tête : la boîte, un participant. */
export const PUCE_D_ENTETE =
  "verre flex h-[30px] max-w-full items-center gap-1.5 rounded-full text-[12.5px] font-bold text-encre";

export function EnteteDeConversation({
  retour,
  action,
  qui,
  boite,
  canal,
  nature,
  participants,
  mot,
  children,
}: {
  /** Où la flèche ramène. */
  retour: string;
  /** Le bouton de droite : les autres actions. */
  action?: React.ReactNode;
  qui: QuiDeLaPage;
  /** Sa boîte : « contact@exemple.fr », « WhatsApp ». */
  boite: string;
  canal: string;
  /** La nature posée par Relvo — tue sur une conversation ignorée, qui la dit elle-même. */
  nature: NatureCle | null;
  /** Fil à plusieurs : une puce par participant. */
  participants?: React.ReactNode;
  /** Un mot de Relvo, ou rien. */
  mot: string | null;
  /** Ce que la page ajoute sous l'en-tête : un trou à relire. */
  children?: React.ReactNode;
}) {
  const Boite = BOITE[canal] ?? Envelope;
  const sousTitre = sousTitreDeLaPage(qui);
  return (
    <header
      style={{ paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)" }}
    >
      <div className="flex justify-between px-4">
        <RetourDeFiche href={retour} />
        {action}
      </div>

      <div className="flex items-center gap-3 px-5 pt-3">
        <Disque qui={qui} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em] wrap-anywhere text-encre">
            {qui.titre}
          </h1>
          {sousTitre ? (
            <p className="truncate text-[13px] leading-[18px] text-secondaire">
              {sousTitre}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 px-5 pt-2.5">
        <span className={cn(PUCE_D_ENTETE, "pr-3 pl-2.5")}>
          <Boite aria-hidden className="size-[15px] flex-none" />
          <span className="truncate">{provenanceDeLaPage(boite, canal)}</span>
        </span>
        {nature ? (
          <span className="flex h-[30px] items-center rounded-full bg-relvo-pale px-3 text-[12.5px] font-extrabold text-relvo-texte">
            {libelleDeNature(nature, canal)}
          </span>
        ) : null}
      </div>

      {participants ? (
        <div className="flex flex-wrap gap-2 px-5 pt-2">{participants}</div>
      ) : null}

      {mot ? (
        <div className="verre mx-4 mt-3 rounded-(--rayon-ligne) px-3.5 pt-2.5 pb-3">
          <p className="text-[12px] leading-[18px] font-extrabold text-relvo-texte">
            Relvo
          </p>
          <p className="text-[14px] leading-5 text-encre">{mot}</p>
        </div>
      ) : null}

      {children ? <div className="mx-4 mt-3">{children}</div> : null}
    </header>
  );
}

/** Ce que la bande collée garde de l'en-tête, entre le retour et les autres actions. */
export function EnteteReduit({
  retour,
  action,
  qui,
  boite,
  canal,
  nature,
}: {
  retour: string;
  action?: React.ReactNode;
  qui: QuiDeLaPage;
  boite: string;
  canal: string;
  nature: NatureCle | null;
}) {
  return (
    <>
      <RetourDeFiche href={retour} />
      <Disque qui={qui} reduit />
      <div className="min-w-0 flex-1">
        {/* Le nom de la page, tant que celui de l'en-tête est sorti : un seul
            se lit à la fois. */}
        <h1 className="truncate text-[16px] leading-5 font-extrabold text-encre">
          {qui.titre}
        </h1>
        <p className="truncate text-[12px] leading-4 text-secondaire">
          {ligneReduite(boite, canal, nature)}
        </p>
      </div>
      {action ? <div className="flex-none">{action}</div> : null}
    </>
  );
}
