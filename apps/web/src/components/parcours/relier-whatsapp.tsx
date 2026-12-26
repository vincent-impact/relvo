"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CarteDEchec } from "@/components/parcours/boite-ecrans";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import {
  CeQueRelvoFaitDeWhatsApp,
  EcranDeCaptureWhatsApp,
  LesEtapesDeWhatsApp,
  WhatsAppEstRelie,
} from "@/components/parcours/whatsapp-ecrans";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { useParcours } from "@/hooks/use-parcours";
import {
  adresseDuParcours,
  MOTS_DU_PARCOURS,
  type Parcours,
} from "@/lib/parcours";
import {
  type BrouillonDeWhatsApp,
  DEPART_DE_WHATSAPP,
  ECRANS_DE_WHATSAPP,
  MOTS_DE_WHATSAPP as MOTS,
  rangDeLEcranWhatsApp,
} from "@/lib/parcours-whatsapp";
import { partirPourWhatsAppAction } from "@/server/actions/parcours";

// « RELIER WHATSAPP » (M46.7) — par un code à saisir, pas par un QR code.
// COPIÉ SUR « RELIER UNE BOÎTE E-MAIL » : ses trois étapes, dessinées ;
// l'annonce qu'il va montrer les écrans ; puis quatre captures, le geste
// désigné sur chacune — la page du code, WhatsApp, la saisie, le retour. La
// dernière part sur la page de l'agrégateur, où le numéro se donne et le code
// se reçoit. On en revient sur « WhatsApp est relié ».
//
// ⚠️ LE COMPTE FAIT FOI, PAS LA PAGE DE L'AGRÉGATEUR (`PITFALLS.md` #97) : elle
// peut dire « Connection failed » alors que le code est passé, et ne ramener
// nulle part. Dès qu'on est parti — ou revenu en échec —, l'écran se relit, et
// passe de lui-même à « WhatsApp est relié » quand le compte le dit.

export function RelierWhatsApp({
  parcours,
  depart,
  brouillon,
  retour,
  activite,
  echec: echecAuRetour,
  relie,
  dessins,
  suivant,
}: {
  parcours: Parcours;
  depart: number;
  brouillon: BrouillonDeWhatsApp;
  retour: string;
  /** L'activité d'où le parcours est lancé : WhatsApp la servira. */
  activite: string | null;
  /** On revient de l'agrégateur sans que ce soit fait. */
  echec: boolean;
  /** WhatsApp est relié, vu du serveur. */
  relie: boolean;
  /** Les trois étapes, rendues par le serveur (`dessins/whatsapp.ts`). */
  dessins: { etapes: readonly React.ReactNode[]; tutoriel: React.ReactNode };
  suivant: Parcours | null;
}) {
  const p = useParcours<BrouillonDeWhatsApp>({
    parcours,
    depart,
    brouillon,
    retour,
  });
  const [echec, setEchec] = useState(echecAuRetour);
  const [parti, setParti] = useState(false);
  const [enRoute, partir] = useTransition();

  // Parti chez l'agrégateur, ou revenu en échec : on attend ce que dit le
  // compte, et relié, c'est fait — quoi que la page d'en face ait affiché.
  const attendu = parti || echec;
  const ecran =
    attendu && relie
      ? "relie"
      : (ECRANS_DE_WHATSAPP[p.ecran] ?? "presentation");
  const veille = attendu && !relie ? <PollRefresh intervalMs={3_000} /> : null;
  const commun = {
    parcours,
    courant: rangDeLEcranWhatsApp(ecran),
    onRetour: p.precedent,
    onQuitter: p.croix,
  };

  /** Chez l'agrégateur. La page s'en va : le bouton attend jusque-là. */
  function recevoirLeCode() {
    partir(async () => {
      const r = await partirPourWhatsAppAction({ activite, retour });
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      setParti(true);
      window.location.assign(r.data.url);
    });
  }

  /** Vers un écran des captures, l'échec oublié. */
  function revoir(vers: number) {
    setEchec(false);
    p.aller(vers);
  }

  if (echec && !relie) {
    return (
      <EcranDeParcours
        {...commun}
        cle="echec"
        courant={rangDeLEcranWhatsApp(DEPART_DE_WHATSAPP)}
        onRetour={() => revoir(rangDeLEcranWhatsApp(DEPART_DE_WHATSAPP))}
        titre={MOTS.echec.titre}
        action={{
          mot: MOTS.echec.reessayer,
          enCours: enRoute,
          onClick: recevoirLeCode,
        }}
        second={{
          mot: MOTS.echec.revoir,
          onClick: () => revoir(rangDeLEcranWhatsApp("numero")),
        }}
      >
        <CarteDEchec
          cadre={MOTS.echec.cadre}
          echec={{ message: MOTS.echec.message }}
        />
        {veille}
      </EcranDeParcours>
    );
  }

  switch (ecran) {
    case "presentation":
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.presentation.titre}
          texte={MOTS.presentation.texte}
          onSuivant={() => p.suivant()}
        >
          <LesEtapesDeWhatsApp vignettes={dessins.etapes} />
        </EcranDeParcours>
      );

    case "tutoriel":
      return (
        <EcranDeParcours
          {...commun}
          dessin={dessins.tutoriel}
          titre={MOTS.tutoriel.titre}
          texte={MOTS.tutoriel.texte}
          onSuivant={() => p.suivant()}
        />
      );

    case "numero":
    case "appareils":
    case "code":
      return (
        <EcranDeCaptureWhatsApp
          {...commun}
          ecran={ecran}
          onSuivant={() => p.suivant()}
        />
      );

    case "revenir":
      return (
        <EcranDeCaptureWhatsApp
          {...commun}
          ecran="revenir"
          // Déjà relié : le parcours se relit, il ne repart pas — on glisse.
          onSuivant={relie ? () => p.suivant() : undefined}
          action={
            relie
              ? undefined
              : {
                  mot: MOTS.partir,
                  enCours: enRoute,
                  onClick: recevoirLeCode,
                }
          }
          // Partir ne s'impose pas : sans croix, le départ se remet à plus tard.
          second={
            relie || p.croix
              ? undefined
              : { mot: MOTS_DU_PARCOURS.plusTard, onClick: p.quitter }
          }
        >
          {veille}
        </EcranDeCaptureWhatsApp>
      );

    default:
      return (
        <EcranDeParcours
          {...commun}
          // Relié : on ne retourne pas chez l'agrégateur, la croix termine.
          onRetour={undefined}
          onQuitter={p.croixQuiTermine}
          // La fête du dernier écran, la même que par un code (M51.11).
          dessin={<WhatsAppEstRelie />}
          titre={MOTS.relie.titre}
          suite={suivant ? <ParcoursSuivant parcours={suivant} /> : undefined}
          action={
            suivant
              ? {
                  mot: "Continuer",
                  enCours: p.enCours,
                  onClick: () =>
                    p.terminer(adresseDuParcours(suivant.cle, retour)),
                }
              : {
                  mot: MOTS.relie.accueil,
                  enCours: p.enCours,
                  onClick: () => p.terminer("/"),
                }
          }
          second={
            suivant
              ? {
                  mot: MOTS.relie.plusTard,
                  enCours: p.enCours,
                  onClick: () => p.terminer(),
                }
              : undefined
          }
        >
          <div className="pt-3">
            <CeQueRelvoFaitDeWhatsApp />
          </div>
          {/* La confirmation de l'agrégateur arrive après la page : on l'attend. */}
          {relie ? null : <PollRefresh intervalMs={5_000} />}
        </EcranDeParcours>
      );
  }
}
