// SIMULATION 4 (liaison, et le fil d'e-mails qui décide) — rejoue sept jours de courrier (hors groupes WhatsApp) avec le
// modèle arrêté en session de conception : quatre questions en un appel
// (continuité C0 puis sujets précédents, action, résolution, ouverture), tâches
// portées par la conversation, e-mail à plusieurs rangé par fil.
// N'écrit RIEN en base : l'état vit en mémoire, les résultats dans un fichier local.
//
// Usage (depuis apps/web) :
//   node --env-file=.env.local --import tsx <ce fichier> [--compte <id>] [--limite N] [--montrer] [--sortie nom]

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { extract } from "/Users/vinz/Code/Projets/relvo/apps/web/src/server/ia/client";
import { z } from "/Users/vinz/Code/Projets/relvo/apps/web/node_modules/zod";

const ICI = "/private/tmp/claude-501/-Users-vinz-Code-Projets-relvo/4177b317-c398-41ca-9661-014a3e347c96/scratchpad/sim";
const D = `${ICI}/data`;
const lire = <T>(nom: string): T => JSON.parse(readFileSync(`${D}/${nom}.json`, "utf8")) as T;
const arg = (nom: string): string | null => {
  const i = process.argv.indexOf(`--${nom}`);
  return i >= 0 ? (process.argv[i + 1] ?? "") : null;
};
const SEUL = arg("compte");
const LIMITE = arg("limite") ? Number(arg("limite")) : Infinity;
const MONTRER = process.argv.includes("--montrer");
const NOM = arg("sortie") ?? "passe4";
const SORTIE = `${ICI}/${NOM}.jsonl`;
const DETAIL = process.argv.includes("--detail");
const DETAILF = `${ICI}/${NOM}-detail.jsonl`;
const PLAFOND_EUR = 6;
const PARALLELE = 5;

// ── Données ──────────────────────────────────────────────────────────────────
type Msg = { id: string; compte: string; conv: string; type: string; sens: "incoming" | "outgoing"; exp: string | null; nom: string | null; objet: string | null; texte: string; longueur: number; at: string; sujet_prod: string | null; pieces: number };
type Conv = { id: string; compte: string; type: string; participants: string[] | null; interlocuteur: string | null; contact: string | null; etat: string; ignore_par: string | null; nature: string | null; verdict: string | null; cree?: string; objet?: string | null };
type Avant = { conv: string; sujet: string; dernier: string; n: number };
type SujetProd = { id: string; compte: string; ref: string; titre: string; resume: string; etat: string; dossier: string | null; cree: string };
type Dossier = { id: string; compte: string; nom: string; pere: string | null; description: string };
type Compte = { id: string; secteurs: string[]; boites: string[] };
type Avis = { message: string; source: string; regle: string | null; verdict: string; nature: string | null };
type TacheProd = { id: string; compte: string; sujet: string | null; conv: string; titre: string; date: string | null; cree: string };

const messages = lire<Msg[]>("messages");
const conversations = lire<Conv[]>("conversations");
const avant = lire<Avant[]>("avant");
const sujetsProd = lire<SujetProd[]>("sujets");
const dossiers = lire<Dossier[]>("dossiers");
const comptes = lire<Compte[]>("comptes");
const avis = new Map(lire<Avis[]>("avis").map((a) => [a.message, a]));
const tachesProd = lire<TacheProd[]>("taches");
const filsFournisseur = lire<{ fenetre: Record<string, string>; avant: Record<string, string>; multi: string[] }>("fils");
const FIN = new Date(readFileSync(`${D}/fin.txt`, "utf8").trim().replace(" ", "T").replace("+00", "Z"));
const DEBUT = new Date(FIN.getTime() - 7 * 86400_000);

// ── État simulé ──────────────────────────────────────────────────────────────
type Nature = "professionnel" | "personnel" | "publicite" | "automatique" | "indesirable";
const NATURE_DE: Record<string, Nature> = { professional: "professionnel", personal: "personnel", advertising: "publicite", automatic: "automatique", unwanted: "indesirable" };
const BRUIT: Nature[] = ["publicite", "automatique", "indesirable"];
const SERIE_EMAIL = 2;
const SERIE_WHATSAPP = 3;

type Sujet = { id: string; compte: string; ref: string; titre: string; resume: string; etat: "open" | "validated"; simule: boolean; adresses: Set<string>; contacts: Set<string>; objets: Set<string>; cles: Set<string>; procheDe: string | null; critere: string | null; evenements: number; at: number };
type Tache = { id: string; titre: string; date: string | null; sujet: string | null; at: number; actu: number; simule: boolean };
type Genre = "whatsapp" | "email-personne" | "email-fil";
type Fil = {
  cle: string; compte: string; canal: "email" | "whatsapp"; genre: Genre; adresses: string[]; contacts: Set<string>; nom: string; objet: string | null;
  nature: Nature | null; serie: number; ignoree: boolean; convs: Set<string>;
  actualite: { titre: string; resume: string; sujet: string | null; at: number; native?: boolean } | null;
  actuId: number; actuMsgs: number;
  precedents: string[]; suivis: Set<string>; taches: Tache[];
};

const boitesDe = new Map(comptes.map((c) => [c.id, new Set(c.boites)]));
const convParId = new Map(conversations.map((c) => [c.id, c]));
const sujets = new Map<string, Sujet>();
const fils = new Map<string, Fil>();
const sujetDuFilEmail = new Map<string, string>(); // ancienne conversation e-mail (objet + destinataires) → dernier sujet
const sujetDuThread = new Map<string, string>(Object.entries(filsFournisseur.avant));
const threadDe = (m: Msg) => (filsFournisseur.fenetre[m.id] ? `${m.compte}|${filsFournisseur.fenetre[m.id]}` : null);

for (const s of sujetsProd) {
  if (s.etat === "closed" || new Date(s.cree) >= DEBUT) continue;
  sujets.set(s.id, { id: s.id, compte: s.compte, ref: s.ref, titre: s.titre, resume: s.resume, etat: s.etat as "open" | "validated", simule: false, adresses: new Set(), contacts: new Set(), objets: new Set(), cles: new Set(), procheDe: null, critere: null, evenements: 0, at: new Date(s.cree).getTime() });
}
const avantDe = new Map<string, Avant[]>();
for (const a of avant) (avantDe.get(a.conv) ?? avantDe.set(a.conv, []).get(a.conv)!).push(a);
const tachesDe = new Map<string, TacheProd[]>();
for (const t of tachesProd) (tachesDe.get(t.conv) ?? tachesDe.set(t.conv, []).get(t.conv)!).push(t);

function autresDe(c: Conv): string[] {
  const miennes = boitesDe.get(c.compte) ?? new Set<string>();
  return [...new Set((c.participants ?? []).map((p) => p.toLowerCase()).filter((p) => !miennes.has(p)))].sort();
}
// Une conversation : le numéro (WhatsApp), l'adresse (e-mail avec une personne),
// le fil du fournisseur (e-mail à plusieurs, quels que soient ses destinataires).
function cleDe(c: Conv, thread: string | null, multi: boolean): { cle: string; adresses: string[]; genre: Genre } {
  if (c.type === "whatsapp_direct") return { cle: `${c.compte}|wa:${c.id}`, adresses: [c.interlocuteur ?? c.id], genre: "whatsapp" };
  const autres = autresDe(c);
  // Le fil décide : dès qu'il a compté plusieurs participants, une réponse à une seule personne y reste.
  if (autres.length <= 1 && !(multi && thread)) {
    const a = autres[0] ?? c.interlocuteur ?? "soi";
    return { cle: `${c.compte}|email:${a}`, adresses: [a], genre: "email-personne" };
  }
  return { cle: thread ? `${c.compte}|fil:${thread}` : c.objet ? `${c.compte}|fil:objet:${c.objet}` : `${c.compte}|fil:conv:${c.id}`, adresses: autres, genre: "email-fil" };
}

// Ce qu'une ancienne conversation apporte à la nouvelle : sujets suivis, actualité de départ, tâches ouvertes.
function verser(f: Fil, c: Conv) {
  if (f.convs.has(c.id)) return;
  f.convs.add(c.id);
  if (c.contact) f.contacts.add(c.contact);
  for (const ad of autresDe(c)) if (!f.adresses.includes(ad) && f.genre === "email-fil") f.adresses.push(ad);
  for (const a of avantDe.get(c.id) ?? []) {
    const s = sujets.get(a.sujet);
    if (!s) continue;
    f.suivis.add(s.id);
    s.cles.add(f.cle);
    for (const ad of f.adresses) s.adresses.add(ad);
    for (const k of f.contacts) s.contacts.add(k);
    if (c.type === "email_subject" && c.objet) s.objets.add(c.objet);
    const t = new Date(a.dernier).getTime();
    s.at = Math.max(s.at, t);
    if (c.type === "email_subject") sujetDuFilEmail.set(c.id, s.id);
    histo.get(f.cle)?.push({ sujet: s.id, at: t }) ?? histo.set(f.cle, [{ sujet: s.id, at: t }]);
  }
  for (const t of tachesDe.get(c.id) ?? []) {
    if (t.sujet && !sujets.has(t.sujet)) continue; // tâche d'un sujet fermé
    f.taches.push({ id: t.id, titre: t.titre, date: t.date, sujet: t.sujet, at: new Date(t.cree).getTime(), actu: -1, simule: false });
  }
}
const histo = new Map<string, { sujet: string; at: number }[]>();
function depart(f: Fil) {
  const h = (histo.get(f.cle) ?? []).sort((a, b) => b.at - a.at);
  const ordre = [...new Set(h.map((x) => x.sujet))];
  const premier = ordre[0] ? sujets.get(ordre[0])! : null;
  if (premier && !f.actualite) f.actualite = { titre: premier.titre.slice(0, 60), resume: premier.resume.slice(0, 200), sujet: premier.id, at: h[0]!.at };
  f.precedents = ordre.slice(1, 5);
}

function filDe(c: Conv, thread: string | null, multi = false): Fil {
  const k = cleDe(c, thread, multi);
  let f = fils.get(k.cle);
  if (!f) {
    f = { cle: k.cle, compte: c.compte, canal: c.type === "whatsapp_direct" ? "whatsapp" : "email", genre: k.genre, adresses: [...k.adresses], contacts: new Set(), nom: k.adresses.join(", "), objet: null, nature: null, serie: 0, ignoree: false, convs: new Set(), actualite: null, actuId: 0, actuMsgs: 0, precedents: [], suivis: new Set(), taches: [] };
    fils.set(k.cle, f);
  }
  return f;
}

// Avant la fenêtre : les conversations avec une personne se construisent depuis toutes leurs anciennes conversations.
const histoireAvant = new Map<string, { ignorees: number; vivantes: number; natures: Nature[] }>();
for (const c of conversations) {
  if (c.type !== "whatsapp_direct" && autresDe(c).length > 1) continue; // les fils à plusieurs se construisent à leur premier message
  const f = filDe(c, null);
  verser(f, c);
  if (!c.cree || new Date(c.cree) >= DEBUT) continue;
  const h = histoireAvant.get(f.cle) ?? { ignorees: 0, vivantes: 0, natures: [] };
  const n = c.nature ? NATURE_DE[c.nature] : null;
  if (n) h.natures.push(n);
  if (c.etat === "ignored" && c.ignore_par === "ai" && n && BRUIT.includes(n)) h.ignorees++;
  else if (c.etat === "active" && c.verdict === "matter") h.vivantes++;
  histoireAvant.set(f.cle, h);
}
for (const f of fils.values()) {
  depart(f);
  const h = histoireAvant.get(f.cle);
  if (!h) continue;
  if (h.natures.length) {
    const compte = new Map<Nature, number>();
    for (const n of h.natures) compte.set(n, (compte.get(n) ?? 0) + 1);
    f.nature = [...compte.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  }
  // Expéditeur déjà jugé : plusieurs fois écarté, jamais suivi.
  if (f.genre === "email-personne" && h.ignorees >= SERIE_EMAIL && h.vivantes === 0 && f.suivis.size === 0) {
    f.ignoree = true;
    f.serie = h.ignorees;
  }
}

// ── Événements : un e-mail, ou une salve WhatsApp ────────────────────────────
type Evenement = { compte: string; cle: string; conv: string; at: number; messages: Msg[] };
const aPart = new Set<string>(); // messages en tête-à-tête gardés dans un fil à plusieurs
const parCompte = new Map<string, Evenement[]>();
{
  const parFil = new Map<string, Msg[]>();
  const devenuMulti = new Set(filsFournisseur.multi ?? []);
  const prets = new Set<string>();
  for (const m of messages) {
    const c = convParId.get(m.conv);
    if (!c) continue;
    const t = threadDe(m);
    const plusieurs = c.type !== "whatsapp_direct" && autresDe(c).length > 1;
    if (plusieurs && t) devenuMulti.add(t);
    const f = filDe(c, t ? t.split("|")[1]! : null, !!t && devenuMulti.has(t));
    if (f.genre === "email-fil") {
      if (!plusieurs) { f.convs.add(c.id); aPart.add(m.id); if (c.contact) f.contacts.add(c.contact); }
      else verser(f, c);
      if (!prets.has(f.cle)) {
        prets.add(f.cle);
        // Un fil déjà rangé avant la fenêtre : son sujet fait son actualité de départ.
        const sId = (t && sujetDuThread.get(t)) || null;
        if (sId && sujets.has(sId)) { histo.set(f.cle, [...(histo.get(f.cle) ?? []), { sujet: sId, at: DEBUT.getTime() }]); f.suivis.add(sId); }
        depart(f);
        if (plusieurs && c.cree && new Date(c.cree) < DEBUT && c.nature) f.nature = NATURE_DE[c.nature] ?? null;
      }
    }
    if (f.genre === "email-fil" && !f.objet && m.objet) f.objet = m.objet.replace(/^((re|tr|fwd?|fw)\s*:\s*)+/i, "").slice(0, 80);
    (parFil.get(f.cle) ?? parFil.set(f.cle, []).get(f.cle)!).push(m);
  }
  for (const [cle, ms] of parFil) {
    ms.sort((a, b) => a.at.localeCompare(b.at));
    const f = fils.get(cle)!;
    let courant: Msg[] = [];
    const pousser = () => {
      if (!courant.length) return;
      const e: Evenement = { compte: f.compte, cle, conv: courant.at(-1)!.conv, at: new Date(courant.at(-1)!.at).getTime(), messages: courant };
      (parCompte.get(f.compte) ?? parCompte.set(f.compte, []).get(f.compte)!).push(e);
      courant = [];
    };
    for (const m of ms) {
      if (f.canal === "email") { courant = [m]; pousser(); continue; }
      const dernier = courant.at(-1);
      if (dernier && new Date(m.at).getTime() - new Date(dernier.at).getTime() > 60_000) pousser();
      courant.push(m);
    }
    pousser();
  }
  for (const es of parCompte.values()) es.sort((a, b) => a.at - b.at);
}

// ── Consignes ────────────────────────────────────────────────────────────────
const SYSTEME = `Tu es Relvo. Tu aides le dirigeant d'une petite entreprise à suivre ses échanges par e-mail et par WhatsApp.

Une CONVERSATION est le fil de tous les échanges avec un interlocuteur sur un canal — ou un fil d'e-mails à plusieurs, titré par son objet. Elle peut aborder plusieurs choses, l'une après l'autre. Son ACTUALITÉ est le résumé de ce dont parlent ses derniers échanges.
Un SUJET rassemble les messages de quelque chose qui se suit dans la durée, d'une ou de plusieurs conversations. Une TÂCHE est une action que le dirigeant doit faire ; elle peut exister sans sujet.

On te donne le compte et ses dossiers ; la conversation, sa nature, son actualité et le sujet de cette actualité ; les sujets précédents de la conversation ; des sujets ouverts ailleurs, candidats à la liaison, avec les indices relevés par le système ; ses tâches ouvertes ; des faits établis par le système ; puis le ou les NOUVEAUX messages. Tu réponds à cinq questions, puis tu mets la mémoire à jour. Tu rends un objet, champ par champ.

creux — vrai si les nouveaux messages n'apportent rien : une politesse, un accusé sans contenu, une réaction. Alors taches est vide, merite_sujet est false et actualite est null.

QUESTION 1 — CONTINUITÉ : les nouveaux messages continuent-ils ce dont on parlait dans cette conversation ?
continuite — à quel point ils prolongent l'ACTUALITÉ de la conversation.
- « forte » : ils y répondent, ou la prolongent explicitement, et tu peux CITER le lien dans le champ lien : la réponse à une question posée, la même commande, le même devis, le même rendez-vous, le même chantier, la même pièce. Un fait établi fourni plus bas peut servir de lien.
- « faible » : le thème est voisin, ou c'est le même interlocuteur, mais rien ne relie explicitement les messages à l'actualité. Un mot commun — un pays, un produit, le nom d'une société — n'est PAS un lien.
- « nulle » : ils parlent d'autre chose. Réponds aussi « nulle » quand la conversation n'a pas d'actualité.
Dans le doute entre forte et faible, réponds faible. lien est null si la continuité n'est pas forte.
precedent — seulement si la continuité n'est pas forte : la référence d'un des SUJETS PRÉCÉDENTS de la conversation que les nouveaux messages reprennent, avec la preuve citée dans preuve_precedent. Même exigence de preuve que pour « forte ». Sinon null, les deux.

QUESTION 2 — LIAISON : les nouveaux messages parlent-ils de la même chose qu'un sujet ouvert ailleurs ?
À ne juger que si les messages ne rejoignent ni le sujet de l'actualité par une continuité forte, ni un sujet précédent. Sinon liaison_sujet est null et liaison_force est « nul ».
liaison_sujet — la référence du candidat le plus proche parmi les SUJETS OUVERTS AILLEURS, ou null s'il n'y en a pas ou si aucun n'a de rapport.
liaison_force —
- « fort » : les messages et ce sujet portent sur LA MÊME CHOSE CONCRÈTE, que tu nommes dans liaison_commun : la même commande, le même devis, le même chantier, la même livraison, le même événement, le même dossier d'une personne. Il n'est pas nécessaire que les messages répondent à quelque chose : il suffit qu'ils parlent de la même chose. Les indices du système (même contact, même société, objet proche, activité récente) renforcent le lien ; ils ne suffisent pas seuls.
- « faible » : le thème est voisin ou l'interlocuteur est le même, sans chose commune à nommer. Un mot partagé — un pays, un produit, le nom d'une société — ne suffit pas.
- « nul » : rien de commun.
Dans le doute entre fort et faible, réponds faible. liaison_commun est null si la force n'est pas « fort ».

QUESTION 3 — OUVERTURE : ces messages méritent-ils un nouveau sujet ?
merite_sujet — à ne juger que si les messages ne rejoignent aucun sujet : ni celui de l'actualité, ni un sujet précédent, ni un sujet relié par une liaison forte. Sinon false. Si l'actualité n'a PAS de sujet et que les messages la prolongent, juge l'échange entier, actualité comprise.
Réponds true si AU MOINS UN critère est rempli, et nomme-le dans critere :
- « suivi » : cela va se suivre — plusieurs échanges ou plusieurs étapes sont attendus : un problème à résoudre, une commande, un devis, un recrutement, un litige, un projet.
- « engagement » : cela engage — de l'argent à négocier ou à décider, un contrat, un délai à tenir.
- « piece » : il y a une pièce à garder — contrat, devis, attestation, document officiel.
Réponds false quand UNE SEULE action règle la question — répondre, rappeler, envoyer un document demandé, payer une facture courante, confirmer un rendez-vous — et pour toute information, politesse, publicité ou notification. La tâche existera sans sujet : ce n'est pas un oubli. Une facture ou un relevé courant n'est pas une pièce à garder.
Dans le doute, false. Une conversation personnelle ou indésirable ne mérite jamais de sujet. critere est null si merite_sujet est false.
titre_sujet et dossier — si merite_sujet : le titre du sujet à ouvrir (orienté métier, 60 caractères au plus) et le chemin EXACT d'un dossier du compte. Sinon null.

QUESTION 4 — ACTION : y a-t-il quelque chose à faire ?
taches — une tâche par action que les messages DEMANDENT au dirigeant : répondre, confirmer, décider, payer, envoyer, être présent à une date. Aucune si le message est seulement informatif ou publicitaire. Un message envoyé par le dirigeant ne crée pas de tâche, sauf s'il s'y engage explicitement (« je vous envoie le devis demain »). Ne recrée JAMAIS une tâche déjà listée dans les tâches ouvertes. Titre court, à l'infinitif. date au format AAAA-MM-JJ si elle est donnée, sinon null. Jamais de date inventée.
action — a_traiter si les messages demandent quelque chose au dirigeant ; rien_a_faire s'ils ne demandent rien et n'apprennent rien d'utile ; a_considerer sinon.

QUESTION 5 — RÉSOLUTION : ces messages règlent-ils une tâche ouverte, ou le sujet lui-même ?
taches_reglees — les identifiants (T1, T2…) des tâches ouvertes que les messages montrent ACCOMPLIES : le dirigeant a répondu, envoyé, payé ou confirmé ce qui était attendu, ou l'interlocuteur en accuse réception.
taches_sans_objet — les identifiants de celles que les messages rendent inutiles : demande annulée, autre solution trouvée.
Seulement sur preuve lisible dans les nouveaux messages ; sinon deux listes vides.
sujet_regle — vrai si les messages rejoignent un sujet et montrent qu'il est terminé : tout est fait, plus rien n'est attendu de personne.

MÉMOIRE
nature — de quoi relève cette conversation : professionnel, personnel, publicite, automatique (notification, facture ou relevé envoyés par une machine), indesirable. Si une nature est déjà tenue, garde-la, sauf preuve évidente du contraire.
actualite — de quoi parlent les derniers échanges, une fois ces messages lus : titre (60 caractères au plus) et resume (200 caractères au plus, deux phrases). null si les messages ne changent rien à l'actualité donnée, s'ils sont creux, ou s'il s'agit d'une publicité ou d'un message automatique sans intérêt.
resume_sujet — si les messages rejoignent un sujet existant ET changent où il en est : son résumé à jour, 300 caractères au plus. Sinon null.

Écris en français, sans guillemets superflus. Ne cite jamais une référence de sujet ou un identifiant de tâche qui n'est pas listé.`;

const Sortie = z.object({
  creux: z.boolean(),
  continuite: z.enum(["forte", "faible", "nulle"]),
  lien: z.string().nullable(),
  precedent: z.string().nullable(),
  preuve_precedent: z.string().nullable(),
  liaison_sujet: z.string().nullable(),
  liaison_force: z.enum(["fort", "faible", "nul"]),
  liaison_commun: z.string().nullable(),
  merite_sujet: z.boolean(),
  critere: z.enum(["suivi", "engagement", "piece"]).nullable(),
  titre_sujet: z.string().nullable(),
  dossier: z.string().nullable(),
  taches: z.array(z.object({ titre: z.string(), date: z.string().nullable() })),
  action: z.enum(["a_traiter", "a_considerer", "rien_a_faire"]),
  taches_reglees: z.array(z.string()),
  taches_sans_objet: z.array(z.string()),
  sujet_regle: z.boolean(),
  nature: z.enum(["professionnel", "personnel", "publicite", "automatique", "indesirable"]),
  actualite: z.object({ titre: z.string(), resume: z.string() }).nullable(),
  resume_sujet: z.string().nullable(),
});
type Sortie = z.infer<typeof Sortie>;

// ── Contexte ─────────────────────────────────────────────────────────────────
const blocCompte = new Map<string, string>();
for (const c of comptes) {
  const siens = dossiers.filter((d) => d.compte === c.id);
  const parId = new Map(siens.map((d) => [d.id, d]));
  const chemin = (d: Dossier): string => (d.pere && parId.get(d.pere) ? `${chemin(parId.get(d.pere)!)} › ${d.nom}` : d.nom);
  const lignes = siens.map((d) => `- ${chemin(d)}${d.description ? ` — ${d.description}` : ""}`).sort();
  blocCompte.set(c.id, [`# Le compte`, `Secteur : ${c.secteurs.join(", ") || "non précisé"}.`, `Dossiers :`, ...lignes].join("\n"));
}

const GENERIQUES = new Set(["gmail.com", "hotmail.com", "hotmail.fr", "outlook.com", "outlook.fr", "yahoo.fr", "yahoo.com", "orange.fr", "wanadoo.fr", "free.fr", "icloud.com", "live.fr", "sfr.fr", "laposte.net", "me.com", "msn.com"]);
const domaine = (a: string) => (a.includes("@") ? a.split("@")[1]! : null);
const ETAT: Record<string, string> = { open: "ouvert", validated: "validé" };
const ligne = (s: Sujet, long = false) => `- ${s.ref} · ${s.titre} (${ETAT[s.etat]})${long && s.resume ? ` — ${s.resume.slice(0, 120)}` : ""}`;
const jour = (t: number | string) => new Date(t).toISOString().slice(0, 16).replace("T", " ");

// Liaison, premier temps : le code propose les sujets candidats, avec leurs indices.
const VIDES = new Set(["pour", "avec", "dans", "votre", "notre", "vous", "nous", "cette", "sans", "suite", "demande", "bonjour", "merci", "message", "mail", "email", "info", "infos", "information", "informations", "nouveau", "nouvelle", "concernant", "objet", "from", "your", "with"]);
const mots = (t: string) => new Set(t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^((re|tr|fwd?|fw)\s*:\s*)+/i, "").split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !VIDES.has(w)));
function proches(a: Set<string>, b: Set<string>): boolean {
  if (!a.size || !b.size) return false;
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  const petit = Math.min(a.size, b.size);
  return n >= 2 || (n >= 1 && petit <= 2 && n / petit >= 0.5);
}
type Candidat = { s: Sujet; indices: string[]; poids: number };
function candidats(f: Fil, e: Evenement, exclus: Set<Sujet>, large: boolean): Candidat[] {
  const doms = new Set(f.adresses.map(domaine).filter((d): d is string => !!d && !GENERIQUES.has(d)));
  const objets = e.messages.filter((m) => m.objet).map((m) => mots(m.objet!));
  const trouves: Candidat[] = [];
  for (const s of sujets.values()) {
    if (s.compte !== f.compte || exclus.has(s)) continue;
    const jours = Math.max(0, (e.at - s.at) / 86400_000);
    const memeContact = f.adresses.some((a) => s.adresses.has(a)) || [...f.contacts].some((k) => s.contacts.has(k));
    // Passé trente jours sans message, un sujet n'est proposé que pour le même contact.
    if (!memeContact && (!large || jours > 30)) continue;
    const memeSociete = !memeContact && [...s.adresses].some((a) => { const d = domaine(a); return !!d && doms.has(d); });
    const objetProche = objets.length > 0 && (objets.some((o) => proches(o, mots(s.titre))) || [...s.objets].some((x) => { const mx = mots(x); return objets.some((o) => proches(o, mx)); }));
    if (!memeContact && !memeSociete && !objetProche) continue;
    const indices = [memeContact ? "même contact" : null, memeSociete ? "même société" : null, objetProche ? "objet proche" : null, jours < 1 ? "actif aujourd'hui" : jours < 2 ? "actif hier" : `actif il y a ${Math.round(jours)} jours`].filter((x): x is string => !!x);
    trouves.push({ s, indices, poids: (memeContact ? 3 : 0) + (memeSociete ? 2 : 0) + (objetProche ? 2 : 0) + (jours <= 7 ? 2 : jours <= 30 ? 1 : 0) });
  }
  return trouves.sort((a, b) => b.poids - a.poids || b.s.at - a.s.at).slice(0, 8);
}

function contexte(f: Fil, e: Evenement) {
  const listes = new Map<string, Sujet>();
  const origine = new Map<string, "precedent" | "fil" | "liaison">();
  const v: string[] = [];
  const canal = f.genre === "whatsapp" ? "WhatsApp" : f.genre === "email-fil" ? `e-mail, fil à plusieurs « ${f.objet ?? "sans objet"} » (${f.adresses.length} participants)` : "e-mail";
  v.push(`# La conversation`, `Canal : ${canal}. Interlocuteur : ${f.nom}.`, `Nature tenue : ${f.nature ?? "inconnue"}.`);
  const duFil = e.messages.map((m) => { const t = threadDe(m); return (t && sujetDuThread.get(t)) || sujetDuFilEmail.get(m.conv); }).find(Boolean);
  const sFil = duFil ? sujets.get(duFil) ?? null : null;
  // Un e-mail qui répond dans un fil déjà rangé, dans une conversation sans actualité : ce sujet fait l'actualité de départ.
  if (!f.actualite && sFil) f.actualite = { titre: sFil.titre.slice(0, 60), resume: sFil.resume.slice(0, 200), sujet: sFil.id, at: sFil.at };
  const sujetActu = f.actualite?.sujet ? sujets.get(f.actualite.sujet) ?? null : null;
  if (f.actualite) {
    v.push(`\n# Son actualité (au ${jour(f.actualite.at)})`, `Titre : ${f.actualite.titre}`, `Résumé : ${f.actualite.resume}`, `Sujet de l'actualité : ${sujetActu ? ligne(sujetActu).slice(2) : "aucun"}`);
    if (sujetActu) listes.set(sujetActu.ref, sujetActu);
  } else v.push(`\n# Son actualité`, `Aucune : cette conversation n'a pas encore d'actualité.`);
  // C1, C2 : les deux sujets précédents de la conversation.
  const precedents = f.precedents.map((id) => sujets.get(id)).filter((s): s is Sujet => !!s && s !== sujetActu).slice(0, 2);
  const faits: string[] = [];
  if (sFil) faits.push(`Cet e-mail répond dans un fil dont les messages précédents sont dans le sujet ${sFil.ref}.`);
  const montres = [...precedents];
  if (sFil && sFil !== sujetActu && !montres.includes(sFil)) { montres.push(sFil); origine.set(sFil.ref, "fil"); }
  for (const s of precedents) origine.set(s.ref, "precedent");
  if (montres.length) v.push(`\n# Sujets précédents de la conversation`, ...montres.map((s) => ligne(s, true)));
  // Les candidats à la liaison : ceux du même contact toujours, les plus larges pour une conversation sans actualité.
  const cands = candidats(f, e, new Set([...(sujetActu ? [sujetActu] : []), ...montres]), !f.actualite);
  const indicesDe = new Map<string, string[]>();
  if (cands.length) v.push(`\n# Sujets ouverts ailleurs (candidats à la liaison)`, ...cands.map((c) => `${ligne(c.s, true)} [indices : ${c.indices.join(", ")}]`));
  for (const c of cands) { origine.set(c.s.ref, "liaison"); indicesDe.set(c.s.ref, c.indices); }
  for (const s of [...montres, ...cands.map((c) => c.s)]) listes.set(s.ref, s);
  // Les tâches ouvertes, pour ne pas les recréer et pour les régler.
  const ouvertes = [...f.taches].sort((a, b) => b.at - a.at).slice(0, 8);
  const tacheDe = new Map<string, Tache>();
  if (ouvertes.length) {
    v.push(`\n# Tâches ouvertes de la conversation`);
    ouvertes.forEach((t, i) => {
      tacheDe.set(`T${i + 1}`, t);
      const s = t.sujet ? sujets.get(t.sujet) : null;
      v.push(`- T${i + 1} · ${t.titre} (${t.date ? `pour le ${String(t.date).slice(0, 10)}` : "sans date"}, ${s ? s.ref : "sans sujet"})`);
    });
  }
  if (faits.length) v.push(`\n# Faits établis`, ...faits.map((x) => `- ${x}`));
  v.push(`\n# Nouveaux messages`);
  const plafond = f.canal === "email" ? 2000 : 500;
  for (const m of e.messages.slice(-15)) {
    const qui = m.sens === "outgoing" ? "envoyé par le dirigeant" : `reçu de ${m.nom ?? m.exp ?? f.nom}`;
    const corps = m.texte.trim() ? m.texte.trim().slice(0, plafond) : m.pieces ? "(pièce jointe sans texte)" : "(vide)";
    v.push(`[${qui}, le ${jour(m.at)}]${m.objet ? ` Objet : ${m.objet}` : ""}${m.pieces && m.texte.trim() ? ` · ${m.pieces} pièce(s) jointe(s)` : ""}\n${corps}`);
  }
  v.push(`\nNous sommes le ${jour(e.at)}. Rends l'objet.`);
  const stable = blocCompte.get(f.compte) ?? "";
  return { prompt: `${stable}\n\n${v.join("\n")}`, cands: cands.map((c) => ({ ref: c.s.ref, titre: c.s.titre, indices: c.indices })), precedentsMontres: montres.map((s) => s.titre), listes, origine, indicesDe, sujetActu, tacheDe, nPrecedents: montres.length, nCandidats: cands.length };
}

// ── Règles sans modèle ───────────────────────────────────────────────────────
const CREUX = /^(merci( beaucoup| bien| à (toi|vous))?|ok|okay|d'?accord|dac|top|super|parfait|nickel|bien re[çc]u|[çc]a marche|entendu|oui|non|avec plaisir|de rien|bonne (journ[ée]e|soir[ée]e|nuit)|[àa] (demain|bient[oô]t|plus tard|tout [àa] l'heure)|bonjour|bonsoir|salut|hello|coucou)[\s!.,…]*$/i;
const sansLettres = (t: string) => !/[\p{L}\p{N}]/u.test(t);
const estCreux = (m: Msg) => {
  const t = m.texte.trim();
  if (!t) return m.pieces === 0;
  return t.length <= 40 && (sansLettres(t) || CREUX.test(t.replace(/[\p{Extended_Pictographic}️]/gu, "").trim() || "ok"));
};

// ── Décision (le graphe) ─────────────────────────────────────────────────────
let numero = 0;
let numeroTache = 0;
type Issue = "non-importe" | "filtre" | "creux" | "appel" | "echec";
type Decision = "entre-c0" | "entre-precedent" | "entre-fil" | "entre-liaison" | "nouveau" | "nouveau-proche" | "nouveau-actualite" | "sans-sujet";

const refDe = (t: string | null) => t?.match(/(SUB-\d+|N-\d+)/)?.[1] ?? null;
const idsDe = (l: string[]) => [...new Set(l.map((x) => x.match(/T\d+/)?.[0]).filter((x): x is string => !!x))];

function decider(f: Fil, e: Evenement, s: Sortie, c: ReturnType<typeof contexte>) {
  const { listes, origine, sujetActu, tacheDe } = c;
  const nature = f.nature ?? s.nature;
  if (!f.nature) f.nature = s.nature;
  const peutSuivre = nature !== "personnel" && nature !== "indesirable";
  const forte = s.continuite === "forte" && !!f.actualite;
  let decision: Decision = "sans-sujet";
  let sujet: Sujet | null = null;
  let rouvre = false;
  let emportes = 0;
  const ouvrir = (procheDe: string | null) => {
    numero++;
    const n: Sujet = { id: `sim-${numero}`, compte: f.compte, ref: `N-${String(numero).padStart(4, "0")}`, titre: (s.titre_sujet ?? s.actualite?.titre ?? f.actualite?.titre ?? "Sans titre").slice(0, 80), resume: (s.actualite?.resume ?? "").slice(0, 300), etat: "open", simule: true, adresses: new Set(f.adresses), contacts: new Set(f.contacts), objets: new Set(), cles: new Set([f.cle]), procheDe, critere: s.critere, evenements: 0, at: e.at };
    sujets.set(n.id, n);
    return n;
  };
  const merite = s.merite_sujet && peutSuivre && !s.creux;
  const prec = s.precedent && s.preuve_precedent ? listes.get(refDe(s.precedent) ?? "") ?? null : null;
  const precValide = !!prec && prec !== sujetActu && origine.get(prec.ref) !== "liaison";
  const lie = s.liaison_sujet ? listes.get(refDe(s.liaison_sujet) ?? "") ?? null : null;
  const lienFort = !!lie && lie !== sujetActu && s.liaison_force === "fort" && !!s.liaison_commun;
  const continueSansSujet = forte && !sujetActu;
  if (s.creux) {
    // Un message creux n'entre que s'il prolonge une actualité portée par un sujet.
    if (forte && sujetActu && peutSuivre) { sujet = sujetActu; decision = "entre-c0"; }
  } else if (forte && sujetActu && peutSuivre) {
    sujet = sujetActu;
    decision = "entre-c0";
  } else if (!forte && precValide && peutSuivre) {
    sujet = prec;
    decision = origine.get(prec!.ref) === "fil" ? "entre-fil" : "entre-precedent";
  } else if (lienFort && peutSuivre) {
    sujet = lie;
    decision = "entre-liaison";
    if (continueSansSujet) emportes = f.actuMsgs;
  } else if (merite) {
    if (continueSansSujet) { sujet = ouvrir(null); decision = "nouveau-actualite"; emportes = f.actuMsgs; }
    else {
      const proche = lie && s.liaison_force === "faible" ? lie : s.continuite === "faible" ? sujetActu : null;
      sujet = ouvrir(proche?.ref ?? null);
      decision = proche ? "nouveau-proche" : "nouveau";
    }
  }

  // L'actualité : une continuité forte la prolonge, sinon une autre commence.
  if (!forte) { f.actuId++; f.actuMsgs = 0; }
  const actuId = f.actuId;

  // Résolution — les tâches réglées quittent la conversation.
  const reglees = idsDe(s.taches_reglees).map((k) => tacheDe.get(k)).filter((t): t is Tache => !!t);
  const sansObjet = idsDe(s.taches_sans_objet).map((k) => tacheDe.get(k)).filter((t): t is Tache => !!t && !reglees.includes(t));
  const retirees = new Set([...reglees, ...sansObjet]);
  if (retirees.size) f.taches = f.taches.filter((t) => !retirees.has(t));

  // Action — une tâche suit son message : dans le sujet du message, sinon dans la conversation.
  const creees = s.creux || !peutSuivre ? 0 : s.taches.length;
  for (let i = 0; i < creees; i++) {
    numeroTache++;
    f.taches.push({ id: `sim-t${numeroTache}`, titre: s.taches[i]!.titre.slice(0, 120), date: s.taches[i]!.date, sujet: sujet?.id ?? null, at: e.at, actu: actuId, simule: true });
  }
  // Le sujet qui prend une actualité sans sujet emporte ses messages, donc leurs tâches.
  let tachesEmportees = 0;
  if (sujet && continueSansSujet && (decision === "nouveau-actualite" || decision === "entre-liaison")) for (const t of f.taches) if (!t.sujet && t.actu === actuId) { t.sujet = sujet.id; tachesEmportees++; }
  if (sujet && sujet.etat === "validated" && creees > 0) { sujet.etat = "open"; rouvre = true; }

  if (sujet) {
    f.suivis.add(sujet.id);
    sujet.cles.add(f.cle);
    sujet.evenements++;
    for (const a of f.adresses) sujet.adresses.add(a);
    for (const k of f.contacts) sujet.contacts.add(k);
    for (const m of e.messages) if (m.objet) sujet.objets.add(m.objet);
    sujet.at = e.at;
    if (s.resume_sujet && !sujet.simule) sujet.resume = s.resume_sujet.slice(0, 300);
    for (const m of e.messages) if (m.type === "email_subject") { sujetDuFilEmail.set(m.conv, sujet.id); const t = threadDe(m); if (t) sujetDuThread.set(t, sujet.id); }
  } else if (!s.creux) f.actuMsgs += e.messages.length;

  // Mémoire : l'actualité, et les sujets précédents (C1, C2).
  const ancien = f.actualite?.sujet ?? null;
  if (s.actualite && !s.creux) f.actualite = { titre: s.actualite.titre.slice(0, 60), resume: s.actualite.resume.slice(0, 200), sujet: sujet?.id ?? (forte ? ancien : null), at: e.at, native: true };
  else if (sujet && sujet.id !== ancien) f.actualite = { titre: sujet.titre.slice(0, 60), resume: sujet.resume.slice(0, 200), sujet: sujet.id, at: e.at, native: f.actualite?.native };
  else if (f.actualite && sujet) f.actualite = { ...f.actualite, at: e.at };
  const nouveau = f.actualite?.sujet ?? null;
  if (ancien && ancien !== nouveau) f.precedents = [ancien, ...f.precedents.filter((x) => x !== ancien)];
  if (nouveau) f.precedents = f.precedents.filter((x) => x !== nouveau);
  f.precedents = f.precedents.slice(0, 4);

  // La série de « rien à faire » : ignorer, c'est ne plus importer.
  if (s.action === "rien_a_faire" && BRUIT.includes(nature) && !sujet && creees === 0) {
    f.serie++;
    if (f.genre !== "email-fil" && f.suivis.size === 0 && f.taches.length === 0 && f.serie >= (f.canal === "email" ? SERIE_EMAIL : SERIE_WHATSAPP)) f.ignoree = true;
  } else f.serie = 0;
  const indicesLiaison = decision === "entre-liaison" && lie ? c.indicesDe.get(lie.ref) ?? [] : [];
  return { regleesTitres: reglees.map((t) => t.titre), sansObjetTitres: sansObjet.map((t) => t.titre), decision, sujet, rouvre, emportes, creees, tachesEmportees, reglees: reglees.length, sansObjet: sansObjet.length, merite, indicesLiaison, liaisonSimule: decision === "entre-liaison" ? !!lie?.simule : null };
}

// ── Passage ──────────────────────────────────────────────────────────────────
let coutTotal = 0;
let appels = 0;
writeFileSync(SORTIE, "");
if (DETAIL) writeFileSync(DETAILF, "");
const ecrire = (o: unknown) => appendFileSync(SORTIE, `${JSON.stringify(o)}\n`);

async function traiter(e: Evenement) {
  const f = fils.get(e.cle)!;
  const base = { compte: e.compte, cle: e.cle, canal: f.canal, genre: f.genre, at: e.at, messages: e.messages.map((m) => ({ id: m.id, sens: m.sens, prod: m.sujet_prod })) };
  const entrants = e.messages.filter((m) => m.sens === "incoming");
  if (f.ignoree) return ecrire({ ...base, issue: "non-importe" satisfies Issue, sujet: null });
  const filtres = entrants.length > 0 && entrants.every((m) => { const a = avis.get(m.id); return a && a.source === "deterministic" && a.verdict === "noise"; });
  if (filtres && e.messages.length === entrants.length) {
    const a = avis.get(entrants[0]!.id)!;
    if (!f.nature && a.nature) f.nature = NATURE_DE[a.nature] ?? null;
    f.serie++;
    if (f.genre === "email-personne" && f.suivis.size === 0 && f.taches.length === 0 && f.serie >= SERIE_EMAIL) f.ignoree = true;
    return ecrire({ ...base, issue: "filtre" satisfies Issue, regle: a.regle, sujet: null });
  }
  if (f.canal === "whatsapp" && e.messages.every(estCreux)) {
    const s = f.actualite?.sujet ? sujets.get(f.actualite.sujet) ?? null : null;
    return ecrire({ ...base, issue: "creux" satisfies Issue, sujet: s?.id ?? null, simule: s?.simule ?? false });
  }
  if (coutTotal > PLAFOND_EUR) return ecrire({ ...base, issue: "echec" satisfies Issue, motif: "plafond", sujet: null });
  const c = contexte(f, e);
  for (let essai = 1; essai <= 3; essai++) {
    try {
      const { sortie, mesure } = await extract({ sollicitation: "banc-essai", schema: Sortie, nomSchema: "lecture", system: SYSTEME, prompt: c.prompt, reasoning: "low", cacheCle: `sim4-${e.compte}` });
      coutTotal += mesure.cout.eur;
      appels++;
      const avantAppel = { actualiteAvant: !!f.actualite, actualiteNative: !!f.actualite?.native, actuSansSujet: !!f.actualite && !c.sujetActu, sujetActuEtat: c.sujetActu?.etat ?? null, tachesDonnees: c.tacheDe.size, precedents: c.nPrecedents, candidats: c.nCandidats, aPart: e.messages.filter((m) => aPart.has(m.id)).length };
      const actuAvant = f.actualite ? { titre: f.actualite.titre, sujet: c.sujetActu ? c.sujetActu.titre : null } : null;
      const d = decider(f, e, sortie, c);
      if (DETAIL) appendFileSync(DETAILF, `${JSON.stringify({ at: e.at, genre: f.genre, qui: f.nom, objet: f.objet ?? e.messages.find((m) => m.objet)?.objet ?? null, nMessages: e.messages.length, messages: e.messages.slice(-6).map((m) => ({ id: m.id, sens: m.sens, nom: m.nom ?? m.exp, objet: m.objet, texte: m.texte.trim().slice(0, 420), pieces: m.pieces, prod: m.sujet_prod })), actuAvant, precedents: c.precedentsMontres, cands: c.cands, sortie, decision: d.decision, sujet: d.sujet ? { ref: d.sujet.ref, titre: d.sujet.titre, simule: d.sujet.simule, id: d.sujet.id } : null, creees: d.creees, reglees: d.regleesTitres, sansObjet: d.sansObjetTitres, emportes: d.emportes })}\n`);
      if (MONTRER) {
        const court = c.prompt.slice(c.prompt.indexOf("# La conversation")).split("\n").map((l) => (l.length > 170 ? `${l.slice(0, 170)}…` : l)).join("\n");
        console.log(`\n────────\n${court}\n→ ${JSON.stringify(sortie)}\n⇒ ${d.decision} ${d.sujet?.ref ?? ""} · tâches +${d.creees} réglées ${d.reglees} sans objet ${d.sansObjet}`);
      }
      return ecrire({ ...base, issue: "appel" satisfies Issue, c0: sortie.continuite, creuxModele: sortie.creux, lien: !!sortie.lien, precedentDit: !!sortie.precedent, liaisonForce: sortie.liaison_sujet ? sortie.liaison_force : "aucun", indicesLiaison: d.indicesLiaison, liaisonSimule: d.liaisonSimule, merite: d.merite, meriteBrut: sortie.merite_sujet, critere: sortie.critere, nature: sortie.nature, action: sortie.action, taches: d.creees, tachesAvecSujet: d.sujet ? d.creees : 0, tachesEmportees: d.tachesEmportees, reglees: d.reglees, sansObjet: d.sansObjet, sujetRegle: sortie.sujet_regle && !!d.sujet, ...avantAppel, actualiteRecrite: !!sortie.actualite, resumeRecrit: !!sortie.resume_sujet, decision: d.decision, rouvre: d.rouvre, emportes: d.emportes, sujet: d.sujet?.id ?? null, simule: d.sujet?.simule ?? false, procheDe: d.sujet?.simule ? d.sujet.procheDe : null, faitFil: c.prompt.includes("# Faits établis"), jetons: mesure.jetons, eur: mesure.cout.eur, ms: mesure.dureeMs });
    } catch (err) {
      if (essai === 3) return ecrire({ ...base, issue: "echec" satisfies Issue, motif: String((err as Error)?.message ?? err).slice(0, 200), sujet: null });
      await new Promise((r) => setTimeout(r, 2000 * essai));
    }
  }
}

async function compte(id: string) {
  const file = (parCompte.get(id) ?? []).slice(0, LIMITE);
  const occupes = new Set<string>();
  let i = 0;
  const attente: Evenement[] = [];
  const prochain = (): Evenement | null => {
    while (attente.length < 40 && i < file.length) attente.push(file[i++]!);
    const j = attente.findIndex((e) => !occupes.has(e.cle));
    return j < 0 ? null : attente.splice(j, 1)[0]!;
  };
  const ouvrier = async () => {
    for (;;) {
      const e = prochain();
      if (!e) { if (!attente.length && i >= file.length) return; await new Promise((r) => setTimeout(r, 150)); continue; }
      occupes.add(e.cle);
      try { await traiter(e); } finally { occupes.delete(e.cle); }
    }
  };
  await Promise.all(Array.from({ length: MONTRER ? 1 : PARALLELE }, ouvrier));
}

async function main() {
  const ids = SEUL ? [SEUL] : comptes.map((c) => c.id);
  const total = ids.reduce((n, id) => n + Math.min(parCompte.get(id)?.length ?? 0, LIMITE), 0);
  const tachesDepart = [...fils.values()].reduce((n, f) => n + f.taches.length, 0);
  console.log(`Fenêtre ${DEBUT.toISOString()} → ${FIN.toISOString()} · ${ids.length} compte(s) · ${total} événements · ${fils.size} conversations (nouveau modèle) · ${sujets.size} sujets de départ · ${tachesDepart} tâches ouvertes au départ`);
  const minuteur = setInterval(() => console.log(`… ${appels} appels, ${coutTotal.toFixed(3)} €`), 60_000);
  await Promise.all(ids.map(compte));
  clearInterval(minuteur);
  writeFileSync(`${ICI}/${NOM}-sujets.json`, JSON.stringify([...sujets.values()].filter((s) => s.simule).map((s) => ({ id: s.id, compte: s.compte, conversations: s.cles.size, evenements: s.evenements, procheDe: s.procheDe, critere: s.critere }))));
  writeFileSync(`${ICI}/${NOM}-fils.json`, JSON.stringify([...fils.values()].map((f) => ({ compte: f.compte, canal: f.canal, genre: f.genre, nature: f.nature, ignoree: f.ignoree, actualite: !!f.actualite, actuSujet: !!f.actualite?.sujet, suivis: f.suivis.size, tachesOuvertes: f.taches.length, tachesSansSujet: f.taches.filter((t) => !t.sujet).length, tachesSimulees: f.taches.filter((t) => t.simule).length }))));
  console.log(`Terminé : ${appels} appels, ${coutTotal.toFixed(3)} €`);
}
void main();
