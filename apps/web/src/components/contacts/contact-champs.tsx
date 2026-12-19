"use client";

import { Plus, X } from "lucide-react";
import { Champ, NOM_DE_CHAMP } from "@/components/shared/champ";
import {
  type ActiviteDeContact,
  pointsDActivite,
  type RoleDeContact,
  ROLES,
} from "@/lib/contacts";
import {
  basculer,
  type RefusDeSaisie,
  type SaisieDeContact,
} from "@/lib/contact-saisie";
import { cn } from "@/lib/utils";

// LES CHAMPS D'UN CONTACT (M44.8, planches `M-Contact-Modifier`,
// `M-Contact-Nouveau`) — les mêmes dans l'écran qui modifie et dans la feuille
// qui crée : prénom et nom côte à côte, l'entreprise, le rôle en puces (une
// seule se prend), l'activité en puces à son point de couleur (plusieurs se
// prennent), puis les adresses et les numéros. Une puce est un bouton qui
// s'enfonce (`aria-pressed`), jamais une case ni un bouton radio dessinés à la
// main : celle du rôle se lâche d'un second toucher. Un champ est le champ nommé de
// toutes les pages (`shared/champ.tsx`). Ce que le formulaire tient et refuse
// vit dans `lib/contact-saisie.ts`.

const PUCE =
  "flex h-10 flex-none items-center rounded-full text-[13.5px] transition-transform duration-(--dur-presse) active:translate-y-px";
const PUCE_LIBRE =
  "border-[1.5px] border-contour-clair bg-white font-bold text-encre-feuille";

export function ChampsDeContact({
  saisie,
  onChange,
  refus,
  activites,
  avecRole = false,
  plusieurs = false,
}: {
  saisie: SaisieDeContact;
  onChange: (saisie: SaisieDeContact) => void;
  /** Ce qui est refusé, une fois qu'on a voulu enregistrer. */
  refus: RefusDeSaisie | null;
  /** Les activités du compte ; aucune, et le groupe ne se montre pas. */
  activites: ActiviteDeContact[];
  /** Le rôle se corrige sur une fiche qui existe ; on ne le demande pas à la création. */
  avecRole?: boolean;
  /** Plusieurs adresses, plusieurs numéros : « Ajouter un e-mail ». */
  plusieurs?: boolean;
}) {
  const poser = (champs: Partial<SaisieDeContact>) =>
    onChange({ ...saisie, ...champs });
  const points = pointsDActivite(activites);

  return (
    <>
      <div className="flex gap-3">
        <Champ
          label="Prénom"
          value={saisie.firstName}
          onChange={(e) => poser({ firstName: e.target.value })}
          placeholder="Prénom"
          autoComplete="off"
          maxLength={80}
        />
        <Champ
          label="Nom"
          value={saisie.lastName}
          onChange={(e) => poser({ lastName: e.target.value })}
          placeholder="Nom"
          autoComplete="off"
          maxLength={80}
          erreur={refus?.lastName}
        />
      </div>

      <Champ
        label="Entreprise"
        value={saisie.company}
        onChange={(e) => poser({ company: e.target.value })}
        placeholder="Facultatif"
        autoComplete="off"
        maxLength={120}
      />

      {avecRole ? (
        <div role="group" aria-label="Rôle">
          <p className={NOM_DE_CHAMP}>Rôle</p>
          <div className="flex flex-wrap gap-1.5">
            {ROLES.map(({ role, mot }) => {
              const pris = saisie.role === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={pris}
                  // Reprendre la puce prise la lâche : aucun de ces rôles.
                  onClick={() =>
                    poser({ role: pris ? null : (role as RoleDeContact) })
                  }
                  className={cn(
                    PUCE,
                    "px-3.5",
                    pris ? "bg-relvo font-extrabold text-white" : PUCE_LIBRE,
                  )}
                >
                  {mot}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {activites.length > 0 ? (
        <div role="group" aria-label="Activité">
          <p className={NOM_DE_CHAMP}>Activité</p>
          <div className="flex flex-wrap gap-1.5">
            {activites.map((a) => {
              const prise = saisie.activites.includes(a.id);
              const couleur = points.find((p) => p.nom === a.name)?.couleur;
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={prise}
                  onClick={() =>
                    poser({ activites: basculer(saisie.activites, a.id) })
                  }
                  className={cn(
                    PUCE,
                    "gap-1.5 pr-2.5 pl-2 text-[13px]",
                    prise
                      ? "border-2 font-extrabold text-encre-feuille"
                      : PUCE_LIBRE,
                  )}
                  style={
                    prise && couleur
                      ? {
                          borderColor: couleur,
                          background: `color-mix(in srgb, ${couleur} 12%, white)`,
                        }
                      : undefined
                  }
                >
                  <span
                    aria-hidden
                    className="size-2.5 flex-none rounded-full"
                    style={{ background: couleur }}
                  />
                  {a.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <Coordonnees
        mot="E-mail"
        ajouter="Ajouter un e-mail"
        valeurs={saisie.emails}
        onChange={(emails) => poser({ emails })}
        refus={refus?.emails}
        plusieurs={plusieurs}
        type="email"
        inputMode="email"
        autoCapitalize="none"
        placeholder="nom@exemple.fr"
      />
      <Coordonnees
        mot="Téléphone"
        ajouter="Ajouter un téléphone"
        valeurs={saisie.phones}
        onChange={(phones) => poser({ phones })}
        plusieurs={plusieurs}
        type="tel"
        inputMode="tel"
        placeholder="06 12 34 56 78"
      />
    </>
  );
}

/** Une coordonnée, ou plusieurs : la principale d'abord, les autres se retirent. */
function Coordonnees({
  mot,
  ajouter,
  valeurs,
  onChange,
  refus,
  plusieurs,
  ...champ
}: {
  mot: string;
  ajouter: string;
  valeurs: string[];
  onChange: (valeurs: string[]) => void;
  refus?: (string | null)[];
  plusieurs: boolean;
} & Pick<
  React.ComponentProps<"input">,
  "type" | "inputMode" | "autoCapitalize" | "placeholder"
>) {
  return (
    <div className="flex flex-col gap-2.5">
      {valeurs.map((valeur, i) => {
        const nom = i === 0 ? mot : `${mot} ${i + 1}`;
        return (
          <div key={i} className="flex items-end gap-1.5">
            <Champ
              label={nom}
              value={valeur}
              onChange={(e) =>
                onChange(valeurs.map((v, j) => (j === i ? e.target.value : v)))
              }
              autoComplete="off"
              maxLength={120}
              erreur={refus?.[i]}
              {...champ}
            />
            {i > 0 ? (
              <button
                type="button"
                onClick={() => onChange(valeurs.filter((_, j) => j !== i))}
                aria-label={`Retirer ${nom}`}
                className={cn(
                  "grid size-13 flex-none place-items-center text-secondaire active:text-encre",
                  refus?.[i] && "self-center",
                )}
              >
                <X className="size-5" strokeWidth={2.2} />
              </button>
            ) : null}
          </div>
        );
      })}
      {plusieurs ? (
        <button
          type="button"
          onClick={() => onChange([...valeurs, ""])}
          className="-mt-1.5 flex h-10 items-center gap-1.5 self-start px-1.5 text-[14px] font-bold text-relvo-texte"
        >
          <Plus aria-hidden className="size-[18px]" strokeWidth={2.4} />
          {ajouter}
        </button>
      ) : null}
    </div>
  );
}
