// Helpers d'affichage (locale FR) — formatage des dates relatives et code
// couleur par Dossier. Concerns UI : restent côté web, hors couche domaine.

type NamedContact = { firstName?: string | null; lastName: string };

/** Nom d'affichage d'un contact : « Prénom Nom », ou le seul nom de famille. */
export function contactFullName(c: NamedContact): string {
  return c.firstName ? `${c.firstName} ${c.lastName}` : c.lastName;
}

/**
 * Initiales d'un nom pour un avatar (« Leroy Frederique » → « LF »). Renvoie
 * `null` si la chaîne n'est PAS un vrai nom humain — identifiant brut (email,
 * numéro de téléphone, LID WhatsApp `…@lid`) — pour laisser l'appelant retomber
 * sur un badge générique plutôt que d'afficher une initiale absurde (« 1… »).
 */
export function initialsFor(name: string | null | undefined): string | null {
  const clean = name?.trim();
  if (!clean) return null;
  // Email, téléphone, ou identifiant technique → pas d'initiales lisibles.
  if (clean.includes("@") || /^\+?[\d\s().-]+$/.test(clean)) return null;
  const letters = clean
    .split(/\s+/)
    .map((w) => w[0])
    .filter((c) => /\p{L}/u.test(c ?? ""))
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return letters || null;
}

/** « à l'instant », « 35 min », « 2 h », « hier », « il y a 3 j », sinon date. */
export function formatRelative(date: Date | null | undefined): string | null {
  if (!date) return null;
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** Heure courte « 11:00 », ou null si pas d'heure. */
export function formatTime(time: Date | null | undefined): string | null {
  if (!time) return null;
  return time.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
