// UNE LISTE VIDE (M38.5, planches `V-Jour-Vide`, `V-AFaire-Vide`,
// `V-Retard-Vide`) — une ligne en verre, à la place de la liste : une phrase
// qui dit l'état, une autre qui dit quoi en attendre. Pas d'illustration, pas
// de bouton : « Ajouter une tâche » est déjà la première ligne.

export function ListeVide({
  titre,
  detail,
}: {
  titre: string;
  detail?: string | null;
}) {
  return (
    <div className="verre rounded-(--rayon-ligne) px-4 py-3.5">
      <p className="text-[15px] leading-5 font-bold text-encre">{titre}</p>
      {detail ? (
        <p className="mt-0.5 text-[13px] leading-[18px] text-secondaire">
          {detail}
        </p>
      ) : null}
    </div>
  );
}
