import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentAccount } from "@/server/auth-context";

export const metadata: Metadata = { title: "Connexion — Relvo" };

const googleEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
);

export default async function ConnexionPage() {
  // Déjà connecté (compte réel en base, pas seulement un JWT) → pas de page de
  // connexion. On vérifie l'existence du compte pour éviter une boucle de
  // redirection si le JWT pointe vers un compte supprimé.
  if (await getCurrentAccount()) redirect("/");

  return <LoginForm google={googleEnabled} />;
}
