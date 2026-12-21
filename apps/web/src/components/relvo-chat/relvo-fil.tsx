"use client";

import {
  Fragment,
  createContext,
  useContext,
  useMemo,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getToolName, isToolUIPart, type UIMessagePart } from "ai";
import { toast } from "sonner";
import type { ConnaissanceTrouvee } from "@relvo/db";
import { LigneDeConversation } from "@/components/conversations/ligne-de-conversation";
import { LectureVivante } from "@/components/relvo-chat/lecture-vivante";
import { MessagesRetrouves } from "@/components/relvo-chat/message-retrouve";
import { ParcoursPropose } from "@/components/relvo-chat/parcours-propose";
import {
  BlocDAction,
  BulleDuDirigeant,
  CarteDeLignes,
  Discret,
  EnTrainDe,
  Phrase,
  PILULE,
  TourDeRelvo as Tour,
} from "@/components/relvo-chat/tour";
import { User } from "@/components/shared/picto";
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
  ContactLigne,
  ConversationLigne,
  DossierLigne,
  OutilsRelvoUI,
  RelvoUIMessage,
  SortieOutil,
} from "@/server/ia/echange/outils";
import { ficheDeLActivite, sujetsDuDossier } from "@/lib/construction";
import { initialsFor } from "@/lib/display";
import { motDeLEfface } from "@/lib/echange-epuration";
import { phraseArret, phraseErreur } from "@/lib/echange-erreurs";
import {
  blocsDuTour,
  ligneDeConversation,
  motDesRecherches,
  objetsDesGestes,
  phraseEnCours,
  titresConnus,
} from "@/lib/echange-fil";
import { gesteDeLaSortie } from "@/lib/echange-resultats";
import { annulable } from "@/lib/relvo-annulation";
import { annulerGesteAction } from "@/server/actions/relvo";
import { cn } from "@/lib/utils";

// Le FIL de l'échange avec Relvo (M10.9, M10.10, M10.14, M43.5) — ce que le
// dirigeant lit.
//
// Un tour du dirigeant est une bulle violette, à droite ; un tour de Relvo se
// lit À NU sur le fond de la page (planche `R-Fil`) : son étiquette — le signe
// et « Relvo » —, puis son texte qui arrive en flux, et chaque outil appelé
// rendu à sa place : d'abord ce qu'il est en train de faire, sous un anneau,
// puis le résultat avec les composants des écrans — un sujet est une ligne de
// sujet, une tâche une ligne de tâche, une conversation sa ligne (01 §11
// « Relvo rend les mêmes composants que l'interface », invariant 31). Jamais
// une liste à puces pour ce que le produit sait rendre.
//
// CE QUE RELVO A FAIT (planche `R-Action`) tient dans un bloc violet cerné : la
// coche, la phrase du geste — la même qu'en tête d'un échange relu
// (`gesteDeLaSortie`) —, et dessous « Voir » et « Annuler » en pilules.
// « Annuler » défait par la même fonction du domaine que l'écran
// (`defaireGeste`) et n'est là que tant qu'il peut servir : quelques minutes —
// au-delà, le geste se défait par les écrans habituels. Ce que ses gestes ont
// touché se montre sous leurs blocs, une fois.
//
// LA RECHERCHE DE MESSAGES (R19, planche `R-Messages`) : ce que Relvo trouve en
// cherchant est sa matière, pas sa réponse. Ses recherches qui se suivent se
// comptent en UNE ligne grise ; seuls les messages qu'il DÉSIGNE
// (`show_messages`) se rendent en cartes.
//
// Un tour n'est pas une carte : ce que Relvo montre se pose sur le fond, en
// lignes de verre, comme sur leur page. Les règles sont dans `lib/echange-fil`.

type Part = UIMessagePart<never, OutilsRelvoUI>;

/** Un outil appelé, sa sortie rendue. */
type Appel = { toolCallId: string; output: SortieOutil };
const appelDe = (p: Part) => p as unknown as Appel;

/**
 * L'échange que le fil montre : un geste annulé s'y retient (M43.3), un geste
 * déjà annulé — dans cet écran ou un autre — s'y lit comme tel, et les sujets
 * qu'il a déjà montrés se nomment quand Relvo les rouvre.
 */
const Echange = createContext<{
  id: string | null;
  annules: Set<string>;
  titres: string[];
}>({
  id: null,
  annules: new Set(),
  titres: [],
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

/** Le rang d'une carte de lignes : ce qu'il nomme, et dessous ce qu'on en sait. */
const RANG = "block px-3.5 py-2.5";
const RANG_TOUCHE = "active:bg-encre/5";
const NOM = "block truncate text-[15px] leading-5 font-bold text-encre";
const DESSOUS = "block text-[12.5px] leading-[17px] text-secondaire";

/** Un texte que Relvo a écrit pour le dirigeant — une réponse préparée, un message parti. */
function TexteEcrit({
  children,
  pied,
}: {
  children: string;
  pied?: string | null;
}) {
  return (
    <div className="verre rounded-(--rayon-ligne) px-3.5 py-3">
      <p className="line-clamp-6 text-[14px] leading-[21px] whitespace-pre-line text-encre">
        {children}
      </p>
      {pied ? (
        <p className="mt-1.5 text-[12px] leading-[17px] text-secondaire">
          {pied}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Un GESTE de Relvo dans le fil : son bloc violet, « Voir » s'il y a où aller,
 * « Annuler » tant qu'il se défait d'ici. Annulé, il n'en reste que la phrase,
 * barrée.
 */
function BlocAction({
  appel,
  annule,
  onAnnule,
}: {
  /** L'appel d'outil qui a fait le geste : c'est lui que l'échange retient comme annulé. */
  appel: Appel;
  annule: boolean;
  onAnnule: () => void;
}) {
  const echange = useContext(Echange);
  const [pending, start] = useTransition();
  const geste = gesteDeLaSortie(appel.output);
  if (!geste) return null;
  if (annule) {
    return (
      <Discret>
        <span className="line-through">{geste.phrase}</span> Annulé.
      </Discret>
    );
  }
  const annulation = geste.annulation;
  function annuler() {
    if (!annulation) return;
    start(async () => {
      const res = await annulerGesteAction(
        annulation,
        echange.id
          ? { echangeId: echange.id, appel: appel.toolCallId }
          : undefined,
      );
      if (res.ok) {
        onAnnule();
        toast.success(res.data.fait);
      } else {
        toast.error(res.message);
      }
    });
  }
  const voir = geste.voir ? (
    <Link
      href={geste.voir}
      aria-label={`Voir : ${geste.phrase}`}
      className={PILULE}
    >
      {appel.output.type === "brouillon" ? "Relire la réponse" : "Voir"}
    </Link>
  ) : null;
  const defaire =
    annulation && annulable(annulation) ? (
      <button
        type="button"
        onClick={annuler}
        disabled={pending}
        className={PILULE}
      >
        {pending ? "Annulation…" : "Annuler"}
      </button>
    ) : null;
  return (
    <BlocDAction phrase={geste.phrase}>
      {voir || defaire ? (
        <>
          {voir}
          {defaire}
        </>
      ) : null}
    </BlocDAction>
  );
}

/**
 * Les gestes qui se suivent : leurs blocs d'abord, puis ce qu'ils ont touché —
 * chaque sujet, chaque tâche une fois, dans son dernier état. Un geste annulé
 * ne montre plus rien de ce qu'il avait fait.
 */
function Gestes({ parts }: { parts: Part[] }) {
  const echange = useContext(Echange);
  const appels = parts.map(appelDe);
  const [annules, setAnnules] = useState(
    () =>
      new Set(
        appels.map((a) => a.toolCallId).filter((id) => echange.annules.has(id)),
      ),
  );
  const vivants = appels.filter((a) => !annules.has(a.toolCallId));
  const { sujets, taches } = objetsDesGestes(vivants.map((a) => a.output));
  return (
    <>
      {appels.map((a) => {
        const annule = annules.has(a.toolCallId);
        const s = a.output;
        return (
          <Fragment key={a.toolCallId}>
            <BlocAction
              appel={a}
              annule={annule}
              onAnnule={() =>
                setAnnules((avant) => new Set(avant).add(a.toolCallId))
              }
            />
            {annule ? null : s.type === "brouillon" ? (
              <TexteEcrit
                pied={
                  s.sources.length ? `Basé sur : ${s.sources.join(", ")}` : null
                }
              >
                {s.extrait}
              </TexteEcrit>
            ) : s.type === "message-envoye" ? (
              <TexteEcrit>{s.texte}</TexteEcrit>
            ) : null}
          </Fragment>
        );
      })}
      <Sujets sujets={sujets} />
      <Taches taches={taches} />
    </>
  );
}

function Conversations({
  conversations,
}: {
  conversations: ConversationLigne[];
}) {
  if (conversations.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {conversations.map((c) => (
        <Link
          key={c.id}
          href={`/conversations/${c.id}`}
          className="block rounded-(--rayon-ligne) active:[&>span]:bg-white/70"
        >
          <LigneDeConversation data={ligneDeConversation(c)} />
        </Link>
      ))}
    </div>
  );
}

function Contacts({ contacts }: { contacts: ContactLigne[] }) {
  if (contacts.length === 0) return null;
  return (
    <CarteDeLignes>
      {contacts.map((c) => (
        <Link
          key={c.id}
          href={`/contacts/${c.id}`}
          className={cn(
            "flex min-h-14 items-center gap-3 px-3.5 py-2",
            RANG_TOUCHE,
          )}
        >
          <span
            aria-hidden
            className="grid size-9 flex-none place-items-center rounded-full bg-relvo-pale text-[12px] font-extrabold text-relvo-texte"
          >
            {initialsFor(c.nom) ?? <User className="size-[18px]" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className={NOM}>{c.nom}</span>
            {c.entreprise || c.email || c.telephone ? (
              <span className={cn(DESSOUS, "truncate")}>
                {[c.entreprise, c.email ?? c.telephone]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            ) : null}
          </span>
        </Link>
      ))}
    </CarteDeLignes>
  );
}

function Memoire({ connaissances }: { connaissances: ConnaissanceTrouvee[] }) {
  if (connaissances.length === 0) return null;
  return (
    <CarteDeLignes>
      {connaissances.map((k) => {
        const contenu = (
          <>
            <span className="flex items-baseline justify-between gap-2">
              <span className={cn(NOM, "min-w-0")}>{k.titre}</span>
              <span className="flex-none text-[12px] text-secondaire">
                {k.domaine}
                {!k.active ? " · désactivée" : ""}
              </span>
            </span>
            {k.contenu ? (
              <span className={cn(DESSOUS, "line-clamp-2")}>{k.contenu}</span>
            ) : null}
          </>
        );
        // Une connaissance n'a pas de page où mener : elle se lit ici.
        return (
          <div key={k.id} className={RANG}>
            {contenu}
          </div>
        );
      })}
    </CarteDeLignes>
  );
}

/**
 * Les dossiers du compte, en arbre : l'indentation dit la profondeur. Chaque
 * ACTIVITÉ ouvre ses dossiers — elle se lit en gras et mène à sa fiche ; un
 * dossier mène à ses sujets. Un dossier de l'arbre d'avant ne mène nulle
 * part : il n'a plus d'écran (M37.8).
 */
function Dossiers({ dossiers }: { dossiers: DossierLigne[] }) {
  if (dossiers.length === 0) return null;
  return (
    <CarteDeLignes>
      {dossiers.map((d) => {
        const ligne =
          "flex min-h-11 items-center gap-2 py-2 pr-3.5 text-[14px] leading-5";
        const style = { paddingLeft: `${14 + (d.profondeur - 1) * 16}px` };
        const contenu = (
          <>
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-encre",
                d.activite && "font-extrabold",
              )}
            >
              {d.nom}
            </span>
            {d.affairesOuvertes > 0 ? (
              <span className="flex-none text-[12px] font-bold text-secondaire tabular-nums">
                {d.affairesOuvertes}
              </span>
            ) : null}
          </>
        );
        const href = d.activite
          ? ficheDeLActivite(d.id)
          : d.activityId
            ? sujetsDuDossier(d.activityId, d.id)
            : null;
        return href ? (
          <Link
            key={d.id}
            href={href}
            className={cn(ligne, RANG_TOUCHE)}
            style={style}
          >
            {contenu}
          </Link>
        ) : (
          <div key={d.id} className={ligne} style={style}>
            {contenu}
          </div>
        );
      })}
    </CarteDeLignes>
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

/** Ce qu'un outil de LECTURE rend. Un geste, lui, se lit dans son bloc (`Gestes`). */
function Sortie({ sortie }: { sortie: SortieOutil }) {
  const pathname = usePathname();
  switch (sortie.type) {
    case "affaires":
      return <Sujets sujets={sortie.sujets} />;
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
      // La même carte que l'échange d'une lecture (01 §11 : Relvo rend les
      // composants du produit), le nom de la boîte quand il y en a plusieurs.
      return (
        <div className="space-y-2">
          {sortie.lectures.map((l) => (
            <LectureVivante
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
        <CarteDeLignes>
          {sortie.lignes.map((l) => (
            <div
              key={l.libelle}
              className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2"
            >
              <span className="text-[14px] leading-5 text-encre">
                {l.libelle}
              </span>
              <span className="text-[20px] leading-6 font-extrabold text-encre tabular-nums">
                {l.valeur}
              </span>
            </div>
          ))}
        </CarteDeLignes>
      );
    case "contacts":
      return <Contacts contacts={sortie.contacts} />;
    case "contact":
      return (
        <>
          <Contacts contacts={[sortie.contact]} />
          <Sujets sujets={sortie.sujets} />
        </>
      );
    case "messages-montres":
      return <MessagesRetrouves messages={sortie.messages} from={pathname} />;
    case "conversations":
      return <Conversations conversations={sortie.conversations} />;
    case "memoire":
      return <Memoire connaissances={sortie.connaissances} />;
    case "dossiers":
      return <Dossiers dossiers={sortie.dossiers} />;
    case "parcours-propose":
      return <ParcoursPropose parcours={sortie} />;
    case "efface":
      return <Discret>{motDeLEfface(sortie.quoi, sortie.nombre)}</Discret>;
    default:
      // Une recherche tient en une ligne (`Recherches`), un geste dans son
      // bloc (`Gestes`) ; ce qui est introuvable, Relvo le dit lui-même.
      return null;
  }
}

function BlocOutil({ part }: { part: Part }) {
  const echange = useContext(Echange);
  if (!isToolUIPart<OutilsRelvoUI>(part)) return null;
  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <EnTrainDe>
          {phraseEnCours(getToolName(part), part.input, echange.titres)}
        </EnTrainDe>
      );
    case "output-available":
      return <Sortie sortie={part.output as SortieOutil} />;
    case "output-error":
      return <Discret>Je n’ai pas pu faire ça.</Discret>;
    default:
      return null;
  }
}

/**
 * Ce que le dirigeant voit des recherches de Relvo : UNE ligne grise qui les
 * compte, quel que soit leur nombre. Les messages eux-mêmes ne paraissent que
 * s'il les désigne.
 */
function Recherches({
  parts,
  enCours,
}: {
  parts: Part[];
  /** Le tour court encore et rien ne suit ces recherches : Relvo lit ce qu'il a trouvé. */
  enCours: boolean;
}) {
  return enCours ? (
    <EnTrainDe>Je cherche dans vos messages</EnTrainDe>
  ) : (
    <Discret>{motDesRecherches(parts.length)}</Discret>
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
  const blocs = blocsDuTour(message.parts as Part[]);
  const arret = message.metadata?.arret ?? null;
  if (blocs.length === 0 && !arret) return null;
  return (
    <Tour>
      {blocs.map((b, i) =>
        b.genre === "recherches" ? (
          <Recherches
            key={i}
            parts={b.parts}
            enCours={enCours && i === blocs.length - 1}
          />
        ) : b.genre === "gestes" ? (
          <Gestes key={i} parts={b.parts} />
        ) : b.genre === "texte" ? (
          <TexteRelvo key={i} texte={(b.part as { text: string }).text} />
        ) : (
          <BlocOutil key={i} part={b.part} />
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
  return <BulleDuDirigeant>{texte}</BulleDuDirigeant>;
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
  const [depart] = useState(() => ({
    id: echangeId,
    annules: new Set(annules),
  }));
  const titres = useMemo(() => titresConnus(messages), [messages]);
  const echange = useMemo(() => ({ ...depart, titres }), [depart, titres]);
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
            <EnTrainDe>Je regarde</EnTrainDe>
          </Tour>
        ) : null}
        {status === "error" ? (
          <BlocErreur message={error?.message} onRetry={onRetry} />
        ) : null}
      </div>
    </Echange>
  );
}
