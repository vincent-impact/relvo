import { notFound } from "next/navigation";
import { enrichSubjects, ficheDuContact as lireLaFiche } from "@relvo/db";
import {
  ConversationsDuContact,
  CoordonneesDuContact,
  EnteteDeFicheContact,
  MotDeRelvo,
  SujetsDuContact,
} from "@/components/contacts/fiche-contact";
import { FicheNote } from "@/components/contacts/fiche-note";
import { Screen } from "@/components/layout/screen";
import { toSubjectRowData } from "@/components/shared/subject-row";
import {
  conversationsDeFiche,
  coordonneesDuContact,
  enteteDeContact,
  ficheDuContact,
  retourDeLaFiche,
} from "@/lib/contact-fiche";
import { getTenantDb } from "@/server/auth-context";

// La fiche d'un contact (M44.7, planche `M-Contact`) — un écran poussé, sans
// ciel : qui c'est, ce que Relvo en sait, puis ce qu'on vient y chercher — sa
// conversation, ses coordonnées, ses sujets en cours — et la note du dirigeant.
// Elle MÈNE à la conversation et aux sujets, elle n'en montre rien : aucun
// message ne se lit ici, et l'on n'y répond pas (invariant n° 11). Une seule
// lecture, dans le domaine (`ficheDuContact`) ; les mots dans
// `lib/contact-fiche.ts`.

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ id }, { from }, db] = await Promise.all([
    params,
    searchParams,
    getTenantDb(),
  ]);
  const fiche = await lireLaFiche(db, id);
  if (!fiche) notFound();
  const maintenant = new Date();
  const sujets = (await enrichSubjects(db, fiche.sujets, maintenant)).map(
    toSubjectRowData,
  );

  return (
    <Screen entree>
      <EnteteDeFicheContact
        retour={retourDeLaFiche(from)}
        modifier={`${ficheDuContact(id)}/modifier`}
        entete={enteteDeContact(fiche.contact, fiche.activites)}
      />
      <div className="flex flex-col gap-2.5 px-4">
        {fiche.contact.relvoNote ? (
          <MotDeRelvo mot={fiche.contact.relvoNote} />
        ) : null}
        <ConversationsDuContact
          conversations={conversationsDeFiche(
            fiche.conversations,
            id,
            maintenant,
          )}
        />
        <CoordonneesDuContact
          coordonnees={coordonneesDuContact(fiche.contact, fiche.ecritDe)}
        />
        <SujetsDuContact contactId={id} sujets={sujets} />
        <FicheNote contactId={id} note={fiche.contact.notes} />
      </div>
    </Screen>
  );
}
