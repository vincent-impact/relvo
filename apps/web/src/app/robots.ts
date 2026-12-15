import type { MetadataRoute } from "next";

// robots.txt.
//
// L'application entière vit derrière une session : rien n'y est indexable. Le
// site, lui, se laisse lire. Ce fichier n'écarte que l'API — une convention
// pour crawler poli, pas un garde-fou : ce qui ferme l'application est le proxy.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: ["/api/"] }],
  };
}
