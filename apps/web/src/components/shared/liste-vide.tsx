import type { Picto } from "@/components/shared/picto";

// UNE LISTE VIDE — à la place de la liste : une phrase qui dit l'état, une
// autre qui dit quoi en attendre. Pas de bouton : on ajoute par le « + » de
// l'en-tête.
//
// Trois formes :
//   • une carte en verre, les deux phrases seules, à gauche — un fil sans
//     message, une page qui attend ;
//   • sur la page Sujets et celles qui la suivent (M39.10, `S-Liste-Vide`,
//     `S-Termines-Vide`, `S-Corbeille-Vide`), la carte centre ses phrases sous
//     le pictogramme de la case, dans un disque — le même pictogramme, pour
//     dire de quelle liste on parle ;
//   • sur l'accueil (`ample`), sans carte : le pictogramme de la case, grand
//     et gris clair, tient la place de la liste — une carte d'une ligne y
//     laissait la page vide sans le dire. Ses phrases sont grises, et son
//     titre peut se taire (`muet`) quand le pictogramme et le zéro de la case
//     le disent déjà : il reste au lecteur d'écran.
// Ce qui suit les phrases (`children`) est un lien, quand il faut aller
// ailleurs pour que la liste se remplisse.

export function ListeVide({
  titre,
  detail,
  picto: Pictogramme,
  ample = false,
  muet = false,
  children,
}: {
  titre: string;
  detail?: string | null;
  /** Le pictogramme de la case : il donne la forme centrée. */
  picto?: Picto;
  /** Sans carte, le pictogramme en grand : la forme de l'accueil. */
  ample?: boolean;
  /** Le titre ne se lit qu'au lecteur d'écran (forme ample). */
  muet?: boolean;
  children?: React.ReactNode;
}) {
  if (Pictogramme && ample) {
    return (
      <div
        data-slot="liste-vide-ample"
        className="flex flex-col items-center px-6 pt-9 pb-5 text-center"
      >
        <Pictogramme aria-hidden className="size-24 text-contour-doux/45" />
        <p
          className={
            muet
              ? "sr-only"
              : "mt-3 text-[14px] leading-5 font-bold text-secondaire"
          }
        >
          {titre}
        </p>
        {detail ? (
          <p
            className={
              muet
                ? "mt-3 text-[14px] leading-5 text-secondaire"
                : "mt-0.5 text-[13px] leading-[18px] text-secondaire"
            }
          >
            {detail}
          </p>
        ) : null}
        {children}
      </div>
    );
  }
  const phrases = (
    <div>
      <p className="text-[15px] leading-5 font-bold text-encre">{titre}</p>
      {detail ? (
        <p className="mt-0.5 text-[13px] leading-[18px] text-secondaire">
          {detail}
        </p>
      ) : null}
    </div>
  );
  if (!Pictogramme) {
    return (
      <div className="verre rounded-(--rayon-ligne) px-4 py-3.5">
        {phrases}
        {children}
      </div>
    );
  }
  return (
    <div className="verre flex flex-col items-center gap-2.5 rounded-(--rayon-ligne) px-4 py-5 text-center">
      <span
        aria-hidden
        className="grid size-14 place-items-center rounded-full bg-relvo-pale text-relvo-texte"
      >
        <Pictogramme className="size-6" />
      </span>
      {phrases}
      {children}
    </div>
  );
}
