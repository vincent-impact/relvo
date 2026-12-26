// Propose le PASSAGE du WhatsApp d'un compte au serveur de l'organisation
// (M51.15) : Relvo pose la question au dirigeant — relier son téléphone à
// nouveau, par un code — et la pousse. Rien ne bascule ici : l'agrégateur
// continue de lire tant que le dirigeant n'a pas fait le geste — la réponse à
// la question ouvre le parcours « Relier WhatsApp » pour ce canal, et seul un
// WhatsApp proposé ici le peut. C'est la session reliée, au même numéro, qui
// le fait passer : ses conversations restent, leurs fils sont renommés, rien
// ne se relit, puis l'ancien compte est retiré chez l'agrégateur. Par le
// domaine, journalisé — jamais de SQL direct.
//
// Usage : pnpm --filter web whatsapp:passer <e-mail du compte> [--retirer] [--quand-meme]
//
// LE SERVEUR DOIT ÊTRE EN SERVICE. Avant de proposer, le script l'appelle
// (`WAHA_URL`) : s'il ne répond pas — ou si cet environnement ne dit pas où il
// est —, il refuse : la question ne se fermerait jamais, le dirigeant ne peut
// pas l'écarter. `--quand-meme` passe outre, quand on sait que l'application
// en production le joint. `--retirer` défait une proposition faite à tort :
// la question disparaît, l'agrégateur continue de lire.
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut, la
// production en pointant la variable sur elle, le temps du geste.
import {
  cleDeLaQuestion,
  numeroDeLaMessagerie,
  prisma,
  proposerLePassageWhatsApp,
  retirerLaPropositionDePassage,
  tenantDb,
} from "@relvo/db";
import { notifierQuestion } from "../../src/server/push/questions";

const USAGE =
  "usage : whatsapp:passer <e-mail du compte> [--retirer] [--quand-meme]";

/** Pourquoi le serveur ne peut pas recevoir ce compte, ou null quand il répond. */
async function refusDuServeur(): Promise<string | null> {
  const url = process.env.WAHA_URL?.trim().replace(/\/+$/, "");
  if (!url) {
    return "cet environnement ne dit pas où est le serveur WhatsApp (WAHA_URL)";
  }
  try {
    const res = await fetch(`${url}/ping`, {
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? null : `le serveur WhatsApp a répondu ${res.status}`;
  } catch {
    return "le serveur WhatsApp ne répond pas";
  }
}

async function main() {
  const args = process.argv.slice(2);
  const drapeaux = new Set(args.filter((a) => a.startsWith("--")));
  const [email] = args.filter((a) => !a.startsWith("--"));
  const inconnus = [...drapeaux].filter(
    (d) => d !== "--quand-meme" && d !== "--retirer",
  );
  if (!email || inconnus.length > 0) throw new Error(USAGE);
  const account = await prisma.account.findUnique({
    where: { email: email.trim().toLowerCase() },
  });
  if (!account) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(account.id);

  const canal = await db.channel.findFirst({
    where: {
      type: "whatsapp",
      config: { provider: "unipile", externalAccountId: { not: null } },
    },
    select: { id: true, identifier: true },
  });
  if (!canal) {
    console.log(
      `${account.email} : aucun WhatsApp relié par l'agrégateur, rien à passer.`,
    );
    return;
  }

  if (drapeaux.has("--retirer")) {
    const { retiree } = await retirerLaPropositionDePassage(db, canal.id);
    console.log(
      retiree
        ? `${account.email} : proposition retirée — son WhatsApp reste lu par l'agrégateur.`
        : `${account.email} : rien n'était proposé pour son WhatsApp.`,
    );
    return;
  }

  if (!numeroDeLaMessagerie(canal.identifier)) {
    throw new Error(
      `${account.email} : le numéro de son WhatsApp n'est pas connu — le passage ne saurait pas à quel téléphone demander le code. Rien n'est proposé.`,
    );
  }
  const refus = await refusDuServeur();
  if (refus && !drapeaux.has("--quand-meme")) {
    throw new Error(
      `${account.email} : ${refus}. Rien n'est proposé, son WhatsApp reste lu par l'agrégateur. « --quand-meme » pour le proposer malgré tout.`,
    );
  }
  if (refus) console.log(`${account.email} : ${refus} — proposé quand même.`);

  const { question, deja } = await proposerLePassageWhatsApp(db, canal.id);
  if (deja) {
    console.log(
      `${account.email} : le passage de son WhatsApp est déjà proposé (question ${question.id}).`,
    );
    return;
  }
  const bilan = await notifierQuestion(account.id, {
    id: question.id,
    text: question.text,
    echange: cleDeLaQuestion(question),
  });
  console.log(
    `${account.email} : passage de son WhatsApp proposé (question ${question.id}) · push`,
    bilan,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
