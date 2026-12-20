import type { Metadata } from "next";
import { LienPerime } from "@/components/auth/lien-perime";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Nouveau mot de passe — Relvo",
};

// Le lien reçu par e-mail (M48.3). Sans jeton, il est incomplet : « Ce lien ne
// marche plus. » ; un jeton expiré ou déjà utilisé se découvre à
// l'enregistrement, et mène au même écran.

export default async function ReinitialiserMotDePassePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return token ? <ResetPasswordForm token={token} /> : <LienPerime />;
}
