// Les RÈGLES de l'échange avec Relvo qui se tiennent sans la base ni le
// navigateur (05 §11.2 à §11.4), pures, tenues par un test : la reprise d'un
// échange en deçà d'un court délai, son intitulé, les adresses qui y mènent.
// L'historique lui-même est tenu côté serveur (`domain/echanges.ts`).

/** En deçà de ce délai depuis le dernier tour, l'échange en cours se rouvre. */
export const SESSION_REPRISE_MS = 5 * 60 * 1000;
/** Longueur de l'intitulé d'un échange. */
export const TITRE_MAX = 60;

/** La règle des cinq minutes (05 §11.2). */
export function doitReprendre(
  dernierTourLe: string,
  now: number = Date.now(),
): boolean {
  const t = Date.parse(dernierTourLe);
  return Number.isFinite(t) && now - t >= 0 && now - t < SESSION_REPRISE_MS;
}

/** L'intitulé d'un échange : les premiers mots du premier tour, bornés. */
export function premiersMots(premierTexte: string): string {
  const texte = premierTexte.replace(/\s+/g, " ").trim();
  if (!texte) return "Échange";
  if (texte.length <= TITRE_MAX) return texte;
  const coupe = texte.slice(0, TITRE_MAX);
  const espace = coupe.lastIndexOf(" ");
  return `${(espace > TITRE_MAX / 2 ? coupe.slice(0, espace) : coupe).replace(/[\s,;:.!?]+$/, "")}…`;
}

/**
 * Le disque du dock se MAINTIENT pour parler (M22.8) : en dessous de ce délai,
 * c'est un tap — l'échange s'ouvre comme d'habitude — ; au-delà, le micro
 * s'ouvre et relâcher envoie.
 */
export const SEUIL_MAINTIEN_MS = 220;

/**
 * L'échange ouvert sur un NOUVEL échange, la dictée déjà envoyée comme premier
 * tour, la page d'origine gardée pour le retour et le contexte. Une dictée
 * vide ne mène nulle part : null.
 */
export function urlEchangeDicte(
  texte: string,
  from: string | null,
): string | null {
  const t = texte.trim();
  if (!t) return null;
  const params = new URLSearchParams({ nouveau: "1", dicte: t });
  if (from) params.set("from", from);
  return `/relvo?${params.toString()}`;
}

/**
 * L'adresse d'un ÉCHANGE DE RELVO (05 §11.12) — ce que Relvo a à dire, un
 * échange à part, nommé par sa clé —, la page d'origine gardée pour le retour.
 */
export function urlEchangeRelvo(cle: string, from?: string | null): string {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  const q = params.toString();
  return `/relvo/echanges/${encodeURIComponent(cle)}${q ? `?${q}` : ""}`;
}
