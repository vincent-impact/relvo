"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { EcranDEntree, Ou } from "@/components/auth/ecran-d-entree";
import { FormBanner, SubmitButton } from "@/components/auth/form-bits";
import { GoogleButton } from "@/components/auth/google-button";
import { Champ } from "@/components/shared/champ";
import {
  INSCRIPTION,
  MOTS_D_ENTREE as MOTS,
  placeDeGoogle,
  REFUS,
} from "@/lib/entree";
import { cleDesValeurs, initialFormState } from "@/lib/form";
import { MOT_DE_PASSE_OUBLIE } from "@/lib/parametres";
import { loginAction } from "@/server/actions/auth";

// CONNEXION (M48.1, planches `E-Connexion`, `E-Connexion-Erreur`,
// `E-Connexion-Attente`) — Google d'abord, puis l'e-mail et le mot de passe.
// Refusé, l'écran le dit en tête et garde l'adresse écrite ; le mot de passe
// se retape, Google passe dessous. Quand l'accès n'est pas encore ouvert, ce
// n'est pas une faute : le bandeau est ambre, et Google n'y changerait rien.

export function LoginForm({ google }: { google: boolean }) {
  const [state, formAction] = useActionState(loginAction, initialFormState);
  const place = google ? placeDeGoogle(state.code) : "absent";
  const refuse = state.code === REFUS.identifiants;

  const motDePasse = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (refuse) motDePasse.current?.focus();
  }, [refuse, state]);

  const boutonGoogle = <GoogleButton label={MOTS.google.connexion} />;
  return (
    <EcranDEntree
      titre={MOTS.connexion.titre}
      pied={{ ...MOTS.connexion.pied, href: INSCRIPTION }}
    >
      <div className="flex flex-col gap-3.5">
        {place === "devant" ? (
          <>
            {boutonGoogle}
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
          <FormBanner
            status={state.status}
            message={state.message}
            attente={state.code === REFUS.attente}
          />
          <Champ
            label={MOTS.champs.email}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={MOTS.champs.exemple}
            defaultValue={state.valeurs?.email}
            erreur={state.fieldErrors?.email?.[0]}
            required
          />
          <Champ
            ref={motDePasse}
            label={MOTS.champs.motDePasse}
            name="password"
            type="password"
            autoComplete="current-password"
            erreur={state.fieldErrors?.password?.[0]}
            refuse={refuse}
            required
            lien={
              <Link
                href={MOT_DE_PASSE_OUBLIE}
                className="relative text-[12.5px] font-extrabold text-relvo-texte after:absolute after:-inset-3"
              >
                {MOTS.champs.oublie}
              </Link>
            }
          />
          <SubmitButton className="w-full">
            {MOTS.connexion.envoyer}
          </SubmitButton>
        </form>
        {place === "derriere" ? (
          <>
            <Ou />
            {boutonGoogle}
          </>
        ) : null}
      </div>
    </EcranDEntree>
  );
}
