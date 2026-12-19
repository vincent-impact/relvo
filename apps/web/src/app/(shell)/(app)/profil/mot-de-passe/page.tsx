import type { Metadata } from "next";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { MotDePasseForm } from "@/components/parametres/mot-de-passe-form";
import { PROFIL } from "@/lib/parametres";
import { requireAccount } from "@/server/auth-context";

export const metadata: Metadata = { title: "Mot de passe — Relvo" };

// Changer son mot de passe — un écran poussé depuis le Profil (M44.4, planche
// `E-Changer`). Un compte entré par Google en définit un : il n'a pas d'actuel
// à confirmer.

export default async function MotDePassePage() {
  const account = await requireAccount();
  return (
    <Screen>
      <EnteteDEcran retour={PROFIL} titre="Mot de passe" />
      <div className="px-4 pt-4">
        <MotDePasseForm hasPassword={Boolean(account.passwordHash)} />
      </div>
    </Screen>
  );
}
