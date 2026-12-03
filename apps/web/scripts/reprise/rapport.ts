// CE QUE LES COMMANDES DE LA REPRISE IMPRIMENT (M30.7) — des AGRÉGATS, jamais
// une adresse ni un objet. Partagé par la simulation, la bascule et son
// annulation : les trois disent la même chose avec les mêmes mots.
import type { AgregatsReprise, EtatReprise } from "@relvo/db";

const pct = (n: number, sur: number) =>
  sur > 0 ? `${Math.round((100 * n) / sur)} %` : "—";

/** Le plan de la reprise, en lignes. */
export function rapportDeLaReprise(a: AgregatsReprise): string[] {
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

/** Ce qu'un compte porte, en une ligne. */
export function ligneDeLEtat(e: EtatReprise): string {
  return `${e.anciennes} conversation(s) du modèle d'avant · ${e.nouvelles} du nouveau · ${e.messages} e-mail(s), dont ${e.messagesAvecSujet} dans un sujet · ${e.taches} tâche(s) sur une conversation e-mail`;
}

/**
 * Rien n'est perdu ? Au moins autant d'e-mails, d'e-mails rangés dans un sujet
 * et — à la bascule — de tâches tenues par une conversation e-mail, après
 * qu'avant. Défaire rend à une tâche la conversation qu'elle avait, parfois
 * aucune : le compte des tâches ne s'y compare pas.
 */
export function rienNEstPerdu(
  avant: EtatReprise,
  apres: EtatReprise,
  opts: { taches: boolean } = { taches: true },
): boolean {
  return (
    apres.messages >= avant.messages &&
    apres.messagesAvecSujet >= avant.messagesAvecSujet &&
    (!opts.taches || apres.taches >= avant.taches)
  );
}

/** Une barre de progression d'une ligne, pour un passage qui dure. */
export function progres(libelle: string) {
  let dernier = 0;
  return (faites: number, total: number) => {
    const maintenant = Date.now();
    if (faites < total && maintenant - dernier < 2_000) return;
    dernier = maintenant;
    console.log(`  ${libelle} : ${faites} / ${total}`);
  };
}

/**
 * La base porte-t-elle la nature tenue (`conversations.nature`, M30.3) ? Une
 * base qui n'a pas encore reçu les migrations de M30 ne l'a pas : la reprise
 * s'y simule quand même, sur la nature du dernier avis de tri.
 */
export async function porteLaNatureTenue(prisma: {
  $queryRaw: (
    requete: TemplateStringsArray,
    ...valeurs: unknown[]
  ) => Promise<unknown>;
}): Promise<boolean> {
  const lignes = (await prisma.$queryRaw`
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'conversations' AND column_name = 'nature'
    LIMIT 1`) as unknown[];
  return lignes.length > 0;
}
