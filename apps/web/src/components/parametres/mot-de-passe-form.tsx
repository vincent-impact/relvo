"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { FormBanner, SubmitButton } from "@/components/auth/form-bits";
import { ECRAN_RETOUR } from "@/components/layout/ecran-transition";
import { Champ } from "@/components/shared/champ";
import { initialFormState } from "@/lib/form";
import { MOT_DE_PASSE_OUBLIE, PROFIL } from "@/lib/parametres";
import { changePasswordAction } from "@/server/actions/profile";

// CHANGER SON MOT DE PASSE (M44.4, planche `E-Changer`) — l'actuel, avec
// « Oublié ? » à sa droite, puis le nouveau et ce qu'il attend. Enregistré, on
// revient au Profil. Un compte entré par Google n'a pas de mot de passe : il
// en définit un, sans champ « actuel » — un champ mort n'est pas une
// information.

export function MotDePasseForm({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter();
  const [state, formAction] = useActionState(
    changePasswordAction,
    initialFormState,
  );

  useEffect(() => {
    if (state.status !== "success") return;
    if (state.message) toast.success(state.message);
    router.push(PROFIL, { transitionTypes: [ECRAN_RETOUR] });
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-col gap-3.5">
      <FormBanner
        status={state.status}
        message={state.status === "error" ? state.message : undefined}
      />
      {hasPassword ? (
        <Champ
          label="Mot de passe actuel"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          erreur={state.fieldErrors?.currentPassword?.[0]}
          required
          lien={
            <Link
              href={MOT_DE_PASSE_OUBLIE}
              className="relative text-[12.5px] font-extrabold text-relvo-texte after:absolute after:-inset-3"
            >
              Oublié ?
            </Link>
          }
        />
      ) : null}
      <Champ
        label="Nouveau mot de passe"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        aide="8 caractères au moins."
        erreur={state.fieldErrors?.newPassword?.[0]}
        required
      />
      <SubmitButton className="w-full">Enregistrer</SubmitButton>
    </form>
  );
}
