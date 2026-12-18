import { redirect } from "next/navigation";
import { ensureOnboardingQuestions } from "@relvo/db";
import { Suspense } from "react";
import { RelvoChatShell } from "@/components/relvo-chat/relvo-chat-shell";
import { ErreurDeConnexion } from "@/components/settings/erreur-de-connexion";
import { MOTIFS_DE_RETOUR, estUnMotifDeRetour } from "@/server/courrier/retour";
import { getTenantDb, requireAccountId } from "@/server/auth-context";
import { listerEchanges } from "@relvo/db";
import {
  demandesDuPortail,
  echangesDeRelvo,
  historiqueDeRelvo,
} from "@/server/echanges-relvo";
import { echangeAOuvrir } from "@/server/echanges";
import { urlEchangeRelvo } from "@/lib/echanges-regles";
import { etatDuRelu } from "@/lib/echange-relvo";
import {
  historiqueFondu,
  mesureDuPortail,
  quandLEchange,
  suggestionsGenerales,
} from "@/lib/relvo-portail";
import { clePubliquePush } from "@/server/push/envoyer";

// Le portail de Relvo, plein écran (M43.1). Conscient de la page : `from`
// porte la page d'origine pour la croix, la puce de contexte et les
// suggestions ; hors de toute page, elles sont celles de `suggestionsGenerales`.

const PROMPTS = {
  fil: [
    "Qu'est-ce qui est urgent aujourd'hui ?",
    "Quels sujets attendent une réponse ?",
    "Range mes sujets en cours par priorité",
  ],
  subject: [
    "Résume-moi ce sujet",
    "Prépare une réponse",
    "Quelles tâches restent à faire ?",
    "Qui sont les contacts impliqués ?",
  ],
};

export default async function ConversationPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    q?: string;
    dicte?: string;
    nouveau?: string;
    reprendre?: string;
    retour?: string;
    connected?: string;
    erreur?: string;
  }>;
}) {
  // `q` : une suggestion de l'accueil, posée comme premier tour (05 §11.12) —
  // le texte arrive dans le composer, l'utilisateur l'envoie ou le corrige.
  // `dicte` : une dictée depuis le disque du dock (M22.8), envoyée d'elle-même
  // en premier tour d'un nouvel échange.
  // `nouveau` force un nouvel échange ; `reprendre` rouvre un échange de
  // l'historique (M43.3) — le serveur dit lequel ouvrir. `connected` : le retour de la
  // page du fournisseur, la boîte confiée à la dernière étape de la prise en
  // main — la lecture se suit dans SON échange.
  const { from, q, dicte, nouveau, reprendre, retour, connected, erreur } =
    await searchParams;
  const backHref = from && from !== "/relvo" ? from : "/";
  const accountId = await requireAccountId();
  const db = await getTenantDb();

  // Relvo parle en premier (invariant 36, 05 §11.12) : les étapes du script
  // qui restent à poser naissent ici. Mais il ne mélange pas ce qu'il a à
  // dire avec la discussion : chaque chose est un ÉCHANGE À PART, et l'échange
  // vide n'en montre que la ligne.
  await ensureOnboardingQuestions(db, accountId);
  const tout = await echangesDeRelvo(db, { connected: connected === "1" });

  // Revenu du fournisseur : la lecture de la boîte se suit dans son échange.
  if (connected === "1") {
    const lecture = tout.echanges.find((e) => e.nature === "lecture");
    if (lecture) redirect(urlEchangeRelvo(lecture.cle, "/relvo"));
  }

  let contextLabel: string | null = null;
  let prompts: string[] | null = null;

  const sujetMatch = from?.match(/^\/sujets\/([0-9a-f-]+)/i);
  if (sujetMatch) {
    const subject = await db.subject.findFirst({
      where: { id: sujetMatch[1] },
      select: { reference: true, title: true },
    });
    if (subject) {
      // Le titre seul : personne ne reconnaît un sujet à son code.
      contextLabel = subject.title;
      prompts = PROMPTS.subject;
    }
  } else if (from?.startsWith("/fil")) {
    contextLabel = "Sujets";
    prompts = PROMPTS.fil;
  }
  // Depuis l'accueil, pas de puce « Contexte » : elle ne changeait rien aux
  // invites, et une puce qui ne change rien est une rangée en trop.

  // Une suggestion ou une dictée commence un échange neuf.
  const texte = q?.trim() || "";
  const dictee = dicte?.trim() || null;
  const neuf = nouveau === "1" || Boolean(dictee) || Boolean(texte);
  const reprise = reprendre?.trim() || null;
  const echange = await echangeAOuvrir(db, { reprendre: reprise, neuf });

  // L'échange vide : ce que Relvo demande passe devant, puis des phrases qu'on
  // lui dirait et les derniers échanges — moins des deux quand il demande.
  const demandes = demandesDuPortail(tout);
  const mesure = mesureDuPortail(demandes.length);
  const maintenant = new Date();
  const [enCours, aSoi, deRelvo] =
    echange.messages.length > 0
      ? [null, [], null]
      : await Promise.all([
          prompts
            ? null
            : db.subject.findFirst({
                where: { status: "open" },
                orderBy: { updatedAt: "desc" },
                select: { title: true },
              }),
          listerEchanges(db, { limit: mesure.derniers }),
          historiqueDeRelvo(db),
        ]);
  // Un échange de Relvo qui se montre encore en tête n'est pas un échange passé.
  const enTete = new Set(tout.echanges.map((e) => e.cle));
  const derniers = historiqueFondu(
    aSoi,
    (deRelvo?.termines ?? []).filter((e) => !enTete.has(e.cle)),
    maintenant,
    { limite: mesure.derniers },
  );

  // Rouvert depuis l'historique ou les derniers échanges, un échange est RELU :
  // un écran poussé, qui dit quand et ce qui en est sorti.
  const relu =
    reprise && echange.dernierTourLe
      ? {
          retour: retour === "historique" ? "/relvo/historique" : "/relvo",
          etat: etatDuRelu(
            quandLEchange(new Date(echange.dernierTourLe), maintenant),
            echange.resume ?? "Rien de modifié",
          ),
        }
      : null;
  const suggestions = (
    prompts ?? suggestionsGenerales(enCours?.title ?? null)
  ).slice(0, mesure.suggestions);

  return (
    <>
      <RelvoChatShell
        echange={echange}
        cle={reprise ?? (neuf ? "neuf" : "courant")}
        backHref={backHref}
        from={from ?? null}
        contextLabel={contextLabel}
        suggestions={suggestions}
        derniers={derniers}
        relu={relu}
        initialText={texte}
        dicte={dictee}
        demandes={demandes}
        clePublique={clePubliquePush()}
      />
      <Suspense fallback={null}>
        <ErreurDeConnexion
          message={estUnMotifDeRetour(erreur) ? MOTIFS_DE_RETOUR[erreur] : null}
        />
      </Suspense>
    </>
  );
}
