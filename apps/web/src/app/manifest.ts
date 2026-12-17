import type { MetadataRoute } from "next";

// Manifest PWA (servi sur /manifest.webmanifest). `display: standalone` =
// app plein écran sans chrome navigateur une fois installée. ⚠️ iOS n'accorde le
// standalone qu'au « Sur l'écran d'accueil » de **Safari** (pas Chrome/Firefox iOS,
// tous WebKit mais bridés). Icônes 192/512 = exigence d'installabilité Chrome ;
// chacune en deux formes : la tuile aux coins arrondis, et la même à fond perdu
// (`maskable`), qu'Android découpe à la forme de ses icônes. Toutes se génèrent
// depuis le logo (`pnpm icons`).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Relvo",
    short_name: "Relvo",
    description:
      "Assistant IA de pilotage des sollicitations professionnelles.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f2fa",
    theme_color: "#231b63",
    lang: "fr",
    icons: [
      { src: "/relvo-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/relvo-icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/relvo-icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/relvo-icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
