import path from "node:path";
import type { NextConfig } from "next";
import {
  ANCIEN_HOST,
  APP_HOST,
  APP_URL,
  SITE_ACCUEIL,
  SITE_HOST,
  SITE_URL,
} from "./src/lib/hotes";

const nextConfig: NextConfig = {
  // Le traçage part de la racine du monorepo : les paquets `@relvo/db` et
  // `@relvo/storage` vivent hors du dossier du projet Next (`apps/web`).
  outputFileTracingRoot: path.join(import.meta.dirname, "../../"),
  // @relvo/db et @relvo/storage exposent du TypeScript brut : Next doit les
  // transpiler comme du code applicatif.
  transpilePackages: ["@relvo/db", "@relvo/storage"],

  images: {
    // Nos fichiers privés sont servis par /api/{documents,attachments}/[id]/
    // download, qui REDIRIGE (307) vers une URL R2 signée. L'optimiseur d'images
    // suit les redirections « without validating remotePatterns again on the
    // redirect location » (doc next/image) — autrement dit, une origine
    // autorisée qui redirige fait sauter la frontière de sécurité.
    //
    // 1 suffit à notre chaîne (route → R2). Le défaut est 3, ce qui laisserait
    // une marge inutile si une cible était un jour dérivée d'un input client.
    // Chez nous elle ne l'est jamais : la clé vient de la base scopée tenant.
    maximumRedirects: 1,

    // Pas de `remotePatterns` : aucune image distante n'est référencée
    // directement. ⚠️ Si on en ajoute un jour, ne JAMAIS omettre `search` — la
    // doc avertit que ça « could allow malicious actors to optimize URLs you did
    // not intend » (proxy d'optimisation ouvert). Et ne jamais y mettre une URL
    // pré-signée : la clé de cache Vercel inclut la query string, donc une
    // signature qui tourne = un MISS et une transformation FACTURÉE à chaque
    // rendu. C'est précisément pour ça qu'on passe par une URL stable.
  },

  // Routes mortes de la disposition M18 (M18.10) : un signet ou une relance
  // d'ancienne page atterrit sur la vue qui l'a remplacée.
  async redirects() {
    return [
      // ── Les hôtes (M24.10, `lib/hotes.ts`) ───────────────────────────────
      // L'ANCIENNE adresse renvoie vers l'application, chemin et requête
      // conservés — sauf les routes d'API : un webhook ou un cron qui arrive
      // encore là doit être SERVI, pas promené par une redirection qu'un
      // POST ne suit pas forcément. Les webhooks de l'agrégateur sont
      // réenregistrés sur la nouvelle adresse ; cette exception est le filet.
      {
        source: "/",
        has: [{ type: "host", value: ANCIEN_HOST }],
        destination: `${APP_URL}/`,
        permanent: true,
      },
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: ANCIEN_HOST }],
        destination: `${APP_URL}/:path`,
        permanent: true,
      },
      // Sur le SITE, tout ce qui n'est pas une page du site est l'application
      // (quelqu'un tape `relvo.net/connexion`) : on l'y envoie. La racine, elle,
      // est réécrite vers la page d'accueil du site (cf. `rewrites`).
      {
        source: "/:path((?!confidentialite$|conditions$|api/).+)",
        has: [{ type: "host", value: SITE_HOST }],
        destination: `${APP_URL}/:path`,
        permanent: true,
      },
      // Les pages du site demandées sur l'APPLICATION renvoient au site : une
      // seule adresse pour chacune, celle que Google a lue.
      {
        source: SITE_ACCUEIL,
        has: [{ type: "host", value: APP_HOST }],
        destination: `${SITE_URL}/`,
        permanent: true,
      },
      {
        source: "/:page(confidentialite|conditions)",
        has: [{ type: "host", value: APP_HOST }],
        destination: `${SITE_URL}/:page`,
        permanent: true,
      },
      // Le calendrier n'existe que sur l'accueil, sous « Aujourd'hui » (M38.6).
      { source: "/calendrier", destination: "/", permanent: true },
      { source: "/planning", destination: "/", permanent: true },
      { source: "/messages", destination: "/conversations", permanent: true },
      {
        source: "/messages/:id",
        destination: "/conversations",
        permanent: true,
      },
      // La page Dossiers n'existe plus, ni la vue qui l'avait remplacée
      // (M28, M39.1) : ses liens retombent sur Sujets. La fiche d'un dossier
      // est partie avec l'arbre (M37.8) : un dossier se construit dans
      // Activités, et la création d'un sujet est une feuille de la page Sujets.
      {
        source: "/:page(memoire|dossiers)",
        destination: "/fil",
        permanent: true,
      },
      {
        source: "/:page(memoire|dossiers)/:reste+",
        destination: "/activites",
        permanent: true,
      },
      { source: "/sujets/nouveau", destination: "/fil", permanent: true },
      // Assistant (M44.3) porte l'assistant, les notifications et l'espace :
      // Préférences et Usage ne sont plus des pages.
      {
        source: "/:page(preferences|usage)",
        destination: "/assistant",
        permanent: true,
      },
      // Rechercher n'est plus une page (M44.9) : chaque page a sa recherche.
      // Celle des sujets reprend ce qu'on cherchait (`?q=` suit la redirection).
      { source: "/recherche", destination: "/fil", permanent: true },
      // Un contact s'ajoute dans une feuille de l'annuaire (M44.8) : la page
      // de création n'existe plus.
      {
        source: "/contacts/nouveau",
        destination: "/contacts",
        permanent: true,
      },
      // Les messageries vivent dans chaque activité (M45) : la page Canaux
      // n'existe plus, son adresse mène à l'espace de construction.
      { source: "/canaux", destination: "/activites", permanent: true },
      // Les diapositives de première connexion sont le parcours « Découvrir
      // Relvo » (M46.3).
      {
        source: "/bienvenue",
        destination: "/parcours/decouvrir",
        permanent: true,
      },
      // Les Réglages à onglets ont éclaté en pages (M18) ; les liens profonds
      // `?tab=` retombent sur la bonne. `/parametres` seul est la page du dock.
      ...(
        [
          ["canaux", "/activites"],
          ["preferences", "/assistant"],
          ["usage", "/assistant"],
        ] as const
      ).map(([tab, destination]) => ({
        source: "/parametres",
        has: [{ type: "query" as const, key: "tab", value: tab }],
        destination,
        permanent: true,
      })),
    ];
  },

  // La racine du SITE est sa page d'accueil (`(public)/site`), sans que le
  // chemin change dans la barre d'adresse ; sur tout autre hôte, `/` reste
  // l'accueil de l'application. `beforeFiles` : avant le système de fichiers,
  // après le proxy — qui voit donc `/` sur l'hôte du site et le laisse passer
  // (`auth.config.ts`).
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: [{ type: "host", value: SITE_HOST }],
          destination: SITE_ACCUEIL,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },

  experimental: {
    // Les transitions de vue de React, branchées sur les navigations (M28.4) :
    // une fiche entre de la droite et repart au retour
    // (`layout/ecran-transition.tsx`). Expérimental : sans support du
    // navigateur, la page change comme avant.
    viewTransition: true,

    // Cache client (Router Cache) : durée pendant laquelle un payload de route
    // déjà visité est réutilisé SANS aller-retour serveur (navigation/retour
    // instantanés). Le défaut Next pour les routes dynamiques est 0 — or toutes
    // nos pages sont dynamiques (cookie de session) → aucun cache, d'où le
    // « ça recharge alors que j'y étais ». On rouvre une fenêtre courte.
    //
    // Sûreté : nos mutations passent par des Server Actions qui appellent
    // revalidatePath → le cache est purgé après chaque écriture, donc l'UI reste
    // toujours juste après une action. Le seul décalage possible (≤ dynamic s)
    // concerne un changement EXTERNE (nouveau message écrit par le worker), qui
    // sera couvert par le polling 30 s (M12.3). Aligné sur ce cycle.
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
};

export default nextConfig;
