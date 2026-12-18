"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Plus, X } from "lucide-react";
import { ClockCounterClockwise, Note } from "@/components/shared/picto";
import { MobileFrame } from "@/components/layout/mobile-frame";
import {
  RelvoHeader,
  SKY_BTN,
  SkyTail,
} from "@/components/layout/relvo-header";
import { RelvoBlock, RelvoSentence } from "@/components/shared/relvo-block";
import { RecipientComposer } from "@/components/shared/recipient-composer";
import { RelvoFil } from "@/components/relvo-chat/relvo-fil";
import { InvitationNotifications } from "@/components/relvo-chat/invitation-notifications";
import { AttenteRelvo } from "@/components/relvo-chat/attente-relvo";
import type { EchangeRelvo } from "@relvo/db";
import type { RelvoUIMessage } from "@/server/ia/echange/outils";
import type { EchangePourLEcran } from "@/server/echanges";

// L'échange avec Relvo, plein écran (M10.1 à M10.6, M10.14). Relvo parle en
// premier (invariant 36) : l'état vide est un BLOC DE RELVO avec des invites
// fléchées, jamais de fausses bulles (invariant 28). Dès le premier tour, le
// fil prend la place. Le composer est CELUI des conversations ; un envoi part
// à la route de l'échange, qui répond en flux (`useChat`).
//
// Page-aware (invariant 26) : la page d'origine voyage avec chaque tour
// (`from`), et la puce de contexte s'efface d'un × pour passer en discussion
// générale — sans quitter la page, le retour reste celui d'origine.
//
// La mémoire est celle du COMPTE (invariant 23, 05 §11.3) : le serveur
// enregistre l'échange à la fin de chaque tour, et c'est lui qui dit lequel
// ouvrir — celui qu'on reprend de l'historique (`?reprendre=<id>`), le dernier
// s'il a moins de cinq minutes (05 §11.2), sinon un échange neuf
// (`?nouveau=1` en force un). L'écran garde l'échange qu'il a ouvert : une
// page qui se recalcule sous lui ne le lui change pas.
//
// Relvo parle en premier (invariant 36), mais il NE MÉLANGE PAS ce qu'il a à
// dire avec la discussion du dirigeant (05 §11.12, recette de l'alpha) : ses
// questions, la lecture du courrier, chaque chose est un ÉCHANGE À PART
// (`EchangeRelvo`). Ici, dans l'échange vide, une ligne par échange qui
// attend — et nulle part ailleurs : l'accueil et le dock les annoncent déjà,
// l'historique est celui des échanges du dirigeant.

export function RelvoChatShell({
  echange,
  cle,
  ...reste
}: Omit<Parameters<typeof RelvoSession>[0], "initial"> & {
  /** L'échange à ouvrir, tel que le serveur le garde — ou un échange neuf. */
  echange: EchangePourLEcran;
  /** Ce qu'on a demandé à ouvrir : tant qu'il ne change pas, l'écran garde son échange. */
  cle: string;
}) {
  return <RelvoSession key={cle} initial={echange} {...reste} />;
}

function RelvoSession({
  initial: ouvert,
  backHref,
  from,
  contextLabel,
  prompts,
  initialText = "",
  dicte = null,
  attend = [],
  pending = 0,
  clePublique = null,
}: {
  initial: EchangePourLEcran;
  backHref: string;
  /** La page d'origine, transmise à chaque tour. */
  from: string | null;
  /** Libellé de la puce page-aware (le titre d'un sujet, « Sujets »), ou null. */
  contextLabel: string | null;
  prompts: string[];
  /** Premier tour proposé (une suggestion de l'accueil) : pré-rempli, jamais envoyé seul. */
  initialText?: string;
  /** Une dictée depuis le disque du dock (M22.8) : ENVOYÉE en premier tour, sans relecture. */
  dicte?: string | null;
  /** Les échanges de Relvo qui attendent — une ligne chacun en tête de l'échange vide. */
  attend?: EchangeRelvo[];
  /** Ceux qui attendent une RÉPONSE : tant qu'il y en a, pas d'invitation aux notifications. */
  pending?: number;
  /** La clé publique VAPID : l'invitation à activer les notifications, quand rien n'attend de réponse. */
  clePublique?: string | null;
}) {
  // L'échange ouvert est gardé tel qu'il est arrivé : le serveur peut
  // recalculer la page (un geste annulé invalide ses données) sans que le fil
  // en cours change sous les yeux.
  const [initial] = useState(ouvert);
  useEffect(oublierLaMemoireLocale, []);
  // Une invite touchée se pose dans le composer : le composant repart avec
  // ce texte (la clé change), l'utilisateur l'envoie ou le corrige.
  const [seed, setSeed] = useState(initialText);
  const [seedKey, setSeedKey] = useState(0);
  const [general, setGeneral] = useState(false);

  // La page et le mode voyagent avec CHAQUE tour (corps de la requête), pas
  // avec le transport : la bascule en discussion générale vaut dès le tour
  // suivant.
  const [transport] = useState(
    () => new DefaultChatTransport<RelvoUIMessage>({ api: "/api/relvo" }),
  );
  const { messages, sendMessage, status, error, regenerate } =
    useChat<RelvoUIMessage>({
      id: initial.id,
      transport,
      messages: initial.messages,
    });
  const busy = status === "submitted" || status === "streaming";

  // La dictée du dock part d'elle-même, une fois, dans un échange vide : le
  // geste, c'est relâcher — pas relire (M22.3). L'adresse perd ensuite la
  // dictée, pour qu'un rechargement ne la renvoie pas.
  const dicteEnvoyee = useRef(false);
  useEffect(() => {
    if (!dicte || dicteEnvoyee.current || messages.length > 0) return;
    dicteEnvoyee.current = true;
    void sendMessage({ text: dicte }, { body: { from, general } });
    const url = new URL(window.location.href);
    url.searchParams.delete("dicte");
    window.history.replaceState(null, "", url.toString());
  }, [dicte, messages.length, sendMessage, from, general]);

  function fill(text: string) {
    setSeed(text);
    setSeedKey((k) => k + 1);
  }

  // Le fil suit ce qui arrive : on reste en bas tant que Relvo écrit.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = mainRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const vide = messages.length === 0;
  const nouveauHref = `/relvo?nouveau=1${from ? `&from=${encodeURIComponent(from)}` : ""}`;

  return (
    <MobileFrame>
      {/* Le ciel est FIXE : sa queue se pose en tête de ce qui défile. */}
      <RelvoHeader
        back={backHref}
        title="Relvo"
        tail={false}
        action={
          <div className="flex items-center gap-2">
            {!vide ? (
              <Link
                href={nouveauHref}
                aria-label="Nouvel échange"
                className={SKY_BTN}
              >
                <Plus className="size-[18px]" strokeWidth={2.4} />
              </Link>
            ) : null}
            <Link
              href="/relvo/instructions"
              aria-label="Mes instructions"
              className={SKY_BTN}
            >
              <Note className="size-[18px]" />
            </Link>
            <Link
              href="/relvo/historique"
              aria-label="Mes échanges"
              className={SKY_BTN}
            >
              <ClockCounterClockwise className="size-[18px]" />
            </Link>
          </div>
        }
      />

      <main
        ref={mainRef}
        className="entre-ecran min-h-0 flex-1 overflow-y-auto bg-background px-4 pt-4 pb-6"
      >
        <SkyTail className="-mx-4 -mt-4" />
        {contextLabel && !general ? (
          <div className="mb-3 flex">
            <span className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-(--rayon-pilule) border border-(--filet) bg-white pr-1 pl-3 text-[13px] font-normal text-noir shadow-carte">
              <span className="truncate">{contextLabel}</span>
              <button
                type="button"
                onClick={() => setGeneral(true)}
                aria-label="Quitter ce contexte"
                className="relative grid size-7 flex-none place-items-center rounded-full text-gris before:absolute before:-inset-2 before:content-[''] active:bg-(--fond-puce)"
              >
                <X className="size-3.5" strokeWidth={2.4} />
              </button>
            </span>
          </div>
        ) : null}

        {/* Ce que Relvo attend, une ligne par échange — dans l'échange vide
            seulement : un fil en cours reste celui du dirigeant. */}
        {vide ? <AttenteRelvo echanges={attend} className="mb-3" /> : null}
        {/* La dernière étape de la prise en main : les notifications de CET
            appareil, une fois que rien n'attend de réponse. */}
        {pending === 0 ? (
          <InvitationNotifications clePublique={clePublique} />
        ) : null}

        {vide ? (
          <RelvoBlock className="pb-2">
            <RelvoSentence>Dites-moi ce que vous voulez faire.</RelvoSentence>
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => fill(p)}
                className="mt-0.5 block w-full py-1.5 pl-[1.1em] text-left -indent-[1.1em] text-[14px] leading-[18px] font-medium text-relvo active:opacity-80"
              >
                → {p}
              </button>
            ))}
          </RelvoBlock>
        ) : (
          <RelvoFil
            echangeId={initial.id}
            annules={initial.annules}
            messages={messages}
            status={status}
            error={error}
            onRetry={() => regenerate({ body: { from, general } })}
          />
        )}
      </main>

      <RecipientComposer
        key={seedKey}
        placeholder="Écrire à Relvo…"
        defaultValue={seed}
        dictee
        onSend={(text) => {
          // Un tour à la fois : le texte reste dans le champ tant que Relvo écrit.
          if (busy) return false;
          void sendMessage({ text }, { body: { from, general } });
          return true;
        }}
      />
    </MobileFrame>
  );
}

/**
 * Les échanges vivaient sur l'appareil, dans IndexedDB, avant de passer côté
 * serveur (M43.3) : ce qu'il en reste ne se relit plus nulle part, on l'efface.
 */
function oublierLaMemoireLocale() {
  try {
    indexedDB.deleteDatabase("relvo-echanges");
  } catch {
    // Sans IndexedDB (navigation privée stricte), il n'y a rien à oublier.
  }
}
