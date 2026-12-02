// LA LIAISON, PREMIER TEMPS (M31.5) — sans modèle : le code propose les sujets
// candidats, avec les indices qui les font monter. Le modèle juge ensuite le
// lien (`./consignes`, question 2) ; un indice n'est jamais une preuve.
//
// Quatre indices : le MÊME CONTACT (quel que soit le canal), la MÊME SOCIÉTÉ
// (le domaine de l'adresse, hors messageries grand public), l'OBJET proche du
// titre du sujet ou de l'objet d'un fil qui y est déjà, et la DATE — plus le
// sujet a bougé récemment, plus il monte. Module PUR.

/** Candidats proposés à une lecture, au plus. */
export const CANDIDATS_MAX = 8;
/** Passé ce délai sans message, un sujet n'est proposé que pour le même contact. */
export const CANDIDAT_JOURS_MAX = 30;

const JOUR_MS = 86_400_000;

/** Ce que la proposition lit d'un sujet ouvert ou validé — jamais d'un sujet fermé. */
export type SujetCandidat = {
  /** Les adresses et numéros des conversations qui portent ce sujet. */
  adresses: ReadonlySet<string>;
  /** Les contacts enregistrés de ces conversations. */
  contacts: ReadonlySet<string>;
  /** Les objets des e-mails que le sujet porte déjà. */
  objets: ReadonlySet<string>;
  titre: string;
  /** Quand il a bougé pour la dernière fois (ms). */
  at: number;
};

export type Candidat<S> = { sujet: S; indices: string[]; poids: number };

/** Messageries grand public : partager leur domaine ne dit rien d'une société. */
const DOMAINES_GENERIQUES = new Set([
  "gmail.com",
  "hotmail.com",
  "hotmail.fr",
  "outlook.com",
  "outlook.fr",
  "yahoo.fr",
  "yahoo.com",
  "orange.fr",
  "wanadoo.fr",
  "free.fr",
  "icloud.com",
  "live.fr",
  "sfr.fr",
  "laposte.net",
  "me.com",
  "msn.com",
]);

/** Le domaine d'une adresse e-mail, ou null pour un numéro. */
export function domaineDe(adresse: string): string | null {
  return adresse.includes("@") ? (adresse.split("@")[1] ?? null) : null;
}

/** Mots trop communs dans un objet pour rapprocher deux échanges. */
const MOTS_VIDES = new Set([
  "pour",
  "avec",
  "dans",
  "votre",
  "notre",
  "vous",
  "nous",
  "cette",
  "sans",
  "suite",
  "demande",
  "bonjour",
  "merci",
  "message",
  "mail",
  "email",
  "info",
  "infos",
  "information",
  "informations",
  "nouveau",
  "nouvelle",
  "concernant",
  "objet",
  "from",
  "your",
  "with",
]);

/** Les mots porteurs d'un objet ou d'un titre : sans accents, sans préfixe de réponse, quatre lettres au moins. */
export function motsPorteurs(texte: string): Set<string> {
  return new Set(
    texte
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/^((re|tr|fwd?|fw)\s*:\s*)+/i, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !MOTS_VIDES.has(w)),
  );
}

/** Deux ensembles de mots sont proches à deux mots communs, ou à un seul quand l'un des deux est très court. */
export function objetsProches(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): boolean {
  if (!a.size || !b.size) return false;
  let communs = 0;
  for (const w of a) if (b.has(w)) communs++;
  const petit = Math.min(a.size, b.size);
  return communs >= 2 || (communs >= 1 && petit <= 2 && communs / petit >= 0.5);
}

/**
 * Les candidats à la liaison, les plus lourds d'abord, `CANDIDATS_MAX` au
 * plus. `sujets` sont ceux du compte, ouverts ou validés. `large` est faux
 * quand la conversation a déjà une actualité : seuls les sujets du même
 * contact sont alors proposés.
 */
export function proposerCandidats<S extends SujetCandidat>(args: {
  /** Les adresses ou le numéro de la conversation lue. */
  adresses: readonly string[];
  contacts: Iterable<string>;
  /** Les objets des nouveaux messages. */
  objets: readonly string[];
  /** La date des nouveaux messages (ms). */
  at: number;
  sujets: Iterable<S>;
  /** Ceux que la continuité montre déjà : l'actualité, les sujets précédents. */
  exclus: ReadonlySet<S>;
  large: boolean;
}): Candidat<S>[] {
  const societes = new Set(
    args.adresses
      .map(domaineDe)
      .filter((d): d is string => !!d && !DOMAINES_GENERIQUES.has(d)),
  );
  const contacts = [...args.contacts];
  const objets = args.objets.map(motsPorteurs);
  const trouves: Candidat<S>[] = [];
  for (const s of args.sujets) {
    if (args.exclus.has(s)) continue;
    const jours = Math.max(0, (args.at - s.at) / JOUR_MS);
    const memeContact =
      args.adresses.some((a) => s.adresses.has(a)) ||
      contacts.some((k) => s.contacts.has(k));
    if (!memeContact && (!args.large || jours > CANDIDAT_JOURS_MAX)) continue;
    const memeSociete =
      !memeContact &&
      [...s.adresses].some((a) => {
        const d = domaineDe(a);
        return !!d && societes.has(d);
      });
    const titre = motsPorteurs(s.titre);
    const objetProche =
      objets.length > 0 &&
      (objets.some((o) => objetsProches(o, titre)) ||
        [...s.objets].some((x) => {
          const mx = motsPorteurs(x);
          return objets.some((o) => objetsProches(o, mx));
        }));
    if (!memeContact && !memeSociete && !objetProche) continue;
    const activite =
      jours < 1
        ? "actif aujourd'hui"
        : jours < 2
          ? "actif hier"
          : `actif il y a ${Math.round(jours)} jours`;
    trouves.push({
      sujet: s,
      indices: [
        memeContact ? "même contact" : null,
        memeSociete ? "même société" : null,
        objetProche ? "objet proche" : null,
        activite,
      ].filter((x): x is string => !!x),
      poids:
        (memeContact ? 3 : 0) +
        (memeSociete ? 2 : 0) +
        (objetProche ? 2 : 0) +
        (jours <= 7 ? 2 : jours <= CANDIDAT_JOURS_MAX ? 1 : 0),
    });
  }
  return trouves
    .sort((a, b) => b.poids - a.poids || b.sujet.at - a.sujet.at)
    .slice(0, CANDIDATS_MAX);
}
