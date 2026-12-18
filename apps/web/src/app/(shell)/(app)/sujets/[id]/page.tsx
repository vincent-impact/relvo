import { notFound } from "next/navigation";
import {
  effacementDuSujet,
  etatDePiece,
  getProcheDe,
  getSubjectDetail,
  canauxPrioritairesDesContacts,
  listActivityTree,
  listChannels,
  listSubjectConversationRows,
  enrichTasks,
  listFolderOptions,
  texteDuSujet,
} from "@relvo/db";
import { ListeVide } from "@/components/shared/liste-vide";
import { FileText } from "@/components/shared/picto";
import { FicheEntete, TITRE_DE_FICHE } from "@/components/subject/fiche-entete";
import { FicheMenu } from "@/components/subject/fiche-menu";
import { FicheFin } from "@/components/subject/fiche-fin";
import { FicheTexte } from "@/components/subject/fiche-texte";
import { FicheRangement } from "@/components/subject/fiche-rangement";
import { FicheUrgent } from "@/components/subject/fiche-urgent";
import { AcknowledgeOnOpen } from "@/components/subject/acknowledge-on-open";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { DocumentRow } from "@/components/subject/document-row";
import { InformationsPane } from "@/components/subject/informations-pane";
import { SubjectBody } from "@/components/subject/subject-body";
import { SubjectConversationsList } from "@/components/subject/subject-conversations-list";
import { SujetProche } from "@/components/subject/sujets-proches";
import { toConversationRowData } from "@/lib/conversation-row";
import { couleurActivite } from "@/lib/activites";
import { contactFullName, formatRelative } from "@/lib/display";
import { folderVisual } from "@/lib/folders";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import {
  etatsDeFiche,
  finDeFiche,
  ongletDemande,
  proposeDeTerminer,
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
  const [
    detail,
    proche,
    folders,
    activites,
    allContacts,
    conversationRows,
    channels,
  ] = await Promise.all([
    getSubjectDetail(db, id),
    // Le sujet dont celui-ci est marqué « proche » (M32.13), s'il y en a un.
    getProcheDe(db, id).catch(() => null),
    // Les dossiers en ordre d'arbre, avec leur chemin et la bande de leur
    // premier niveau (M23.4) ; Général n'en est pas (invariant 42).
    listFolderOptions(db),
    // Les activités et leurs dossiers : un sujet se range dans la sienne (M40.7).
    listActivityTree(db),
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
  const texte = texteDuSujet(subject);
  // Relvo propose de terminer : son étiquette en tête et ses deux gestes sous
  // son texte disent la même chose, d'après la même règle.
  const tachesOuvertes = tasks.filter((t) => t.status !== "done").length;
  const aTerminer = proposeDeTerminer({
    status: subject.status,
    resolutionSuggested: subject.resolutionSuggestedAt != null,
    tachesOuvertes,
  });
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

  // Les autres actions du sujet : dans l'en-tête, et dans l'en-tête réduit
  // quand la fiche a défilé — un seul des deux se touche à la fois. Deux
  // éléments, pas un seul posé deux fois : le même objet envoyé à deux
  // endroits arrive au navigateur comme une référence, et React lui réclame
  // une clé.
  const menu = () => (
    <FicheMenu
      subjectId={subject.id}
      titre={subject.title}
      status={subject.status}
      tachesOuvertes={tachesOuvertes}
    />
  );

  return (
    <>
      <AcknowledgeOnOpen subjectId={subject.id} />
      <PollRefresh />

      <SubjectBody
        defaultTab={ongletDemande(tab)}
        // Ce que l'en-tête réduit reprend, quand la fiche a défilé.
        retour={backHref}
        titre={subject.title}
        menu={menu()}
        tasksCount={tachesOuvertes}
        conversationsCount={rows.length}
        conversationsHasNew={rows.some((r) => r.unreadCount > 0)}
        informationsPane={
          <InformationsPane
            subjectId={subject.id}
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
            // Un seul texte : celui de l'utilisateur s'il a écrit le sien,
            // sinon celui de Relvo (`texteDuSujet`).
            texte={
              <FicheTexte
                subjectId={subject.id}
                texte={texte?.texte ?? null}
                de={texte?.de ?? null}
                texteDeRelvo={subject.summary?.trim() || null}
                titre={subject.title}
                proposeDeTerminer={aTerminer}
              />
            }
            proche={
              proche && subject.status !== "closed" ? (
                <SujetProche
                  subjectId={subject.id}
                  proche={{ id: proche.id, title: proche.title }}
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
            // Un sujet fini ne se défait pas : on le remet d'abord en cours.
            retirable={subject.status === "open"}
            addContacts={addContacts}
            boites={boites}
            boiteParContact={boiteParContact}
          />
        }
        documentsCount={attachments.length}
        header={
          <FicheEntete
            retour={backHref}
            action={menu()}
            rangement={
              <FicheRangement
                subjectId={subject.id}
                folders={folders}
                activites={activites.map((a) => ({
                  id: a.id,
                  name: a.name,
                  color: a.color,
                  dossiers: a.dossiers.map((d) => ({
                    id: d.id,
                    name: d.name,
                    icon: d.icon,
                  })),
                }))}
                activiteId={subject.activityId}
                folderId={subject.folderId}
                rangement={rangement}
                couleur={couleur}
              />
            }
            // L'intitulé se lit ici ; il se renomme dans le menu.
            titre={<h1 className={TITRE_DE_FICHE}>{subject.title}</h1>}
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
              resolutionSuggested: aTerminer,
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
          attachments.length === 0 ? (
            <ListeVide
              picto={FileText}
              titre="Aucun document."
              detail="Les pièces jointes de ce sujet arrivent ici."
            />
          ) : (
            <div className="flex flex-col gap-1.5 pb-3">
              {attachments.map((a) => (
                <DocumentRow
                  key={a.id}
                  id={a.id}
                  name={a.name}
                  mimeType={a.mimeType}
                  label={a.aiLabel}
                  time={formatRelative(a.createdAt)}
                  etat={etatDePiece(a)}
                  vignette={a.thumbnail}
                />
              ))}
            </div>
          )
        }
      />
    </>
  );
}
