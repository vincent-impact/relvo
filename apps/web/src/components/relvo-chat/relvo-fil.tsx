"use client";

import { createContext, useContext, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getToolName, isToolUIPart, type UIMessagePart } from "ai";
import { toast } from "sonner";
import type { ConnaissanceTrouvee, MessageTrouve } from "@relvo/db";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { RELVO_LINK } from "@/components/shared/relvo-block";
import { CarteVivante } from "@/components/shared/carte-vivante";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import {
  ListeDeTaches,
  TaskItem,
  type TaskItemData,
} from "@/components/subject/task-item";
import type {
  ConversationLigne,
  OutilsRelvoUI,
  RelvoUIMessage,
  SortieOutil,
  DossierLigne,
} from "@/server/ia/echange/outils";
import { annulable, type Annulation } from "@/lib/relvo-annulation";
import { motDeLEfface } from "@/lib/echange-epuration";
import { phraseArret, phraseErreur } from "@/lib/echange-erreurs";
import { annulerGesteAction } from "@/server/actions/relvo";
import { cn } from "@/lib/utils";

// Le FIL de l'échange avec Relvo (M10.9, M10.10, M10.14) — ce que le dirigeant lit.
//
// Un tour du dirigeant est une bulle violette, à droite ; un tour de Relvo se
// lit À NU sur le fond de la page (M43.1, planche `R-Fil`) : son étiquette — le
// signe et « Relvo » —, puis son texte qui arrive en flux, et chaque outil
// appelé rendu à sa place : d'abord « je regarde… », puis le résultat avec
// les composants des écrans — un sujet est une ligne de sujet, une tâche
// une ligne de tâche (01 §11 « Relvo rend les mêmes composants que
// l'interface », invariant 31). Jamais une liste à puces pour ce que le produit
// sait rendre. Une action faite est une phrase signée ✦ avec [Voir] et
// [Annuler] (05 §11.6) : « Annuler » défait par la même fonction du domaine
// que l'écran (`defaireGeste`), et reste actif quelques minutes — au-delà, le
// geste se défait par les écrans habituels.
//
// EXCEPTION, la recherche de messages (R19) : ce que Relvo trouve en cherchant
// est sa matière, pas sa réponse. Une recherche — ou plusieurs de suite — tient
// en UNE ligne grise ; seuls les messages qu'il DÉSIGNE (`show_messages`) se
// rendent en cartes. Sinon chaque tentative s'étale à l'écran avant la phrase.
//
// Un tour n'est pas une carte : ce que Relvo montre — des tâches, des sujets —
// se pose sur le fond, en lignes de verre, comme sur leur page.

type Part = UIMessagePart<never, OutilsRelvoUI>;

/**
 * L'échange que le fil montre : un geste annulé s'y retient (M43.3), et un
 * geste déjà annulé — dans cet écran ou un autre — s'y lit comme tel.
 */
const Echange = createContext<{ id: string | null; annules: Set<string> }>({
  id: null,
  annules: new Set(),
});

/** Le texte de Relvo : des paragraphes, et rien d'autre. Un Markdown égaré est aplani. */
export function TexteRelvo({ texte }: { texte: string }) {
  const paragraphes = texte
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .split(/\n{2,}/)
    .map((p) => p.replace(/^\s*[-•]\s+/gm, "").trim())
    .filter(Boolean);
  return (
    <>
      {paragraphes.map((p, i) => (
        <Phrase key={i} className="whitespace-pre-line">
          {p}
        </Phrase>
      ))}
    </>
  );
}

/** Une phrase de Relvo dans le fil : à nu, à la taille de ce qu'on lui écrit. */
function Phrase({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("text-[15px] leading-[22px] text-encre", className)}>
      {children}
    </p>
  );
}

/** Un tour de Relvo : son étiquette, puis ce qu'il dit et ce qu'il montre. */
function Tour({
  label = "Relvo",
  children,
}: {
  /** Le nom de la zone pour les lecteurs d'écran. */
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <RelvoLogo size={22} className="text-relvo" title="" />
        <span className="text-[12px] leading-4 font-extrabold text-relvo-texte">
          Relvo
        </span>
      </div>
      {children}
    </section>
  );
}

/** Ce qui se touche dans un tour de Relvo : une pilule cernée de violet. */
const PILULE =
  "inline-flex h-9 items-center rounded-full border-[1.5px] border-relvo-filet px-3.5 text-[13px] font-extrabold text-relvo-texte active:bg-relvo-voile";

function Respire({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "respire inline-flex items-center gap-[3px] align-middle text-relvo",
        className,
      )}
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-[4px] rounded-full bg-current" />
      ))}
    </span>
  );
}

/** La sous-carte d'un bloc de Relvo : filet, blanc, sans ombre ; le dernier rang sans filet. */
function SousCarte({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-(--rayon-sous-carte) border border-(--filet) bg-white [&>*:last-child_[data-list-row]]:border-b-0 [&>[data-list-row]:last-child]:border-b-0">
      {children}
    </div>
  );
}

const EN_COURS: Record<keyof OutilsRelvoUI, string> = {
  list_subjects: "Je regarde vos sujets",
  get_subject: "Je lis la fiche",
  list_tasks: "Je regarde vos tâches",
  get_kpis: "Je compte",
  list_contacts: "Je cherche dans l'annuaire",
  get_contact: "Je cherche dans l'annuaire",
  search_messages: "Je cherche dans vos messages",
  get_message: "Je relis la conversation",
  show_messages: "Je vous montre le message",
  list_conversations: "Je regarde vos conversations",
  search_knowledge: "Je cherche dans la Mémoire",
  get_mail_reading: "Je regarde où j'en suis",
  create_task: "Je crée la tâche",
  update_task: "Je modifie la tâche",
  mark_task_done: "Je coche la tâche",
  mark_task_deleted: "Je retire la tâche",
  create_subject: "J'ouvre le sujet",
  update_subject_status: "Je change l'état du sujet",
  update_subject_priority: "Je change la priorité",
  update_subject_summary: "Je récris le résumé",
  create_message_draft: "Je prépare la réponse",
  send_message: "J'envoie le message",
  list_folders: "Je regarde vos dossiers",
  create_activity: "Je crée l'activité",
  move_activity: "Je déplace l'activité",
  create_folder: "Je crée le dossier",
  move_folder: "Je range le dossier",
  move_subject: "Je range le sujet",
  create_knowledge_note: "J'écris l'instruction",
  update_knowledge_note: "Je modifie l'instruction",
  delete_knowledge_note: "Je retire l'instruction",
};

/**
 * Un GESTE de Relvo dans le fil : la phrase signée ✦, l'objet rendu, puis
 * [Voir] et [Annuler]. « Annuler » appelle la server action qui défait par le
 * domaine ; le bloc se marque alors « annulé » et ne propose plus rien.
 */
function BlocAction({
  phrase,
  voir,
  annulation,
  appel,
  children,
}: {
  phrase: React.ReactNode;
  /** La porte vers l'objet : href et libellé. */
  voir: { href: string; label: string } | null;
  annulation: Annulation;
  /** L'appel d'outil qui a fait le geste : c'est lui que l'échange retient comme annulé. */
  appel: string;
  children?: React.ReactNode;
}) {
  const echange = useContext(Echange);
  const [etat, setEtat] = useState<"fait" | "annule">(
    echange.annules.has(appel) ? "annule" : "fait",
  );
  const [pending, start] = useTransition();
  const actif = etat === "fait" && annulable(annulation);
  function annuler() {
    start(async () => {
      const res = await annulerGesteAction(
        annulation,
        echange.id ? { echangeId: echange.id, appel } : undefined,
      );
      if (res.ok) {
        setEtat("annule");
        toast.success(res.data.fait);
      } else {
        toast.error(res.message);
      }
    });
  }
  if (etat === "annule") {
    return (
      <Phrase className="text-gris line-through decoration-(--gris-clair)">
        {phrase}
      </Phrase>
    );
  }
  return (
    <>
      <Phrase>✦ {phrase}</Phrase>
      {children}
      <div className="flex items-center gap-4">
        {voir ? (
          <Link href={voir.href} className={cn(RELVO_LINK, "py-1")}>
            → {voir.label}
          </Link>
        ) : null}
        <button
          type="button"
          onClick={annuler}
          disabled={!actif || pending}
          className={cn(
            "py-1 text-[14px] font-medium",
            actif ? "text-relvo active:opacity-80" : "text-gris opacity-60",
          )}
        >
          {pending ? "Annulation…" : "Annuler"}
        </button>
      </div>
    </>
  );
}

// La carte d'un message mène AU message (le fil s'ouvre dessus et le
// surligne), et le retour ramène à l'échange d'où l'on vient.
function Messages({ messages }: { messages: MessageTrouve[] }) {
  const pathname = usePathname();
  if (messages.length === 0) return null;
  return (
    <SousCarte>
      {messages.map((m) => (
        <Link
          key={m.id}
          href={`/conversations/${m.conversationId}?${new URLSearchParams({
            message: m.id,
            from: pathname,
          }).toString()}`}
          data-list-row
          className="block border-b border-(--filet) px-3.5 py-2.5 active:bg-(--fond-enfonce)"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[14.5px] font-medium text-noir">
              {m.sens === "sortant" ? "Moi" : (m.expediteur ?? "Externe")}
            </span>
            <span className="flex-none text-[12px] font-normal text-gris">
              {jourCourt(m.recuLe)}
            </span>
          </span>
          {m.objet ? (
            <span className="block truncate text-[13px] font-normal text-noir">
              {m.objet}
            </span>
          ) : null}
          <span className="line-clamp-2 text-[12.5px] leading-4 font-normal text-gris">
            {m.extrait}
          </span>
        </Link>
      ))}
    </SousCarte>
  );
}

function Conversations({
  conversations,
}: {
  conversations: ConversationLigne[];
}) {
  if (conversations.length === 0) return null;
  return (
    <SousCarte>
      {conversations.map((c) => (
        <Link
          key={c.id}
          href={`/conversations/${c.id}`}
          data-list-row
          className="block border-b border-(--filet) px-3.5 py-2.5 active:bg-(--fond-enfonce)"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[14.5px] font-medium text-noir">
              {c.titre}
            </span>
            <span className="flex flex-none items-center gap-1.5 text-[12px] font-normal text-gris">
              {c.nonLus > 0 ? (
                <span className="chiffre rounded-full bg-relvo px-1.5 text-[11px] leading-4 text-white tabular-nums">
                  {c.nonLus}
                </span>
              ) : null}
              {c.dernierMessageLe ? jourCourt(c.dernierMessageLe) : null}
            </span>
          </span>
          {c.interlocuteur ? (
            <span className="block truncate text-[13px] font-normal text-noir">
              {c.interlocuteur}
              <span className="text-gris">
                {" · "}
                {c.canal === "whatsapp" ? "WhatsApp" : "E-mail"}
              </span>
            </span>
          ) : null}
          <span className="line-clamp-2 text-[12.5px] leading-4 font-normal text-gris">
            {c.apercu}
          </span>
        </Link>
      ))}
    </SousCarte>
  );
}

function Memoire({ connaissances }: { connaissances: ConnaissanceTrouvee[] }) {
  if (connaissances.length === 0) return null;
  return (
    <SousCarte>
      {connaissances.map((k) => {
        const contenu = (
          <>
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[14.5px] font-medium text-noir">
                {k.titre}
              </span>
              <span className="flex-none text-[12px] font-normal text-gris">
                {k.domaine}
                {!k.active ? " · désactivée" : ""}
              </span>
            </span>
            {k.contenu ? (
              <span className="line-clamp-2 text-[12.5px] leading-4 font-normal text-gris">
                {k.contenu}
              </span>
            ) : null}
          </>
        );
        // Ce qu'une ACTIVITÉ porte n'a pas encore de page où mener.
        return k.folderId ? (
          <Link
            key={k.id}
            href={`/memoire/${k.folderId}`}
            data-list-row
            className="block border-b border-(--filet) px-3.5 py-2.5 active:bg-(--fond-enfonce)"
          >
            {contenu}
          </Link>
        ) : (
          <div
            key={k.id}
            data-list-row
            className="block border-b border-(--filet) px-3.5 py-2.5"
          >
            {contenu}
          </div>
        );
      })}
    </SousCarte>
  );
}

/**
 * Les dossiers du compte, en arbre : l'indentation dit la profondeur. Dans un
 * compte passé aux activités, chaque ACTIVITÉ ouvre ses dossiers — elle se
 * lit en gras et ne mène nulle part : sa page n'existe pas encore.
 */
function Dossiers({ dossiers }: { dossiers: DossierLigne[] }) {
  if (dossiers.length === 0) return null;
  return (
    <SousCarte>
      {dossiers.map((d) => {
        const ligne =
          "flex items-center gap-2 border-b border-(--filet) px-3.5 py-2 text-[13.5px] last:border-b-0";
        const style = { paddingLeft: `${14 + (d.profondeur - 1) * 16}px` };
        const contenu = (
          <>
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-noir",
                d.activite && "font-medium",
              )}
            >
              {d.nom}
            </span>
            {d.affairesOuvertes > 0 ? (
              <span className="chiffre flex-none text-[12px] text-gris">
                {d.affairesOuvertes}
              </span>
            ) : null}
          </>
        );
        return d.activite ? (
          <div key={d.id} className={ligne} style={style}>
            {contenu}
          </div>
        ) : (
          <Link
            key={d.id}
            href={`/memoire/${d.id}`}
            className={cn(ligne, "active:bg-(--fond-enfonce)")}
            style={style}
          >
            {contenu}
          </Link>
        );
      })}
    </SousCarte>
  );
}

function Sujets({ sujets }: { sujets: SubjectRowData[] }) {
  if (sujets.length === 0) return null;
  return (
    <ListeDeSujets>
      {sujets.map((a) => (
        <SubjectRow key={a.id} data={a} />
      ))}
    </ListeDeSujets>
  );
}

function Taches({
  taches,
  flat = true,
}: {
  taches: TaskItemData[];
  /** false : les tâches d'UN sujet déjà montré — son titre ne se répète pas sous chaque ligne. */
  flat?: boolean;
}) {
  if (taches.length === 0) return null;
  return (
    <ListeDeTaches>
      {taches.map((t) => (
        <TaskItem key={t.id} task={t} flat={flat} />
      ))}
    </ListeDeTaches>
  );
}

function Sortie({ sortie, appel }: { sortie: SortieOutil; appel: string }) {
  switch (sortie.type) {
    case "affaires":
      return sortie.sujets.length ? <Sujets sujets={sortie.sujets} /> : null;
    case "affaire":
      return (
        <>
          <Sujets sujets={[sortie.sujet]} />
          <Taches taches={sortie.taches} flat={false} />
        </>
      );
    case "taches":
      return <Taches taches={sortie.taches} />;
    case "lecture":
      // La même carte que l'échange et Canaux (01 §11 : Relvo rend les
      // composants du produit), le nom de la boîte quand il y en a plusieurs.
      return (
        <div className="space-y-2">
          {sortie.lectures.map((l) => (
            <CarteVivante
              key={l.boite}
              data={{
                ...l,
                channelName: sortie.lectures.length > 1 ? l.boite : null,
              }}
            />
          ))}
        </div>
      );
    case "indicateurs":
      return (
        <SousCarte>
          {sortie.lignes.map((l) => (
            <div
              key={l.libelle}
              data-list-row
              className="flex items-center justify-between border-b border-(--filet) px-3.5 py-2"
            >
              <span className="text-[14px] font-normal text-noir">
                {l.libelle}
              </span>
              <span className="chiffre text-[20px] leading-6 text-noir tabular-nums">
                {l.valeur}
              </span>
            </div>
          ))}
        </SousCarte>
      );
    case "contacts":
      return sortie.contacts.length ? (
        <SousCarte>
          {sortie.contacts.map((c) => (
            <Link
              key={c.id}
              href={`/contacts/${c.id}`}
              data-list-row
              className="block border-b border-(--filet) px-3.5 py-2.5 active:bg-(--fond-enfonce)"
            >
              <span className="block text-[14.5px] font-medium text-noir">
                {c.nom}
              </span>
              {c.entreprise || c.email || c.telephone ? (
                <span className="block truncate text-[12px] font-normal text-gris">
                  {[c.entreprise, c.email ?? c.telephone]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              ) : null}
            </Link>
          ))}
        </SousCarte>
      ) : null;
    case "contact":
      return (
        <>
          <Sortie
            sortie={{ type: "contacts", contacts: [sortie.contact] }}
            appel={appel}
          />
          <Sujets sujets={sortie.sujets} />
        </>
      );
    case "messages":
    case "message":
      // Une recherche est de la matière pour Relvo : elle tient en une ligne
      // discrète, posée par le tour (`LigneRecherche`), jamais en cartes (R19).
      return null;
    case "messages-montres":
      return <Messages messages={sortie.messages} />;
    case "conversations":
      return <Conversations conversations={sortie.conversations} />;
    case "memoire":
      return <Memoire connaissances={sortie.connaissances} />;
    case "dossiers":
      return <Dossiers dossiers={sortie.dossiers} />;
    case "dossier":
      return (
        <BlocAction
          phrase={
            <>
              Dossier <span className="font-medium">« {sortie.nom} »</span>{" "}
              {sortie.geste}
              {sortie.chemin !== sortie.nom ? ` : ${sortie.chemin}` : ""}.
            </>
          }
          voir={{
            href: `/memoire/${sortie.folderId}`,
            label: "Voir dans les Dossiers",
          }}
          annulation={sortie.annulation}
          appel={appel}
        />
      );
    case "tache-creee":
    case "tache-modifiee":
    case "tache-cochee": {
      const t = sortie.tache;
      const verbe =
        sortie.type === "tache-creee"
          ? "J’ai créé la tâche"
          : sortie.type === "tache-modifiee"
            ? "J’ai modifié la tâche"
            : "J’ai coché la tâche";
      return (
        <BlocAction
          phrase={
            <>
              {verbe} <span className="font-medium">« {t.title} »</span>
              {sortie.type === "tache-creee" && t.subjectTitle
                ? ` dans ${t.subjectTitle}`
                : ""}
              .
            </>
          }
          voir={{
            href: t.subjectId ? `/sujets/${t.subjectId}` : "/",
            label: "Voir",
          }}
          annulation={sortie.annulation}
          appel={appel}
        >
          <Taches taches={[t]} />
        </BlocAction>
      );
    }
    case "tache-supprimee":
      return (
        <BlocAction
          phrase={
            <>
              J’ai retiré la tâche{" "}
              <span className="font-medium">« {sortie.titre} »</span>.
            </>
          }
          voir={null}
          annulation={sortie.annulation}
          appel={appel}
        />
      );
    case "affaire-creee":
      return (
        <BlocAction
          phrase={
            <>
              J’ai ouvert le sujet{" "}
              <span className="font-medium">« {sortie.sujet.title} »</span>.
            </>
          }
          voir={{ href: `/sujets/${sortie.sujet.id}`, label: "Voir" }}
          annulation={sortie.annulation}
          appel={appel}
        >
          <Sujets sujets={[sortie.sujet]} />
        </BlocAction>
      );
    case "affaire-modifiee":
      return (
        <BlocAction
          phrase={
            <>
              <span className="font-medium">« {sortie.sujet.title} »</span> :{" "}
              {sortie.geste}.
            </>
          }
          voir={{ href: `/sujets/${sortie.sujet.id}`, label: "Voir" }}
          annulation={sortie.annulation}
          appel={appel}
        >
          <Sujets sujets={[sortie.sujet]} />
        </BlocAction>
      );
    case "brouillon":
      return (
        <BlocAction
          phrase={
            <>
              J’ai préparé une réponse pour {sortie.contact}. Rien n’est envoyé
              : vous la relisez, puis vous l’envoyez.
            </>
          }
          voir={{
            href: `/conversations/${sortie.conversationId}?repondre=${sortie.taskId}&from=%2Frelvo`,
            label: "Voir la réponse préparée",
          }}
          annulation={sortie.annulation}
          appel={appel}
        >
          <div className="rounded-(--rayon-sous-carte) border border-(--filet) bg-white px-3.5 py-2.5">
            <p className="line-clamp-4 text-[13.5px] leading-[18px] font-light whitespace-pre-line text-noir">
              {sortie.extrait}
            </p>
            {sortie.sources.length ? (
              <p className="mt-1.5 text-[12px] font-normal text-gris">
                Basé sur : {sortie.sources.join(", ")}
              </p>
            ) : null}
          </div>
        </BlocAction>
      );
    case "message-envoye":
      // Un message parti ne se défait pas : pas d'« Annuler », le texte exact
      // et la porte vers la conversation.
      return (
        <>
          <Phrase>
            ✦ J’ai envoyé ce message à{" "}
            <span className="font-medium">{sortie.destinataire}</span>, par{" "}
            {sortie.canal === "email" ? "e-mail" : "WhatsApp"}.
          </Phrase>
          <div className="rounded-(--rayon-sous-carte) border border-(--filet) bg-white px-3.5 py-2.5">
            <p className="text-[13.5px] leading-[18px] font-light whitespace-pre-line text-noir">
              {sortie.texte}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href={`/conversations/${sortie.conversationId}?message=${sortie.messageId}&from=%2Frelvo`}
              className={cn(RELVO_LINK, "py-1")}
            >
              → Voir la conversation
            </Link>
          </div>
        </>
      );
    case "note":
      return (
        <BlocAction
          phrase={
            <>
              Instruction{" "}
              <span className="font-medium">« {sortie.titre} »</span>{" "}
              {sortie.geste}
              {sortie.geste === "créée" ? ` dans ${sortie.domaine}` : ""}.
            </>
          }
          voir={
            sortie.folderId
              ? {
                  href: `/memoire/${sortie.folderId}`,
                  label: "Voir dans les Dossiers",
                }
              : null
          }
          annulation={sortie.annulation}
          appel={appel}
        />
      );
    case "activite":
      return (
        <BlocAction
          phrase={
            <>
              Activité <span className="font-medium">« {sortie.nom} »</span>{" "}
              {sortie.geste}.
            </>
          }
          voir={null}
          annulation={sortie.annulation}
          appel={appel}
        />
      );
    case "efface":
      return (
        <Phrase className="text-gris">
          {motDeLEfface(sortie.quoi, sortie.nombre)}
        </Phrase>
      );
    case "introuvable":
    case "erreur":
      return null;
  }
}

function BlocOutil({ part }: { part: Part }) {
  if (!isToolUIPart<OutilsRelvoUI>(part)) return null;
  const nom = getToolName(part) as keyof OutilsRelvoUI;
  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <Phrase className="text-gris">
          {EN_COURS[nom] ?? "Je regarde"}
          <Respire className="ml-1" />
        </Phrase>
      );
    case "output-available":
      return (
        <Sortie sortie={part.output as SortieOutil} appel={part.toolCallId} />
      );
    case "output-error":
      return <Phrase className="text-gris">Je n’ai pas pu faire ça.</Phrase>;
    default:
      return null;
  }
}

/** Les outils par lesquels Relvo CHERCHE un message : leur résultat ne se montre pas (R19). */
const OUTILS_DE_RECHERCHE = new Set<string>(["search_messages", "get_message"]);

/** Une recherche ABOUTIE — sa sortie est là. En cours, elle garde son « je cherche… ». */
function estRechercheFinie(p: Part): boolean {
  return (
    isToolUIPart<OutilsRelvoUI>(p) &&
    OUTILS_DE_RECHERCHE.has(getToolName(p)) &&
    p.state === "output-available"
  );
}

/**
 * Ce que le dirigeant voit d'une recherche de Relvo : UNE ligne grise, quel
 * que soit le nombre de tentatives qui se suivent — avec ce qui a été cherché
 * en dernier. Les messages eux-mêmes ne paraissent que si Relvo les désigne.
 */
function LigneRecherche({
  parts,
  enCours,
}: {
  parts: Part[];
  /** Le tour court encore et rien ne suit cette recherche : Relvo lit ce qu'il a trouvé. */
  enCours: boolean;
}) {
  const criteres = parts
    .map((p) => {
      const sortie = (p as { output?: SortieOutil }).output;
      return sortie?.type === "messages" ? sortie.criteres : null;
    })
    .filter(Boolean)
    .pop();
  return (
    <Phrase className="text-[13px] text-gris">
      {enCours
        ? "Je cherche dans vos messages"
        : "J’ai cherché dans vos messages"}
      {criteres ? ` : ${criteres}` : ""}
      {enCours ? <Respire className="ml-1" /> : "."}
    </Phrase>
  );
}

function TourRelvo({
  message,
  enCours = false,
}: {
  message: RelvoUIMessage;
  /** Le flux de ce tour n'est pas fini. */
  enCours?: boolean;
}) {
  const parts = message.parts as Part[];
  const visibles = parts.filter(
    (p) => (p.type === "text" && p.text.trim()) || isToolUIPart(p),
  );
  const arret = message.metadata?.arret ?? null;
  if (visibles.length === 0 && !arret) return null;
  // Les recherches abouties qui se suivent se fondent en une ligne.
  const blocs: (Part | Part[])[] = [];
  for (const p of visibles) {
    const dernier = blocs[blocs.length - 1];
    if (estRechercheFinie(p)) {
      if (Array.isArray(dernier)) dernier.push(p);
      else blocs.push([p]);
    } else {
      blocs.push(p);
    }
  }
  return (
    <Tour>
      {blocs.map((b, i) =>
        Array.isArray(b) ? (
          <LigneRecherche
            key={i}
            parts={b}
            enCours={enCours && i === blocs.length - 1}
          />
        ) : b.type === "text" ? (
          <TexteRelvo key={i} texte={b.text} />
        ) : (
          <BlocOutil key={i} part={b} />
        ),
      )}
      {arret ? (
        <Phrase className="text-secondaire">{phraseArret(arret)}</Phrase>
      ) : null}
    </Tour>
  );
}

function TourDirigeant({ message }: { message: RelvoUIMessage }) {
  const texte = message.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("\n")
    .trim();
  if (!texte) return null;
  return (
    <p className="max-w-[82%] self-end rounded-[20px_20px_4px_20px] bg-relvo px-3.5 py-2.5 text-[15px] leading-[21px] break-words whitespace-pre-line text-white">
      {texte}
    </p>
  );
}

/** Une erreur dans le fil (M10.15) : une phrase de Relvo, et le geste qui va avec. */
function BlocErreur({
  message,
  onRetry,
}: {
  message: string | undefined;
  onRetry: () => void;
}) {
  const e = phraseErreur(message);
  return (
    <Tour label="Relvo n’a pas pu répondre">
      <Phrase>{e.phrase}</Phrase>
      {e.lien || e.reessayer ? (
        <div className="flex flex-wrap items-center gap-2">
          {e.lien ? (
            <Link href={e.lien.href} className={PILULE}>
              {e.lien.label}
            </Link>
          ) : null}
          {e.reessayer ? (
            <button type="button" onClick={onRetry} className={PILULE}>
              Réessayer
            </button>
          ) : null}
        </div>
      ) : null}
    </Tour>
  );
}

export function RelvoFil({
  echangeId = null,
  annules = [],
  messages,
  status,
  error,
  onRetry,
}: {
  /** L'échange que ce fil montre, pour y retenir un geste annulé. */
  echangeId?: string | null;
  /** Les appels d'outil dont le geste est déjà annulé. */
  annules?: string[];
  messages: RelvoUIMessage[];
  status: "submitted" | "streaming" | "ready" | "error";
  error: Error | undefined;
  onRetry: () => void;
}) {
  const dernier = messages[messages.length - 1];
  const attend =
    status === "submitted" ||
    (status === "streaming" && dernier?.role === "user");
  const [echange] = useState(() => ({
    id: echangeId,
    annules: new Set(annules),
  }));
  return (
    <Echange value={echange}>
      <div className="flex flex-col gap-4">
        {messages.map((m) =>
          m.role === "user" ? (
            <TourDirigeant key={m.id} message={m} />
          ) : (
            <TourRelvo
              key={m.id}
              message={m}
              enCours={status === "streaming" && m === dernier}
            />
          ),
        )}
        {attend ? (
          <Tour label="Relvo réfléchit">
            <Phrase className="text-secondaire">
              Je regarde
              <Respire className="ml-1" />
            </Phrase>
          </Tour>
        ) : null}
        {status === "error" ? (
          <BlocErreur message={error?.message} onRetry={onRetry} />
        ) : null}
      </div>
    </Echange>
  );
}

/** « 19 oct. » depuis un horodatage français « AAAA-MM-JJ HH:MM » (PITFALLS #55), sans parser d'instant. */
function jourCourt(horodatage: string): string {
  return new Date(`${horodatage.slice(0, 10)}T12:00:00Z`).toLocaleDateString(
    "fr-FR",
    { day: "numeric", month: "short", timeZone: "UTC" },
  );
}
