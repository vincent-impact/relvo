"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { BoiteDeConversations, ConversationRangs } from "@relvo/db";
import { FiltresDeConversationsSheet } from "@/components/conversations/filtres-de-conversations";
import { IndicatorTabs } from "@/components/shared/indicator-tabs";
import { BoutonFiltres, PastilleFiltre } from "@/components/shared/recherche";
import {
  type FiltresDeConversations,
  type RangDeConversations,
  type RegardSurConversations,
  adresseDesConversations,
  filtresPoses,
} from "@/lib/conversations";

// CE QU'ON REGARDE DANS LES CONVERSATIONS — le rang, en trois positions, puis
// les FILTRES (M41.4, planches `C-Filtres`, `C-Filtre-Actif`) : un bouton ouvre
// la feuille, et ce qui est posé se lit en pastilles, chacune se retirant
// d'un toucher. Tout vit dans l'adresse : changer de regard est une
// navigation, et c'est la base qui filtre.

export function ConversationFilters({
  regard,
  boites,
  rangs,
}: {
  regard: RegardSurConversations;
  boites: readonly BoiteDeConversations[];
  rangs: ConversationRangs;
}) {
  const router = useRouter();
  const [feuille, setFeuille] = useState(false);
  const poses = filtresPoses(regard.filtres, boites);
  const restants = {
    "a-traiter": rangs.aTraiter,
    "a-classer": rangs.aClasser,
    ignorees: rangs.ignorees,
  }[regard.rang];

  /** Changer de rang : une autre liste, on y arrive par le haut. */
  const ouvrir = (rang: RangDeConversations) =>
    router.push(adresseDesConversations({ ...regard, rang }));
  /** Poser ou retirer un filtre : la même liste, restreinte — sans remonter. */
  const filtrer = (filtres: Partial<FiltresDeConversations>) =>
    router.replace(
      adresseDesConversations({
        ...regard,
        filtres: { ...regard.filtres, ...filtres },
      }),
      { scroll: false },
    );

  return (
    <>
      <IndicatorTabs<RangDeConversations>
        value={regard.rang}
        onChange={ouvrir}
        tabs={[
          { key: "a-traiter", label: "à traiter", count: rangs.aTraiter },
          { key: "a-classer", label: "à classer", count: rangs.aClasser },
          { key: "ignorees", label: "ignorées", count: rangs.ignorees },
        ]}
      />

      <div className="flex items-start gap-2 px-5 pt-3 pb-0.5">
        <div
          role="group"
          aria-label="Filtres posés"
          className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-2"
        >
          {poses.map((f) => (
            <PastilleFiltre
              key={f.cle}
              onRetirer={() => filtrer({ [f.cle]: null })}
            >
              {f.mot}
            </PastilleFiltre>
          ))}
        </div>
        <BoutonFiltres poses={poses.length} onClick={() => setFeuille(true)} />
      </div>

      <FiltresDeConversationsSheet
        open={feuille}
        onOpenChange={setFeuille}
        filtres={regard.filtres}
        onFiltrer={filtrer}
        boites={boites}
        restants={restants}
      />
    </>
  );
}
