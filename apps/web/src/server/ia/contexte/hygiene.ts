// Hygiène du message (M7.3, `05 §10.1`) — LA PREMIÈRE OPTIMISATION, en coût
// comme en qualité : un fil cité trois fois fait confondre au modèle qui a dit
// quoi et quand, et chaque ligne citée est facturée.
//
// Trois opérations, dans cet ordre : retirer les citations de réponse, retirer
// la signature, plafonner la longueur. Toutes déterministes, toutes prudentes :
// dans le doute, on garde — un message amputé coûte plus cher qu'un message
// long.

/** Plafond par message, en caractères (~1 100 jetons). Le pipeline pousse tout. */
export const PLAFOND_MESSAGE = 4_000;

/** Lignes d'en-tête de citation, français et anglais, clients courants. */
const DEBUT_CITATION: readonly RegExp[] = [
  /^Le .{6,80} a écrit ?:\s*$/m,
  /^On .{6,80} wrote:\s*$/m,
  /^-{2,}\s*(Message d'origine|Original Message|Message transféré|Forwarded message)\s*-{2,}\s*$/im,
  /^De ?: .+\n(Envoyé|Date) ?: .+\n(À|To) ?: .+/m,
  /^From: .+\n(Sent|Date): .+\nTo: .+/m,
  /^_{10,}\s*$/m,
];

/** Formules qui ouvrent une signature — la ligne et tout ce qui suit. */
const DEBUT_SIGNATURE: readonly RegExp[] = [
  /^-- ?$/m,
  /^(Bien |Très )?[Cc]ordialement,?\s*$/m,
  /^(Bien à vous|Bien à toi|Belle journée|Bonne journée|Bonne réception|Merci d'avance|Salutations distinguées|Sincères salutations|Amicalement|Best regards|Kind regards|Regards|Sincerely),?\s*$/m,
  /^Envoyé (de|depuis) mon (iPhone|iPad|Android|smartphone|mobile).*$/m,
  /^Sent from my .+$/m,
];

/** Retire les citations de réponse : tout ce qui suit un en-tête de citation, et les lignes « > ». */
export function retirerCitations(texte: string): string {
  let t = texte;
  let coupe = t.length;
  for (const re of DEBUT_CITATION) {
    const m = re.exec(t);
    if (m && m.index < coupe) coupe = m.index;
  }
  t = t.slice(0, coupe);
  return t
    .split("\n")
    .filter((l) => !/^\s*>/.test(l))
    .join("\n");
}

/**
 * Retire la signature : à partir de la première formule de politesse finale,
 * à condition qu'elle soit dans la seconde moitié du message — une formule en
 * tête (« Bonjour, cordialement ») n'est pas une signature. `depuis` déplace
 * cette borne : à 0, la formule coupe où qu'elle soit — pour juger si un
 * message très court (« Merci beaucoup », puis la signature) est creux, jamais
 * pour ce qu'on montre au modèle.
 */
export function retirerSignature(texte: string, depuis = 0.5): string {
  let coupe = texte.length;
  for (const re of DEBUT_SIGNATURE) {
    const m = re.exec(texte);
    if (m && m.index >= texte.length * depuis && m.index < coupe) {
      coupe = m.index;
    }
  }
  return texte.slice(0, coupe);
}

/** Longueur maximale d'une signature extraite, en caractères. */
export const PLAFOND_SIGNATURE = 300;

/**
 * EXTRAIT la signature — ce que `retirerSignature` retire — pour la seule
 * sollicitation qui en a besoin : compléter un contact automatique (nom,
 * entreprise, fonction, téléphone). Coupe plus tôt que le retrait — dès le
 * premier tiers : ici un faux positif ne coûte qu'un bout de corps montré au
 * modèle, alors qu'un message court sans signature extraite laisse le contact
 * à l'état d'adresse. La formule de politesse n'est pas conservée. Null quand
 * il n'y a rien.
 */
export function extraireSignature(texte: string): string | null {
  const sansCitations = retirerCitations(texte);
  let coupe = -1;
  let longueurFormule = 0;
  for (const re of DEBUT_SIGNATURE) {
    const m = re.exec(sansCitations);
    if (
      m &&
      m.index >= sansCitations.length / 3 &&
      (coupe < 0 || m.index < coupe)
    ) {
      coupe = m.index;
      longueurFormule = m[0].length;
    }
  }
  if (coupe < 0) return null;
  const signature = normaliserBlancs(
    sansCitations.slice(coupe + longueurFormule),
  );
  return signature ? signature.slice(0, PLAFOND_SIGNATURE) : null;
}

/** Normalise les blancs : fins de ligne, espaces en fin de ligne, lignes vides en série. */
export function normaliserBlancs(texte: string): string {
  return texte
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Plafonne, en coupant sur une fin de ligne quand c'est possible, avec un marqueur explicite qui nomme ce qui est coupé. */
export function plafonner(
  texte: string,
  plafond = PLAFOND_MESSAGE,
  quoi = "message",
): string {
  if (texte.length <= plafond) return texte;
  const tete = texte.slice(0, plafond);
  const derniereLigne = tete.lastIndexOf("\n");
  const coupe = derniereLigne > plafond * 0.7 ? derniereLigne : plafond;
  return `${texte.slice(0, coupe).trimEnd()}\n[… ${quoi} tronqué${quoi.endsWith("n") ? "e" : ""} à ${plafond} caractères]`;
}

/** Les trois opérations, dans l'ordre. Idempotente. */
export function nettoyerMessage(
  contenu: string,
  plafond = PLAFOND_MESSAGE,
): string {
  return plafonner(
    normaliserBlancs(retirerSignature(retirerCitations(contenu))),
    plafond,
  );
}
