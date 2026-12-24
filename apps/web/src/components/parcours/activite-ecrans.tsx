"use client";

import { useRef, useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { ChoixDeCouleur } from "@/components/activites/choix-de-couleur";
import {
  ChampDeDossier,
  GrilleDIcones,
  IconeDeDossier,
} from "@/components/activites/saisie-de-dossier";
import { Champ, CHAMP, NOM_DE_CHAMP } from "@/components/shared/champ";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import {
  LigneAjouter,
  puceAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import { ChatTrait, EnvelopeTrait, InfoTrait } from "@/components/shared/picto";
import { BarreRecherche } from "@/components/shared/recherche";
import { SubjectRow } from "@/components/shared/subject-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { couleurActivite, PREFIXE_COULEUR_ACTIVITE } from "@/lib/activites";
import { iconeDuDossierEcrit } from "@/lib/folders";
import {
  adressesARelier,
  ajouterLeMot,
  basculerLeMetier,
  type BrouillonDActivite,
  type ChoixDuMetier,
  dossierAAjouter,
  type DossierDuBrouillon,
  type MessageriesReliees,
  type MetierPropose,
  metierPlein,
  metiersTrouves,
  MOT_DU_METIER_MAX,
  motAAjouter,
  MOTS_DE_L_ACTIVITE as MOTS,
  NOM_D_ACTIVITE_MAX,
  NOM_DE_DOSSIER_MAX,
  numeroEcrit,
  retirerLeMot,
  SANS_METIER,
} from "@/lib/parcours-activite";
import { cn } from "@/lib/utils";

// LES ÉCRANS DE « CRÉER UNE ACTIVITÉ » (M46.4, planches `B-Activite-*`) — ce
// que chacun règle, sous son titre. Aucun ne sait où le parcours en est : ils
// reçoivent le brouillon et disent ce qui change (`creer-une-activite.tsx`
// tient l'état, `lib/parcours-activite.ts` les règles).

type Changer = (suite: Partial<BrouillonDActivite>) => void;

const NOM_DE_GROUPE = cn(NOM_DE_CHAMP, "justify-start");

// ── 1. Son nom ───────────────────────────────────────────────────────────────

export function EcranDuNom({
  nom,
  refus,
  onNom,
  onValider,
}: {
  nom: string;
  /** Pourquoi le nom est refusé, ou rien. */
  refus: string | null;
  onNom: (nom: string) => void;
  /** La touche « Suivant » du clavier : l'écran d'après, quand le nom tient. */
  onValider?: () => void;
}) {
  return (
    <Champ
      label={MOTS.nom.champ}
      value={nom}
      onChange={(e) => onNom(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !onValider) return;
        e.preventDefault();
        onValider();
      }}
      maxLength={NOM_D_ACTIVITE_MAX}
      enterKeyHint="next"
      autoComplete="off"
      // Des exemples à lire, pas des noms tout faits : c'est le sien qu'on écrit.
      aide={MOTS.nom.exemple}
      erreur={refus}
      className="flex-none"
    />
  );
}

// ── 2. Sa couleur ────────────────────────────────────────────────────────────

/** Ce que l'aperçu montre : un sujet d'exemple, ouvert depuis quelques jours. */
export type Apercu = {
  tache: string;
  jour: string;
  sujet: string;
  depuis: string;
};

export function EcranDeLaCouleur({
  couleur,
  dejaPrises,
  apercu,
  onCouleur,
}: {
  couleur: string;
  /** Les couleurs que portent déjà les activités du compte : elles se voient, sans se prendre. */
  dejaPrises?: readonly string[];
  apercu: Apercu;
  onCouleur: (cle: string) => void;
}) {
  const teinte = couleurActivite(couleur) ?? "var(--contour)";
  return (
    <>
      <ChoixDeCouleur
        nom={MOTS.couleur.groupe}
        couleur={couleur}
        dejaPrises={dejaPrises}
        onCouleur={onCouleur}
        className="flex-none px-1"
      />

      {/* L'aperçu : la ligne d'une tâche et celle d'un sujet, à sa couleur.
          Un exemple, rien qui se touche. */}
      <div className="flex flex-none flex-col gap-1.5" aria-hidden>
        <p className={NOM_DE_GROUPE}>{MOTS.couleur.apercu}</p>
        <div className="verre flex overflow-hidden rounded-(--rayon-ligne)">
          <span className="w-1.5 flex-none" style={{ background: teinte }} />
          <div className="flex min-w-0 flex-1 items-start gap-1 py-2 pr-3">
            <span className="flex size-11 flex-none items-center justify-center">
              <span className="size-[22px] rounded-(--rayon-case) border-2 border-contour bg-white" />
            </span>
            <div className="min-w-0 flex-1 py-[3px]">
              <div className="flex items-baseline gap-2.5">
                <p className="min-w-0 flex-1 text-[15px] leading-5 font-bold text-encre">
                  {apercu.tache}
                </p>
                <span className="chiffre flex-none text-[13px] leading-5 font-bold text-secondaire">
                  {apercu.jour}
                </span>
              </div>
              <span
                className="mt-0.5 inline-flex h-[22px] items-center rounded-[6px] px-2 text-[12px] font-bold text-encre"
                style={{
                  background: `color-mix(in srgb, ${teinte} 14%, transparent)`,
                }}
              >
                {apercu.sujet}
              </span>
            </div>
          </div>
        </div>
        <SubjectRow
          linkable={false}
          data={{
            id: "apercu",
            reference: "",
            title: apercu.sujet,
            folderColor: `${PREFIXE_COULEUR_ACTIVITE}${couleur}`,
            contactName: "Atelier Lumen",
            boite: "contact@exemple.fr",
            status: "open",
            openedAt: apercu.depuis,
            urgent: false,
            isNew: false,
            moved: false,
            taskDone: 2,
            taskTotal: 5,
            suggestionCount: 0,
            unreadCount: 0,
            waitingForReply: false,
            resolutionSuggested: false,
          }}
        />
      </div>
    </>
  );
}

// ── 3. Son métier ────────────────────────────────────────────────────────────

const PUCE_DE_METIER =
  "flex h-10 flex-none items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold transition-transform duration-(--dur-presse) enabled:active:translate-y-px disabled:opacity-45";

/**
 * SON MÉTIER, EN UN OU PLUSIEURS MOTS : les métiers proposés sont des puces
 * qu'on prend et qu'on rend ; les mots qu'on ajoute soi-même s'y rangent, pris
 * d'office, et se retirent d'un toucher. Six au plus.
 */
export function EcranDuMetier({
  metiers,
  choix,
  changer,
  dansUneFeuille = false,
}: {
  metiers: readonly MetierPropose[];
  choix: ChoixDuMetier;
  /** Il ne règle que le métier : c'est tout ce qu'il change. */
  changer: (choix: ChoixDuMetier) => void;
  /**
   * Dans la feuille « Modifier l'activité » (M45.12) : pas de recherche — son
   * clavier recouvrirait la feuille —, un mot s'ajoute dans un champ qu'on
   * ouvre ; et « Ce n'est pas un métier » devient une puce : le parcours, lui,
   * en fait l'autre bouton de son écran.
   */
  dansUneFeuille?: boolean;
}) {
  const [recherche, setRecherche] = useState("");
  // Dans la feuille : le champ où l'on écrit son mot, ouvert ou non.
  const [ouvert, setOuvert] = useState(false);
  const [mot, setMot] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const trouves = metiersTrouves(metiers, recherche);
  const plein = metierPlein(choix);
  const nouveau = motAAjouter(choix, recherche, metiers);
  // Sur le blanc d'une feuille, le verre ne se voit pas : la puce a son fond.
  const libre = dansUneFeuille
    ? "bg-fond-puce text-encre-feuille"
    : "verre text-encre";
  const PRISE = "bg-relvo text-white";

  /** Ce qu'on cherchait devient un mot — ou prend le seul métier trouvé. */
  function valider() {
    if (nouveau || trouves.length === 1) {
      changer(ajouterLeMot(choix, nouveau ?? trouves[0]!.nom, metiers));
      setRecherche("");
    }
  }
  function ajouter() {
    if (!mot.trim()) return;
    changer(ajouterLeMot(choix, mot, metiers));
    setMot("");
  }

  return (
    <>
      {dansUneFeuille ? null : (
        <BarreRecherche
          ref={champ}
          value={recherche}
          onValueChange={setRecherche}
          onSubmit={valider}
          enterKeyHint="done"
          maxLength={MOT_DU_METIER_MAX}
          placeholder={MOTS.metier.chercher}
          label={MOTS.metier.chercher}
          className="flex-none"
        />
      )}
      <div
        role="group"
        aria-label={MOTS.metier.titre}
        className="flex flex-none flex-wrap gap-2"
      >
        {trouves.map((m) => {
          const pris = choix.metiers.includes(m.cle);
          return (
            <button
              key={m.cle}
              type="button"
              aria-pressed={pris}
              disabled={plein && !pris}
              onClick={() => changer(basculerLeMetier(choix, m.cle))}
              className={cn(PUCE_DE_METIER, pris ? PRISE : libre)}
            >
              {m.nom}
            </button>
          );
        })}
        {/* Ses mots à lui : pris d'office, un toucher les retire. */}
        {choix.mots.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed
            aria-label={`Retirer ${m}`}
            onClick={() => changer(retirerLeMot(choix, m))}
            className={cn(PUCE_DE_METIER, PRISE, "pr-2.5")}
          >
            {m}
            <X aria-hidden className="size-4" strokeWidth={2.6} />
          </button>
        ))}
        <button
          type="button"
          disabled={plein}
          // Ce qu'on a écrit s'ajoute ; sinon, la puce mène là où l'on écrit.
          onClick={() => {
            if (dansUneFeuille) setOuvert((o) => !o);
            else if (nouveau) valider();
            else champ.current?.focus();
          }}
          className={cn(
            puceAjouterClasses,
            "h-10 text-[14px] text-relvo-texte disabled:opacity-45",
            dansUneFeuille &&
              ouvert &&
              "border-solid border-relvo bg-relvo-pale",
          )}
        >
          <Plus aria-hidden className="size-4" strokeWidth={2.6} />
          {nouveau && !dansUneFeuille
            ? `Ajouter « ${nouveau} »`
            : MOTS.metier.ajouter}
        </button>
        {dansUneFeuille ? (
          <button
            type="button"
            aria-pressed={choix.sansMetier}
            onClick={() =>
              changer(
                choix.sansMetier
                  ? { ...choix, sansMetier: false }
                  : SANS_METIER,
              )
            }
            className={cn(PUCE_DE_METIER, choix.sansMetier ? PRISE : libre)}
          >
            {MOTS.metier.sans}
          </button>
        ) : null}
      </div>
      {plein ? (
        <p className="flex-none px-1 text-[13px] leading-[19px] text-secondaire">
          {MOTS.metier.plein}
        </p>
      ) : trouves.length === 0 && recherche.trim() ? (
        <p className="flex-none px-1 text-[13px] leading-[19px] text-secondaire">
          {MOTS.metier.aucunTrouve}
        </p>
      ) : null}
      {dansUneFeuille && ouvert && !plein ? (
        <div className="flex flex-none items-end gap-2">
          <Champ
            label={MOTS.metier.ecrire}
            value={mot}
            onChange={(e) => setMot(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              // Dans un formulaire : Entrée ajoute le mot, elle n'enregistre pas.
              e.preventDefault();
              ajouter();
            }}
            maxLength={MOT_DU_METIER_MAX}
            enterKeyHint="done"
            autoComplete="off"
          />
          <Button
            type="button"
            size="icon"
            aria-label={MOTS.metier.ajouter}
            disabled={!mot.trim()}
            onClick={ajouter}
            className="size-13 flex-none rounded-(--rayon-bloc)"
          >
            <Plus aria-hidden className="size-5" strokeWidth={2.4} />
          </Button>
        </div>
      ) : null}
    </>
  );
}

// ── 4. Sa messagerie ─────────────────────────────────────────────────────────

const LIGNE_DE_MESSAGERIE =
  "verre flex min-h-14 w-full items-center gap-3 rounded-(--rayon-bloc) px-4 text-left";

function ARelier() {
  return (
    <span className="flex h-6 flex-none items-center rounded-full bg-attente-fond px-[9px] text-[11.5px] font-extrabold text-attente-texte">
      {MOTS.messagerie.aRelier}
    </span>
  );
}

/** Une messagerie DÉJÀ RELIÉE : elle sert l'activité, ou non — un interrupteur. */
function LigneReliee({
  icone,
  nom,
  chiffre = false,
  sert,
  onSert,
}: {
  icone: React.ReactNode;
  nom: string;
  /** Un numéro : en chiffres alignés. */
  chiffre?: boolean;
  sert: boolean;
  onSert: (sert: boolean) => void;
}) {
  return (
    <div className={cn(LIGNE_DE_MESSAGERIE, "py-2")}>
      {icone}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-[15px] leading-5 font-bold",
            chiffre && "chiffre",
          )}
        >
          {nom}
        </span>
        <span className="flex items-center gap-1 text-[12px] leading-[17px] font-bold text-fait-texte">
          <Check aria-hidden className="size-3" strokeWidth={3.2} />
          {MOTS.messagerie.dejaRelie}
        </span>
      </span>
      <Switch
        aria-label={MOTS.messagerie.sert(nom)}
        checked={sert}
        onCheckedChange={onSert}
      />
    </div>
  );
}

export function EcranDeLaMessagerie({
  adresses,
  saisie,
  refus,
  numero,
  whatsapp,
  relie,
  plusieurs,
  onSaisie,
  onAjouter,
  onReprendre,
  onBrancher,
  changer,
}: {
  /** Ce qui sert l'activité : des boîtes déjà reliées, des adresses notées. */
  adresses: readonly string[];
  /** L'adresse en cours de saisie. */
  saisie: string;
  /** Pourquoi elle est refusée, ou rien. */
  refus: string | null;
  numero: string;
  /** WhatsApp, déjà relié, sert l'activité. */
  whatsapp: boolean;
  relie: MessageriesReliees;
  /** Le compte a déjà une activité : une messagerie peut en servir plusieurs. */
  plusieurs: boolean;
  onSaisie: (saisie: string) => void;
  /** Note l'adresse en cours, et en propose une autre. */
  onAjouter: () => void;
  /** Reprend une adresse notée dans le champ : la corriger, ou l'effacer. */
  onReprendre: (adresse: string) => void;
  /** Une boîte déjà reliée sert l'activité, ou ne la sert plus. */
  onBrancher: (adresse: string, sert: boolean) => void;
  changer: Changer;
}) {
  const numeroValide = numeroEcrit(numero) !== null;
  return (
    <>
      <section className="flex flex-none flex-col gap-2">
        <p className={NOM_DE_GROUPE}>{MOTS.messagerie.adresses}</p>
        {/* Ce que le compte a déjà relié se branche d'un interrupteur. */}
        {relie.adresses.map((a) => (
          <LigneReliee
            key={a}
            icone={<EnvelopeTrait aria-hidden className="size-5 flex-none" />}
            nom={a}
            sert={adresses.includes(a)}
            onSert={(sert) => onBrancher(a, sert)}
          />
        ))}
        {/* Ce qu'on note ici : à relier ensuite. La ligne se reprend d'un toucher. */}
        {adressesARelier(adresses, relie).map((a) => (
          <button
            key={a}
            type="button"
            aria-label={`Modifier ${a}`}
            onClick={() => onReprendre(a)}
            className={LIGNE_DE_MESSAGERIE}
          >
            <EnvelopeTrait aria-hidden className="size-5 flex-none" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-bold">
              {a}
            </span>
            <ARelier />
          </button>
        ))}
        <div>
          <div className="relative">
            <EnvelopeTrait
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
            />
            <Input
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-label={MOTS.messagerie.adresse}
              aria-invalid={refus ? true : undefined}
              placeholder="contact@exemple.fr"
              value={saisie}
              onChange={(e) => onSaisie(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onAjouter();
              }}
              className={cn(CHAMP, "h-14 pr-[60px] pl-[46px]")}
            />
            {/* CE QU'ON ÉCRIT SE VALIDE LÀ OÙ ON L'ÉCRIT : la touche du clavier,
                ou ce « + » au bout du champ, qui n'existe que s'il y a de quoi
                ajouter — pas une ligne plus bas, éteinte, qu'on ne relie pas
                au champ. */}
            {saisie.trim() ? (
              <button
                type="button"
                aria-label={MOTS.messagerie.ajouter}
                onClick={onAjouter}
                className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-relvo text-white transition-transform duration-(--dur-presse) active:scale-95"
              >
                <Plus aria-hidden className="size-5" strokeWidth={2.6} />
              </button>
            ) : null}
          </div>
          <p
            role={refus ? "alert" : undefined}
            className={cn(
              "px-1 pt-1.5 text-[12.5px] leading-[18px]",
              refus ? "font-semibold text-urgent-texte" : "text-secondaire",
            )}
          >
            {refus ?? MOTS.messagerie.aide}
          </p>
        </div>
      </section>

      <section className="flex flex-none flex-col gap-2">
        <p className={NOM_DE_GROUPE}>{MOTS.messagerie.numero}</p>
        {relie.whatsapp ? (
          // Déjà relié, et unique : il sert l'activité, ou non — le même
          // interrupteur que sur la fiche d'une activité.
          <LigneReliee
            icone={<ChatTrait aria-hidden className="size-5 flex-none" />}
            nom={relie.whatsapp}
            chiffre
            sert={whatsapp}
            onSert={(sert) => changer({ whatsapp: sert })}
          />
        ) : (
          <div className="relative">
            <ChatTrait
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
            />
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="off"
              enterKeyHint="done"
              aria-label={MOTS.messagerie.numero}
              placeholder={MOTS.messagerie.ecrireLeNumero}
              value={numero}
              onChange={(e) => changer({ numero: e.target.value })}
              className={cn(CHAMP, "chiffre h-14 pr-[92px] pl-[46px]")}
            />
            {numeroValide ? (
              <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2">
                <ARelier />
              </span>
            ) : null}
          </div>
        )}
      </section>

      {plusieurs ? (
        <p className="verre flex flex-none items-start gap-2.5 rounded-(--rayon-bloc) px-4 py-3 text-[13px] leading-[19px] text-secondaire">
          <InfoTrait aria-hidden className="mt-px size-[18px] flex-none" />
          {MOTS.messagerie.plusieurs}
        </p>
      ) : null}
    </>
  );
}

// ── 5. Ses dossiers ──────────────────────────────────────────────────────────

export function EcranDesDossiers({
  dossiers,
  couleur,
  changer,
}: {
  dossiers: readonly DossierDuBrouillon[];
  /** La couleur de l'activité, sa clé. */
  couleur: string;
  changer: Changer;
}) {
  const teinte = couleurActivite(couleur) ?? "var(--contour)";
  // La feuille ouverte : l'icône d'un dossier (son rang), ou un nouveau.
  const [icone, setIcone] = useState<number | null>(null);
  const [ajout, setAjout] = useState(false);
  const [nouveau, setNouveau] = useState<{
    nom: string;
    icone: string | null;
  }>({ nom: "", icone: null });
  const [refus, setRefus] = useState<string | null>(null);
  const vise = icone === null ? null : (dossiers[icone] ?? null);
  // Le dossier nommé pendant que sa feuille se ferme.
  const [dernier, setDernier] = useState<DossierDuBrouillon | null>(null);
  const montre = vise ?? dernier;

  function ajouter(e: React.FormEvent) {
    e.preventDefault();
    const r = dossierAAjouter(dossiers, {
      ...nouveau,
      icone: iconeDuDossierEcrit(nouveau.nom, nouveau.icone),
    });
    if ("refus" in r) {
      setRefus(r.refus);
      return;
    }
    changer({ dossiers: [...dossiers, r.dossier] });
    setAjout(false);
  }

  return (
    <>
      <div className="flex flex-none flex-col gap-1.5">
        {dossiers.map((d, i) => {
          return (
            <div
              key={d.nom}
              className="verre flex h-[54px] items-center gap-1 rounded-(--rayon-bloc) pr-1 pl-2"
            >
              <button
                type="button"
                aria-label={`Changer l’icône de ${d.nom}`}
                onClick={() => {
                  setDernier(d);
                  setIcone(i);
                }}
                className="relative grid size-11 flex-none place-items-center"
              >
                <span
                  aria-hidden
                  className="grid size-9 place-items-center rounded-[10px] text-white"
                  style={{ background: teinte }}
                >
                  <IconeDeDossier cle={d.icone} className="size-[18px]" />
                </span>
                <span
                  aria-hidden
                  className="absolute right-0.5 bottom-0.5 grid size-4 place-items-center rounded-full bg-white text-encre shadow-[0_0_0_1px_var(--filet-plein)]"
                >
                  <ChevronDown className="size-3" strokeWidth={3} />
                </span>
              </button>
              <span className="min-w-0 flex-1 truncate pl-1 text-base font-bold">
                {d.nom}
              </span>
              <button
                type="button"
                aria-label={`Retirer ${d.nom}`}
                onClick={() =>
                  changer({ dossiers: dossiers.filter((_, j) => j !== i) })
                }
                className="grid size-11 flex-none place-items-center text-secondaire"
              >
                <X className="size-[18px]" strokeWidth={2.4} />
              </button>
            </div>
          );
        })}
        <LigneAjouter
          onClick={() => {
            setNouveau({ nom: "", icone: null });
            setRefus(null);
            setAjout(true);
          }}
        >
          {MOTS.dossiers.ajouter}
        </LigneAjouter>
      </div>

      <Sheet open={vise !== null} onOpenChange={(o) => !o && setIcone(null)}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetDescription className="sr-only">
            Choisissez l’icône du dossier.
          </SheetDescription>
          <div className="flex flex-col gap-3.5">
            <TeteDeFeuille titre={`Icône de « ${montre?.nom ?? ""} »`} />
            <GrilleDIcones
              prise={montre?.icone ?? null}
              couleur={teinte}
              retirable={false}
              onChoisir={(cle) => {
                if (icone === null) return;
                changer({
                  dossiers: dossiers.map((d, j) =>
                    j === icone ? { ...d, icone: cle } : d,
                  ),
                });
                setDernier(vise ? { ...vise, icone: cle } : null);
                setIcone(null);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={ajout} onOpenChange={setAjout}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="overflow-y-auto"
        >
          <SheetDescription className="sr-only">
            Donnez un nom au dossier et choisissez son icône.
          </SheetDescription>
          <form onSubmit={ajouter} className="flex flex-col gap-3.5">
            <TeteDeFeuille titre={MOTS.dossiers.nouveau} />
            <div>
              <ChampDeDossier
                nom={nouveau.nom}
                onNom={(nom) => {
                  setNouveau((n) => ({ ...n, nom }));
                  setRefus(null);
                }}
                icone={iconeDuDossierEcrit(nouveau.nom, nouveau.icone)}
                couleur={teinte}
                libelle={MOTS.dossiers.nomDuDossier}
                max={NOM_DE_DOSSIER_MAX}
              />
              {refus ? (
                <p
                  role="alert"
                  className="px-1 pt-1.5 text-[12.5px] leading-[18px] font-semibold text-urgent-texte"
                >
                  {refus}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-[12px] leading-4 font-bold text-secondaire">
                {MOTS.dossiers.icone}
              </p>
              <GrilleDIcones
                prise={iconeDuDossierEcrit(nouveau.nom, nouveau.icone)}
                couleur={teinte}
                retirable={false}
                onChoisir={(cle) => setNouveau((n) => ({ ...n, icone: cle }))}
              />
            </div>
            <Button type="submit" disabled={!nouveau.nom.trim()}>
              <Plus aria-hidden className="size-5" strokeWidth={2.4} />
              {MOTS.dossiers.ajouterLeDossier}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ── 6. Elle est prête ────────────────────────────────────────────────────────

export function EcranDeLaFin({ lignes }: { lignes: readonly string[] }) {
  return (
    <>
      <ul className="flex flex-none flex-col gap-2.5 px-1">
        {lignes.map((l) => (
          <li
            key={l}
            className="flex items-start gap-2.5 text-[15px] leading-[21px] font-bold"
          >
            <Check
              aria-hidden
              className="mt-0.5 size-[18px] flex-none text-relvo"
              strokeWidth={2.8}
            />
            {l}
          </li>
        ))}
      </ul>
      <p className="mt-auto flex-none px-1 text-[13px] leading-[19px] text-secondaire">
        {MOTS.prete.plusTard}
      </p>
    </>
  );
}
