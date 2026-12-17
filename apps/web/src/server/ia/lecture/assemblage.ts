import type {
  IndicesDActivite,
  LectureAccountProjection,
  LectureConversationProjection,
  LectureEvenementProjection,
  LectureSubjectProjection,
} from "@relvo/db";
import { NATURE_EN_BASE } from "../schemas";
import { proposerCandidats, type SujetCandidat } from "./candidats";
import {
  contexteLecture,
  partirDuFil,
  type SujetMontre,
  type TacheMontree,
} from "./contexte";
import type { NatureLecture } from "./schema";

// L'ASSEMBLAGE D'UNE LECTURE (M31.10) — de ce que le domaine donne à lire
// (le compte, l'événement, la conversation, les sujets où chercher) à l'appel
// assemblé. PUR : aucune base, aucun fournisseur. C'est ici que la production
// fait ce que le banc d'essai fait de son état en mémoire.
//
// UN GROUPE (M34.4) s'assemble comme un fil à plusieurs, à deux choses près :
// « le même contact », pour la liaison, est l'auteur d'un message — un groupe
// n'est pas un contact — ; et un groupe sans actualité qui porte un sujet en
// cours PART de ce sujet, comme un e-mail part du sujet de son fil.
//
// LES ACTIVITÉS (M36.6) : quand le compte en a, celles de la boîte du message
// entrent dans le compte montré, avec leurs dossiers et leurs instructions ;
// sur une boîte partagée, les indices du domaine deviennent des faits.

/** Un sujet du compte, tel que la lecture le compare et le montre. */
export type SujetLu = SujetCandidat & SujetMontre & { id: string };
/** Une tâche ouverte de la conversation, montrée à la lecture. */
export type TacheLue = TacheMontree & { id: string };

const NATURE_LUE = Object.fromEntries(
  Object.entries(NATURE_EN_BASE).map(([lue, base]) => [base, lue]),
) as Record<string, NatureLecture>;

export function assemblerLecture(a: {
  compte: LectureAccountProjection;
  evenement: LectureEvenementProjection;
  conversation: LectureConversationProjection;
  sujets: readonly LectureSubjectProjection[];
  /** Les candidats larges partent (`avantLecture`). */
  large: boolean;
  /** GROUPE : combien de membres il compte, quand on le sait. */
  membres?: number | null;
  /** Les indices du rangement (`indicesDActivite`) — absents pour un compte sans activité. */
  activites?: IndicesDActivite;
}) {
  const { evenement: ev, conversation: conv } = a;
  const c = ev.conversation;
  const groupe = c.genre === "whatsapp-groupe";
  // Une conversation déliée d'un sujet n'y revient pas d'elle-même (M30.5) :
  // il n'est ni son actualité, ni un précédent, ni le sujet du fil, ni un
  // candidat — tous viennent de cette table.
  const delies = new Set(conv.sujetsDelies);
  const sujets = new Map<string, SujetLu>(
    a.sujets
      .filter((s) => !delies.has(s.id))
      .map((s) => [
        s.id,
        {
          id: s.id,
          ref: s.reference,
          titre: s.title,
          resume: s.summary,
          etat: s.status,
          adresses: new Set(s.adresses),
          contacts: new Set(s.contacts),
          objets: new Set(s.objets),
          at: s.dernierAt.getTime(),
        },
      ]),
  );
  const dernier = ev.messages[ev.messages.length - 1];
  const at = (dernier?.at ?? ev.declencheur.at).getTime();
  const sFil = ev.sujetDuFilId ? (sujets.get(ev.sujetDuFilId) ?? null) : null;
  // Un groupe que rien n'a encore lu et qui porte un sujet en cours : ce sujet
  // — le plus récent — fait son actualité de départ.
  const sDepart =
    groupe && !conv.actualite
      ? (conv.precedents
          .map((p) => sujets.get(p.id))
          .find((s) => s?.etat === "open") ?? null)
      : null;
  // Un e-mail qui répond dans un fil déjà rangé PART de ce sujet.
  const depart = partirDuFil({
    actualite: conv.actualite
      ? {
          titre: conv.actualite.title,
          resume: conv.actualite.summary,
          at: conv.actualite.at.getTime(),
        }
      : null,
    sujetActu: conv.sujetActualite
      ? (sujets.get(conv.sujetActualite.id) ?? null)
      : null,
    sujetDuFil: sFil ?? sDepart,
    at,
  });
  const sujetActu = depart.sujetActu;
  const precedents = conv.precedents
    .map((p) => sujets.get(p.id))
    .filter((s): s is SujetLu => !!s && s !== sujetActu)
    .slice(0, 2);
  // Dans un fil à plusieurs, le contact est l'expéditeur ; les autres sont
  // les participants.
  const expediteurs = new Set(
    ev.messages
      .filter((m) => m.sens === "incoming")
      .map((m) => m.expediteur)
      .filter((x): x is string => !!x),
  );
  const aPlusieurs = c.genre === "email-fil";
  const candidats = proposerCandidats({
    contact: groupe
      ? [...expediteurs]
      : aPlusieurs
        ? c.adresses.filter((x) => expediteurs.has(x))
        : c.adresses,
    participants: aPlusieurs
      ? c.adresses.filter((x) => !expediteurs.has(x))
      : [],
    contacts: c.contacts,
    objets: ev.messages.map((m) => m.objet).filter((x): x is string => !!x),
    at,
    sujets: sujets.values(),
    exclus: new Set([
      ...(sujetActu ? [sujetActu] : []),
      ...precedents,
      ...(sFil ? [sFil] : []),
    ]),
    large: a.large,
  });
  const natureTenue = conv.nature ? (NATURE_LUE[conv.nature] ?? null) : null;
  const taches: TacheLue[] = ev.taches.map((t) => ({
    id: t.id,
    titre: t.titre,
    date: t.date,
    sujetRef: t.sujetRef,
    at: t.at.getTime(),
  }));
  const candidates = a.activites?.candidates ?? [];
  const partagee = candidates.length > 1;
  const nomDe = (id: string | undefined) =>
    candidates.find((x) => x.id === id)?.nom ?? null;
  const ctx = contexteLecture<SujetLu, TacheLue>({
    compte: candidates.length
      ? {
          ...a.compte,
          activites: candidates.map((x) => ({
            nom: x.nom,
            dossiers: x.dossiers.map((d) => d.nom),
            instructions: x.instructions,
          })),
        }
      : a.compte,
    ...(partagee && a.activites
      ? {
          indicesActivite: {
            // Un contact de deux activités de la boîte ne prouve rien.
            contact:
              a.activites.duContact.length === 1
                ? nomDe(a.activites.duContact[0])
                : null,
            sujet: nomDe(a.activites.desSujets[0]),
          },
        }
      : {}),
    conversation: {
      genre: c.genre,
      nom: aPlusieurs ? c.adresses.join(", ") : c.titre,
      objet: aPlusieurs ? c.titre.slice(0, 80) : null,
      participants: c.adresses.length,
      ...(groupe ? { membres: a.membres ?? null } : {}),
      nature: natureTenue,
    },
    actualite: depart.actualite,
    sujetActu,
    precedents,
    sujetDuFil: sFil,
    candidats,
    taches,
    messages: ev.messages.map((m) => ({
      sens: m.sens,
      nom: m.nom ?? m.expediteur,
      objet: m.objet,
      texte: m.texte,
      pieces: m.pieces,
      at: m.at.toISOString(),
    })),
    at,
  });
  return { ctx, depart, sujetActu, natureTenue, taches, candidats, partagee };
}
