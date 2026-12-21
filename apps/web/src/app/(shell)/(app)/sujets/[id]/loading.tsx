import {
  AttenteEntete,
  AttenteLigne,
  AttenteTrait,
} from "@/components/layout/attente";
import { EcranTransition } from "@/components/layout/ecran-transition";

// En attendant la fiche d'un sujet : sa silhouette, dans sa matière — la
// flèche et le menu, où il est rangé, son intitulé, ses onglets, puis ses
// premières lignes.

export default function Loading() {
  return (
    <EcranTransition>
      <main
        aria-hidden
        className="fond-halos min-h-0 flex-1 animate-pulse overflow-hidden"
      >
        <AttenteEntete nom={false} boutons={1} />
        <div className="flex flex-col items-start gap-2.5 px-5 pt-3.5">
          <span className="verre block h-9 w-44 rounded-(--rayon-pilule)" />
          <AttenteTrait className="h-7 w-4/5" />
          <AttenteTrait className="w-2/5" />
        </div>
        <div className="mt-6 flex gap-6 border-b border-encre/10 px-5 pb-3.5">
          <AttenteTrait className="w-16" />
          <AttenteTrait className="w-24" />
          <AttenteTrait className="w-20" />
        </div>
        <div className="flex flex-col gap-1.5 px-4 pt-4">
          <AttenteLigne className="h-24" />
          <AttenteLigne />
          <AttenteLigne />
          <AttenteLigne />
        </div>
      </main>
    </EcranTransition>
  );
}
