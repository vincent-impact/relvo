import { EcranDeNouvelle } from "@/components/auth/ecran-d-entree";
import { CONNEXION, MOTS_D_ENTREE as MOTS } from "@/lib/entree";
import { MOT_DE_PASSE_OUBLIE } from "@/lib/parametres";

// « CE LIEN NE MARCHE PLUS. » (M48.3, planche `E-Invalide`) — un lien
// incomplet, déjà utilisé ou expiré. Pour un mot de passe, on en redemande un ;
// pour une adresse à vérifier (M48.5), il n'y a rien à refaire ici : on
// retourne à la connexion.

export function LienPerime({ refaire = true }: { refaire?: boolean }) {
  return (
    <EcranDeNouvelle
      icone="alerte"
      titre={MOTS.invalide.titre}
      suite={
        refaire
          ? { mot: MOTS.invalide.refaire, href: MOT_DE_PASSE_OUBLIE }
          : undefined
      }
      lien={{ mot: MOTS.retour, href: CONNEXION }}
    >
      {MOTS.invalide.pourquoi}
      {refaire ? ` ${MOTS.invalide.redemander}` : null}
    </EcranDeNouvelle>
  );
}
