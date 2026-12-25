"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CarteDEchec } from "@/components/parcours/boite-ecrans";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import {
  AvantDeRelier,
  CeQueRelvoFaitDeWhatsApp,
  GestesDansWhatsApp,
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
  ECRANS_DE_WHATSAPP,
  MOTS_DE_WHATSAPP as MOTS,
  rangDeLEcranWhatsApp,
} from "@/lib/parcours-whatsapp";
import { partirPourWhatsAppAction } from "@/server/actions/parcours";

// « RELIER WHATSAPP » (M46.7, planches `B-WhatsApp-*`) — par un code à saisir,
// pas par un QR code. Le parcours dit ce qui va se passer, puis où le code se
// saisit dans WhatsApp ; le second écran part sur la page de l'agrégateur, où
// le numéro se donne et le code se reçoit. On en revient sur « WhatsApp est
// relié ».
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

  if (echec && !relie) {
    return (
      <EcranDeParcours
        {...commun}
        cle="echec"
        courant={rangDeLEcranWhatsApp("code")}
        onRetour={() => {
          setEchec(false);
          p.aller(rangDeLEcranWhatsApp("code"));
        }}
        titre={MOTS.echec.titre}
        action={{
          mot: MOTS.echec.reessayer,
          enCours: enRoute,
          onClick: recevoirLeCode,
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
          <AvantDeRelier />
        </EcranDeParcours>
      );

    case "code":
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.code.titre}
          texte={MOTS.code.texte}
          // Déjà relié : le parcours se relit, il ne repart pas — on glisse.
          onSuivant={relie ? () => p.suivant() : undefined}
          action={
            relie
              ? undefined
              : {
                  mot: MOTS.code.partir,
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
          <GestesDansWhatsApp aRelier={!relie} />
          {veille}
        </EcranDeParcours>
      );

    default:
      return (
        <EcranDeParcours
          {...commun}
          // Relié : on ne retourne pas chez l'agrégateur, la croix termine.
          onRetour={undefined}
          onQuitter={p.croixQuiTermine}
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
          <CeQueRelvoFaitDeWhatsApp />
          {/* La confirmation de l'agrégateur arrive après la page : on l'attend. */}
          {relie ? null : <PollRefresh intervalMs={5_000} />}
        </EcranDeParcours>
      );
  }
}
