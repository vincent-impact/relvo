import Link from "next/link";
import { Plus } from "lucide-react";

// La LIGNE d'un dossier de la Mémoire (M23.3) — la même sur la page Mémoire
// (les dossiers de premier niveau) et dans un dossier (ses dossiers) : la
// bande de son premier niveau, son nom, et ce qu'il porte en sous-ligne.

/** L'invite d'ajout, en bas d'une liste de dossiers — une seule grammaire d'ajout sur l'écran. */
export function AddFolderRow({
  parentId,
  label,
  href,
}: {
  /** Le père du dossier à créer ; absent → sous Général. */
  parentId?: string | null;
  label: string;
  /** Une autre destination, avec la même grammaire d'ajout (un sujet dans un dossier, M27.3). */
  href?: string;
}) {
  return (
    <Link
      data-list-row
      href={
        href ??
        (parentId ? `/memoire/nouveau?dans=${parentId}` : "/memoire/nouveau")
      }
      className="flex items-center gap-2.5 border-b border-(--filet) px-3.5 py-3 text-[14px] font-medium text-relvo active:bg-relvo-pale"
    >
      <span className="grid size-6 flex-none place-items-center rounded-full bg-relvo-pale">
        <Plus className="size-[15px]" strokeWidth={2.4} />
      </span>
      {label}
    </Link>
  );
}
