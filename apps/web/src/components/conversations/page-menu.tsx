"use client";

import { useState } from "react";
import {
  FeuilleDeMenu,
  type LigneDeMenu,
} from "@/components/shared/feuille-de-menu";
import {
  DotsThree,
  Eye,
  EyeSlash,
  Folder,
  type Picto,
  User,
  Users,
} from "@/components/shared/picto";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import {
  type GesteDeConversation,
  MOT_DU_GESTE,
} from "@/lib/conversation-page";

// LE MENU DE LA PAGE D'UNE CONVERSATION (M42.9, planche `P-Menu`) — le bouton
// de droite de l'en-tête, trois points : une feuille au nom de la conversation,
// une ligne par geste. Voir la fiche du contact · Ajouter à un sujet · Ignorer
// la conversation. Lesquels se proposent dépend de ce qu'elle est
// (`gestesDuMenu`, `lib/conversation-page.ts`) ; la page fait le geste.

const PICTOS: Record<GesteDeConversation, Picto> = {
  contact: Users,
  enregistrer: User,
  participants: Users,
  ajouter: Folder,
  ignorer: EyeSlash,
  reactiver: Eye,
};

export function MenuDeConversation({
  titre,
  gestes,
  onGeste,
}: {
  titre: string;
  gestes: readonly GesteDeConversation[];
  onGeste: (geste: GesteDeConversation) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const lignes: LigneDeMenu[] = gestes.map((geste) => ({
    cle: geste,
    mot: MOT_DU_GESTE[geste],
    picto: PICTOS[geste],
    onChoisir: () => {
      setOuvert(false);
      onGeste(geste);
    },
  }));
  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-label="Autres actions"
        aria-haspopup="dialog"
        className={BOUTON_D_ENTETE}
      >
        <DotsThree className="size-6" />
      </button>
      {ouvert ? (
        <FeuilleDeMenu
          open
          onOpenChange={setOuvert}
          titre={titre}
          description="Ce que vous pouvez faire de cette conversation."
          lignes={lignes}
        />
      ) : null}
    </>
  );
}
