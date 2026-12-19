import type { Metadata } from "next";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { IconeCle } from "@/components/parametres/icones";
import { LigneDeReglages } from "@/components/parametres/ligne";
import { ProfilForm } from "@/components/parametres/profil-form";
import { ligneDuMotDePasse, MOT_DE_PASSE, PARAMETRES } from "@/lib/parametres";
import { requireAccount } from "@/server/auth-context";

export const metadata: Metadata = { title: "Profil — Relvo" };

// Profil — un écran poussé depuis le compte, en tête de Paramètres (M44.4,
// planche `M-Profil`) : prénom, nom, e-mail, « Enregistrer » ; puis une ligne,
// « Mot de passe », qui pousse l'écran où on le change. « Se déconnecter » vit
// au pied de Paramètres, son seul exemplaire.

export default async function ProfilPage() {
  const account = await requireAccount();

  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Profil" />
      <div className="flex flex-col gap-[18px] px-4 pt-4">
        <ProfilForm
          defaultValues={{
            firstName: account.firstName,
            lastName: account.lastName,
            email: account.email,
          }}
        />
        <LigneDeReglages
          href={MOT_DE_PASSE}
          icone={<IconeCle />}
          label="Mot de passe"
          dire={ligneDuMotDePasse(Boolean(account.passwordHash))}
        />
      </div>
    </Screen>
  );
}
