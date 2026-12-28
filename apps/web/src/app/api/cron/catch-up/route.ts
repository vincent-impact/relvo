import { NextResponse } from "next/server";
import { noterLePassage } from "@relvo/db";
import { lancerLectureDesGroupes } from "@/server/ia/pipeline/groupes-du-jour";
import { rattraperLesCanauxDus } from "@/server/ia/pipeline/rattrapage";
import { completerLesPiecesPortees } from "@/server/medias";
import {
  rattraperLesMessageries,
  relancerLesMessageriesDebloquees,
} from "@/server/waha/filet";
import { finirLesPassages } from "@/server/waha/passage";
import { veilleDesCrons } from "@/server/waha/veille";

// Le cron DE LA MI-JOURNÉE — `0 11 * * *` UTC (midi en hiver, 13 h en été,
// heure de Paris), déclenché par Vercel Cron (cf. vercel.json). Deux crons au
// plus sur le plan : celui-ci porte ce qui se fait une fois par jour sans
// tenir au matin.
//
//   1. La lecture des groupes (M29.5) — la seconde du jour, la première part
//      du cron du matin : ce cron ne fait que la LANCER, elle tourne dans sa
//      propre fonction (`/api/groupes/lecture`).
//   2. Le FILET du rattrapage du courrier récent (M7.19). Le rattrapage part
//      dès la connexion, par tranches enchaînées ; le cron ne fait rien dans
//      le cas normal. Il reprend une ligne restée ouverte (une tranche est
//      morte sans relancer la suivante) et continue, en lot et à moitié prix,
//      une ligne arrêtée au garde-fou en direct — sous le budget de temps de
//      la fonction, dans la limite des passages permis (un par jour ; le
//      domaine les compte en « nuits », du temps où ce cron tournait la nuit).
//   3. Le FILET des pièces qu'un sujet porte (M25.5), comme au matin : celles
//      qui sont encore des références se complètent chez l'agrégateur.
//
// Appelable à la main avec le même secret :
//   curl -H "Authorization: Bearer $CRON_SECRET" https://<app>/api/cron/catch-up

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Ce que le filet des pièces peut prendre, avant le rattrapage. */
const BUDGET_PIECES_MS = 30_000;
/** Marge sous la durée maximale de la fonction : le dernier appel au modèle doit finir. */
/** Ce que le filet de la messagerie peut prendre, avant le rattrapage. */
const BUDGET_FILET_MS = 30_000;
const BUDGET_MS =
  (maxDuration - 40) * 1000 - BUDGET_PIECES_MS - BUDGET_FILET_MS;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET non configuré." },
      { status: 500 },
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  // Ce passage se note à la fin (M52.9).
  const debut = new Date();

  const groupes = await lancerLectureDesGroupes();
  console.info("[cron] mi-journée — lecture des groupes lancée", groupes);

  const pieces = await completerLesPiecesPortees({
    budgetMs: BUDGET_PIECES_MS,
  });
  console.info("[cron] mi-journée — pièces complétées", pieces);

  // Le filet de la réception (M51.18) : ce qu'un webhook perdu a laissé chez
  // le serveur WhatsApp se relit. Sans messagerie chez lui, une requête.
  // Un numéro que WhatsApp avait bloqué, et dont l'échéance est passée, se
  // relance (M51.10) — avant le filet, qui relira ce qu'il a manqué.
  // La veille du serveur (M51.13) passe d'abord : un statut qu'un webhook
  // perdu a laissé faux est corrigé avant la relance et le filet, et un
  // serveur qui se tait est dit à l'administrateur.
  const serveur = await veilleDesCrons();
  if (serveur.regle) {
    console.info("[cron] mi-journée — serveur WhatsApp", serveur);
  }
  // Un passage que rien n'a fini se reprend (M51.15) : les pièces portées
  // viennent d'être complétées, plus haut.
  const passages = await finirLesPassages();
  if (passages.enRoute > 0) {
    console.info("[cron] passages de WhatsApp au serveur", passages);
  }
  const debloquees = await relancerLesMessageriesDebloquees();
  if (debloquees.bloquees > 0) {
    console.info("[cron] messageries bloquées par WhatsApp", debloquees);
  }
  const filet = await rattraperLesMessageries({ budgetMs: BUDGET_FILET_MS });
  console.info("[cron] mi-journée — filet de la messagerie", filet);

  const bilans = await rattraperLesCanauxDus(BUDGET_MS);
  // La sonde : un rattrapage qui finit en « erreur » plusieurs nuits de suite
  // ne se clôt jamais seul — c'est ce qu'il faut regarder ici.
  console.info("[cron] catch-up", bilans);
  await noterLePassage({
    cron: "mi-journee",
    startedAt: debut,
    durationMs: Date.now() - debut.getTime(),
    wahaResponded: serveur.regle ? serveur.repond : null,
  }).catch((e) => console.error("[cron] mi-journée — passage non noté", e));

  return NextResponse.json({
    groupes,
    pieces,
    serveur,
    filet,
    rattrapages: bilans,
  });
}
