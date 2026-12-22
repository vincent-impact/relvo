// OÙ ARRIVE LE COURRIER D'UNE ADRESSE — pur, tenu par `test/hebergeur.test.ts`.
// Le relais ne lit que ce que Google héberge : une adresse Gmail, ou une
// adresse professionnelle dont le domaine remet son courrier à Google. Une
// boîte hébergée ailleurs ne peut pas y passer, quoi qu'on lui propose — et
// la question qui le lui proposerait ne se fermerait jamais.
//
// Ce que le domaine déclare se lit dans ses enregistrements MX : c'est
// l'appelant qui les demande (un script — rien ne le fait à l'écran).

const DOMAINES_DE_GOOGLE = ["gmail.com", "googlemail.com"];
const SERVEURS_DE_GOOGLE = [".google.com", ".googlemail.com"];

/** Le domaine d'une adresse, en minuscules ; null quand ce n'en est pas une. */
export function domaineDe(adresse: string): string | null {
  const a = adresse.trim().toLowerCase();
  const i = a.lastIndexOf("@");
  const domaine = i > 0 ? a.slice(i + 1) : "";
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domaine) ? domaine : null;
}

/** Une adresse Gmail : rien à demander au domaine, c'est Google. */
export function estUneAdresseGmail(adresse: string): boolean {
  const domaine = domaineDe(adresse);
  return domaine != null && DOMAINES_DE_GOOGLE.includes(domaine);
}

/**
 * Le courrier de cette adresse arrive chez Google : une adresse Gmail, ou un
 * domaine dont AU MOINS UN serveur de courrier est à Google. `serveurs` : ce
 * que ses enregistrements MX nomment.
 */
export function estChezGoogle(
  adresse: string,
  serveurs: readonly string[],
): boolean {
  if (estUneAdresseGmail(adresse)) return true;
  return serveurs.some((s) => {
    const hote = `.${s.trim().toLowerCase().replace(/\.$/, "")}`;
    return SERVEURS_DE_GOOGLE.some((g) => hote.endsWith(g));
  });
}
