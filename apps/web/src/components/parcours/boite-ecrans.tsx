"use client";

import Image from "next/image";
import { WarningCircleTrait } from "@/components/shared/picto";
import {
  EcranDeParcours,
  type GesteDeParcours,
} from "@/components/parcours/ecran";
import { Checkbox } from "@/components/ui/checkbox";
import { couleurActivite } from "@/lib/activites";
import type { Parcours } from "@/lib/parcours";
import {
  CAPTURES_DE_GOOGLE,
  type EchecDeLaBoite,
  MOTS_DE_LA_BOITE as MOTS,
} from "@/lib/parcours-boite";

// LES ÉCRANS DE « RELIER UNE BOÎTE E-MAIL » (M46.5, planches `B-Email-*`) — ce
// que chacun montre sous son titre. Le premier dit ses trois étapes, dessinées. Aucun ne sait où en est le parcours :
// `relier-une-boite.tsx` les enchaîne et part chez Google ; `relier-a-nouveau.tsx`
// reprend les captures pour une boîte que le compte a déjà (M45.10). L'écran de la
// lecture, qui porte de vrais sujets, vit à part (`boite-lecture.tsx`).

/**
 * LES TROIS ÉTAPES du parcours, sur son premier écran : une vignette à main
 * levée chacune — la boîte se connecte, Relvo lit, il prépare —, son rang, et
 * la phrase. Les vignettes arrivent du serveur, déjà rendues.
 */
export function LesTroisEtapes({
  vignettes,
}: {
  /** Une par étape, dans l'ordre (`dessins/boite.ts`). */
  vignettes: readonly React.ReactNode[];
}) {
  return (
    <ol className="flex flex-none flex-col gap-3 px-1 pt-1">
      {MOTS.presentation.etapes.map((phrase, i) => (
        <li key={phrase} className="flex items-center gap-3.5">
          <span aria-hidden className="w-[124px] flex-none">
            {vignettes[i]}
          </span>
          <p className="min-w-0 flex-1 text-base leading-[23px] font-bold">
            <span className="chiffre mr-1.5 font-extrabold text-relvo-texte">
              {i + 1}.
            </span>
            {phrase}
          </p>
        </li>
      ))}
    </ol>
  );
}

/**
 * Un écran de Google, tel qu'il s'affichera : une vraie capture, le geste à
 * faire désigné dessus. Elle tient la place d'un dessin.
 */
function CaptureDeGoogle({
  ecran,
}: {
  ecran: keyof typeof CAPTURES_DE_GOOGLE;
}) {
  const capture = CAPTURES_DE_GOOGLE[ecran];
  return (
    <Image
      src={capture.image}
      alt={capture.dit}
      width={660}
      height={953}
      // La première se voit dès l'écran d'avant : elle arrive sans attendre.
      priority={ecran === "adresse"}
      className="h-auto max-h-full w-auto max-w-[286px] rounded-[22px] shadow-souleve ring-1 ring-encre/15"
    />
  );
}

/** Ce qu'on dit sous chaque capture : le geste à faire sur la page de Google. */
function TexteDeCapture({ ecran }: { ecran: keyof typeof CAPTURES_DE_GOOGLE }) {
  if (ecran === "avertissement") {
    return (
      <>
        Comme Relvo est encore en bêta-test, l’application est en attente de
        validation par Google. Touchez le lien <b>« Accéder à Relvo »</b> pour
        continuer.
      </>
    );
  }
  if (ecran === "cases") {
    return (
      <>
        Lire vos e-mails et y répondre : il me faut les deux. Puis{" "}
        <b>Continuer</b>, en bas de la page de Google.
      </>
    );
  }
  return MOTS[ecran];
}

/**
 * UN ÉCRAN DE GOOGLE, montré avant d'y aller : sa capture, son titre, le geste
 * à y faire. Écrit une fois pour une boîte neuve et pour une boîte qu'on relie
 * à nouveau (M45.10) — celle-ci dit autre chose de la première page, où Google
 * s'ouvre déjà sur son adresse.
 */
export function EcranDeCapture({
  ecran,
  titre,
  texte,
  ...cadre
}: {
  ecran: keyof typeof CAPTURES_DE_GOOGLE;
  /** À la place de ce que la capture dit d'ordinaire. */
  titre?: string;
  texte?: string;
  parcours: Pick<Parcours, "nom" | "ecrans">;
  courant: number;
  onRetour?: () => void;
  /** L'écran d'après ; absent sur la capture d'où l'on part chez Google. */
  onSuivant?: () => void;
  onQuitter?: () => void;
  /** Partir chez Google : le seul bouton des captures. */
  action?: GesteDeParcours;
  second?: GesteDeParcours;
}) {
  return (
    <EcranDeParcours
      {...cadre}
      dessin={<CaptureDeGoogle ecran={ecran} />}
      titre={titre ?? CAPTURES_DE_GOOGLE[ecran].titre}
      texte={texte ?? <TexteDeCapture ecran={ecran} />}
    />
  );
}

/**
 * Le retour d'un fournisseur en échec : ce qui manque, et rien d'autre n'a
 * changé. `cadre` dit ce qui n'est pas relié — une boîte, sauf mention.
 */
export function CarteDEchec({
  echec,
  cadre = MOTS.echec.cadre,
}: {
  echec: Pick<EchecDeLaBoite, "message">;
  cadre?: string;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-(--rayon-ligne) border-[1.5px] border-urgent/30 bg-urgent/8 px-3.5 py-3"
    >
      <WarningCircleTrait className="mt-0.5 size-5 flex-none text-urgent" />
      <div className="min-w-0">
        <p className="text-[15px] leading-[21px] font-extrabold">{cadre}</p>
        <p className="mt-0.5 text-[13.5px] leading-[19px]">{echec.message}</p>
      </div>
    </div>
  );
}

export type ActiviteAServir = { id: string; name: string; color: string };

/** Les activités du compte, une case chacune : celles que la boîte sert. */
export function ActivitesServies({
  activites,
  cochees,
  onBascule,
  note = MOTS.activites.note,
}: {
  activites: readonly ActiviteAServir[];
  cochees: ReadonlySet<string>;
  onBascule: (id: string, sert: boolean) => void;
  /** Ce que la liste précise dessous ; par défaut, ce qu'une boîte neuve en dit. */
  note?: string;
}) {
  return (
    <>
      <ul className="flex flex-col gap-1.5">
        {activites.map((a) => (
          <li key={a.id}>
            <label className="verre flex h-[62px] items-center gap-3 rounded-(--rayon-ligne) pr-4 pl-3">
              <span
                aria-hidden
                className="size-[38px] flex-none rounded-(--rayon-champ)"
                style={{
                  background: couleurActivite(a.color) ?? "var(--contour)",
                }}
              />
              <span className="min-w-0 flex-1 truncate text-base font-extrabold">
                {a.name}
              </span>
              <Checkbox
                checked={cochees.has(a.id)}
                onCheckedChange={(sert) => onBascule(a.id, sert === true)}
              />
            </label>
          </li>
        ))}
      </ul>
      <p className="px-1.5 text-[13px] leading-[19px] text-secondaire">
        {note}
      </p>
    </>
  );
}
