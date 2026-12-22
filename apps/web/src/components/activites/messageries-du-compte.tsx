"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import {
  type BoiteMontree,
  CarteDEtat,
  useGestesDeBoite,
} from "@/components/activites/feuille-de-boite";
import { DireDeLigne, LIGNE } from "@/components/activites/messageries";
import { CorpsDeLigne } from "@/components/parametres/ligne";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import {
  ChatTrait,
  EnvelopeTrait,
  WarningCircleTrait,
} from "@/components/shared/picto";
import {
  direDeLaMessagerie,
  etatDeLaBoite,
  etatDeWhatsApp,
  FEUILLE_DE_WHATSAPP,
  MESSAGERIES_EN_ATTENTE,
  motDeLaReconnexion,
} from "@/lib/construction";
import { cn } from "@/lib/utils";

// LES MESSAGERIES D'UN COMPTE QUI ATTEND SES ACTIVITÉS (M37) — sur la page
// Activités, sous « Vos activités arrivent ». Une messagerie se montre et se
// reconnecte dans la fiche d'une activité ; ce compte n'en a pas encore. Ici,
// la même ligne de verre, sans rien dire de ce qu'elle sert : ce que Relvo en
// sait de plus récent, et « À reconnecter » quand il ne peut plus la lire —
// cette ligne-là s'ouvre, et sa feuille la rouvre chez son fournisseur. Rien
// d'autre ne se règle ici : le reste attend la fiche.

export function MessageriesDuCompte({
  boites,
  whatsapp,
  maintenant,
}: {
  boites: readonly BoiteMontree[];
  whatsapp: BoiteMontree | null;
  /** L'instant de la lecture : les dates se disent par rapport à lui. */
  maintenant: Date;
}) {
  // La messagerie qu'on a ouverte reste nommée pendant que sa feuille se ferme.
  const [choisie, setChoisie] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState(false);
  const { enCours, reconnecter } = useGestesDeBoite(null);
  const toutes = whatsapp ? [...boites, whatsapp] : boites;
  if (toutes.length === 0) return null;
  const estWhatsApp = (b: BoiteMontree) => b.id === whatsapp?.id;
  const vue = toutes.find((b) => b.id === choisie) ?? null;
  const etat = vue
    ? estWhatsApp(vue)
      ? etatDeWhatsApp(vue, maintenant)
      : etatDeLaBoite(vue, maintenant)
    : null;
  return (
    <section aria-labelledby="messageries-du-compte" className="mt-4">
      <h2
        id="messageries-du-compte"
        className="px-1 pb-1.5 text-[13px] leading-[18px] font-extrabold text-encre"
      >
        {MESSAGERIES_EN_ATTENTE.titre}
      </h2>
      <ul className="flex flex-col gap-1.5">
        {toutes.map((b) => {
          const d = direDeLaMessagerie(b, maintenant);
          const corps = (
            <CorpsDeLigne
              serree
              icone={
                estWhatsApp(b) ? (
                  <ChatTrait className="size-[22px]" />
                ) : (
                  <EnvelopeTrait className="size-[22px]" />
                )
              }
              label={estWhatsApp(b) ? FEUILLE_DE_WHATSAPP.titre : b.courte}
              dire={<DireDeLigne d={d} />}
              alerte={d.alerte}
            />
          );
          return (
            <li key={b.id}>
              {d.aReconnecter ? (
                <button
                  type="button"
                  onClick={() => {
                    setChoisie(b.id);
                    setOuverte(true);
                  }}
                  className={cn(LIGNE, "pressable")}
                >
                  {corps}
                  <WarningCircleTrait
                    aria-hidden
                    className="size-[22px] flex-none text-attente-texte"
                  />
                </button>
              ) : (
                <div className={LIGNE}>{corps}</div>
              )}
            </li>
          );
        })}
      </ul>
      <Sheet open={ouverte} onOpenChange={(o) => !enCours && setOuverte(o)}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetDescription className="sr-only">
            L’état de cette messagerie, et de quoi la reconnecter.
          </SheetDescription>
          {vue && etat ? (
            <div className="flex flex-col gap-3.5">
              <TeteDeFeuille
                titre={
                  estWhatsApp(vue) ? FEUILLE_DE_WHATSAPP.titre : vue.courte
                }
              />
              <CarteDEtat etat={etat} />
              {etat.ton === "alerte" ? (
                <Button disabled={enCours} onClick={() => reconnecter(vue.id)}>
                  {estWhatsApp(vue) ? (
                    <ChatTrait className="size-5" />
                  ) : (
                    <EnvelopeTrait className="size-5" />
                  )}
                  {enCours
                    ? "Ouverture…"
                    : estWhatsApp(vue)
                      ? FEUILLE_DE_WHATSAPP.reconnecter
                      : motDeLaReconnexion(vue)}
                </Button>
              ) : null}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </section>
  );
}
