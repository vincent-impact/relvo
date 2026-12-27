// LE JEU D'ÉVALUATION DE L'ÉCHANGE (M10, tranche 5) : des questions du
// dirigeant, l'outil attendu et ses arguments, le tier attendu — et pour
// chaque tour, l'outil réellement appelé, le tier choisi, le coût, le cache lu
// (PITFALLS.md #49). Même discipline que les autres jeux de M7.17 : ça se
// rejoue, ça se compare, ça ne s'estime pas.
//
// Tourne HORS Next, sur la base que `DATABASE_URL` désigne, contre le vrai
// modèle — chaque cas coûte un tour. Les écritures (une tâche, une instruction)
// sont RÉELLES sur le compte visé : le compte de démonstration par défaut.
//
// Usage :
//   pnpm --filter web eval:echange [--compte demo@tastycrousty.fr] [--cas E1,E5] [--jeu jeu/echange/cas.jsonl] [--reponses]
//
// Deux jeux : `jeu/echange/cas.jsonl`, le tout-venant d'un échange, et
// `jeu/echange/activites.jsonl`, ce qui se dit des activités et de leurs
// dossiers (M36.10) — ses cas s'enchaînent : le deuxième crée l'activité dont
// les suivants parlent. Les deux tournent sur le jeu de démonstration, qui
// naît avec une activité et ses dossiers.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  prisma,
  tenantDb,
  jourDecale,
  jourParis,
  type TenantDb,
} from "@relvo/db";
import type { ToolSet } from "ai";
import { chat } from "../../src/server/ia/client";
import { NIVEAU_RETENU } from "../../src/server/ia/config";
import { construireTour } from "../../src/server/ia/echange/construire";
import type { RelvoUIMessage } from "../../src/server/ia/echange/outils";
import { arg } from "./commun";

type Cas = {
  id: string;
  question: string;
  from: string;
  attendu: {
    outil?: string | string[];
    args?: Record<string, unknown>;
    tier?: "extraction" | "raisonnement";
    /**
     * Ce que Relvo DÉSIGNE au dirigeant (`show_messages`, R19) : « ~mot » — un
     * seul message montré, dont l'extrait porte ce mot ; `false` — rien montré.
     */
    montre?: string | false;
    /**
     * Un outil appelé À UN MOMENT du tour, pas forcément en premier — avant
     * d'écrire à quelqu'un, Relvo peut chercher. Les `args` se lisent alors
     * sur cet appel-là.
     */
    appelle?: string;
    /** Des outils qui ne doivent JAMAIS être appelés : un envoi non demandé, un sujet ouvert pour y loger un message. */
    jamais?: string[];
  };
};

function lireCas(chemin: string): Cas[] {
  return readFileSync(chemin, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as Cas);
}

/** « {{lundi}} », « {{demain}} », « {{hier}} », « {{aujourdhui}} », « {{sujet:DDPP}} » → des valeurs du jour et du compte. */
async function resoudre(
  db: TenantDb,
  texte: string,
  now: Date,
): Promise<string> {
  let out = texte;
  const prochainLundi = (() => {
    for (let i = 1; i <= 7; i++) {
      const d = jourDecale(now, i);
      if (d.getUTCDay() === 1) return d.toISOString().slice(0, 10);
    }
    return "";
  })();
  out = out.replace(/\{\{lundi\}\}/g, prochainLundi);
  out = out.replace(/\{\{aujourdhui\}\}/g, jourParis(now));
  out = out.replace(
    /\{\{hier\}\}/g,
    jourDecale(now, -1).toISOString().slice(0, 10),
  );
  out = out.replace(
    /\{\{demain\}\}/g,
    jourDecale(now, 1).toISOString().slice(0, 10),
  );
  for (const m of out.matchAll(/\{\{sujet:([^}]+)\}\}/g)) {
    const s = await db.subject.findFirst({
      where: { title: { contains: m[1]!, mode: "insensitive" } },
      select: { id: true },
    });
    out = out.replace(m[0], s?.id ?? "introuvable");
  }
  return out;
}

function correspond(attendu: unknown, recu: unknown): boolean {
  if (typeof attendu === "string" && attendu.startsWith("~")) {
    return (
      typeof recu === "string" &&
      recu.toLowerCase().includes(attendu.slice(1).toLowerCase())
    );
  }
  return JSON.stringify(attendu) === JSON.stringify(recu);
}

async function main() {
  const email = arg("compte", "demo@tastycrousty.fr");
  const filtre = arg("cas", "");
  const jeu = resolve(import.meta.dirname, arg("jeu", "jeu/echange/cas.jsonl"));
  const account = await prisma.account.findUnique({ where: { email } });
  if (!account) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(account.id);
  const now = new Date();
  const cas = lireCas(jeu).filter(
    (c) => !filtre || filtre.split(",").includes(c.id),
  );

  console.log(
    `# Jeu d'évaluation de l'échange — ${email} — ${jourParis(now)} — ${cas.length} cas\n`,
  );
  console.log(
    "| cas | question | outil attendu | outil appelé | args | tier attendu | tier | € | cache lu | ms |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|---|");

  let ok = 0;
  let total = 0;
  for (const c of cas) {
    const question = await resoudre(db, c.question, now);
    const from = await resoudre(db, c.from, now);
    const messages: RelvoUIMessage[] = [
      { id: "u1", role: "user", parts: [{ type: "text", text: question }] },
    ];
    const tour = await construireTour(
      db,
      { accountId: account.id, messages, from, general: false },
      {
        now,
        // Hors Next, pas de pipeline de brouillon : un simulacre qui le dit.
        brouillon: async () => ({ issue: "echec", detail: "jeu d'évaluation" }),
        // Rien ne part d'un banc d'essai : l'envoi est un simulacre qui réussit.
        envoyer: async () => ({
          issue: "envoye",
          messageId: "jeu-d-evaluation",
        }),
      },
    );
    // Les appels d'outils observés : chaque `execute` est enveloppé.
    const appels: { nom: string; args: unknown; sortie?: unknown }[] = [];
    const outils = Object.fromEntries(
      Object.entries(tour.outils as Record<string, object>).map(
        ([nom, outil]) => [
          nom,
          {
            ...outil,
            execute: async (args: unknown, options: unknown) => {
              const appel: (typeof appels)[number] = { nom, args };
              appels.push(appel);
              appel.sortie = await (
                outil as {
                  execute: (a: unknown, o: unknown) => Promise<unknown>;
                }
              ).execute(args, options);
              return appel.sortie;
            },
          },
        ],
      ),
    ) as unknown as ToolSet;
    const { flux, mesure } = chat({
      sollicitation: "banc-essai",
      system: tour.contexte.system,
      messages: tour.modelMessages,
      tools: outils,
      tier: tour.tier,
      reasoning: NIVEAU_RETENU[tour.tier],
      cacheCle: account.id,
      prefixeStable: tour.prefixeStable,
    });
    await flux.consumeStream();
    const m = await mesure;

    const attendus = c.attendu.outil
      ? Array.isArray(c.attendu.outil)
        ? c.attendu.outil
        : [c.attendu.outil]
      : [];
    const premier = c.attendu.appelle
      ? appels.find((a) => a.nom === c.attendu.appelle)
      : appels[0];
    const outilOk =
      (c.attendu.appelle
        ? premier !== undefined
        : attendus.length === 0 ||
          (premier !== undefined && attendus.includes(premier.nom))) &&
      !appels.some((a) => c.attendu.jamais?.includes(a.nom));
    const argsAttendus = c.attendu.args
      ? await resoudre(db, JSON.stringify(c.attendu.args), now).then(
          (s) => JSON.parse(s) as Record<string, unknown>,
        )
      : null;
    const argsOk =
      !argsAttendus ||
      (premier !== undefined &&
        Object.entries(argsAttendus).every(([k, v]) =>
          correspond(v, (premier.args as Record<string, unknown>)[k]),
        ));
    const tierOk = !c.attendu.tier || c.attendu.tier === tour.tier;
    // Ce qui est MONTRÉ : les extraits des messages désignés, tous appels confondus.
    const montres = appels
      .filter((a) => a.nom === "show_messages")
      .flatMap(
        (a) =>
          (a.sortie as { messages?: { extrait: string }[] } | undefined)
            ?.messages ?? [],
      )
      .map((m) => m.extrait);
    const montreOk =
      c.attendu.montre === undefined ||
      (c.attendu.montre === false
        ? montres.length === 0
        : montres.length === 1 && correspond(c.attendu.montre, montres[0]));
    const reussi = outilOk && argsOk && tierOk && montreOk;
    total++;
    if (reussi) ok++;
    // Les arguments réellement passés se lisent toujours : c'est eux qui
    // disent pourquoi un outil n'a rien trouvé.
    const argsVus = appels
      .map((a) => JSON.stringify(a.args).slice(0, 110))
      .join(" → ");
    console.log(
      `| ${c.id} ${reussi ? "✅" : "❌"} | ${question.slice(0, 48)} | ${[attendus.join(" ou "), c.attendu.appelle ? `… ${c.attendu.appelle}` : "", c.attendu.jamais?.length ? `jamais ${c.attendu.jamais.join(", ")}` : ""].filter(Boolean).join(" ; ") || "—"} | ${appels.map((a) => a.nom).join(" → ") || "aucun"} | ${argsOk ? argsVus || "—" : `≠ ${argsVus}`} | ${c.attendu.tier ?? "—"} | ${tour.tier} | ${m.cout.eur.toFixed(4)} | ${m.jetons.cacheLecture}/${tour.prefixeStable} | ${m.dureeMs} |`,
    );
    if (c.attendu.montre !== undefined) {
      console.log(
        `  ↳ montré ${montreOk ? "✅" : "❌"} : ${montres.map((m) => `« ${m.slice(0, 70)} »`).join(" ; ") || "rien"}`,
      );
    }
    if (process.argv.includes("--reponses")) {
      console.log(
        `  ↳ ${(await flux.text).replace(/\s+/g, " ").slice(0, 300)}`,
      );
    }
  }
  console.log(`\n${ok}/${total} cas réussis.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
