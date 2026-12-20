"use client";

import { useActionState } from "react";
import {
  EcranDEntree,
  EcranDeNouvelle,
} from "@/components/auth/ecran-d-entree";
import { LienPerime } from "@/components/auth/lien-perime";
import { SubmitButton } from "@/components/auth/form-bits";
import { Champ } from "@/components/shared/champ";
import { CONNEXION, MOTS_D_ENTREE as MOTS, REFUS } from "@/lib/entree";
import { initialFormState } from "@/lib/form";
import { resetPasswordAction } from "@/server/actions/auth";

// NOUVEAU MOT DE PASSE (M48.3, planches `E-Nouveau`, `E-Change`,
// `E-Invalide`) — on arrive par le lien reçu. Enregistré : « C'est changé. »,
// et l'on se connecte. Si le lien a servi ou a expiré entre-temps, l'écran
// devient « Ce lien ne marche plus. »

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(
    resetPasswordAction,
    initialFormState,
  );

  if (state.status === "success") {
    return (
      <EcranDeNouvelle
        icone="bouclier"
        titre={MOTS.change.titre}
        suite={{ mot: MOTS.change.suite, href: CONNEXION }}
      >
        {MOTS.change.texte}
      </EcranDeNouvelle>
    );
  }
  if (state.code === REFUS.perime) return <LienPerime />;

  return (
    <EcranDEntree titre={MOTS.nouveau.titre}>
      <form action={formAction} className="flex flex-col gap-3.5">
        <input type="hidden" name="token" value={token} />
        <Champ
          label={MOTS.champs.nouveau}
          name="password"
          type="password"
          autoComplete="new-password"
          aide={MOTS.champs.aide}
          erreur={state.fieldErrors?.password?.[0]}
          required
        />
        <SubmitButton className="w-full">{MOTS.nouveau.envoyer}</SubmitButton>
      </form>
    </EcranDEntree>
  );
}
