import { type FolderTree, presentationDe } from "@relvo/db";
import type { SujetDeTache } from "@/lib/tache-nouvelle";

// LE SUJET D'UNE TÂCHE, tel que sa feuille le montre (M38.3, M38.4) : son
// titre, où il se range en clair, et la couleur de son activité — la
// projection commune des dossiers, jamais un montage à part.

export function sujetDeTache(
  tree: FolderTree,
  s: {
    id: string;
    reference: string;
    title: string;
    folderId: string | null;
    activityId: string | null;
  },
): SujetDeTache {
  const dossier = presentationDe(tree, s.folderId, s.activityId);
  return {
    id: s.id,
    reference: s.reference,
    title: s.title,
    activityId: s.activityId,
    folderSlug: dossier?.slug ?? null,
    folderColor: dossier?.color ?? null,
    folderIcon: dossier?.icon ?? null,
    inFolder: (dossier?.chainIds.length ?? 0) > 0,
    rangement: dossier?.path ?? null,
  };
}
