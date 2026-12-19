import Link from "next/link";
import {
  DISQUE_D_ANNUAIRE,
  ETIQUETTE_D_ANNUAIRE,
  LIGNE_D_ANNUAIRE,
  PointsDActivite,
} from "@/components/contacts/annuaire-ligne";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { ListeVide } from "@/components/shared/liste-vide";
import { UsersTrait } from "@/components/shared/picto";
import {
  groupesVides,
  type LigneDeGroupe,
  MOT_DES_GROUPES,
  RETOUR_AUX_GROUPES,
} from "@/lib/contacts";

// L'ONGLET « GROUPES » DE L'ANNUAIRE (M44.6, planche `M-Contacts-Groupes`). Un
// groupe n'est PAS un contact : c'est une conversation de la messagerie, et il
// est son propre interlocuteur. Sa ligne — la même que celle d'un contact —
// S'OUVRE SUR SA CONVERSATION, d'où la flèche ramène ici. Au bout de la ligne,
// un point à la couleur de chaque activité dont il nourrit un sujet ; un
// groupe ignoré le dit à la place : « Ignoré ». Les règles sont dans
// `lib/contacts.ts`.

export function ContactsGroups({
  groupes,
  recherche,
}: {
  /** Les groupes à montrer — ceux que la recherche trouve. */
  groupes: LigneDeGroupe[];
  recherche: string;
}) {
  if (groupes.length === 0) {
    const vide = groupesVides(recherche);
    return (
      <div className="pt-0.5">
        <ListeVide picto={UsersTrait} titre={vide.titre} detail={vide.detail} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5 pt-0.5">
      <p className="px-1.5 text-[13px] leading-[19px] text-secondaire">
        {MOT_DES_GROUPES}
      </p>
      <div className="verre overflow-hidden rounded-(--rayon-ligne)">
        {groupes.map((g) => (
          <Link
            key={g.id}
            href={`/conversations/${g.id}?from=${encodeURIComponent(RETOUR_AUX_GROUPES)}`}
            transitionTypes={[ECRAN_POUSSE]}
            className={LIGNE_D_ANNUAIRE}
          >
            <span aria-hidden className={DISQUE_D_ANNUAIRE}>
              <UsersTrait className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15.5px] leading-[21px] font-extrabold text-encre">
                {g.nom}
              </span>
              {g.dessous ? (
                <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
                  {g.dessous}
                </span>
              ) : null}
            </span>
            {g.ignore ? (
              <span className={ETIQUETTE_D_ANNUAIRE}>Ignoré</span>
            ) : (
              <PointsDActivite points={g.points} />
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
