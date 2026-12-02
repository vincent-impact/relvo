// CE QUE LA REPRISE FERAIT D'UN COMPTE (M30.7) — une SIMULATION, toujours : rien
// n'est écrit. Le jour où un compte bascule dans le modèle « une conversation
// par personne », ses conversations e-mail se regroupent : celles d'une même
// adresse, celles d'un même fil. Cette commande calcule ce regroupement
// (`planifierReprise`, `@relvo/db`) et n'imprime que des AGRÉGATS.
//
// Usage : pnpm --filter web reprise:simuler <e-mail> [--production] [--detail <fichier>]
//
// Sans `--production`, la base est celle que `DATABASE_URL` désigne (la base
// locale). Avec, c'est la production, par le rôle en LECTURE SEULE
// (`../prod-lecture`). `--detail` écrit, HORS du dépôt, les conversations
// regroupées une à une — adresses et objets compris : réservé au compte d'un
// administrateur.
//
// Elle lit par des sélections explicites, pour tourner sur une base qui n'a
// pas encore les colonnes de M30 : la nature est celle du dernier avis de tri.
// Le passage réel n'existe pas encore — il arrivera avec la bascule, et lira
// ce même plan.
import { writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import type {
  AgregatsReprise,
  ConversationAReprendre,
  MessageAReprendre,
} from "@relvo/db";
import {
  RefusDuBanc,
  exigerDetailAutorise,
} from "../evaluation/lecture/gardes";
import { adresseDeProduction } from "../prod-lecture";

const DEPOT = resolve(import.meta.dirname, "../../../..");

/** Bornes de lecture : au-delà, la commande s'arrête plutôt que de tronquer en silence. */
const CONVERSATIONS_MAX = 20_000;
const MESSAGES_MAX = 100_000;

/** Les domaines que tout le monde partage : une adresse y est celle d'un tiers. */
const DOMAINES_PUBLICS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "outlook.fr",
  "hotmail.com",
  "hotmail.fr",
  "live.fr",
  "yahoo.com",
  "yahoo.fr",
  "icloud.com",
  "me.com",
  "orange.fr",
  "wanadoo.fr",
  "free.fr",
  "sfr.fr",
  "laposte.net",
  "bbox.fr",
]);

const pct = (n: number, sur: number) =>
  sur > 0 ? `${Math.round((100 * n) / sur)} %` : "—";

function rapportDeLaReprise(a: AgregatsReprise): string[] {
  return [
    `Conversations e-mail : ${a.avant} → ${a.apres} (${a.avecUnePersonne} avec une personne, ${a.fils} fil(s) à plusieurs) · ${a.messages} message(s)`,
    `Regroupées : ${a.regroupees} conversation(s) en réunissent plusieurs d'avant ; la plus grosse en réunit ${a.plusGrosRegroupement}`,
    `Éclatées : ${a.eclatees} conversation(s) d'avant voient leurs messages répartis sur plusieurs`,
    `À plusieurs : ${a.messagesAPlusieurs} message(s), dont ${a.messagesAPlusieursSansFil} sans identifiant de fil (${pct(a.messagesAPlusieursSansFil, a.messagesAPlusieurs)}) · ${a.filsParObjet} fil(s) tenu(s) par leur objet`,
    `Le fil décide : ${a.reponsesResteesDansLeFil} message(s) échangé(s) avec une seule personne reste(nt) dans un fil`,
    `Boîtes : ${a.traversentLesBoites} conversation(s) avec une personne traverse(nt) plusieurs boîtes`,
    `Ignorées : ${a.ignoreesAvant} → ${a.ignoreesApres} ; ${a.ignoreesRedevenuesActives} conversation(s) ignorée(s) redeviendrai(en)t active(s), une autre de la même personne ne l'étant pas`,
    `Actualité de départ : ${a.actualites} conversation(s) la reçoivent d'un sujet ouvert`,
    `Tâches qui suivent leur message : ${a.taches}`,
  ];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const iDetail = args.indexOf("--detail");
  const detail = iDetail >= 0 ? (args[iDetail + 1] ?? "") : null;
  const production = args.includes("--production");
  const email = args
    .find((a, i) => !a.startsWith("--") && (iDetail < 0 || i !== iDetail + 1))
    ?.trim()
    .toLowerCase();
  if (!email) {
    throw new RefusDuBanc(
      "la reprise se simule compte par compte : nommer un compte par son e-mail.",
    );
  }
  let fichierDetail: string | null = null;
  if (detail !== null) {
    if (!detail || detail.startsWith("--"))
      throw new RefusDuBanc("--detail attend le chemin d'un fichier.");
    fichierDetail = resolve(detail);
    if (!relative(DEPOT, fichierDetail).startsWith("..")) {
      throw new RefusDuBanc("--detail : le fichier doit être HORS du dépôt.");
    }
  }

  // La base est choisie AVANT de charger le client : il lit `DATABASE_URL` à l'import.
  if (production) {
    try {
      process.env.DATABASE_URL = adresseDeProduction();
    } catch (e) {
      throw new RefusDuBanc(e instanceof Error ? e.message : String(e));
    }
  }
  const {
    prisma,
    tenantDb,
    fournisseurDonneLeFil,
    genreDeLaCle,
    planifierReprise,
  } = await import("@relvo/db");
  try {
    const compte = await prisma.account.findFirst({
      where: { email },
      select: { id: true, email: true, role: true },
    });
    if (!compte) throw new RefusDuBanc(`compte inconnu : ${email}`);
    if (fichierDetail) {
      exigerDetailAutorise({ demande: email, comptes: [compte] });
    }
    const db = tenantDb(compte.id);

    const [boites, conversations, messages, sujetsOuverts] = await Promise.all([
      db.channel.findMany({
        where: { type: "email" },
        select: {
          id: true,
          identifier: true,
          config: { select: { provider: true } },
        },
      }),
      db.conversation.findMany({
        where: { type: "email_subject" },
        take: CONVERSATIONS_MAX + 1,
        select: {
          id: true,
          key: true,
          channelId: true,
          title: true,
          participantsRaw: true,
          interlocutorRaw: true,
          normalizedSubject: true,
          externalThreadId: true,
          status: true,
          triageNature: true,
          contactId: true,
          lastMessageAt: true,
          unimportedLastAt: true,
          createdAt: true,
        },
      }),
      db.message.findMany({
        where: { conversation: { type: "email_subject" } },
        take: MESSAGES_MAX + 1,
        select: {
          id: true,
          conversationId: true,
          channelId: true,
          externalThreadId: true,
          direction: true,
          receivedAt: true,
          sentAt: true,
          createdAt: true,
          subjectId: true,
          _count: { select: { tasks: true } },
        },
      }),
      db.subject.findMany({
        where: { status: "open" },
        select: { id: true, title: true, summary: true },
      }),
    ]);
    if (
      conversations.length > CONVERSATIONS_MAX ||
      messages.length > MESSAGES_MAX
    ) {
      throw new RefusDuBanc(
        "ce compte dépasse les bornes de la simulation : à découper avant de la lancer.",
      );
    }

    // Seules les conversations d'AVANT la bascule se reprennent.
    const aReprendre: ConversationAReprendre[] = conversations
      .filter((c) => genreDeLaCle(c.key) === "ancien")
      .map((c) => ({
        id: c.id,
        channelId: c.channelId,
        title: c.title,
        participants: c.participantsRaw,
        interlocuteur: c.interlocutorRaw,
        objet: c.normalizedSubject,
        thread: c.externalThreadId,
        ignoree: c.status === "ignored",
        nature: c.triageNature,
        contactId: c.contactId,
        dernierAt: c.lastMessageAt ?? c.unimportedLastAt ?? c.createdAt,
      }));
    const connues = new Set(aReprendre.map((c) => c.id));
    const aRanger: MessageAReprendre[] = messages
      .filter((m) => connues.has(m.conversationId))
      .map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        channelId: m.channelId,
        thread: m.externalThreadId,
        at: m.receivedAt ?? m.sentAt ?? m.createdAt,
        recu: m.direction === "incoming",
        sujetId: m.subjectId,
        taches: m._count.tasks,
      }));

    const vous = [
      compte.email,
      ...boites.map((b) => b.identifier).filter((a): a is string => !!a),
    ].map((a) => a.trim().toLowerCase());
    const plan = planifierReprise({
      vous,
      boitesAvecFil: boites
        .filter((b) => fournisseurDonneLeFil(b.config?.provider))
        .map((b) => b.id),
      conversations: aReprendre,
      messages: aRanger,
      sujetsOuverts,
    });

    console.log(
      `SIMULATION DE LA REPRISE — ${production ? "PRODUCTION, en lecture seule" : "base locale"}. Rien n'est écrit en base.`,
    );
    console.log(
      `Un compte · ${boites.length} boîte(s) e-mail, ${boites.filter((b) => fournisseurDonneLeFil(b.config?.provider)).length} avec un identifiant de fil chez son fournisseur${fichierDetail ? " · détail écrit hors dépôt" : " · agrégats seuls"}\n`,
    );
    console.log(rapportDeLaReprise(plan.agregats).join("\n"));

    // Un fil « à plusieurs » dont l'un des participants est une adresse de la
    // maison : le plus souvent un alias ou une redirection du dirigeant, que
    // Relvo prend pour un tiers faute de le connaître comme boîte.
    const maison = new Set(
      vous
        .map((a) => a.split("@")[1])
        .filter((d): d is string => !!d && !DOMAINES_PUBLICS.has(d)),
    );
    const fils = plan.conversations.filter((c) => c.genre === "fil");
    const filsMaison = fils.filter((c) =>
      c.participants.some((p) => maison.has(p.split("@")[1] ?? "")),
    );
    console.log(
      `Fils dont un participant est une adresse de vos domaines (alias probable) : ${filsMaison.length} sur ${fils.length}, soit ${filsMaison.reduce((n, c) => n + c.messages.length, 0)} message(s)`,
    );
    console.log(
      `Fils ignorés : ${fils.filter((c) => c.ignoree).length} · fils à un seul message : ${fils.filter((c) => c.messages.length <= 1).length}`,
    );

    if (fichierDetail) {
      const titres = new Map(aReprendre.map((c) => [c.id, c]));
      const lignes = plan.conversations
        .filter((c) => c.anciennes.length > 1 || c.genre === "fil")
        .sort((a, b) => b.anciennes.length - a.anciennes.length)
        .map((c) =>
          JSON.stringify({
            genre: c.genre,
            titre: c.title,
            participants: c.participants,
            messages: c.messages.length,
            ignoree: c.ignoree,
            nature: c.nature,
            actualite: c.actualite?.title ?? null,
            boites: c.boites.length,
            anciennes: c.anciennes.map((id) => ({
              objet: titres.get(id)?.title ?? null,
              ignoree: titres.get(id)?.ignoree ?? false,
            })),
          }),
        );
      writeFileSync(fichierDetail, `${lignes.join("\n")}\n`);
      console.log(`\nDétail : ${fichierDetail} — à effacer une fois relu.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  if (e instanceof RefusDuBanc) console.error(`Refusé : ${e.message}`);
  else console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
