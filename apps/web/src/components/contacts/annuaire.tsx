"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import {
  DISQUE_D_ANNUAIRE,
  ETIQUETTE_D_ANNUAIRE,
  LIGNE_D_ANNUAIRE,
  PointsDActivite,
} from "@/components/contacts/annuaire-ligne";
import { ContactsGroups } from "@/components/contacts/contacts-groups";
import { NouveauContact } from "@/components/contacts/nouveau-contact";
import { ListeVide } from "@/components/shared/liste-vide";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { UsersTrait } from "@/components/shared/picto";
import { BarreRecherche } from "@/components/shared/recherche";
import { SegTabs } from "@/components/shared/seg-tabs";
import {
  type ActiviteDeContact,
  annuaireParLettre,
  annuaireVide,
  compteDeContacts,
  chercherDesGroupes,
  type ContactDAnnuaire,
  type LigneDeContact,
  type LigneDeGroupe,
  lignesTrouvees,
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
  activites,
  aUneBoite,
  ongletInitial = "contacts",
}: {
  contacts: ContactDAnnuaire[];
  /** Les activités du compte : celles qu'un nouveau contact peut servir. */
  activites: ActiviteDeContact[];
  /** Les groupes de la messagerie, leur ligne déjà dite par le serveur (l'heure dépend du jour). */
  groupes: LigneDeGroupe[];
  /** Sans boîte reliée, l'annuaire vide mène à en relier une. */
  aUneBoite: boolean;
  /** L'onglet ouvert à l'arrivée — au retour d'un groupe, `?tab=groupes`. */
  ongletInitial?: Onglet;
}) {
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [recherche, setRecherche] = useState("");
  const [nouveau, setNouveau] = useState(false);
  const cherche = sansAccent(recherche) !== "";

  const sections = useMemo(() => annuaireParLettre(contacts), [contacts]);
  const trouves = useMemo(
    () => (cherche ? lignesTrouvees(contacts, recherche) : []),
    [cherche, contacts, recherche],
  );
  const groupesTrouves = useMemo(
    () => chercherDesGroupes(groupes, recherche),
    [groupes, recherche],
  );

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
        <ContactsGroups groupes={groupesTrouves} recherche={recherche} />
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
          <LigneAjouter className="mb-1.5" onClick={() => setNouveau(true)}>
            Ajouter un contact
          </LigneAjouter>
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

      {nouveau ? (
        <NouveauContact activites={activites} onOpenChange={setNouveau} />
      ) : null}
    </div>
  );
}
