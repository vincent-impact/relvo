import type { Metadata } from "next";
import { fontClassNamesSite } from "../fonts";
import "../globals.css";

// Layout RACINE des pages PUBLIQUES — le groupe `(public)`.
//
// Ces pages sont vues HORS de l'application, sans session : le SITE (M24.10)
// — la présentation sur `relvo.net` et les pages légales, que Google lit pour
// vérifier l'application. Elles n'héritent volontairement de RIEN de la coquille de
// `(shell)` — ni métadonnées PWA, ni blocage du zoom, ni verrou portrait, ni
// hauteur de cadre, ni garde anti-rebond, ni fournisseur de session. Le
// document défile normalement, le lecteur zoome et tourne son téléphone.
//
// ⚠️ Ne pas y ajouter un garde « parce que l'application l'a » : c'est
// précisément ce qui rend une page publique indéfilable sur mobile (PITFALLS #48).
// Seules les polices et la feuille globale sont partagées (`../fonts`).

// Pas de `robots` ici : le site se laisse lire et indexer.
export const metadata: Metadata = {
  title: "Relvo",
};

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${fontClassNamesSite} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
