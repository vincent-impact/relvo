"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError, CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";
import {
  CODE_ACCES_EN_ATTENTE,
  MESSAGE_ACCES_EN_ATTENTE,
} from "@/lib/auth-errors";
import { prisma } from "@/lib/db";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/email";
import {
  DEMANDE_NOTEE,
  MOTS_D_ENTREE,
  REFUS,
  TEMOIN_DE_DEMANDE,
} from "@/lib/entree";
import { type FormState } from "@/lib/form";
import { hashPassword } from "@/lib/password";
import {
  consumeVerificationToken,
  createVerificationToken,
} from "@/lib/tokens";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validations";
import { createAccount } from "@/server/account";
import { VerificationTokenType } from "@relvo/db";

/** Ce qui a été écrit dans un champ, pour le rendre au formulaire refusé. */
const ecrit = (formData: FormData, champ: string): string => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" ? valeur.slice(0, 254) : "";
};

// ── Connexion (Credentials) ──────────────────────────────────────────────────
export async function loginAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: parsed.error.flatten().fieldErrors,
      valeurs: { email: ecrit(formData, "email") },
    };
  }

  try {
    // redirectTo déclenche une redirection (NEXT_REDIRECT) en cas de succès.
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/",
    });
  } catch (error) {
    // Identifiants justes, accès pas encore ouvert (M21.6) : la phrase juste.
    if (
      error instanceof CredentialsSignin &&
      error.code === CODE_ACCES_EN_ATTENTE
    ) {
      return {
        status: "error",
        message: MESSAGE_ACCES_EN_ATTENTE,
        code: REFUS.attente,
        valeurs: { email: parsed.data.email },
      };
    }
    if (error instanceof AuthError) {
      return {
        status: "error",
        message: MOTS_D_ENTREE.connexion.refus,
        code: REFUS.identifiants,
        valeurs: { email: parsed.data.email },
      };
    }
    throw error; // laisse passer NEXT_REDIRECT et autres
  }

  return { status: "idle" };
}

// ── Connexion Google ─────────────────────────────────────────────────────────
export async function googleLoginAction() {
  await signIn("google", { redirectTo: "/" });
}

// ── Déconnexion ──────────────────────────────────────────────────────────────
export async function logoutAction() {
  await signOut({ redirectTo: "/connexion" });
}

// ── Inscription — libre, l'accès s'ouvre sur validation (M21.6) ──────────────
export async function signupAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = signupSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  // Ce que le formulaire garde écrit après un refus : tout, sauf le mot de passe.
  const valeurs = {
    firstName: ecrit(formData, "firstName"),
    lastName: ecrit(formData, "lastName"),
    email: ecrit(formData, "email"),
  };
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: parsed.error.flatten().fieldErrors,
      valeurs,
    };
  }

  const { firstName, lastName, email, password } = parsed.data;

  const existing = await prisma.account.findUnique({ where: { email } });
  if (existing) {
    return {
      status: "error",
      message: MOTS_D_ENTREE.inscription.existe,
      code: REFUS.existe,
      valeurs,
    };
  }

  const passwordHash = await hashPassword(password);
  // Le compte existe dès maintenant, l'accès attend un administrateur : c'est
  // la demande, visible dans le backoffice. Pas de connexion immédiate.
  await createAccount({
    email,
    firstName,
    lastName,
    passwordHash,
    activated: false,
  });

  // Email de vérification (non bloquant pour la connexion en bêta).
  const token = await createVerificationToken(
    email,
    VerificationTokenType.email_verification,
  );
  await sendVerificationEmail(email, token);

  // L'écran « Votre demande est notée. » dit à quelle adresse l'e-mail
  // arrivera : elle l'y suit dans un témoin court, jamais dans l'adresse de la
  // page.
  (await cookies()).set(TEMOIN_DE_DEMANDE, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: DEMANDE_NOTEE,
    maxAge: 15 * 60,
  });
  redirect(DEMANDE_NOTEE);
}

// ── Mot de passe oublié ──────────────────────────────────────────────────────
export async function requestPasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: parsed.error.flatten().fieldErrors,
      valeurs: { email: ecrit(formData, "email") },
    };
  }

  const { email } = parsed.data;
  const account = await prisma.account.findUnique({ where: { email } });

  // On envoie le lien uniquement si un compte avec mot de passe existe, mais la
  // réponse reste identique dans tous les cas (pas de fuite d'existence).
  if (account?.passwordHash) {
    const token = await createVerificationToken(
      email,
      VerificationTokenType.password_reset,
    );
    await sendPasswordResetEmail(email, token);
  }

  // L'écran dit « Si un compte existe pour <adresse>… » : la même réponse,
  // que le compte existe ou non.
  return { status: "success", valeurs: { email } };
}

// ── Réinitialisation du mot de passe ─────────────────────────────────────────
export async function resetPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const email = await consumeVerificationToken(
    parsed.data.token,
    VerificationTokenType.password_reset,
  );
  if (!email) {
    // Le lien a servi ou a expiré : l'écran devient « Ce lien ne marche plus. »
    return {
      status: "error",
      message: MOTS_D_ENTREE.invalide.titre,
      code: REFUS.perime,
    };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.account.update({
    where: { email },
    // Accéder au lien prouve la possession de l'email → on le marque vérifié.
    data: { passwordHash, emailVerified: new Date() },
  });

  return { status: "success", message: MOTS_D_ENTREE.change.titre };
}
