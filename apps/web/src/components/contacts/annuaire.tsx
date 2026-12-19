"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import {
  ContactsGroups,
  type DirectoryGroup,
} from "@/components/contacts/contacts-groups";
import { ListeVide } from "@/components/shared/liste-vide";
import {
  LigneAjouterContenu,
  ligneAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import { UsersTrait } from "@/components/shared/picto";
import { BarreRecherche } from "@/components/shared/recherche";
import { SegTabs } from "@/components/shared/seg-tabs";
import {
  annuaireParLettre,
  annuaireVide,
  compteDeContacts,
  type ContactDAnnuaire,
  type LigneDeContact,
  lignesTrouvees,
  type PointDActivite,
  sansAccent,
  surligner,
} from "@/lib/contacts";

// L'ANNUAIRE (M44.5, planches `M-Contacts`, `M-Contacts-Recherche`,
// `M-Contacts-Vide`) — la recherche « Nom ou entreprise », deux onglets
// soulignés, Contacts · Groupes, chacun avec son compte ; puis, sous
// « Contacts » : « Ajouter un contact » en première ligne, et l'annuaire par
// lettre, une carte en verre par lettre. Au bout d'une ligne, un point à la
// couleur de chaque activité que le contact sert — et « À compléter » tant
// qu'une fiche créée par Relvo n'a pas été vérifiée. Dès qu'on cherche, les
// lettres et l'ajout s'effacent : il reste ce qui est trouvé, compté, le
// passage trouvé marqué dans le nom — et les onglets comptent ce qui est
// trouvé. Tout est chargé : on cherche sur place, sans attendre le serveur.
// Les règles sont dans `lib/contacts.ts`.

type Onglet = "contacts" | "groupes";

/** Les points d'activité au bout d'une ligne ; leurs noms pour qui ne les voit pas. */
export function PointsDActivite({ points }: { points: PointDActivite[] }) {
  if (points.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={points.map((p) => p.nom).join(", ")}
      className="flex flex-none gap-1"
    >
      {points.map((p) => (
        <span
          key={p.nom}
          className="size-2.5 rounded-full"
          style={{ background: p.couleur }}
        />
      ))}
    </span>
  );
}

/** La ligne d'un contact ou d'un groupe : un disque, un nom, une ligne dessous, ce qui la termine. */
export const LIGNE_D_ANNUAIRE =
  "flex min-h-[58px] w-full items-center gap-3 border-t border-filet px-3 py-2 text-left first:border-t-0";

/** Une étiquette au bout d'une ligne : « À compléter », « Ignoré ». Elle dit un état, elle ne se touche pas. */
export const ETIQUETTE_D_ANNUAIRE =
  "flex h-6 flex-none items-center rounded-full bg-fond-puce px-[9px] text-[12px] font-bold text-secondaire";

export const DISQUE_D_ANNUAIRE =
  "grid size-10 flex-none place-items-center rounded-full bg-relvo-pale text-[14px] font-extrabold text-relvo-texte";

function LigneContact({
  ligne,
  recherche,
}: {
  ligne: LigneDeContact;
  recherche: string;
}) {
  return (
    <Link
      href={`/contacts/${ligne.id}`}
      transitionTypes={[ECRAN_POUSSE]}
      className={LIGNE_D_ANNUAIRE}
    >
      <span aria-hidden className={DISQUE_D_ANNUAIRE}>
        {ligne.initiales ?? <UsersTrait className="size-[18px]" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15.5px] leading-[21px] font-extrabold text-encre">
          {surligner(ligne.nom, recherche).map((m, i) =>
            m.trouve ? (
              <mark
                key={i}
                className="rounded-[4px] bg-relvo-pale text-inherit"
              >
                {m.texte}
              </mark>
            ) : (
              m.texte
            ),
          )}
        </span>
        {ligne.dessous ? (
          <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
            {ligne.dessous}
          </span>
        ) : null}
      </span>
      {ligne.aCompleter ? (
        <span className={ETIQUETTE_D_ANNUAIRE}>À compléter</span>
      ) : null}
      <PointsDActivite points={ligne.points} />
    </Link>
  );
}

function Carte({ children }: { children: React.ReactNode }) {
  return (
    <div className="verre overflow-hidden rounded-(--rayon-ligne)">
      {children}
    </div>
  );
}

export function Annuaire({
  contacts,
  groupes,
  aUneBoite,
  ongletInitial = "contacts",
}: {
  contacts: ContactDAnnuaire[];
  groupes: DirectoryGroup[];
  /** Sans boîte reliée, l'annuaire vide mène à en relier une. */
  aUneBoite: boolean;
  /** L'onglet ouvert à l'arrivée — au retour d'un groupe, `?tab=groupes`. */
  ongletInitial?: Onglet;
}) {
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [recherche, setRecherche] = useState("");
  const cherche = sansAccent(recherche) !== "";

  const sections = useMemo(() => annuaireParLettre(contacts), [contacts]);
  const trouves = useMemo(
    () => (cherche ? lignesTrouvees(contacts, recherche) : []),
    [cherche, contacts, recherche],
  );
  const groupesTrouves = useMemo(() => {
    const q = sansAccent(recherche);
    return q ? groupes.filter((g) => sansAccent(g.title).includes(q)) : groupes;
  }, [groupes, recherche]);

  const vide = annuaireVide(aUneBoite);

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4">
      <BarreRecherche
        value={recherche}
        onValueChange={setRecherche}
        placeholder="Nom ou entreprise"
        label="Rechercher un contact par nom ou par entreprise"
        className="flex-none"
      />
      <SegTabs
        comptes
        libelle="Contacts ou groupes"
        value={onglet}
        onValueChange={(v) => setOnglet(v as Onglet)}
        options={[
          {
            value: "contacts",
            label: "Contacts",
            count: cherche ? trouves.length : contacts.length,
          },
          { value: "groupes", label: "Groupes", count: groupesTrouves.length },
        ]}
      />

      {onglet === "groupes" ? (
        <ContactsGroups
          groups={groupesTrouves}
          aucun={groupes.length === 0}
          recherche={recherche}
        />
      ) : cherche ? (
        <div className="flex flex-col gap-2.5 pt-0.5">
          <p className="px-1.5 text-[12.5px] leading-[17px] text-secondaire">
            {compteDeContacts(trouves.length)}
          </p>
          {trouves.length > 0 ? (
            <Carte>
              {trouves.map((ligne) => (
                <LigneContact
                  key={ligne.id}
                  ligne={ligne}
                  recherche={recherche}
                />
              ))}
            </Carte>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 pt-0.5">
          <Link
            href="/contacts/nouveau"
            transitionTypes={[ECRAN_POUSSE]}
            className={`${ligneAjouterClasses} mb-1.5`}
          >
            <LigneAjouterContenu>Ajouter un contact</LigneAjouterContenu>
          </Link>
          {contacts.length === 0 ? (
            <ListeVide
              picto={UsersTrait}
              titre={vide.titre}
              detail={vide.detail}
            >
              {vide.lien ? (
                <Link
                  href={vide.lien.href}
                  className="-my-1 flex h-11 items-center text-[14px] font-bold text-relvo-texte"
                >
                  {vide.lien.mot}
                </Link>
              ) : null}
            </ListeVide>
          ) : (
            sections.map((section) => (
              <section key={section.lettre} aria-label={section.lettre}>
                <p
                  aria-hidden
                  className="px-1.5 pb-1 text-[12px] leading-[17px] font-extrabold text-secondaire"
                >
                  {section.lettre}
                </p>
                <Carte>
                  {section.lignes.map((ligne) => (
                    <LigneContact key={ligne.id} ligne={ligne} recherche="" />
                  ))}
                </Carte>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
