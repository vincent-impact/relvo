import {
  AttenteEntete,
  AttenteLigne,
  AttenteTrait,
} from "@/components/layout/attente";
import { MobileFrame } from "@/components/layout/mobile-frame";

// En attendant les instructions qui valent partout : la rangée de tête, la
// phrase qui les présente, puis une ligne par instruction.

export default function Loading() {
  return (
    <MobileFrame>
      <div aria-hidden className="flex min-h-0 flex-1 animate-pulse flex-col">
        <AttenteEntete />
        <div className="flex flex-col gap-2 px-5 pt-5">
          <AttenteTrait className="w-full" />
          <AttenteTrait className="w-2/3" />
        </div>
        <div className="flex flex-col gap-1.5 px-4 pt-5">
          <AttenteLigne className="h-[52px]" />
          <AttenteLigne className="h-14" />
          <AttenteLigne className="h-14" />
        </div>
      </div>
    </MobileFrame>
  );
}
