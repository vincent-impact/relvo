import { notFound } from "next/navigation";
import {
  effacementDuSujet,
  etapeDesTaches,
  etatDePiece,
  getProcheDe,
  getSubjectDetail,
  canauxPrioritairesDesContacts,
  listChannels,
  listSubjectConversationRows,
  enrichTasks,
  listFolderOptions,
} from "@relvo/db";
import { ListPanel } from "@/components/shared/list-panel";
import { FicheEntete } from "@/components/subject/fiche-entete";
import { FicheFin } from "@/components/subject/fiche-fin";
import { FicheRangement } from "@/components/subject/fiche-rangement";
import { FicheUrgent } from "@/components/subject/fiche-urgent";
import { AcknowledgeOnOpen } from "@/components/subject/acknowledge-on-open";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { DocumentRow } from "@/components/subject/document-row";
import { InformationsPane } from "@/components/subject/informations-pane";
import {
  SubjectBody,
  type SubjectTab,
} from "@/components/subject/subject-body";
import { SubjectConversationsList } from "@/components/subject/subject-conversations-list";
import { SubjectTitleInline } from "@/components/subject/subject-title-inline";
import { FusionnerAvec, ProcheDe } from "@/components/subject/sujets-proches";
import { toConversationRowData } from "@/lib/conversation-row";
import { couleurActivite } from "@/lib/activites";
import { contactFullName, formatRelative } from "@/lib/display";
import { folderVisual } from "@/lib/folders";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import {
  etatsDeFiche,
  finDeFiche,
  provenanceDeFiche,
  rangementDeFiche,
} from "@/lib/sujet-fiche";
import { periodeDuSujet } from "@/lib/sujet-ligne";
import { toTaskItemData } from "@/lib/task-item-data";
import { getTenantDb } from "@/server/auth-context";

// Fiche Sujet — hero violet (titre éditable + progression), trois onglets
// Informations (dossier, résumé, TÂCHES) / Conversations / Documents. Les
// conversations sont une LISTE : on clique une ligne pour ouvrir la
// conversation dans son écran dédié (`/conversations/[id]`), seule surface
// d'affichage — on répond là-bas.

export default async function SujetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; from?: string }>;
}) {
  const { id } = await params;
  const { tab, from } = await searchParams;
  // `from` = page d'origine (ex. l'écran Actions via une tâche). Sanitisé pour
  // rester un chemin interne ; sinon retour par défaut au fil des Sujets.
  const backHref =
    from && from.startsWith("/") && !from.startsWith("//") ? from : "/fil";
  const db = await getTenantDb();
  // folders + allContacts ne dépendent pas du sujet → on les charge dans la même
  // vague que getSubjectDetail (une seule attente DB au lieu de deux successives).
  const [detail, proche, folders, allContacts, conversationRows, channels] =
    await Promise.all([
      getSubjectDetail(db, id),
      // Le sujet dont celui-ci est marqué « proche » (M32.13), s'il y en a un.
      getProcheDe(db, id).catch(() => null),
      // Les dossiers en ordre d'arbre, avec leur chemin et la bande de leur
      // premier niveau (M23.4) ; Général n'en est pas (invariant 42).
      listFolderOptions(db),
      db.contact.findMany({
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          company: true,
          email: true,
          phone: true,
        },
      }),
      // Conversations du sujet, projetées en lignes de liste (objet, aperçu,
      // non-lus, canal). La fiche ne rend plus le fil : elle liste et renvoie vers
      // l'écran conversation.
      listSubjectConversationRows(db, id),
      // Canaux connectés → dialog « Ajouter une conversation ».
      listChannels(db),
    ]);
  if (!detail) notFound();

  // Canaux CONNECTÉS uniquement (on ne propose pas d'écrire par un canal en
  // attente/erreur). Dédupliqués par type.
  const availableChannels = [
    ...new Set(
      channels
        .filter((c) => c.config?.status === "connected")
        .map((c) => c.type),
    ),
  ].filter((t): t is "email" | "whatsapp" => t === "email" || t === "whatsapp");

  // Les boîtes e-mail connectées, et celle par laquelle chaque contact nous
  // joint (M24.8) : le dialog propose celle-là d'office quand il y en a plusieurs.
  const boites = channels
    .filter((c) => c.type === "email" && c.config?.status === "connected")
    .map((c) => ({ id: c.id, name: c.name, identifier: c.identifier }));
  const boiteParContact =
    boites.length > 1
      ? await canauxPrioritairesDesContacts(
          db,
          allContacts.map((c) => c.id),
        )
      : {};

  const {
    subject,
    contacts,
    tasks,
    attachments,
    boites: boitesDuSujet,
  } = detail;
  const etape = etapeDesTaches(tasks);
  // Les lignes de tâche, par la projection de toutes les listes : la même
  // tâche se lit ici comme sur l'accueil (invariant n° 31).
  const lignesDeTache = (await enrichTasks(db, tasks)).map(toTaskItemData);
  // Contacts joignables pour le dialog « Ajouter une conversation ».
  const addContacts = allContacts.map((c) => ({
    id: c.id,
    name: contactFullName(c),
    email: c.email,
    phone: c.phone,
  }));

  const rows = conversationRows.map(toConversationRowData);

  // L'en-tête : où le sujet est rangé, avec qui, par quelles boîtes, ses états.
  const dossier = folders.find((f) => f.id === subject.folderId) ?? null;
  const rangement = rangementDeFiche({
    activite: subject.activity,
    dossier: subject.folder,
    chemin: dossier?.path ?? null,
  });
  const couleur =
    couleurActivite(subject.activity?.color) ??
    folderVisual(
      dossier ? { slug: dossier.slug, color: dossier.color } : "general",
    ).color;

  // Sa fin, s'il en a une : la date d'effacement est celle que le nettoyage
  // tient — jamais un calcul de l'écran —, et rien n'est promis s'il ne passe pas.
  const effaceLe = NETTOYAGE_ACTIF ? effacementDuSujet(subject) : null;
  const fin = finDeFiche(
    {
      status: subject.status,
      closedAt: subject.closedAt?.toISOString() ?? null,
      effaceLe: effaceLe?.toISOString() ?? null,
    },
    new Date(),
  );

  return (
    <>
      <AcknowledgeOnOpen subjectId={subject.id} />
      <PollRefresh />

      <SubjectBody
        defaultTab={
          (["informations", "conversations", "documents"] as const).includes(
            (tab ?? "") as SubjectTab,
          )
            ? (tab as SubjectTab)
            : "informations"
        }
        tasksCount={tasks.filter((t) => t.status !== "done").length}
        conversationsCount={rows.length}
        conversationsHasNew={rows.some((r) => r.unreadCount > 0)}
        informationsPane={
          <InformationsPane
            subjectId={subject.id}
            description={subject.description}
            fin={
              fin ? (
                <FicheFin
                  subjectId={subject.id}
                  titre={subject.title}
                  fin={fin}
                />
              ) : null
            }
            tasks={lignesDeTache}
            // Ce que Relvo a rédigé à la lecture : le résumé court,
            // affiché tant que l'utilisateur n'a pas écrit le sien.
            relvo={
              subject.situationUpdatedAt
                ? {
                    summary: subject.summary,
                    situation: {
                      where: subject.situationWhere,
                      // Un sujet que la lecture a écrit ne porte ni prochaine
                      // étape ni échéance : elles se lisent de ses tâches
                      // ouvertes (M31.12).
                      nextStep: subject.situationNextStep ?? etape.nextStep,
                      waitingFor: subject.situationWaitingFor,
                      deadline:
                        subject.situationDeadline?.toISOString().slice(0, 10) ??
                        (subject.situationNextStep === null
                          ? etape.deadline
                          : null),
                    },
                  }
                : null
            }
            // Ce que Relvo conclut : le bandeau de résolution remplace le chip
            // « À valider ? » qui décorait le hero sans rien pouvoir déclencher.
            resolutionSuggested={
              subject.status === "open" && subject.resolutionSuggestedAt != null
            }
            proche={
              proche && subject.status !== "closed" ? (
                <ProcheDe
                  subjectId={subject.id}
                  proche={{
                    id: proche.id,
                    title: proche.title,
                    folderSlug:
                      folders.find((f) => f.id === proche.folderId)?.slug ??
                      null,
                    folderColor:
                      folders.find((f) => f.id === proche.folderId)?.color ??
                      null,
                  }}
                />
              ) : null
            }
          />
        }
        conversationsPane={
          <SubjectConversationsList
            subjectId={subject.id}
            subjectTitle={subject.title}
            rows={rows}
            availableChannels={availableChannels}
            addContacts={addContacts}
            boites={boites}
            boiteParContact={boiteParContact}
          />
        }
        documentsCount={attachments.length}
        header={
          <FicheEntete
            retour={backHref}
            // « Fusionner avec… » : deux sujets que Relvo n'a pas rapprochés.
            action={
              subject.status === "closed" ? undefined : (
                <FusionnerAvec subjectId={subject.id} />
              )
            }
            rangement={
              <FicheRangement
                subjectId={subject.id}
                folders={folders}
                folderId={subject.folderId}
                rangement={rangement}
                couleur={couleur}
              />
            }
            // Renommer un sujet est le geste de correction le plus fréquent
            // (Relvo devine l'intitulé) : il se fait sur place.
            titre={
              <h1>
                <SubjectTitleInline
                  subjectId={subject.id}
                  title={subject.title}
                />
              </h1>
            }
            provenance={provenanceDeFiche(
              contacts.map((c) => c.name),
              boitesDuSujet,
            )}
            urgent={
              <FicheUrgent
                subjectId={subject.id}
                urgent={subject.priority === "urgent"}
              />
            }
            etats={etatsDeFiche({
              status: subject.status,
              waitingForReply: subject.waitingForReply,
              resolutionSuggested: subject.resolutionSuggestedAt != null,
            })}
            periode={periodeDuSujet(
              {
                status: subject.status,
                openedAt: subject.openedAt.toISOString(),
                closedAt: subject.closedAt?.toISOString() ?? null,
              },
              new Date(),
            )}
          />
        }
        documentsPane={
          // Une liste = une carte (02-composants) ; l'explication ne vit que
          // dans l'état vide, une liste qui existe s'explique seule.
          attachments.length === 0 ? (
            <p className="px-[22px] py-10 text-center text-[14px] font-light text-gris">
              Aucun document pour l’instant. Les pièces jointes reçues dans les
              conversations du sujet s’accumulent ici.
            </p>
          ) : (
            <div className="pt-3 pb-2">
              <ListPanel>
                {attachments.map((a) => (
                  <div
                    key={a.id}
                    data-list-row
                    className="border-b border-(--filet)"
                  >
                    <DocumentRow
                      id={a.id}
                      name={a.name}
                      mimeType={a.mimeType}
                      label={a.aiLabel}
                      time={formatRelative(a.createdAt)}
                      etat={etatDePiece(a)}
                      vignette={a.thumbnail}
                    />
                  </div>
                ))}
              </ListPanel>
            </div>
          )
        }
      />
    </>
  );
}
