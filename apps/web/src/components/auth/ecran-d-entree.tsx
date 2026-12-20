import Link from "next/link";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { RetourDeFiche } from "@/components/subject/fiche-entete";
import { buttonVariants } from "@/components/ui/button";
import { MOTS_D_ENTREE } from "@/lib/entree";
import { cn } from "@/lib/utils";

// LES DEUX ÉCRANS D'ENTRÉE (M48, planches `E-*`) — posés sur le fond de
// l'application, sans carte ni ciel.
//  - `EcranDEntree` : un formulaire. Le signe de Relvo, le nom de ce qu'on
//    fait, une phrase au besoin, le formulaire, et en pied le chemin vers
//    l'autre écran (« Pas encore de compte ? »). Une flèche quand on vient
//    d'un autre écran du tunnel.
//  - `EcranDeNouvelle` : ce que Relvo annonce — une demande notée, un lien
//    parti, un mot de passe changé, un lien qui ne marche plus. Une icône, une
//    phrase, et les gestes en bas.

const HAUT = "calc(max(env(safe-area-inset-top), 0px) + 14px)";
const BAS = "max(env(safe-area-inset-bottom), 26px)";

export function EcranDEntree({
  titre,
  sous,
  retour,
  pied,
  children,
}: {
  titre: string;
  /** Ce que Relvo en dit, en une phrase. */
  sous?: string;
  /** D'où l'on vient : la flèche y ramène. */
  retour?: string;
  /** Le chemin vers l'autre écran, au bas de la page. */
  pied?: { question: string; lien: string; href: string };
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col text-encre">
      <div
        className="box-content h-11 flex-none px-4"
        style={{ paddingTop: HAUT }}
      >
        {retour ? <RetourDeFiche href={retour} /> : null}
      </div>
      <header className="flex-none px-5 pt-[18px]">
        <RelvoLogo size={52} title="" className="text-relvo" />
        <h1 className="mt-[18px] text-[28px] leading-[34px] font-extrabold tracking-[-0.02em]">
          {titre}
        </h1>
        {sous ? (
          <p className="mt-1.5 text-[15px] leading-[22px] text-secondaire">
            {sous}
          </p>
        ) : null}
      </header>
      <main className="flex-1 px-4 pt-[22px]">{children}</main>
      {pied ? (
        <p
          className="flex-none px-4 pt-3 text-center text-[14.5px] leading-[44px] text-secondaire"
          style={{ paddingBottom: BAS }}
        >
          {pied.question}{" "}
          <Link href={pied.href} className="font-extrabold text-relvo-texte">
            {pied.lien}
          </Link>
        </p>
      ) : (
        <div aria-hidden className="flex-none" style={{ height: BAS }} />
      )}
    </div>
  );
}

/** Les icônes d'une nouvelle, au trait (planches `E-Attente`, `E-Envoye`, `E-Change`, `E-Invalide`). */
const ICONES = {
  sablier: (
    <path d="M7 4h10M7 20h10M8 4c0 4 8 4.5 8 8s-8 4-8 8M16 4c0 4-8 4.5-8 8s8 4 8 8" />
  ),
  enveloppe: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  bouclier: (
    <>
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
      <path d="M9 12l2.2 2.2L15 10" />
    </>
  ),
  alerte: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5M12 16h.01" />
    </>
  ),
  coche: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.4 12.3l2.4 2.4 4.8-5" />
    </>
  ),
} as const;

export type IconeDeNouvelle = keyof typeof ICONES;

export function EcranDeNouvelle({
  icone,
  titre,
  children,
  suite,
  lien,
}: {
  icone: IconeDeNouvelle;
  titre: string;
  /** La phrase qui l'explique. */
  children: React.ReactNode;
  /** Le geste qui suit, en bouton plein. */
  suite?: { mot: string; href: string };
  /** Le geste de côté, en lien : « Retour à la connexion ». */
  lien?: { mot: string; href: string };
}) {
  return (
    <div className="flex min-h-full flex-col text-encre">
      <div
        aria-hidden
        className="flex-none"
        style={{ height: "calc(max(env(safe-area-inset-top), 44px) + 106px)" }}
      />
      <div className="flex flex-none flex-col items-center gap-3.5 px-7 text-center">
        <span
          aria-hidden
          className="grid size-[72px] flex-none place-items-center rounded-[23px] bg-relvo-voile text-relvo"
        >
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {ICONES[icone]}
          </svg>
        </span>
        <h1 className="mt-1.5 text-[26px] leading-8 font-extrabold tracking-[-0.02em]">
          {titre}
        </h1>
        <p className="text-[15px] leading-[22px] text-secondaire">{children}</p>
      </div>
      <div className="min-h-6 flex-1" />
      <div
        className="flex flex-none flex-col gap-1 px-4"
        style={{ paddingBottom: BAS }}
      >
        {suite ? (
          <Link href={suite.href} className={buttonVariants()}>
            {suite.mot}
          </Link>
        ) : null}
        {lien ? (
          <Link
            href={lien.href}
            className="grid h-11 place-items-center text-[15px] font-extrabold text-relvo-texte"
          >
            {lien.mot}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** « ou », entre Google et le formulaire. */
export function Ou() {
  return (
    <div
      role="separator"
      className="flex items-center gap-3 text-[13px] font-bold text-secondaire"
    >
      <span className="h-px flex-1 bg-encre/14" />
      {MOTS_D_ENTREE.ou}
      <span className="h-px flex-1 bg-encre/14" />
    </div>
  );
}

/** Une adresse dans une phrase : en gras, et elle se coupe plutôt que de déborder. */
export function Adresse({ children }: { children: string }) {
  return (
    <b className={cn("font-bold break-words text-encre-feuille")}>{children}</b>
  );
}
