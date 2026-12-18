"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { OpenQuestion, QuestionOutcome } from "@relvo/db";
import {
  QuestionAChoix,
  QuestionACocher,
} from "@/components/relvo-chat/question-de-relvo";
import { BlocDAction, Phrase, TourDeRelvo } from "@/components/relvo-chat/tour";
import { motDeCreation } from "@/lib/echange-relvo";
import {
  connecterBoiteDepuisEchangeAction,
  ecarterQuestionAction,
  migrerBoiteDepuisEchangeAction,
  repondreQuestionAction,
} from "@/server/actions/relvo";

// Les QUESTIONS DE RELVO dans un échange (M43.2, planche `R-Echange`, 05
// §11.12) : Relvo parle en premier. Une question ouverte se pose en
// FORMULAIRE (05 §11.11, `question-de-relvo.tsx`) — une question courte, des
// réponses complètes, « Je vous l'écris » qui amène le curseur dans la saisie
// du bas, « Plus tard » qui la laisse ouverte, « Ne plus me le demander » qui
// l'écarte. Une seule à la fois, dans l'ordre où Relvo les a posées. La
// réponse passe par la même fonction du domaine que la fiche ; ce qu'elle a
// fait se dit dans le tour suivant — un bloc d'action quand Relvo a créé
// quelque chose, une phrase quand il a seulement noté.
//
// Les questions ne se posent jamais dans le fil du dirigeant : chaque chose
// que Relvo a à dire est un ÉCHANGE À PART (`EchangeRelvo`), qui reçoit ici
// les questions de son groupe. L'état et les gestes vivent dans le crochet,
// pour que l'échange y branche sa saisie : une réponse écrite en bas est une
// réponse libre.

const CLE_AUTRE = "autre";
const PLUS_TARD = "__plus_tard";
const ECARTER = "__ecarter";

function phraseOutcome(o: QuestionOutcome): string {
  switch (o.kind) {
    case "sectors":
      return o.metier
        ? `C’est noté : ${o.metier}. Je lirai votre courrier avec les mots de votre métier.`
        : "C’est noté : je lirai votre courrier avec les mots de votre métier.";
    case "instruction":
      // Là où elle vaut : partout, pour une activité, ou dans un dossier (M43.7).
      return o.portee === "partout"
        ? "C’est noté : je l’appliquerai partout."
        : o.portee === "activite"
          ? `C’est noté pour ${o.folderName} : je l’appliquerai.`
          : `C’est noté dans le dossier ${o.folderName} : je l’appliquerai.`;
    case "folders":
      return o.names.length === 1
        ? `C’est fait : le dossier ${o.names[0]} est créé. J’y rangerai les sujets qui s’y rapportent.`
        : `C’est fait : les dossiers ${o.names.join(", ")} sont créés. J’y rangerai les sujets qui s’y rapportent.`;
    case "folder-created":
      return `C’est fait : le dossier « ${o.name} » existe, ${o.reclassees} sujet${o.reclassees > 1 ? "s y sont rangées" : " y est rangée"}.`;
    case "lecture-etendue":
      return "C’est parti : je lis deux semaines de plus. Les sujets apparaîtront à mesure.";
    case "ignorees-a-revoir":
      return "Voici la liste des conversations que j’ai mises de côté.";
    case "noted":
      return "C’est noté, merci.";
  }
}

/** Relvo a-t-il FAIT quelque chose de la réponse, ou seulement noté ? */
function estUnGeste(o: QuestionOutcome): boolean {
  return (
    o.kind === "instruction" ||
    o.kind === "folders" ||
    o.kind === "folder-created" ||
    o.kind === "lecture-etendue"
  );
}

export function useQuestionsRelvo(
  questions: OpenQuestion[],
  opts: {
    /** « Je vous l'écris » : l'écran amène le curseur dans sa saisie. */
    onEcrire?: () => void;
  } = {},
) {
  const router = useRouter();
  // Les questions TRAITÉES dans cette session — répondues, écartées, remises
  // à plus tard — par identifiant, jamais par rang : la liste se rafraîchit
  // après chaque réponse (elle rétrécit, une étape du script peut naître), et
  // un rang qui avance sur une liste qui bouge saute une question.
  const [traitees, setTraitees] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [reponduEn, setReponduEn] = useState<{
    phrase: string;
    geste: boolean;
  } | null>(null);
  const [libre, setLibre] = useState(false);
  /** La clé sous laquelle la réponse libre part : « Autre… », ou une réponse qui s'écrit. */
  const [cleLibre, setCleLibre] = useState<string>(CLE_AUTRE);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const question = questions.find((q) => !traitees.has(q.id)) ?? null;

  function suivante() {
    if (!question) return;
    const id = question.id;
    setLibre(false);
    setCleLibre(CLE_AUTRE);
    setTraitees((t) => new Set([...t, id]));
  }

  function repondre(key: string | null, answer: string, keys?: string[]) {
    if (!question) return;
    setBusyKey(key ?? CLE_AUTRE);
    setError(null);
    start(async () => {
      const res = await repondreQuestionAction(question.id, {
        key,
        keys,
        answer,
      });
      setBusyKey(null);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      // Le relevé de ce que Relvo a ignoré (M25.11) : « voir la liste » mène
      // aux conversations ignorées — celles de Relvo y portent un badge violet —,
      // où chacune se reprend d'un geste.
      if (res.data.outcome.kind === "ignorees-a-revoir") {
        router.push("/conversations?filtre=ignorees");
        return;
      }
      setReponduEn({
        phrase: phraseOutcome(res.data.outcome),
        geste: estUnGeste(res.data.outcome),
      });
      suivante();
      router.refresh();
    });
  }

  function choisir(key: string) {
    if (!question) return;
    if (key === PLUS_TARD) return suivante();
    if (key === ECARTER) {
      setBusyKey(key);
      start(async () => {
        const res = await ecarterQuestionAction(question.id);
        setBusyKey(null);
        if (!res.ok) {
          toast.error(res.message);
          return;
        }
        suivante();
        router.refresh();
      });
      return;
    }
    const option = question.proposedAnswers.find((p) => p.key === key);
    if (key === CLE_AUTRE || option?.libre) {
      setCleLibre(key);
      setLibre(true);
      return opts.onEcrire?.();
    }
    // La boîte à lire (05 §11.11) : la clé « gmail » ouvre le consentement
    // Google (la même que `CLE_RELIER_BOITE` du domaine — pas d'import d'une
    // valeur de `@relvo/db` dans un composant client), et c'est la connexion
    // qui fermera la question — pas ce clic. « Non, c'est tout » répond.
    if (question.connecteBoite && key === "gmail") {
      setBusyKey(key);
      setError(null);
      start(async () => {
        const res = await connecterBoiteDepuisEchangeAction(key);
        if (res.ok) {
          window.location.href = res.data.url;
          return;
        }
        setBusyKey(null);
        setError(res.message);
      });
      return;
    }
    // La boîte à passer au relais (M24.9) : la même clé rouvre le consentement
    // Google sur CE canal, et c'est la bascule qui fermera la question.
    if (question.migreBoite && key === "gmail") {
      const channelId = question.migreBoite;
      setBusyKey(key);
      setError(null);
      start(async () => {
        const res = await migrerBoiteDepuisEchangeAction(channelId);
        if (res.ok) {
          window.location.href = res.data.url;
          return;
        }
        setBusyKey(null);
        setError(res.message);
      });
      return;
    }
    repondre(key, option?.label ?? key);
  }

  /** Une réponse écrite dans la saisie du bas : libre, sous la clé en cours. */
  function repondreLibre(t: string) {
    const propre = t.trim();
    if (!propre || !question) return false;
    repondre(libre ? cleLibre : CLE_AUTRE, propre);
    return true;
  }

  /** La question en cours accepte une réponse écrite — pas une boîte, pas des cases à cocher. */
  const accepteTexteLibre =
    question != null &&
    !question.connecteBoite &&
    !question.migreBoite &&
    !question.multiple;

  return {
    question,
    reponduEn,
    libre,
    busyKey,
    error,
    choisir,
    repondre,
    repondreLibre,
    accepteTexteLibre,
    /** Les questions sont traitées, ou il n'y en avait pas. */
    fini: question == null,
    cleLibre,
  };
}

export type QuestionsRelvoEtat = ReturnType<typeof useQuestionsRelvo>;

export function QuestionsRelvoVue({
  q,
  derniere = false,
}: {
  q: QuestionsRelvoEtat;
  /** Plus rien n'attend dans cet échange : Relvo le dit après ce qu'il a fait. */
  derniere?: boolean;
}) {
  const { question, reponduEn, libre, busyKey, error } = q;
  if (!question && !reponduEn) return null;

  return (
    <TourDeRelvo
      label={question ? "Une question de Relvo" : "Relvo a noté votre réponse"}
    >
      {reponduEn ? (
        reponduEn.geste ? (
          <BlocDAction phrase={reponduEn.phrase} />
        ) : (
          <Phrase>{reponduEn.phrase}</Phrase>
        )
      ) : null}
      {question ? (
        question.multiple ? (
          // Les dossiers typiques se GARDENT à plusieurs (05 §9.6) : des
          // cases, et un bouton qui dit combien il en crée.
          <QuestionACocher
            question={question.text}
            about={question.about?.label}
            options={[
              ...question.proposedAnswers
                .filter((p) => p.key !== "aucun")
                .map((p) => ({ key: p.key, label: p.label, hint: p.hint })),
              ...question.proposedAnswers
                .filter((p) => p.key === "aucun")
                .map((p) => ({ key: p.key, label: p.label, secondary: true })),
              { key: PLUS_TARD, label: "Plus tard", secondary: true },
            ]}
            onChoose={(keys) => {
              if (keys.includes(PLUS_TARD)) return q.choisir(PLUS_TARD);
              const labels = question.proposedAnswers
                .filter((p) => keys.includes(p.key))
                .map((p) => p.label);
              q.repondre(keys[0] ?? null, labels.join(", "), keys);
            }}
            confirmer={motDeCreation}
            busy={busyKey !== null}
            error={error}
          />
        ) : (
          <QuestionAChoix
            question={question.text}
            about={question.about?.label}
            options={[
              ...question.proposedAnswers
                .filter((p) => p.key !== CLE_AUTRE)
                .map((p) => ({ key: p.key, label: p.label, hint: p.hint })),
              // Une boîte ne s'écrit pas : pas de réponse libre à cette étape.
              // Et quand une réponse proposée s'écrit déjà (« Un autre
              // métier », « Il en manque »), le lien ferait doublon.
              ...(question.connecteBoite ||
              question.migreBoite ||
              question.proposedAnswers.some((p) => p.libre)
                ? []
                : [
                    {
                      key: CLE_AUTRE,
                      label:
                        question.proposedAnswers.find(
                          (p) => p.key === CLE_AUTRE,
                        )?.label ?? "Je vous l’écris",
                      secondary: true,
                    },
                  ]),
              { key: PLUS_TARD, label: "Plus tard", secondary: true },
              {
                key: ECARTER,
                label: "Ne plus me le demander",
                secondary: true,
              },
            ]}
            onChoose={q.choisir}
            busyKey={busyKey}
            error={error}
          />
        )
      ) : null}
      {question && libre ? (
        <Phrase className="text-secondaire">
          Écrivez-moi votre réponse, juste en dessous.
        </Phrase>
      ) : null}
      {!question && derniere ? (
        <Phrase>C’était ma dernière question.</Phrase>
      ) : null}
    </TourDeRelvo>
  );
}
