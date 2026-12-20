import type { Metadata } from "next";
import { VerificationTokenType } from "@relvo/db";
import { EcranDeNouvelle } from "@/components/auth/ecran-d-entree";
import { LienPerime } from "@/components/auth/lien-perime";
import { prisma } from "@/lib/db";
import { MOTS_D_ENTREE as MOTS } from "@/lib/entree";
import { consumeVerificationToken } from "@/lib/tokens";

export const metadata: Metadata = { title: "E-mail vérifié — Relvo" };

// « VOTRE E-MAIL EST VÉRIFIÉ. » (M48.5) — le lien reçu à l'inscription, ou
// après un changement d'adresse. L'écran est celui de « C'est changé. »
// (`E-Change`) ; un lien incomplet, déjà utilisé ou expiré mène à « Ce lien ne
// marche plus. » (`E-Invalide`), sans rien à redemander ici. « Continuer »
// ouvre Relvo — ou la connexion, tant qu'on n'y est pas.

export default async function VerifierEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  let verified = false;
  if (token) {
    const email = await consumeVerificationToken(
      token,
      VerificationTokenType.email_verification,
    );
    if (email) {
      // updateMany : ne lève pas si le compte n'existe pas/plus.
      await prisma.account.updateMany({
        where: { email },
        data: { emailVerified: new Date() },
      });
      verified = true;
    }
  }

  if (!verified) return <LienPerime refaire={false} />;
  return (
    <EcranDeNouvelle
      icone="coche"
      titre={MOTS.verifie.titre}
      suite={{ mot: MOTS.verifie.suite, href: "/" }}
    >
      {MOTS.verifie.texte}
    </EcranDeNouvelle>
  );
}
