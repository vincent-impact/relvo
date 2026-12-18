"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { puceAjouterClasses } from "@/components/shared/ligne-ajouter";
import { Folder } from "@/components/shared/picto";
import { listInterlocuteursAction } from "@/server/actions/contacts";
import { createSubjectAction } from "@/server/actions/subjects";
import { couleurActivite } from "@/lib/activites";
import { initialsFor } from "@/lib/display";
import { folderVisual } from "@/lib/folders";
import {
  type InterlocuteurPossible,
  activiteDuNouveauSujet,
  dossierDuNouveauSujet,
  interlocuteursTrouves,
  nouveauSujet,
} from "@/lib/sujet-nouveau";
import type { ActiviteDeSujets } from "@/lib/sujets";
import { cn } from "@/lib/utils";

// « NOUVEAU SUJET » (M39.9, planches `S-Creer-Sujet`, `S-Creer-Sujet-Choix`) —
// la feuille du bas qui ouvre un sujet à la main : l'intitulé, puis une rangée
// de puces — SON ACTIVITÉ, un dossier de cette activité, un interlocuteur,
// l'urgence. Seul l'intitulé est demandé. Une puce vide est en pointillé ;
// touchée, elle déplie son choix sous la rangée, et le choix la remplit.
//
// Les règles sont dans `lib/sujet-nouveau.ts` : l'activité proposée est celle
// qu'on regarde, changer d'activité retire le dossier, un compte à une seule
// activité ne la choisit pas.

/** Une puce de la rangée : 44 px, ce qu'on touche pour choisir. */
const PUCE =
  "flex h-11 max-w-full min-w-0 flex-none items-center rounded-full text-[13px] font-bold";
/** Remplie : le choix est fait, la puce le dit. */
const PUCE_PLEINE = cn(PUCE, "gap-2 bg-fond-puce px-3.5 text-encre-feuille");
/** Vide, elle invite — la puce « + … » commune. */
const PUCE_VIDE = cn(puceAjouterClasses, "max-w-full flex-none");
/** Son choix déplié, elle se cerne de violet. */
const PUCE_OUVERTE = cn(
  PUCE,
  "gap-1.5 border-[1.5px] border-relvo px-3.5 text-relvo-texte",
);

/** La carte d'un choix, et ses lignes de 50 px. */
const CHOIX =
  "-mt-1 overflow-hidden rounded-(--rayon-bloc) border border-filet";
const LIGNE =
  "flex h-[50px] w-full items-center gap-3 border-t border-filet px-3.5 text-left text-[15px] text-encre-feuille first:border-t-0";

type Panneau = "activite" | "dossier" | "interlocuteur";

function Rond({ pris }: { pris: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-5 flex-none rounded-full",
        pris ? "border-[6px] border-relvo" : "border-2 border-contour",
      )}
    />
  );
}

function Ligne({
  pris,
  onChoisir,
  tuile,
  children,
}: {
  pris: boolean;
  onChoisir: () => void;
  /** Ce qui précède le nom, dans 30 px — vide pour « Sans… ». */
  tuile?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={pris}
      onClick={onChoisir}
      className={cn(LIGNE, pris ? "font-bold" : "font-semibold")}
    >
      <Rond pris={pris} />
      <span
        aria-hidden
        className="grid size-[30px] flex-none place-items-center"
      >
        {tuile}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

export function NouveauSujet({
  open,
  onOpenChange,
  activites,
  regardee,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Les activités du compte, avec leurs dossiers. */
  activites: readonly ActiviteDeSujets[];
  /** L'activité dont la page montre les sujets — aucune sous « Toutes ». */
  regardee: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [intitule, setIntitule] = useState("");
  const [choisie, setChoisie] = useState<string | null>(null);
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [interlocuteur, setInterlocuteur] =
    useState<InterlocuteurPossible | null>(null);
  const [urgent, setUrgent] = useState(false);
  const [panneau, setPanneau] = useState<Panneau | null>(null);

  const { activite, aChoisir } = activiteDuNouveauSujet({
    activites,
    regardee,
    choisie,
  });
  const dossier = dossierDuNouveauSujet(activite, dossierId);
  const couleur = couleurActivite(activite?.color) ?? "var(--contour)";
  const IconeDuDossier = dossier?.icon
    ? folderVisual({ icon: dossier.icon }).icon
    : Folder;
  const basculer = (p: Panneau) =>
    setPanneau((ouvert) => (ouvert === p ? null : p));

  const pret = nouveauSujet({
    intitule,
    activite,
    dossierId,
    interlocuteurId: interlocuteur?.id ?? null,
    urgent,
  });

  function creer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret) return;
    startTransition(async () => {
      const res = await createSubjectAction(pret);
      if (res.ok) {
        toast.success("Sujet créé");
        onOpenChange(false);
        // On ouvre un sujet pour y travailler : sa fiche vient aussitôt.
        router.push(`/sujets/${res.data.id}`);
      } else toast.error(res.message);
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="overflow-y-auto"
      >
        <SheetDescription className="sr-only">
          Donnez un intitulé, puis créez le sujet.
        </SheetDescription>
        <form onSubmit={creer} className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-[20px] leading-[26px] font-extrabold text-encre-feuille">
              Nouveau sujet
            </SheetTitle>
            <SheetClose
              type="button"
              aria-label="Fermer"
              className="grid size-11 flex-none place-items-center rounded-full bg-fond-puce text-encre-feuille"
            >
              <X className="size-5" strokeWidth={2.4} />
            </SheetClose>
          </div>

          {/* L'intitulé. Pas de mise au point d'office : dans une feuille du
              bas, le clavier d'un téléphone la recouvrirait en s'ouvrant. */}
          <input
            value={intitule}
            onChange={(e) => setIntitule(e.target.value)}
            placeholder="Intitulé du sujet"
            aria-label="Intitulé du sujet"
            maxLength={200}
            enterKeyHint="done"
            className="h-14 rounded-(--rayon-bloc) border-2 border-relvo bg-white px-3.5 text-[18px] font-bold text-encre-feuille outline-none placeholder:font-semibold placeholder:text-contour"
          />

          <div className="flex flex-wrap gap-2">
            {/* Son activité : toujours posée, elle se change. */}
            {activite && aChoisir ? (
              <button
                type="button"
                onClick={() => basculer("activite")}
                aria-expanded={panneau === "activite"}
                aria-label={`Activité : ${activite.name}. Changer`}
                className={cn(PUCE_PLEINE, "pr-3")}
              >
                <span
                  aria-hidden
                  className="size-3 flex-none rounded-full"
                  style={{ background: couleur }}
                />
                <span className="min-w-0 truncate">{activite.name}</span>
                <ChevronDown
                  aria-hidden
                  className="size-4 flex-none"
                  strokeWidth={2.4}
                />
              </button>
            ) : null}

            {/* Un dossier de CETTE activité, si elle en a. */}
            {activite && activite.dossiers.length > 0 ? (
              <button
                type="button"
                onClick={() => basculer("dossier")}
                aria-expanded={panneau === "dossier"}
                aria-label={
                  dossier ? `Dossier : ${dossier.name}. Changer` : undefined
                }
                className={cn(
                  panneau === "dossier"
                    ? PUCE_OUVERTE
                    : dossier
                      ? PUCE_PLEINE
                      : PUCE_VIDE,
                )}
              >
                {dossier ? (
                  <IconeDuDossier
                    aria-hidden
                    className="size-4 flex-none"
                    style={{ color: couleur }}
                  />
                ) : (
                  <Plus
                    aria-hidden
                    className="size-4 flex-none"
                    strokeWidth={2.4}
                  />
                )}
                <span className="min-w-0 truncate">
                  {dossier ? dossier.name : "Dossier"}
                </span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => basculer("interlocuteur")}
              aria-expanded={panneau === "interlocuteur"}
              aria-label={
                interlocuteur
                  ? `Interlocuteur : ${interlocuteur.name}. Changer`
                  : undefined
              }
              className={cn(
                panneau === "interlocuteur"
                  ? PUCE_OUVERTE
                  : interlocuteur
                    ? PUCE_PLEINE
                    : PUCE_VIDE,
              )}
            >
              {interlocuteur ? null : (
                <Plus
                  aria-hidden
                  className="size-4 flex-none"
                  strokeWidth={2.4}
                />
              )}
              <span className="min-w-0 truncate">
                {interlocuteur ? interlocuteur.name : "Interlocuteur"}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={urgent}
              onClick={() => setUrgent((u) => !u)}
              className={cn(
                PUCE,
                "px-3.5",
                urgent
                  ? "bg-urgent text-white"
                  : "bg-fond-puce text-encre-feuille",
              )}
            >
              Urgent
            </button>
          </div>

          {panneau === "activite" && activite ? (
            <div
              role="radiogroup"
              aria-label="Activité du sujet"
              className={CHOIX}
            >
              {activites.map((a) => (
                <Ligne
                  key={a.id}
                  pris={a.id === activite.id}
                  onChoisir={() => {
                    // Un dossier ne suit pas son sujet dans une autre activité.
                    if (a.id !== activite.id) setDossierId(null);
                    setChoisie(a.id);
                    setPanneau(null);
                  }}
                  tuile={
                    <span
                      className="size-3 rounded-full"
                      style={{
                        background:
                          couleurActivite(a.color) ?? "var(--contour)",
                      }}
                    />
                  }
                >
                  {a.name}
                </Ligne>
              ))}
            </div>
          ) : null}

          {panneau === "dossier" && activite ? (
            <div
              role="radiogroup"
              aria-label="Dossier du sujet"
              className={CHOIX}
            >
              <Ligne
                pris={!dossier}
                onChoisir={() => {
                  setDossierId(null);
                  setPanneau(null);
                }}
              >
                Sans dossier
              </Ligne>
              {activite.dossiers.map((d) => {
                const Icone = d.icon
                  ? folderVisual({ icon: d.icon }).icon
                  : Folder;
                return (
                  <Ligne
                    key={d.id}
                    pris={d.id === dossier?.id}
                    onChoisir={() => {
                      setDossierId(d.id);
                      setPanneau(null);
                    }}
                    tuile={
                      <span
                        className="grid size-[30px] place-items-center rounded-[9px] text-white"
                        style={{ background: couleur }}
                      >
                        <Icone className="size-4" />
                      </span>
                    }
                  >
                    {d.name}
                  </Ligne>
                );
              })}
            </div>
          ) : null}

          {panneau === "interlocuteur" ? (
            <ChoixDeLInterlocuteur
              actuel={interlocuteur}
              onChoisir={(c) => {
                setInterlocuteur(c);
                setPanneau(null);
              }}
            />
          ) : null}

          <Button
            type="submit"
            disabled={pending || !pret}
            className="font-extrabold"
          >
            <Plus aria-hidden className="size-5" strokeWidth={2.6} />
            Créer le sujet
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** Combien de contacts la liste montre : au-delà, on cherche. */
const INTERLOCUTEURS_MONTRES = 30;

/**
 * Le choix de l'interlocuteur : les contacts du compte, par nom, qu'une
 * recherche resserre. Ils ne se chargent qu'à l'ouverture du choix.
 */
function ChoixDeLInterlocuteur({
  actuel,
  onChoisir,
}: {
  actuel: InterlocuteurPossible | null;
  onChoisir: (contact: InterlocuteurPossible | null) => void;
}) {
  const [recherche, setRecherche] = useState("");
  const [contacts, setContacts] = useState<InterlocuteurPossible[] | null>(
    null,
  );
  useEffect(() => {
    let vivant = true;
    void listInterlocuteursAction().then((res) => {
      if (vivant) setContacts(res.ok ? res.data : []);
    });
    return () => {
      vivant = false;
    };
  }, []);

  const trouves = interlocuteursTrouves(contacts ?? [], recherche);

  return (
    <div className={CHOIX}>
      <div className="flex h-11 items-center gap-2 border-b border-filet px-3.5">
        <Search
          aria-hidden
          className="size-4 flex-none text-discret"
          strokeWidth={2.2}
        />
        {/* 16 px : en dessous, Safari zoome sur le champ. */}
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Chercher un contact"
          aria-label="Chercher un contact"
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-discret"
        />
      </div>
      <div
        role="radiogroup"
        aria-label="Interlocuteur du sujet"
        className="max-h-[200px] overflow-y-auto"
      >
        {recherche.trim() ? null : (
          <Ligne pris={!actuel} onChoisir={() => onChoisir(null)}>
            Sans interlocuteur
          </Ligne>
        )}
        {contacts === null ? (
          <p className="border-t border-filet px-3.5 py-3 text-[13px] text-discret">
            Chargement…
          </p>
        ) : trouves.length === 0 ? (
          <p className="border-t border-filet px-3.5 py-3 text-[13px] text-discret first:border-t-0">
            {contacts.length === 0
              ? "Aucun contact pour l'instant."
              : "Aucun contact à ce nom."}
          </p>
        ) : (
          trouves.slice(0, INTERLOCUTEURS_MONTRES).map((c) => (
            <Ligne
              key={c.id}
              pris={c.id === actuel?.id}
              onChoisir={() => onChoisir(c)}
              tuile={
                <span className="grid size-[30px] place-items-center rounded-full bg-relvo-pale text-[11px] font-extrabold text-relvo-texte">
                  {initialsFor(c.name) ?? "?"}
                </span>
              }
            >
              {c.name}
              {c.company && c.company !== c.name ? (
                <span className="font-semibold text-discret">
                  {" "}
                  · {c.company}
                </span>
              ) : null}
            </Ligne>
          ))
        )}
      </div>
    </div>
  );
}
