"use client";

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { toast } from "sonner";
import { CarteDEchec } from "@/components/parcours/boite-ecrans";
import { PointsDeParcours } from "@/components/parcours/points";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import {
  CeQueRelvoFaitDeWhatsApp,
  EcranDeCaptureWhatsApp,
  LeCodeASaisir,
  LesEtapesDeWhatsApp,
  MotDeRelvo,
} from "@/components/parcours/whatsapp-ecrans";
import { Champ } from "@/components/shared/champ";
import { CheckTrait } from "@/components/shared/picto";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { useParcours } from "@/hooks/use-parcours";
import {
  adresseDuParcours,
  MOTS_DU_PARCOURS,
  type Parcours,
} from "@/lib/parcours";
import {
  type BrouillonDeWhatsApp,
  CAPTURES_PAR_CODE,
  ECRANS_PAR_CODE,
  type EtatDeLaLiaison,
  MOTS_DE_WHATSAPP as MOTS,
  MOTS_DU_PASSAGE as PASSAGE,
  MOTS_PAR_CODE as CODE,
  rangParCode,
  VIE_D_UN_CODE_MS,
} from "@/lib/parcours-whatsapp";
import {
  demanderLeCodeDuPassageAction,
  demanderLeCodeWhatsAppAction,
} from "@/server/actions/parcours";

// « RELIER WHATSAPP » PAR UN CODE, DANS RELVO (M51.11, planches `B-WhatsApp-1`
// à `3`) — quand WhatsApp est servi par le serveur de l'organisation. Plus de
// page d'en face : le numéro se saisit ici, le code s'affiche ici, et l'écran
// passe de lui-même à « WhatsApp est relié ». Avant, les deux écrans de
// WhatsApp qu'on va voir, en captures — on sait où coller le code avant que
// son temps ne coure.
//
// ⚠️ LE CODE NE S'ÉCRIT NULLE PART. Il vit sur cet écran, et dans la mémoire
// de l'onglet le temps qu'on aille le saisir dans WhatsApp — un téléphone qui
// recharge la page en revenant ne doit pas en coûter un second. Deux codes de
// suite, pas un troisième : WhatsApp bloque un numéro après trop d'essais.
//
// ⚠️ LE COMPTE FAIT FOI (`PITFALLS.md` #97) : tant qu'un code attend, l'écran
// se relit, et conclut de ce que dit le compte.
//
// LE PASSAGE D'UN COMPTE (M51.15, `passage`) joue ces mêmes écrans pour un
// WhatsApp que l'agrégateur lit encore : le numéro ne se saisit pas — Relvo
// le connaît —, et le dernier écran dit ce qui n'a pas bougé. Entre le code
// accepté et la bascule, il dit qu'il range.

type CodeRecu = { valeur: string; a: number; dernier: boolean; numero: string };

const MEMOIRE = "relvo:whatsapp:code";

/** Ce que l'onglet garde, tel quel — `null` côté serveur, et sans mémoire d'onglet. */
function lireLaMemoire(): string | null {
  try {
    return window.sessionStorage.getItem(MEMOIRE);
  } catch {
    return null;
  }
}
const sansAbonnement = () => () => {};

/** Le code que cet onglet attend encore, s'il vaut toujours. */
function codeGarde(brut: string | null): CodeRecu | null {
  if (!brut) return null;
  try {
    const c = JSON.parse(brut) as CodeRecu;
    return typeof c?.valeur === "string" && typeof c.a === "number" ? c : null;
  } catch {
    return null;
  }
}

function retenir(code: CodeRecu | null) {
  try {
    if (code) window.sessionStorage.setItem(MEMOIRE, JSON.stringify(code));
    else window.sessionStorage.removeItem(MEMOIRE);
  } catch {
    // Sans mémoire d'onglet, le code reste à l'écran : c'est assez.
  }
}

export function RelierWhatsAppParCode({
  parcours,
  depart,
  brouillon,
  retour,
  activite,
  relie,
  liaison,
  bloque,
  codesPermis,
  dessins,
  suivant,
  passage = null,
}: {
  parcours: Parcours;
  depart: number;
  brouillon: BrouillonDeWhatsApp;
  retour: string;
  /** L'activité d'où le parcours est lancé : WhatsApp la servira. */
  activite: string | null;
  /** WhatsApp est relié, et il lit — vu du serveur. */
  relie: boolean;
  /** Où en est la liaison en route, vu du serveur. */
  liaison: EtatDeLaLiaison | null;
  /** WhatsApp a bloqué ce numéro : on ne relie pas, on attend. */
  bloque: boolean;
  /** Un code peut encore être demandé : deux de suite au plus. */
  codesPermis: boolean;
  dessins: { etapes: readonly React.ReactNode[]; tutoriel: React.ReactNode };
  suivant: Parcours | null;
  /**
   * Un WhatsApp que l'agrégateur lit encore, à relier à nouveau (M51.15) :
   * son canal, son numéro tel qu'on le lit, et si sa session est déjà reliée
   * — le code a servi, la bascule est en route.
   */
  passage?: { canal: string; numero: string; enBascule: boolean } | null;
}) {
  const p = useParcours<BrouillonDeWhatsApp>({
    parcours,
    depart,
    brouillon,
    retour,
  });
  const [saisi, setNumero] = useState<string | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const [recu, setCode] = useState<CodeRecu | null>(null);
  const [copie, setCopie] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [enRoute, demander] = useTransition();

  // Revenu de WhatsApp sur une page rechargée : le code attendu est encore
  // là, dans la mémoire de l'onglet — lue comme un état extérieur, pas
  // recopiée.
  const memoire = useSyncExternalStore(
    sansAbonnement,
    lireLaMemoire,
    () => null,
  );
  // Seulement s'il vaut encore à l'ouverture : un code d'hier n'a rien à faire
  // à l'écran.
  const garde = useMemo(() => {
    const c = codeGarde(memoire);
    return c && maintenant - c.a < VIE_D_UN_CODE_MS + 60_000 ? c : null;
    // `maintenant` ne compte qu'à la première lecture : un code relu reste à
    // l'écran le temps de dire qu'il a expiré.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memoire]);
  const code = recu ?? garde;
  const numero = saisi ?? garde?.numero ?? "";

  // Le temps d'un code court : l'écran le sait à la seconde.
  useEffect(() => {
    if (!code) return;
    const t = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [code]);

  // Relié : le code a servi, il s'oublie.
  const servi = relie || passage?.enBascule === true;
  useEffect(() => {
    if (servi) retenir(null);
  }, [servi]);

  const expire =
    code != null &&
    (maintenant - code.a >= VIE_D_UN_CODE_MS || liaison === "echec");
  const ecran = relie
    ? "relie"
    : code
      ? "saisie"
      : (ECRANS_PAR_CODE[p.ecran] ?? "presentation");
  const commun = {
    parcours,
    courant: rangParCode(ecran),
    onRetour: p.precedent,
    onQuitter: p.croix,
  };
  const plusTard =
    p.croix == null
      ? { mot: MOTS_DU_PARCOURS.plusTard, onClick: p.quitter }
      : undefined;

  function recevoirLeCode() {
    setRefus(null);
    demander(async () => {
      const r = passage
        ? await demanderLeCodeDuPassageAction({ canal: passage.canal, retour })
        : await demanderLeCodeWhatsAppAction({ numero, activite, retour });
      if (!r.ok) {
        // Un numéro illisible se dit sous le champ ; le reste, en bandeau.
        if (r.code === "VALIDATION") setRefus(r.message);
        else toast.error(r.message);
        return;
      }
      const recu = {
        valeur: r.data.code,
        a: Date.now(),
        dernier: r.data.dernier,
        numero,
      };
      retenir(recu);
      setCopie(false);
      setMaintenant(recu.a);
      setCode(recu);
    });
  }

  async function copier() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.valeur);
      setCopie(true);
    } catch {
      toast.error("Je n’ai pas pu copier le code : recopiez-le.");
    }
  }

  /** Un toucher : le code est copié, et WhatsApp s'ouvre. */
  function ouvrirWhatsApp() {
    void copier();
    window.location.assign("whatsapp://");
  }

  // WhatsApp a bloqué le numéro : on ne demande rien, on dit d'attendre.
  if (bloque && !relie) {
    return (
      <EcranDeParcours
        {...commun}
        cle="bloque"
        courant={rangParCode("numero")}
        titre={CODE.bloque.titre}
        second={plusTard}
      >
        <CarteDEchec
          cadre={CODE.bloque.cadre}
          echec={{ message: CODE.bloque.message }}
        />
      </EcranDeParcours>
    );
  }

  // Le passage : le code est passé, la bascule est en route. L'écran se
  // relit jusqu'à la voir faite ; on peut le fermer, elle se finit sans lui.
  if (passage?.enBascule && !relie) {
    return (
      <EcranDeParcours
        {...commun}
        cle="bascule"
        courant={rangParCode("saisie")}
        onRetour={undefined}
        titre={PASSAGE.bascule.titre}
        texte={PASSAGE.bascule.texte}
        second={plusTard}
      >
        <PollRefresh intervalMs={3_000} />
      </EcranDeParcours>
    );
  }

  // Ce compte demande une clé d'accès : rien ne se fait depuis un téléphone.
  if (liaison === "cle-d-acces" && !relie) {
    return (
      <EcranDeParcours
        {...commun}
        cle="cle"
        courant={rangParCode("saisie")}
        titre={CODE.cle.titre}
        second={plusTard}
      >
        <CarteDEchec
          cadre={CODE.cle.cadre}
          echec={{ message: CODE.cle.message }}
        />
      </EcranDeParcours>
    );
  }

  switch (ecran) {
    case "presentation":
      return (
        <EcranDeParcours
          {...commun}
          titre={(passage ? PASSAGE : MOTS).presentation.titre}
          texte={(passage ? PASSAGE : MOTS).presentation.texte}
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
          titre={CODE.tutoriel.titre}
          texte={CODE.tutoriel.texte}
          onSuivant={() => p.suivant()}
        />
      );

    case "appareils":
    case "code":
      return (
        <EcranDeCaptureWhatsApp
          {...commun}
          ecran={ecran}
          capture={CAPTURES_PAR_CODE[ecran]}
          onSuivant={() => p.suivant()}
        />
      );

    case "numero":
      // Deux codes n'ont pas abouti : on n'en demande pas un troisième.
      if (!codesPermis) {
        return (
          <EcranDeParcours
            {...commun}
            cle="attendre"
            titre={CODE.attendre.titre}
            second={plusTard}
          >
            <CarteDEchec
              cadre={CODE.attendre.cadre}
              echec={{ message: CODE.attendre.message }}
            />
          </EcranDeParcours>
        );
      }
      // Le passage : le numéro est celui du canal, il ne se saisit pas.
      if (passage) {
        return (
          <EcranDeParcours
            {...commun}
            formulaire
            titre={PASSAGE.numero.titre}
            texte={`${PASSAGE.numero.texte} ${passage.numero}.`}
            action={{
              mot: CODE.numero.recevoir,
              enCours: enRoute,
              onClick: recevoirLeCode,
            }}
            second={plusTard}
          >
            <MotDeRelvo>{PASSAGE.numero.promesse}</MotDeRelvo>
          </EcranDeParcours>
        );
      }
      return (
        <EcranDeParcours
          {...commun}
          formulaire
          titre={CODE.numero.titre}
          texte={CODE.numero.texte}
          action={{
            mot: CODE.numero.recevoir,
            enCours: enRoute,
            eteint: numero.replace(/\D/g, "").length < 9,
            onClick: recevoirLeCode,
          }}
          second={plusTard}
        >
          <Champ
            label={CODE.numero.champ}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="go"
            placeholder={CODE.numero.exemple}
            value={numero}
            erreur={refus}
            onChange={(e) => {
              setRefus(null);
              setNumero(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") recevoirLeCode();
            }}
          />
          <MotDeRelvo>{CODE.numero.promesse}</MotDeRelvo>
        </EcranDeParcours>
      );

    case "saisie": {
      if (!code) return null;
      // Le code a expiré, ou WhatsApp l'a refusé : un autre, s'il en reste un.
      const unAutre =
        expire && !code.dernier
          ? {
              mot: CODE.saisie.autre,
              enCours: enRoute,
              onClick: recevoirLeCode,
            }
          : undefined;
      return (
        <EcranDeParcours
          {...commun}
          formulaire
          // On ne revient pas d'un code demandé : il compte déjà.
          onRetour={undefined}
          titre={expire ? CODE.echec.titre : CODE.saisie.titre}
          action={
            expire
              ? unAutre
              : { mot: CODE.saisie.ouvrir, onClick: ouvrirWhatsApp }
          }
          second={expire ? plusTard : undefined}
        >
          <LeCodeASaisir
            code={code.valeur}
            copie={copie}
            onCopier={copier}
            expire={expire}
          >
            {expire ? null : (
              <p
                role="status"
                className="text-[14px] leading-5 font-bold text-relvo-texte"
              >
                {CODE.saisie.attente}
              </p>
            )}
          </LeCodeASaisir>
          {expire ? (
            <CarteDEchec
              cadre={code.dernier ? CODE.attendre.cadre : CODE.echec.cadre}
              echec={{
                message: code.dernier
                  ? CODE.attendre.message
                  : CODE.echec.message,
              }}
            />
          ) : (
            <MotDeRelvo>
              {CODE.saisie.appareil}
              {code.dernier ? ` ${CODE.saisie.dernier}` : null}
            </MotDeRelvo>
          )}
          {/* Le compte fait foi : l'écran se relit jusqu'à le voir relié. */}
          <PollRefresh intervalMs={3_000} />
        </EcranDeParcours>
      );
    }

    default:
      // Le passage : ce qui n'a pas bougé, et rien à enchaîner.
      if (passage) {
        return (
          <EcranDeParcours
            {...commun}
            onRetour={undefined}
            onQuitter={p.croixQuiTermine}
            titre={PASSAGE.relie.titre}
            action={{
              mot: PASSAGE.relie.revenir,
              enCours: p.enCours,
              onClick: () => p.terminer(),
            }}
          >
            <PointsDeParcours
              points={PASSAGE.relie.faits.map((phrase) => ({
                Picto: CheckTrait,
                phrase,
              }))}
            />
          </EcranDeParcours>
        );
      }
      return (
        <EcranDeParcours
          {...commun}
          // Relié : on ne redemande pas de code, la croix termine.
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
        </EcranDeParcours>
      );
  }
}
