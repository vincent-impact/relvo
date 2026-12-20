// État partagé des Server Actions de formulaire, consommé côté client via
// React 19 `useActionState`.

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  /** Erreurs Zod par champ (issues de error.flatten().fieldErrors). */
  fieldErrors?: Record<string, string[] | undefined>;
  /** Pourquoi c'est refusé, quand l'écran doit le montrer autrement qu'en phrase. */
  code?: string;
  /** Ce que le formulaire garde écrit après un refus — jamais un mot de passe. */
  valeurs?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

/**
 * La clé d'un formulaire d'après ce que le serveur lui rend : elle change quand
 * ces valeurs changent, et le formulaire repart d'elles — un champ ne change
 * pas de valeur de départ en cours de route.
 */
export function cleDesValeurs(valeurs: FormState["valeurs"]): string {
  return valeurs ? JSON.stringify(valeurs) : "";
}
