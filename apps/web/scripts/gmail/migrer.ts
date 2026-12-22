// Propose la MIGRATION d'une boîte de l'agrégateur vers le relais Gmail
// (M24.9) : Relvo pose la question au dirigeant — relier la boîte à nouveau,
// avec Google — et la pousse (M12.9). Rien ne bascule ici : la boîte continue
// par l'agrégateur tant que le dirigeant n'a pas fait le geste — la réponse à
// la question et la feuille de la boîte ouvrent le parcours « Relier une boîte
// e-mail » pour elle (M45.10), et seule une boîte proposée ici le peut ; c'est le
// retour du consentement qui la fait passer, sans relire les quatorze jours,
// puis efface l'ancien compte chez l'agrégateur. Par le domaine, journalisé —
// jamais de SQL direct.
//
// Usage : pnpm --filter web boites:migrer <e-mail du compte> [adresse de la boîte] [--quand-meme] [--retirer]
//
// LE RELAIS NE LIT QUE CE QUE GOOGLE HÉBERGE. Avant de proposer, le script
// regarde où arrive le courrier de la boîte (les serveurs que son domaine
// déclare) : ailleurs que chez Google, il refuse — la question ne se fermerait
// jamais, le dirigeant ne peut pas l'écarter. `--quand-meme` passe outre, pour
// un domaine dont le courrier transite par un filtre avant d'arriver chez
// Google. `--retirer` défait une proposition faite à tort : la question
// disparaît, la boîte reste lue par l'agrégateur.
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut, la
// production en pointant la variable sur elle, le temps du geste.
import { resolveMx } from "node:dns/promises";
import {
  prisma,
  proposeGmailMigration,
  retirerLaPropositionDeMigration,
  tenantDb,
} from "@relvo/db";
import {
  domaineDe,
  estChezGoogle,
  estUneAdresseGmail,
} from "../../src/lib/hebergeur";
import { notifierQuestion } from "../../src/server/push/questions";

const USAGE =
  "usage : boites:migrer <e-mail du compte> [adresse de la boîte] [--quand-meme] [--retirer]";

/** Les serveurs de courrier du domaine ; null quand il ne répond pas. */
async function serveursDe(adresse: string): Promise<string[] | null> {
  const domaine = domaineDe(adresse);
  if (!domaine) return null;
  try {
    return (await resolveMx(domaine)).map((mx) => mx.exchange);
  } catch {
    return null;
  }
}

/** Pourquoi cette boîte ne peut pas passer au relais, ou null quand elle le peut. */
async function refusDuRelais(adresse: string): Promise<string | null> {
  if (estUneAdresseGmail(adresse)) return null;
  const serveurs = await serveursDe(adresse);
  if (!serveurs) {
    return `je n'ai pas pu lire où arrive le courrier de ${adresse}`;
  }
  if (estChezGoogle(adresse, serveurs)) return null;
  return `le courrier de ${adresse} n'arrive pas chez Google (${serveurs.join(", ") || "aucun serveur déclaré"})`;
}

async function main() {
  const args = process.argv.slice(2);
  const drapeaux = new Set(args.filter((a) => a.startsWith("--")));
  const [email, adresse] = args.filter((a) => !a.startsWith("--"));
  const inconnus = [...drapeaux].filter(
    (d) => d !== "--quand-meme" && d !== "--retirer",
  );
  if (!email || inconnus.length > 0) throw new Error(USAGE);
  const account = await prisma.account.findUnique({
    where: { email: email.trim().toLowerCase() },
  });
  if (!account) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(account.id);

  const boites = await db.channel.findMany({
    where: {
      type: "email",
      config: { provider: "unipile", externalAccountId: { not: null } },
    },
    select: { id: true, identifier: true },
    orderBy: { createdAt: "asc" },
  });
  if (boites.length === 0) {
    console.log(
      `${account.email} : aucune boîte e-mail par l'agrégateur, rien à migrer.`,
    );
    return;
  }
  const cible = adresse
    ? boites.find(
        (b) =>
          b.identifier.trim().toLowerCase() === adresse.trim().toLowerCase(),
      )
    : boites.length === 1
      ? boites[0]
      : null;
  if (!cible) {
    throw new Error(
      adresse
        ? `${account.email} : aucune boîte « ${adresse} » par l'agrégateur. Boîtes : ${boites.map((b) => b.identifier).join(", ")}`
        : `${account.email} : plusieurs boîtes par l'agrégateur, précisez l'adresse : ${boites.map((b) => b.identifier).join(", ")}`,
    );
  }

  if (drapeaux.has("--retirer")) {
    const { retiree, identifier } = await retirerLaPropositionDeMigration(
      db,
      cible.id,
    );
    console.log(
      retiree
        ? `${account.email} : proposition retirée pour ${identifier} — elle reste lue par l'agrégateur.`
        : `${account.email} : rien n'était proposé pour ${identifier}.`,
    );
    return;
  }

  const refus = await refusDuRelais(cible.identifier);
  if (refus && !drapeaux.has("--quand-meme")) {
    throw new Error(
      `${account.email} : ${refus}. Le relais ne lit que les boîtes de Google : rien n'est proposé, elle reste lue par l'agrégateur. « --quand-meme » pour la proposer malgré tout.`,
    );
  }
  if (refus) console.log(`${account.email} : ${refus} — proposée quand même.`);

  const { question, deja, identifier } = await proposeGmailMigration(
    db,
    cible.id,
  );
  if (deja) {
    console.log(
      `${account.email} : la migration de ${identifier} est déjà proposée (question ${question.id}).`,
    );
    return;
  }
  const bilan = await notifierQuestion(account.id, {
    id: question.id,
    text: question.text,
  });
  console.log(
    `${account.email} : migration de ${identifier} proposée (question ${question.id}) · push`,
    bilan,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
