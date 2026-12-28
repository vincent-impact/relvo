"use client";

import { useState } from "react";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { DotsThree } from "@/components/shared/picto";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { AccountGestes } from "./account-gestes";
import { DeleteAccount } from "./delete-account";
import type { CompteAdminVue } from "./format";

// LE MENU D'UN COMPTE, AU BACKOFFICE (M52.4) — le bouton aux trois points de
// sa fiche : une feuille du bas à son nom, et ce que l'administrateur peut
// DÉCIDER pour lui — couper ou rétablir l'assistant, le marquer « test », le
// supprimer. Les gestes sont ceux de M21.4, journalisés comme avant.

export function MenuDuCompte({
  compte,
  nom,
  soiMeme,
}: {
  compte: CompteAdminVue;
  nom: string;
  /** Son propre compte ne se supprime pas d'ici. */
  soiMeme: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Gestes sur le compte"
        onClick={() => setOuvert(true)}
        className={BOUTON_D_ENTETE}
      >
        <DotsThree aria-hidden className="size-6" />
      </button>
      <Sheet open={ouvert} onOpenChange={setOuvert}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetDescription className="sr-only">
            Couper l&apos;assistant, marquer le compte comme test, ou le
            supprimer.
          </SheetDescription>
          <div className="flex flex-col gap-3.5">
            <TeteDeFeuille titre={nom} />
            <AccountGestes compte={compte} />
            {soiMeme ? (
              <p className="text-center text-[13px] leading-[18px] text-secondaire">
                C&apos;est votre compte : il ne se supprime pas d&apos;ici.
              </p>
            ) : (
              <DeleteAccount accountId={compte.id} email={compte.email} />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
