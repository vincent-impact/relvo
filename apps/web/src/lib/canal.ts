// Le canal d'une conversation, en un mot. Module sans dépendance : il se lit
// d'un composant client comme du serveur (jamais une VALEUR de `@relvo/db`
// dans un composant client — elle y tirerait le client de base).

export type Canal = "email" | "whatsapp";

/** « E-mail » ou « WhatsApp ». */
export function libelleDuCanal(canal: Canal | null | undefined): string | null {
  return canal === "email"
    ? "E-mail"
    : canal === "whatsapp"
      ? "WhatsApp"
      : null;
}
