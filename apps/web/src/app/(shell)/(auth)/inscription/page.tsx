import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { getCurrentAccount } from "@/server/auth-context";

export const metadata: Metadata = { title: "Créer un compte — Relvo" };

const googleEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
);

export default async function InscriptionPage() {
  // Déjà connecté (compte réel en base) → pas de page d'inscription. Évite la
  // boucle de redirection si le JWT pointe vers un compte supprimé.
  if (await getCurrentAccount()) redirect("/");

  return <SignupForm google={googleEnabled} />;
}
