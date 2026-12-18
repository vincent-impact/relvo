"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { X } from "lucide-react";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { RelvoFil } from "@/components/relvo-chat/relvo-fil";
import { InvitationNotifications } from "@/components/relvo-chat/invitation-notifications";
import { CeQuiEnEstSorti } from "@/components/relvo-chat/ce-qui-en-est-sorti";
import { EchangeEntete } from "@/components/relvo-chat/echange-entete";
import { PortailAccueil } from "@/components/relvo-chat/portail-accueil";
import { PortailEntete } from "@/components/relvo-chat/portail-entete";
import {
  DemandesRepliees,
  RelvoVousDemande,
} from "@/components/relvo-chat/relvo-demande";
import { SaisieRelvo } from "@/components/relvo-chat/saisie-relvo";
import type { EchangeDeLHistorique, LigneDeDemande } from "@/lib/relvo-portail";
import type { RelvoUIMessage } from "@/server/ia/echange/outils";
import type { EchangePourLEcran } from "@/server/echanges";

// LE PORTAIL DE RELVO, plein écran (M43.1, planches `R-Nouveau`, `R-Calme`,
// `R-Fil`) — un seul écran pour lui parler, sans onglets. Vide, il montre ce
// que Relvo demande, puis « Que puis-je faire pour vous ? » et des phrases
// qu'on lui dirait — jamais de fausses bulles (invariant 28) —, puis les
// derniers échanges. Dès le premier tour, le fil prend la place. Un envoi part
// à la route de l'échange, qui répond en flux (`useChat`).
//
// Conscient de la page (invariant 26) : la page d'origine voyage avec chaque
// tour (`from`), et la puce de contexte s'efface d'une croix pour passer en
// discussion générale — sans quitter la page, la croix de l'en-tête rend
// toujours celle d'où l'on vient.
//
// La mémoire est celle du COMPTE (invariant 23, 05 §11.3) : le serveur
// enregistre l'échange à la fin de chaque tour, et c'est lui qui dit lequel
// ouvrir — celui qu'on reprend de l'historique (`?reprendre=<id>`), le dernier
// s'il a moins de cinq minutes (05 §11.2), sinon un échange neuf
// (`?nouveau=1` en force un). L'écran garde l'échange qu'il a ouvert : une
// page qui se recalcule sous lui ne le lui change pas.
//
// Relvo parle en premier (invariant 36), mais il NE MÉLANGE PAS ce qu'il a à
// dire avec la discussion du dirigeant (05 §11.12) : ses questions, la lecture
// du courrier, chaque chose est un ÉCHANGE À PART. Ici, « Relvo vous demande »
// en donne une ligne chacun, en tête de l'échange vide ; dès qu'on lui parle,
// elles se replient en une seule, épinglée sous l'en-tête — jamais dans le fil
// (`relvo-demande.tsx`).
//
// UN ÉCHANGE RELU (M43.4, planche `R-Relu`) — rouvert depuis l'historique ou
// les derniers échanges : c'est un écran poussé, avec la flèche, son intitulé
// et, dessous, quand et ce qui en est sorti ; il montre D'ABORD ses résultats
// (`CeQuiEnEstSorti`), puis son fil. La saisie reste : on peut le reprendre.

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
  suggestions,
  derniers = [],
  initialText = "",
  dicte = null,
  demandes = [],
  clePublique = null,
  relu = null,
}: {
  initial: EchangePourLEcran;
  backHref: string;
  /** La page d'origine, transmise à chaque tour. */
  from: string | null;
  /** Libellé de la puce page-aware (le titre d'un sujet, « Sujets »), ou null. */
  contextLabel: string | null;
  /** Des phrases qu'on lui dirait, d'après la page d'où l'on vient. */
  suggestions: string[];
  /** Les derniers échanges, à rouvrir depuis l'échange vide. */
  derniers?: EchangeDeLHistorique[];
  /** Premier tour proposé (une suggestion de l'accueil) : pré-rempli, jamais envoyé seul. */
  initialText?: string;
  /** Une dictée depuis le disque du dock (M22.8) : ENVOYÉE en premier tour, sans relecture. */
  dicte?: string | null;
  /** Ce que Relvo demande et ce qu'il fait : une ligne par échange de Relvo. */
  demandes?: LigneDeDemande[];
  /** La clé publique VAPID : l'invitation à activer les notifications, quand rien n'attend de réponse. */
  clePublique?: string | null;
  /** L'échange est RELU : où revenir, et où il en est (« Hier · 2 sujets modifiés »). */
  relu?: { retour: string; etat: string } | null;
}) {
  // L'échange ouvert est gardé tel qu'il est arrivé : le serveur peut
  // recalculer la page (un geste annulé invalide ses données) sans que le fil
  // en cours change sous les yeux.
  const [initial] = useState(ouvert);
  useEffect(oublierLaMemoireLocale, []);
  // Une suggestion touchée se pose dans le champ : la saisie repart avec ce
  // texte (la clé change), l'utilisateur l'envoie ou le corrige.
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
  const attendent = demandes.some((d) => d.attend);

  return (
    <MobileFrame>
      {relu ? (
        <EchangeEntete
          retour={relu.retour}
          titre={initial.titre ?? "Relvo"}
          etat={relu.etat}
        />
      ) : (
        <PortailEntete fermer={backHref} />
      )}
      {/* Dès qu'on lui parle, ce que Relvo demande tient en une ligne, ici. */}
      {!vide && !relu ? <DemandesRepliees lignes={demandes} /> : null}

      <main
        ref={mainRef}
        className="entre-ecran min-h-0 flex-1 overflow-y-auto px-4 pt-3.5 pb-6"
      >
        {contextLabel && !general ? (
          <div className="mb-3.5 flex">
            <span className="verre inline-flex h-9 max-w-full min-w-0 items-center gap-1 rounded-full pr-1 pl-3.5 text-[13px] font-bold text-encre">
              <span className="truncate">{contextLabel}</span>
              <button
                type="button"
                onClick={() => setGeneral(true)}
                aria-label="Quitter ce contexte"
                className="relative grid size-7 flex-none place-items-center rounded-full text-secondaire before:absolute before:-inset-2 before:content-['']"
              >
                <X className="size-3.5" strokeWidth={2.4} />
              </button>
            </span>
          </div>
        ) : null}

        {vide ? (
          <>
            <RelvoVousDemande lignes={demandes} className="mb-6" />
            {/* La dernière étape de la prise en main : les notifications de
                CET appareil, une fois que rien n'attend de réponse. */}
            {!attendent ? (
              <InvitationNotifications clePublique={clePublique} />
            ) : null}
            <PortailAccueil
              suggestions={suggestions}
              derniers={derniers}
              onSuggestion={fill}
            />
          </>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Relu, un échange montre d'abord ce qui en est sorti. */}
            {relu ? <CeQuiEnEstSorti resultats={initial.resultats} /> : null}
            <RelvoFil
              echangeId={initial.id}
              annules={initial.annules}
              messages={messages}
              status={status}
              error={error}
              onRetry={() => regenerate({ body: { from, general } })}
            />
          </div>
        )}
      </main>

      <SaisieRelvo
        key={seedKey}
        defaultValue={seed}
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
