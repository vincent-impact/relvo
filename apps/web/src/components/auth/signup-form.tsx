"use client";

import { useActionState } from "react";
import { EcranDEntree, Ou } from "@/components/auth/ecran-d-entree";
import { FormBanner, SubmitButton } from "@/components/auth/form-bits";
import { GoogleButton } from "@/components/auth/google-button";
import { Champ } from "@/components/shared/champ";
import { CONNEXION, MOTS_D_ENTREE as MOTS, REFUS } from "@/lib/entree";
import { cleDesValeurs, initialFormState } from "@/lib/form";
import { signupAction } from "@/server/actions/auth";

// CRÉER UN COMPTE (M48.2, planches `E-Inscription`, `E-Inscription-Existe`) —
// Google d'abord, puis le prénom, le nom, l'e-mail et un mot de passe. Refusé,
// l'écran garde ce qui était écrit, sauf le mot de passe, qui ne revient jamais
// du serveur ; une adresse déjà prise se dit en tête et cerne son champ.
// Accepté, la demande est notée : l'accès s'ouvre quand un administrateur la
// valide (M21.6).

export function SignupForm({ google }: { google: boolean }) {
  const [state, formAction] = useActionState(signupAction, initialFormState);
  const v = state.valeurs;
  return (
    <EcranDEntree
      titre={MOTS.inscription.titre}
      sous={MOTS.inscription.sous}
      pied={{ ...MOTS.inscription.pied, href: CONNEXION }}
    >
      <div className="flex flex-col gap-3.5">
        {google && state.status !== "error" ? (
          <>
            <GoogleButton label={MOTS.google.inscription} />
            <Ou />
          </>
        ) : null}
        <form
          // Ce que le serveur rend au formulaire refusé y revient par un
          // formulaire neuf : la valeur de départ d'un champ ne se change pas.
          key={cleDesValeurs(state.valeurs)}
          action={formAction}
          className="flex flex-col gap-3.5"
        >
          <FormBanner status={state.status} message={state.message} />
          <div className="flex gap-3">
            <Champ
              label={MOTS.champs.prenom}
              name="firstName"
              autoComplete="given-name"
              defaultValue={v?.firstName}
              erreur={state.fieldErrors?.firstName?.[0]}
              required
            />
            <Champ
              label={MOTS.champs.nom}
              name="lastName"
              autoComplete="family-name"
              defaultValue={v?.lastName}
              erreur={state.fieldErrors?.lastName?.[0]}
              required
            />
          </div>
          <Champ
            label={MOTS.champs.email}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            defaultValue={v?.email}
            erreur={state.fieldErrors?.email?.[0]}
            refuse={state.code === REFUS.existe}
            required
          />
          <Champ
            label={MOTS.champs.motDePasse}
            name="password"
            type="password"
            autoComplete="new-password"
            aide={MOTS.champs.aide}
            erreur={state.fieldErrors?.password?.[0]}
            required
          />
          <SubmitButton className="w-full">
            {MOTS.inscription.envoyer}
          </SubmitButton>
        </form>
      </div>
    </EcranDEntree>
  );
}
