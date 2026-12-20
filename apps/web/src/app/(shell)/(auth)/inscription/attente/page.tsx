import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Adresse, EcranDeNouvelle } from "@/components/auth/ecran-d-entree";
import {
  CONNEXION,
  direDeLAttente,
  MOTS_D_ENTREE as MOTS,
  TEMOIN_DE_DEMANDE,
} from "@/lib/entree";
import { emailSchema } from "@/lib/validations";

export const metadata: Metadata = { title: "Demande notée — Relvo" };

// LA DEMANDE EST NOTÉE (M21.6, M48.2, planche `E-Attente`) : l'inscription est
// libre, l'accès s'ouvre quand un administrateur valide la demande. Une page,
// pas une erreur — la personne a fait ce qu'il fallait, c'est à Relvo de
// revenir vers elle. L'adresse où l'e-mail arrivera vient du témoin posé à
// l'inscription ; sans lui (une demande venue par Google, une page rouverte
// plus tard), la phrase tient sans elle.

export default async function AttentePage() {
  const temoin = (await cookies()).get(TEMOIN_DE_DEMANDE)?.value;
  const adresse = emailSchema.safeParse(temoin);
  const dire = direDeLAttente(adresse.success ? adresse.data : null);
  return (
    <EcranDeNouvelle
      icone="sablier"
      titre={MOTS.attente.titre}
      lien={{ mot: MOTS.retour, href: CONNEXION }}
    >
      {dire.avant}
      {dire.adresse ? <Adresse>{dire.adresse}</Adresse> : null}
      {dire.apres}
    </EcranDeNouvelle>
  );
}
