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
// Elle lit par le chargeur du passage réel (`chargerReprise`) et calcule le
// même plan : ce qu'elle annonce est ce que `reprise:basculer` écrirait. Sur
// une base qui n'a pas encore les colonnes de M30, la nature est celle du
// dernier avis de tri.
import { writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import {
  RefusDuBanc,
  exigerDetailAutorise,
} from "../evaluation/lecture/gardes";
import { adresseDeProduction } from "../prod-lecture";
import { porteLaNatureTenue, rapportDeLaReprise } from "./rapport";

const DEPOT = resolve(import.meta.dirname, "../../../..");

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
  const { DomainError, prisma, tenantDb, chargerReprise, planifierReprise } =
    await import("@relvo/db");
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

    const charge = await chargerReprise(db, {
      email: compte.email,
      natureTenue: await porteLaNatureTenue(prisma),
    }).catch((e) => {
      throw e instanceof DomainError ? new RefusDuBanc(e.message) : e;
    });
    const { donnees } = charge;
    const aReprendre = donnees.conversations;
    const vous = donnees.vous;
    const plan = planifierReprise(donnees);

    console.log(
      `SIMULATION DE LA REPRISE — ${production ? "PRODUCTION, en lecture seule" : "base locale"}. Rien n'est écrit en base.`,
    );
    console.log(
      `Un compte · ${charge.boites} boîte(s) e-mail, ${charge.boitesAvecFil} avec un identifiant de fil chez son fournisseur${fichierDetail ? " · détail écrit hors dépôt" : " · agrégats seuls"}\n`,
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
