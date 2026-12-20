"use client";

import { useActionState } from "react";
import {
  Adresse,
  EcranDEntree,
  EcranDeNouvelle,
} from "@/components/auth/ecran-d-entree";
import { SubmitButton } from "@/components/auth/form-bits";
import { Champ } from "@/components/shared/champ";
import { CONNEXION, direDeLEnvoi, MOTS_D_ENTREE as MOTS } from "@/lib/entree";
import { cleDesValeurs, initialFormState } from "@/lib/form";
import { requestPasswordResetAction } from "@/server/actions/auth";

// MOT DE PASSE OUBLIÉ (M48.3, planches `E-Oublie`, `E-Envoye`) — son e-mail,
// et Relvo envoie un lien. L'écran qui suit ne dit JAMAIS si l'adresse a un
// compte : « Si un compte existe pour …, un lien vient de partir. »

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(
    requestPasswordResetAction,
    initialFormState,
  );

  if (state.status === "success") {
    const dire = direDeLEnvoi(state.valeurs?.email ?? "");
    return (
      <EcranDeNouvelle
        icone="enveloppe"
        titre={MOTS.envoye.titre}
        lien={{ mot: MOTS.retour, href: CONNEXION }}
      >
        {dire.avant}
        <Adresse>{dire.adresse}</Adresse>
        {dire.apres}
      </EcranDeNouvelle>
    );
  }

  return (
    <EcranDEntree
      titre={MOTS.oublie.titre}
      sous={MOTS.oublie.sous}
      retour={CONNEXION}
    >
      <form
        // Ce que le serveur rend au formulaire refusé y revient par un
        // formulaire neuf : la valeur de départ d'un champ ne se change pas.
        key={cleDesValeurs(state.valeurs)}
        action={formAction}
        className="flex flex-col gap-3.5"
      >
        <Champ
          label={MOTS.champs.email}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state.valeurs?.email}
          erreur={state.fieldErrors?.email?.[0]}
          required
        />
        <SubmitButton className="w-full">{MOTS.oublie.envoyer}</SubmitButton>
      </form>
    </EcranDEntree>
  );
}
