"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BoiteDeConversations, ConversationRangs } from "@relvo/db";
import { FiltresDeConversationsSheet } from "@/components/conversations/filtres-de-conversations";
import { IndicatorTabs } from "@/components/shared/indicator-tabs";
import {
  BarreRecherche,
  BoutonFiltres,
  PastilleFiltre,
} from "@/components/shared/recherche";
import { SuggestionsDeRecherche } from "@/components/shared/suggestions-de-recherche";
import {
  type FiltresDeConversations,
  type NomsDesFiltres,
  type RangDeConversations,
  type RegardSurConversations,
  DELAI_DE_RECHERCHE_MS,
  adresseDesConversations,
  filtresPoses,
} from "@/lib/conversations";
import type { Suggestion } from "@/lib/sujets";

// CE QU'ON REGARDE DANS LES CONVERSATIONS — le rang, en trois positions, puis
// LA RECHERCHE (M41.3, planches `C-Recherche`, `C-Recherche-Dossier`) et LES
// FILTRES (M41.4, planches `C-Filtres`, `C-Filtre-Actif`) : on tape un contact,
// un sujet ou un dossier, et ce que la page reconnaît se choisit ; un bouton
// ouvre la feuille des filtres ; ce qui est posé se lit en pastilles, chacune
// se retirant d'un toucher. Tout vit dans l'adresse : changer de regard est
// une navigation, et c'est la base qui cherche et qui filtre.

export function ConversationFilters({
  regard,
  boites,
  rangs,
  noms,
  propositions,
}: {
  regard: RegardSurConversations;
  boites: readonly BoiteDeConversations[];
  rangs: ConversationRangs;
  /** Le nom de ce que la recherche a fait choisir, pour ses pastilles. */
  noms: NomsDesFiltres;
  /** Ce que la recherche reconnaît dans ce qu'on tape (`suggestions`). */
  propositions: readonly Suggestion[];
}) {
  const router = useRouter();
  const [feuille, setFeuille] = useState(false);
  const poses = filtresPoses(regard.filtres, boites, noms);
  const restants = {
    "a-traiter": rangs.aTraiter,
    "a-classer": rangs.aClasser,
    ignorees: rangs.ignorees,
  }[regard.rang];

  // Le regard le plus récent, pour ce qui part après un délai.
  const dernier = useRef(regard);
  useEffect(() => {
    dernier.current = regard;
  });
  /** La même liste, restreinte autrement — sans remonter la page. */
  const regarder = (suite: Partial<RegardSurConversations>) => {
    const adresse = adresseDesConversations({ ...dernier.current, ...suite });
    router.replace(adresse, { scroll: false });
  };

  /** Changer de rang : une autre liste, on y arrive par le haut. */
  const ouvrir = (rang: RangDeConversations) =>
    router.push(adresseDesConversations({ ...regard, rang }));
  /** Poser ou retirer un filtre. */
  const filtrer = (filtres: Partial<FiltresDeConversations>) =>
    regarder({ filtres: { ...dernier.current.filtres, ...filtres } });

  // LA RECHERCHE (M41.3) : ce qu'on tape se lit aussitôt dans le champ, et
  // part vers l'adresse un instant après la dernière lettre — la base cherche,
  // et la page revient avec la liste et ce qu'elle reconnaît.
  const [texte, setTexte] = useState(regard.q);
  const delai = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(delai.current), []);
  function chercher(q: string, toutDeSuite = false) {
    setTexte(q);
    clearTimeout(delai.current);
    if (toutDeSuite || q === "") regarder({ q });
    else {
      delai.current = setTimeout(() => regarder({ q }), DELAI_DE_RECHERCHE_MS);
    }
  }
  /** Choisir ce que la recherche propose : un filtre exact, et le champ se vide. */
  function choisir(s: Suggestion) {
    setTexte("");
    clearTimeout(delai.current);
    regarder({
      q: "",
      filtres: {
        ...dernier.current.filtres,
        [s.genre === "sujet" ? "nourrit" : s.genre]: s.id,
      },
    });
  }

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

      <div className="flex flex-col px-5 pt-3.5">
        <div className="flex items-center gap-2">
          <BarreRecherche
            value={texte}
            onValueChange={chercher}
            onSubmit={(q) => chercher(q, true)}
            placeholder="Contact, sujet ou dossier"
            label="Rechercher une conversation par contact, sujet ou dossier"
          />
          <BoutonFiltres
            poses={poses.length}
            onClick={() => setFeuille(true)}
          />
        </div>
        {poses.length > 0 ? (
          <div
            role="group"
            aria-label="Filtres posés"
            className="mt-2.5 flex flex-wrap gap-2"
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
        ) : null}
      </div>

      {/* Ce que la recherche reconnaît, tant qu'on tape. */}
      {texte.trim() !== "" && propositions.length > 0 ? (
        <div className="px-4 pt-3">
          <SuggestionsDeRecherche
            suggestions={propositions}
            onChoisir={choisir}
          />
        </div>
      ) : null}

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
