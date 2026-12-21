import { AttenteEntete, AttenteLigne } from "@/components/layout/attente";
import { MobileFrame } from "@/components/layout/mobile-frame";

// En attendant l'historique des échanges avec Relvo : sa rangée de tête, puis
// ses lignes.

export default function Loading() {
  return (
    <MobileFrame>
      <div aria-hidden className="flex min-h-0 flex-1 animate-pulse flex-col">
        <AttenteEntete />
        <div className="flex flex-col gap-1.5 px-4 pt-4">
          <AttenteLigne className="h-[52px]" />
          <AttenteLigne className="mt-3.5" />
          <AttenteLigne />
          <AttenteLigne />
        </div>
      </div>
    </MobileFrame>
  );
}
