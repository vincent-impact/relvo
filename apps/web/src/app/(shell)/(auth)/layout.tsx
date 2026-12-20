import { MobileFrame } from "@/components/layout/mobile-frame";

// ENTRER DANS RELVO (M48, planches `E-*`) — le tunnel d'authentification, au
// rendu de l'application : le fond à halos, pas de carte ni de ciel. Chaque
// page compose son écran (`components/auth/ecran-d-entree.tsx`) ; ici, le cadre
// du téléphone et UNE zone qui défile — un clavier ouvert ne doit jamais
// cacher le bouton qu'on cherche.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MobileFrame>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {children}
      </div>
    </MobileFrame>
  );
}
