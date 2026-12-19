import type { Metadata } from "next";
import Link from "next/link";
import { chiffresDeParametres, efficaciteDeLaSemaine } from "@relvo/db";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { Screen } from "@/components/layout/screen";
import {
  Chevron,
  IconeDeconnexion,
  IconeDeParametres,
} from "@/components/parametres/icones";
import {
  LIGNE_DE_REGLAGES,
  LigneDeReglages,
} from "@/components/parametres/ligne";
import { direDeLaSemaine } from "@/lib/bilan";
import { initiales, lignesDeParametres, PROFIL } from "@/lib/parametres";
import { bilanDesParcours } from "@/lib/parcours-liste";
import { logoutAction } from "@/server/actions/auth";
import { getSession, getTenantDb, requireAccount } from "@/server/auth-context";
import { parcoursDuCompte } from "@/server/parcours";

export const metadata: Metadata = { title: "Paramètres" };

// Paramètres — une page du dock (01 §11, invariant n° 40 ; planche `M-Menu`) :
// le compte en tête, qui ouvre le Profil ; ce qu'on règle moins d'une fois par
// jour, une ligne par page ; « Se déconnecter » en pied. Elle remplace le menu
// latéral : chaque page qu'elle ouvre est un écran poussé, sa flèche y ramène.
// Sous le nom d'une page, ce qu'elle COMPTE (M44.1) — les boîtes reliées,
// l'annuaire — et, d'abord, ce qui demande l'attention : une boîte à
// reconnecter (`M-Menu-Alerte`). Les chiffres sortent d'une lecture du domaine
// (`chiffresDeParametres`), les phrases de `lib/parametres.ts` ; sous Bilan,
// la semaine en cours — le chiffre du Bilan lui-même (`efficaciteDeLaSemaine`).

export default async function ParametresPage() {
  const [account, db] = await Promise.all([requireAccount(), getTenantDb()]);
  const [chiffres, parcours, semaine] = await Promise.all([
    chiffresDeParametres(db),
    parcoursDuCompte(db, account),
    efficaciteDeLaSemaine(db),
  ]);

  // « Backoffice » ne se montre que si le toucher marchera : le proxy lit le
  // rôle dans le JETON, qui ne le reçoit qu'à la connexion suivant la
  // promotion. Rôle en base ET dans le jeton, sinon rien — une entrée qui
  // renvoie à l'accueil est pire qu'une entrée absente.
  const session = await getSession();
  const admin = account.role === "admin" && session?.user?.role === "admin";

  const nom = `${account.firstName} ${account.lastName}`.trim();

  return (
    <Screen>
      <header
        className="px-5"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 22px)" }}
      >
        <h1 className="font-heading text-[28px] leading-[34px] font-extrabold tracking-[-0.02em] text-encre">
          Paramètres
        </h1>
      </header>

      <div className="flex flex-col gap-1.5 px-4 pt-3.5">
        <Link
          href={PROFIL}
          aria-label={`Votre profil : ${nom}`}
          transitionTypes={[ECRAN_POUSSE]}
          className={`${LIGNE_DE_REGLAGES} mb-1.5 min-h-[76px] p-3`}
        >
          <span
            aria-hidden="true"
            className="grid size-[52px] flex-none place-items-center rounded-full bg-relvo text-[18px] font-extrabold text-white"
          >
            {initiales(account.firstName, account.lastName)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[18px] leading-6 font-extrabold text-encre">
              {nom}
            </span>
            <span className="block truncate text-[13px] leading-[18px] text-secondaire">
              {account.email}
            </span>
          </span>
          <Chevron />
        </Link>

        <nav aria-label="Paramètres" className="flex flex-col gap-1.5">
          {lignesDeParametres(
            admin,
            chiffres,
            bilanDesParcours(parcours),
            direDeLaSemaine(semaine),
          ).map((ligne) => (
            <LigneDeReglages
              key={ligne.href}
              href={ligne.href}
              icone={<IconeDeParametres icone={ligne.icone} />}
              label={ligne.label}
              dire={ligne.dire}
              alerte={ligne.alerte}
              fin={
                ligne.reste != null ? (
                  <span
                    aria-hidden
                    className="chiffre grid h-6 min-w-6 flex-none place-items-center rounded-full bg-relvo px-[7px] text-[12.5px] leading-none font-extrabold text-white tabular-nums"
                  >
                    {ligne.reste}
                  </span>
                ) : null
              }
            />
          ))}
        </nav>

        <form action={logoutAction} className="mt-0.5 self-center">
          <button
            type="submit"
            className="pressable flex h-11 items-center gap-2 px-4 text-[14px] font-bold text-secondaire"
          >
            <IconeDeconnexion />
            Se déconnecter
          </button>
        </form>
      </div>
    </Screen>
  );
}
