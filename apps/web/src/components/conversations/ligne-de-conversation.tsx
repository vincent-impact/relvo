import {
  type Picto,
  Envelope,
  User,
  Users,
  WhatsappLogo,
} from "@/components/shared/picto";
import {
  type ConversationRowData,
  SUJETS_NOMMES,
  apercuDeLigne,
  etiquettesDIgnoree,
} from "@/lib/conversation-row";
import { initialsFor } from "@/lib/display";
import { folderVisual } from "@/lib/folders";
import { cn } from "@/lib/utils";

// LA LIGNE D'UNE CONVERSATION (M41.2, planche `C-Formes`) — une ligne en verre :
// à qui l'on parle (ses initiales, un groupe, un fil d'e-mails), PAR QUELLE
// BOÎTE et le dernier message ; puis, s'il y en a, la tâche qui attend et les
// sujets qu'elle nourrit, en puces à la couleur de leur activité. Non lue, son
// nom s'épaissit et un point le suit ; une mention y ajoute l'arobase. Ignorée,
// elle dit qui l'a fait taire et sa nature, à la place des sujets.
//
// Présentationnelle : elle ne navigue pas et ne se balaie pas — la liste la
// pose dans ce qui porte ces gestes. Les règles sont dans `lib/conversation-row`.

const BOITE: Record<string, Picto> = {
  email: Envelope,
  whatsapp: WhatsappLogo,
};

const TON_D_ETIQUETTE = {
  moi: "bg-vous-fond text-vous-texte",
  relvo: "bg-relvo-pale text-relvo-texte",
  neutre: "bg-fond-puce text-secondaire",
} as const;

function Disque({ data }: { data: ConversationRowData }) {
  // Le nom qu'on lit sur la ligne d'abord : l'interlocuteur d'une personne
  // qui n'a pas de fiche n'est qu'un numéro ou une adresse.
  const initiales =
    data.genre === "personne"
      ? (initialsFor(data.title) ?? initialsFor(data.interlocutorName))
      : null;
  const Icone =
    data.genre === "groupe" ? Users : data.genre === "fil" ? Envelope : User;
  return (
    <span
      aria-hidden
      className="grid size-10 flex-none place-items-center rounded-full bg-relvo-pale text-[14px] font-extrabold text-relvo-texte"
    >
      {initiales ?? <Icone className="size-5" />}
    </span>
  );
}

export function LigneDeConversation({
  data,
  className,
}: {
  data: ConversationRowData;
  className?: string;
}) {
  const nonLue = data.unreadCount > 0;
  const Boite = BOITE[data.channelType] ?? Envelope;
  return (
    <span
      className={cn(
        "verre flex items-start gap-3 rounded-(--rayon-ligne) py-2.5 pr-3.5 pl-3 text-left",
        className,
      )}
    >
      <Disque data={data} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5">
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span
              className={cn(
                "min-w-0 truncate text-[15px] leading-5 text-encre",
                nonLue ? "font-extrabold" : "font-bold",
              )}
            >
              {data.title}
            </span>
            {nonLue ? (
              <span
                role="img"
                aria-label={
                  data.unreadCount > 1
                    ? `${data.unreadCount} messages non lus`
                    : "Non lu"
                }
                className="size-[9px] flex-none rounded-full bg-relvo"
              />
            ) : null}
            {data.mentioned ? (
              <span
                role="img"
                aria-label="On vous y mentionne"
                className="grid size-[18px] flex-none place-items-center rounded-full bg-relvo text-[11px] leading-none font-extrabold text-white"
              >
                @
              </span>
            ) : null}
          </span>
          <span className="flex-none text-[12px] text-secondaire">
            {data.time}
          </span>
        </span>

        <span className="flex items-center gap-[5px] text-[13px] leading-[18px] text-secondaire">
          {/* L'adresse s'écrit en entier : elle cède la place quand elle est longue, sans chasser l'aperçu. */}
          <span className="flex max-w-[62%] min-w-0 flex-none items-center gap-1 text-[12px] font-bold">
            <Boite aria-hidden className="size-[13px] flex-none" />
            <span className="truncate">{data.boite}</span>
          </span>
          <span className="min-w-0 flex-1 truncate">
            · {apercuDeLigne(data)}
          </span>
        </span>

        {data.tache && !data.ignored ? (
          <span className="mt-[5px] flex items-center gap-1.5 text-[13px] leading-[18px] font-bold text-relvo-texte">
            {/* La case d'une tâche à faire, vide : elle ne se coche pas d'ici. */}
            <span
              aria-hidden
              className="size-[13px] flex-none rounded-[4px] border-2 border-current"
            />
            <span className="sr-only">Tâche à faire : </span>
            <span className="min-w-0 truncate">{data.tache}</span>
          </span>
        ) : null}

        {data.ignored && data.ignore ? (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {etiquettesDIgnoree(data.ignore, data.channelType).map((e) => (
              <span
                key={e.mot}
                className={cn(
                  "flex h-[22px] items-center rounded-full px-[9px] text-[11.5px] font-extrabold",
                  TON_D_ETIQUETTE[e.ton],
                )}
              >
                {e.mot}
              </span>
            ))}
          </span>
        ) : data.sujets.length > 0 ? (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {data.sujets.slice(0, SUJETS_NOMMES).map((s) => (
              <span
                key={s.id}
                className="flex h-[22px] max-w-full items-center rounded-[6px] border-l-4 bg-encre/6 pr-2 pl-[7px] text-[11.5px] font-bold text-encre"
                style={{
                  borderLeftColor: folderVisual({
                    slug: s.folderSlug,
                    color: s.folderColor,
                  }).color,
                }}
              >
                <span className="truncate">{s.title}</span>
              </span>
            ))}
            {data.sujets.length > SUJETS_NOMMES ? (
              <span className="flex h-[22px] items-center text-[11.5px] font-bold text-secondaire">
                +{data.sujets.length - SUJETS_NOMMES}
              </span>
            ) : null}
          </span>
        ) : null}
      </span>
    </span>
  );
}
