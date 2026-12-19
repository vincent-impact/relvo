"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { FormBanner, SubmitButton } from "@/components/auth/form-bits";
import { Champ } from "@/components/shared/champ";
import { initialFormState } from "@/lib/form";
import { updateProfileAction } from "@/server/actions/profile";

// LE PROFIL (M44.4, planche `M-Profil`) — prénom et nom côte à côte, l'e-mail,
// « Enregistrer ». Changer d'adresse demande de la vérifier : le bandeau le
// dit. Un refus se lit sous son champ.

export function ProfilForm({
  defaultValues,
}: {
  defaultValues: { firstName: string; lastName: string; email: string };
}) {
  const [state, formAction] = useActionState(
    updateProfileAction,
    initialFormState,
  );

  useEffect(() => {
    if (state.status === "success" && state.message)
      toast.success(state.message);
  }, [state]);

  return (
    <form action={formAction} className="flex flex-col gap-2.5">
      <FormBanner
        status={state.status}
        message={state.status === "error" ? state.message : undefined}
      />
      <div className="flex gap-2.5">
        <Champ
          label="Prénom"
          name="firstName"
          autoComplete="given-name"
          defaultValue={defaultValues.firstName}
          erreur={state.fieldErrors?.firstName?.[0]}
          required
        />
        <Champ
          label="Nom"
          name="lastName"
          autoComplete="family-name"
          defaultValue={defaultValues.lastName}
          erreur={state.fieldErrors?.lastName?.[0]}
          required
        />
      </div>
      <Champ
        label="E-mail"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        defaultValue={defaultValues.email}
        erreur={state.fieldErrors?.email?.[0]}
        required
      />
      <SubmitButton className="mt-0.5 w-full">Enregistrer</SubmitButton>
    </form>
  );
}
