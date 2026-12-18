import Link from "next/link";
import type { MessageTrouve } from "@relvo/db";
import { FileBlank, User } from "@/components/shared/picto";
import { initialsFor } from "@/lib/display";
import { jourCourt } from "@/lib/echange-fil";

// UN MESSAGE QUE RELVO A RETROUVÉ (M43.5, planche `R-Messages`) — une carte de
// verre : qui l'a écrit et quand, son objet, ses premiers mots, ses pièces
// jointes nommées. Seuls les messages qu'il DÉSIGNE se montrent ainsi (R19) ;
// ses recherches, elles, tiennent en une ligne grise. La carte mène AU message
// — sa conversation s'ouvre dessus —, et le retour ramène d'où l'on vient.

function MessageRetrouve({
  message: m,
  from,
}: {
  message: MessageTrouve;
  from: string;
}) {
  const nom = m.sens === "sortant" ? "Moi" : (m.expediteur ?? "Externe");
  const initiales = m.sens === "sortant" ? null : initialsFor(m.expediteur);
  return (
    <Link
      href={`/conversations/${m.conversationId}?${new URLSearchParams({
        message: m.id,
        from,
      }).toString()}`}
      className="verre flex flex-col rounded-(--rayon-ligne) pt-2.5 pr-3.5 pb-3 pl-3 transition-transform duration-(--dur-presse) active:translate-y-px"
    >
      <span className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="grid size-[30px] flex-none place-items-center rounded-full bg-relvo-pale text-[10px] font-extrabold text-relvo-texte"
        >
          {initiales ?? <User className="size-4" />}
        </span>
        <span className="min-w-0 flex-1 truncate text-[14px] leading-[18px] font-bold text-encre">
          {nom}
        </span>
        <span className="flex-none text-[12px] text-secondaire">
          {jourCourt(m.recuLe)}
        </span>
      </span>
      {m.objet ? (
        <span className="mt-2 block text-[14px] leading-5 font-extrabold text-encre">
          {m.objet}
        </span>
      ) : null}
      {m.extrait ? (
        <span className="mt-1 line-clamp-3 text-[14px] leading-[21px] text-encre">
          {m.extrait}
        </span>
      ) : null}
      {m.pieces?.length ? (
        <span className="mt-2 flex flex-wrap gap-1.5">
          {m.pieces.map((nomDePiece, i) => (
            <span
              key={i}
              className="flex h-[34px] max-w-full items-center gap-1.5 rounded-[10px] bg-white pr-3 pl-2 text-[12.5px] font-bold text-encre"
            >
              <FileBlank aria-hidden className="size-4 flex-none text-relvo" />
              <span className="truncate">{nomDePiece}</span>
            </span>
          ))}
        </span>
      ) : null}
    </Link>
  );
}

export function MessagesRetrouves({
  messages,
  from,
}: {
  messages: MessageTrouve[];
  /** La page où le retour ramène. */
  from: string;
}) {
  if (messages.length === 0) return null;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        {messages.map((m) => (
          <MessageRetrouve key={m.id} message={m} from={from} />
        ))}
      </div>
      <p className="text-[12px] leading-[18px] text-secondaire">
        {messages.length > 1
          ? "Un appui ouvre un message dans sa conversation."
          : "Un appui ouvre le message dans sa conversation."}
      </p>
    </>
  );
}
