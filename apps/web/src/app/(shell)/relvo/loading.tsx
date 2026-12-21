import {
  AttenteEntete,
  AttenteLigne,
  AttenteTrait,
} from "@/components/layout/attente";
import { MobileFrame } from "@/components/layout/mobile-frame";

// En attendant le portail de Relvo : sa tête — la croix, son nom, l'historique
// et les instructions —, ce qu'il demande, puis la place de l'échange.

export default function Loading() {
  return (
    <MobileFrame>
      <div aria-hidden className="flex min-h-0 flex-1 animate-pulse flex-col">
        <AttenteEntete boutons={2} />
        <div className="flex flex-col gap-1.5 px-4 pt-5">
          <AttenteTrait className="mb-1.5 ml-1 w-36" />
          <AttenteLigne className="h-14" />
          <AttenteLigne className="h-14" />
        </div>
        <div className="flex flex-col gap-3 px-5 pt-8">
          <AttenteTrait className="h-6 w-3/4" />
          <AttenteTrait className="w-1/2" />
        </div>
      </div>
    </MobileFrame>
  );
}
