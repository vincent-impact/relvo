import Link from "next/link";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { IconeDeParcours } from "@/components/parcours/icones";
import { buttonVariants } from "@/components/ui/button";
import { MOTS_DE_LA_PREMIERE_BOITE as MOTS } from "@/lib/accueil";
import { adresseDuParcours, BOITE, WHATSAPP } from "@/lib/parcours";
import { cn } from "@/lib/utils";

// « RELIEZ VOTRE PREMIÈRE BOÎTE » (M38.11, M46.11 ; planches `V-Premiere`,
// `B-Plus-Tard`) — l'accueil d'un compte qui n'a encore rien relié : à la
// place des listes, une carte qui montre ce que Relvo fait — des messages, il
// tire des tâches — et lance les deux parcours. Leur croix ramène ici.

const ROTATIONS = ["-rotate-3 left-0 top-0", "rotate-2 right-0 top-[42px]"];

/** Deux messages, Relvo, et les tâches qu'il en tire. Décoratif. */
function Dessin() {
  return (
    <div aria-hidden className="flex w-[269px] flex-col items-center">
      <span className="relative block h-[92px] w-[269px]">
        {MOTS.dessin.messages.map((m, i) => (
          <span
            key={m.de}
            className={cn(
              "absolute flex w-[190px] items-center gap-2 rounded-[13px] bg-white px-2.5 py-2 shadow-carte",
              ROTATIONS[i],
            )}
          >
            <span className="grid size-7 flex-none place-items-center rounded-lg bg-relvo-voile text-relvo">
              <IconeDeParcours icone={m.par} taille={16} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[11px] leading-[15px] font-extrabold">
                {m.de}
              </span>
              <span className="block truncate text-[10px] leading-[14px] text-secondaire">
                {m.quoi}
              </span>
            </span>
          </span>
        ))}
      </span>
      <span className="h-[13px] border-l-2 border-dotted border-relvo-filet" />
      <span className="grid size-11 flex-none place-items-center rounded-full text-relvo ring-[6px] ring-relvo/15">
        <RelvoLogo size={44} title="" />
      </span>
      <span className="h-[13px] border-l-2 border-dotted border-relvo-filet" />
      <span className="flex w-[243px] flex-col rounded-[15px] bg-white px-[11px] py-[3px] shadow-carte">
        {MOTS.dessin.taches.map((t, i) => (
          <span
            key={t.quoi}
            className={cn(
              "flex h-[31px] items-center gap-2",
              i > 0 && "border-t border-filet",
            )}
          >
            <span className="size-[15px] flex-none rounded-[5px] border-2 border-contour" />
            <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold">
              {t.quoi}
            </span>
            <span className="flex-none text-[10px] font-bold text-secondaire">
              {t.quand}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

export function PremiereBoite() {
  return (
    <section
      aria-labelledby="premiere-boite"
      className="verre mt-2.5 flex flex-col items-stretch gap-3.5 rounded-(--rayon-ligne) px-4 pt-5 pb-4 text-encre"
    >
      <div className="flex justify-center">
        <Dessin />
      </div>
      <div className="text-center">
        <h2
          id="premiere-boite"
          className="text-[22px] leading-7 font-extrabold tracking-[-0.01em]"
        >
          {MOTS.titre}
        </h2>
        <p className="mx-auto mt-1 max-w-[17rem] text-[15px] leading-[22px] text-secondaire">
          {MOTS.texte}
        </p>
      </div>
      <Link
        href={adresseDuParcours(BOITE.cle)}
        prefetch={false}
        className={buttonVariants()}
      >
        <IconeDeParcours icone="boite" taille={20} />
        {MOTS.boite}
      </Link>
      <Link
        href={adresseDuParcours(WHATSAPP.cle)}
        prefetch={false}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "bg-transparent font-extrabold text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)]",
        )}
      >
        <IconeDeParcours icone="whatsapp" taille={20} />
        {MOTS.whatsapp}
      </Link>
    </section>
  );
}
