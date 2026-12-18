"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BoiteDeConversations } from "@relvo/db";
import { FiltresDeConversationsSheet } from "@/components/conversations/filtres-de-conversations";
import {
  BarreRecherche,
  BoutonFiltres,
  PastilleFiltre,
} from "@/components/shared/recherche";
import { SuggestionsDeRecherche } from "@/components/shared/suggestions-de-recherche";
import {
  type FiltresDeConversations,
  type NomsDesFiltres,
  type RegardSurConversations,
  DELAI_DE_RECHERCHE_MS,
  adresseDesConversations,
  filtresPoses,
} from "@/lib/conversations";
import type { Suggestion } from "@/lib/sujets";
import { usePasseLeHaut, zoneDe } from "@/hooks/use-passe-le-haut";
import { cn } from "@/lib/utils";

// CE QU'ON REGARDE DANS LES CONVERSATIONS (M41.1, planches `C-Liste`,
// `C-Defile`) — il n'y a qu'une liste, et l'on y cherche avant d'y filtrer.
// LA RECHERCHE (M41.3, `C-Recherche`) : on tape un contact, un sujet ou un
// dossier, et ce que la page reconnaît se choisit. LES FILTRES (M41.4,
// `C-Filtres`, `C-Filtre-Actif`) : un bouton ouvre leur feuille ; ce qui est
// posé se lit en pastilles, chacune se retirant d'un toucher. Tout vit dans
// l'adresse : changer de regard est une navigation, et c'est la base qui
// cherche et qui filtre.
//
// La recherche et le bouton des filtres RESTENT EN HAUT quand la page défile :
// la même rangée, collée, qui prend alors son verre — le champ ne change pas
// de place dans la page, on peut y taper sans le perdre.

/** Ce qui se colle : l'encoche, puis dix points au-dessus de la recherche. */
const HAUT_COLLE = "calc(env(safe-area-inset-top) + 10px)";

export function ConversationFilters({
  regard,
  boites,
  total,
  noms,
  propositions,
}: {
  regard: RegardSurConversations;
  boites: readonly BoiteDeConversations[];
  /** Combien de conversations ce regard montre. */
  total: number;
  /** Le nom de ce que la recherche a fait choisir, pour ses pastilles. */
  noms: NomsDesFiltres;
  /** Ce que la recherche reconnaît dans ce qu'on tape (`suggestions`). */
  propositions: readonly Suggestion[];
}) {
  const router = useRouter();
  const [feuille, setFeuille] = useState(false);
  const poses = filtresPoses(regard.filtres, boites, noms);

  // Le repère sort par le haut au moment où la rangée se colle.
  const repere = useRef<HTMLDivElement>(null);
  const colle = usePasseLeHaut(repere);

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
    // La page a défilé : ce que la recherche propose se lit sous le champ,
    // on y ramène la page — la rangée reste collée.
    const zone = zoneDe(repere.current);
    if (colle && zone && repere.current) {
      zone.scrollTop +=
        repere.current.getBoundingClientRect().top -
        zone.getBoundingClientRect().top +
        1;
    }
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
      <div aria-hidden className="relative h-0">
        <div
          ref={repere}
          className="absolute inset-x-0"
          style={{ top: "calc(-1 * env(safe-area-inset-top))" }}
        />
      </div>
      {/* Sa marge remonte de ce que son rembourrage ajoute : au repos, la
          rangée est à sa place sous le titre ; collée, elle couvre l'encoche. */}
      <div
        className={cn(
          "sticky top-0 z-20 border-b px-5 pb-3",
          colle ? "verre border-x-0 border-t-0" : "border-transparent",
        )}
        style={{
          paddingTop: HAUT_COLLE,
          marginTop: `calc(16px - ${HAUT_COLLE})`,
        }}
      >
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
      </div>

      {/* Le pied de la rangée ne sert que collée : la suite remonte d'autant. */}
      <div aria-hidden className="-mt-[13px]" />

      {poses.length > 0 ? (
        <div
          role="group"
          aria-label="Filtres posés"
          className="mt-2.5 flex flex-wrap gap-2 px-5"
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
        restants={total}
      />
    </>
  );
}
