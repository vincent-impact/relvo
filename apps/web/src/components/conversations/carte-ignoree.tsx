import { type IgnoreData, libelleDeNature } from "@/lib/conversation-row";
import { motDeLIgnoree } from "@/lib/conversation-page";
import { compteLong } from "@/lib/trou";

// UNE CONVERSATION IGNORÉE LE DIT ELLE-MÊME (M42.8, planche `P-Ignoree`) — en
// tête de son fil, dans une carte en verre : par qui elle l'a été, ce que cela
// veut dire, pourquoi (la nature que Relvo lui a posée, la raison quand il y en
// a une), ce qu'elle n'importe plus depuis (M25.10), et le bouton qui la rend
// au travail. Elle n'a pas de zone de réponse : on n'y répond pas.

export function CarteIgnoree({
  ignore,
  canal,
  onReactiver,
  pending = false,
}: {
  ignore: IgnoreData | null;
  /** `email` | `whatsapp` — la nature se dit pour le canal. */
  canal: string;
  onReactiver: () => void;
  pending?: boolean;
}) {
  return (
    <section
      aria-label="Conversation ignorée"
      className="verre flex items-center gap-2.5 rounded-(--rayon-ligne) py-3 pr-2.5 pl-3.5"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-5 font-extrabold text-encre">
          {motDeLIgnoree(ignore?.byRelvo ?? false)}
        </p>
        <p className="text-[13px] leading-[18px] text-secondaire">
          Elle ne reçoit plus rien, et on n’y répond pas.
        </p>
        {ignore?.note ? (
          <p className="mt-1 text-[13px] leading-[18px] wrap-anywhere text-encre">
            {ignore.note}
          </p>
        ) : null}
        {ignore?.unimported ? (
          <p className="mt-1 text-[13px] leading-[18px] text-secondaire">
            {compteLong(ignore.unimported)}
          </p>
        ) : null}
        {ignore?.nature ? (
          <span className="mt-1.5 inline-flex h-[22px] items-center rounded-full bg-relvo-pale px-[9px] text-[11.5px] font-extrabold text-relvo-texte">
            {libelleDeNature(ignore.nature, canal)}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={onReactiver}
        className="pressable h-10 flex-none rounded-full px-3.5 text-[13px] font-extrabold text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)] disabled:opacity-50"
      >
        Réactiver
      </button>
    </section>
  );
}
