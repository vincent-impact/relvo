import type { Picto } from "@/components/shared/picto";

// UNE LISTE VIDE — une carte en verre, à la place de la liste : une phrase
// qui dit l'état, une autre qui dit quoi en attendre. Pas de bouton : la
// ligne « Ajouter … » est déjà la première de la liste.
//
// Deux formes, d'après les planches :
//   • sur l'accueil (M38.5, `V-Jour-Vide`, `V-AFaire-Vide`, `V-Retard-Vide`),
//     les deux phrases seules, à gauche ;
//   • sur la page Sujets (M39.10, `S-Liste-Vide`, `S-Termines-Vide`,
//     `S-Corbeille-Vide`), centrées sous le pictogramme de la case, dans un
//     disque — le même pictogramme, pour dire de quelle liste on parle.
// Ce qui suit les phrases (`children`) est un lien, quand il faut aller
// ailleurs pour que la liste se remplisse.

export function ListeVide({
  titre,
  detail,
  picto: Pictogramme,
  children,
}: {
  titre: string;
  detail?: string | null;
  /** Le pictogramme de la case : il donne la forme centrée. */
  picto?: Picto;
  children?: React.ReactNode;
}) {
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
