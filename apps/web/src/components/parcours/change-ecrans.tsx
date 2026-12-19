import { Check, ChevronLeft } from "lucide-react";
import {
  ligneAjouterClasses,
  LigneAjouterContenu,
} from "@/components/shared/ligne-ajouter";
import { EnvelopeTrait } from "@/components/shared/picto";
import { couleurActivite } from "@/lib/activites";
import {
  type ActiviteReprise,
  type BoitePartagee,
  direDeLaPartagee,
  MINIATURE_DE_L_ACCUEIL as ACCUEIL,
  MINIATURE_DU_BILAN as BILAN,
  MOTS_DE_CE_QUI_CHANGE as MOTS,
  semaineDeLaMiniature,
  semainesDeLElan,
} from "@/lib/parcours-change";
import { cn } from "@/lib/utils";

// LES ÉCRANS DE « CE QUI CHANGE » (M46.9, planches `B-Change-*`) — ce que
// chacun montre. Aucun ne sait où en est le parcours : `ce-qui-change.tsx`
// les enchaîne. Les écrans 2 et 4 reprennent deux dessins de « Découvrir
// Relvo » (`dessins/decouvrir.ts`) ; ici, les deux MINIATURES — l'accueil et
// le Bilan, dessinés en petit, chiffres d'exemple —, l'arbre d'une activité,
// puis ce que le compte porte : ses activités, ses boîtes partagées.

/** Un pictogramme au trait, dessiné sur place. */
function Signe({
  taille = 22,
  epaisseur = 2,
  children,
}: {
  taille?: number;
  epaisseur?: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="flex-none"
    >
      {children}
    </svg>
  );
}

const TEINTE = couleurActivite("teal") ?? "var(--contour)";
const teinte = (part: number) =>
  `color-mix(in srgb, ${TEINTE} ${part}%, transparent)`;

/**
 * UNE MINIATURE : un écran de Relvo en petit, dans le cadre d'un téléphone
 * qui s'efface vers le bas. Un dessin — rien ne s'y touche.
 */
function Miniature({
  dire,
  children,
}: {
  dire: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full w-full items-end justify-center">
      <div
        role="img"
        aria-label={dire}
        className="h-[404px] max-h-full w-[265px] flex-none overflow-hidden rounded-t-[30px] border-[5px] border-b-0 border-white/90 [mask-image:linear-gradient(black_78%,transparent)]"
      >
        <div
          aria-hidden
          className="fond-halos flex h-[844px] w-[390px] origin-top-left scale-[0.68] flex-col text-encre"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const SIGNES_DES_CASES = [
  <>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>,
  <path key="liste" d="M4 7l2 2 3-4M4 15l2 2 3-4M13 7h7M13 16h7" />,
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>,
];

/** L'accueil, en petit : les tâches d'abord (planche `B-Change-1`). */
export function MiniatureDeLAccueil({
  prenom,
  aujourdhui,
}: {
  prenom: string;
  /** « AAAA-MM-JJ », le jour de Paris. */
  aujourdhui: string;
}) {
  const semaine = semaineDeLaMiniature(aujourdhui);
  return (
    <Miniature dire="Le nouvel accueil : vos tâches du jour, et la semaine">
      <div className="flex flex-col gap-4 px-5 pt-[22px]">
        <div>
          <p className="text-[13px] leading-[18px] text-secondaire">
            {semaine.date}
          </p>
          <p className="text-[28px] leading-9 font-extrabold tracking-[-0.02em]">
            {prenom ? `Bonjour ${prenom}` : "Bonjour"}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ACCUEIL.cases.map((c, i) => (
            <span
              key={c.mot}
              className={cn(
                "flex h-24 flex-col items-start justify-between rounded-(--rayon-carte) border p-3",
                i === 0
                  ? "border-relvo bg-relvo text-white"
                  : "border-verre-lisere bg-verre",
                i === 2 && "text-urgent-texte",
              )}
            >
              <Signe>{SIGNES_DES_CASES[i]}</Signe>
              <span>
                <span className="block text-2xl leading-7 font-extrabold tabular-nums">
                  {c.n}
                </span>
                <span className="block text-xs leading-4 font-bold">
                  {c.mot}
                </span>
              </span>
            </span>
          ))}
        </div>
        <div className="-mt-1 flex flex-col gap-[7px] px-1">
          <span className="flex items-baseline justify-between text-[13px] leading-[18px] text-secondaire">
            <span>
              Cette semaine ·{" "}
              <span className="font-extrabold text-encre">
                {ACCUEIL.semaine.faites}
              </span>
            </span>
            <span>{ACCUEIL.semaine.restantes}</span>
          </span>
          <span className="block h-1.5 rounded-full bg-relvo/20">
            <span
              className="block h-1.5 rounded-full bg-relvo"
              style={{ width: `${ACCUEIL.semaine.part}%` }}
            />
          </span>
        </div>
      </div>
      <div className="flex flex-col px-4 pt-2.5">
        <div className="mb-2 flex h-11 items-center justify-between">
          <span className="pl-1 text-[15px] font-extrabold">
            {semaine.mois}
          </span>
          <span className="flex h-11 items-center gap-0.5 rounded-full border border-verre-lisere bg-verre p-[3px] text-[13px] font-bold">
            <span className="grid h-9 place-items-center rounded-full bg-relvo px-3.5 text-white">
              Semaine
            </span>
            <span className="grid h-9 place-items-center px-3.5">Mois</span>
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {semaine.jours.map((j) => (
            <span
              key={j.jour}
              className={cn(
                "flex h-[60px] flex-col items-center justify-center gap-px rounded-(--rayon-bloc)",
                j.aujourdhui && "bg-relvo text-white",
              )}
            >
              <span
                className={cn(
                  "text-[11px] font-semibold",
                  !j.aujourdhui && "text-secondaire",
                )}
              >
                {j.court}
              </span>
              <span className="text-[17px] font-extrabold">{j.numero}</span>
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  j.point === "jour" && "bg-white",
                  j.point === "retard" && "bg-urgent",
                  j.point === "tache" && "bg-relvo",
                )}
              />
            </span>
          ))}
        </div>
        <div className="flex items-baseline justify-between px-1 pt-3.5 pb-1.5">
          <span className="text-[13px] leading-[18px] font-extrabold text-secondaire">
            Aujourd’hui
          </span>
          <span className="text-xs leading-[18px] text-secondaire">
            {ACCUEIL.taches.length} restantes
          </span>
        </div>
        <span className={cn(ligneAjouterClasses, "mb-1.5")}>
          <LigneAjouterContenu>Ajouter une tâche</LigneAjouterContenu>
        </span>
        <div className="flex flex-col gap-1.5">
          {ACCUEIL.taches.map((t) => (
            <span
              key={t.quoi}
              className="flex overflow-hidden rounded-(--rayon-ligne) border border-verre-lisere bg-verre"
            >
              <span
                className="w-1.5 flex-none"
                style={{ background: TEINTE }}
              />
              <span className="flex min-w-0 flex-1 items-start gap-1 py-2 pr-3">
                <span className="grid size-11 flex-none place-items-center">
                  <span className="size-6 rounded-(--rayon-case) border-2 border-contour" />
                </span>
                <span className="min-w-0 flex-1 py-[3px]">
                  <span className="flex items-baseline gap-2.5 text-[15px] leading-5">
                    <span className="min-w-0 flex-1 font-bold">{t.quoi}</span>
                    {t.heure ? (
                      <span className="font-extrabold tabular-nums">
                        {t.heure}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className="mt-0.5 inline-flex h-[22px] items-center rounded-md px-2 text-xs font-bold"
                    style={{ background: teinte(14) }}
                  >
                    {t.sujet}
                  </span>
                </span>
              </span>
            </span>
          ))}
        </div>
      </div>
    </Miniature>
  );
}

const ETOILE =
  "M12 2.6l2.7 6.28 6.81.63-5.14 4.51 1.51 6.67L12 17.2l-5.88 3.49 1.51-6.67L2.49 9.51l6.81-.63z";

function Etoile({ taille }: { taille: number }) {
  return (
    <svg
      aria-hidden="true"
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      className="flex-none"
      fill="var(--bilan-etoile)"
      stroke="var(--bilan-etoile)"
      strokeWidth={1.8}
      strokeLinejoin="round"
    >
      <path d={ETOILE} />
    </svg>
  );
}

/** La moyenne : un trait en tirets — tracé, pas un bord (le pointillé est la ligne « Ajouter »). */
function Tirets({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" height="2" className={className}>
      <line
        x1="0"
        y1="1"
        x2="100%"
        y2="1"
        className="stroke-encre/40"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
    </svg>
  );
}

const CARTE_DU_BILAN =
  "flex flex-col items-center rounded-(--rayon-ligne) border border-verre-lisere bg-verre px-2.5 py-3 text-center";

/** Le Bilan, en petit : efficacité, performance, élan (planche `B-Change-6`). */
export function MiniatureDuBilan({ aujourdhui }: { aujourdhui: string }) {
  const e = BILAN.efficacite;
  const p = BILAN.performance;
  // Le tour d'un cercle de rayon 40, et la part qui en est faite.
  const tour = 2 * Math.PI * 40;
  return (
    <Miniature dire="Le Bilan : votre efficacité, votre performance, votre élan">
      <div className="flex items-center gap-3 px-5 pt-[22px] pb-2.5">
        <span className="grid size-11 flex-none place-items-center rounded-(--rayon-champ) border border-verre-lisere bg-verre">
          <ChevronLeft className="size-[22px]" strokeWidth={2.2} />
        </span>
        <span className="text-[26px] leading-8 font-extrabold tracking-[-0.02em]">
          Bilan
        </span>
      </div>
      <div className="flex flex-col px-4">
        <div className="grid grid-cols-2 gap-2">
          <div className={CARTE_DU_BILAN}>
            <p className="text-[15px] leading-5 font-extrabold">{e.nom}</p>
            <p className="text-xs leading-[17px] text-secondaire">{e.sous}</p>
            <span className="relative mt-2 block size-[104px]">
              <svg width="104" height="104" viewBox="0 0 104 104">
                <circle
                  cx="52"
                  cy="52"
                  r="40"
                  fill="none"
                  className="stroke-relvo/15"
                  strokeWidth="11"
                />
                <circle
                  cx="52"
                  cy="52"
                  r="40"
                  fill="none"
                  className="stroke-relvo"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${(tour * e.part) / 100} ${tour}`}
                  transform="rotate(-90 52 52)"
                />
              </svg>
              <span className="absolute inset-0 grid place-items-center text-[25px] font-extrabold tracking-[-0.02em] tabular-nums">
                <span>
                  {e.part}
                  <span className="ml-0.5 text-sm">%</span>
                </span>
              </span>
            </span>
            <p className="mt-2 text-[13px] leading-[18px] font-bold">
              {e.dire}
            </p>
            <p className="text-xs leading-[17px] text-secondaire">{e.note}</p>
          </div>
          <div className={CARTE_DU_BILAN}>
            <p className="text-[15px] leading-5 font-extrabold">{p.nom}</p>
            <p className="text-xs leading-[17px] text-secondaire">{p.sous}</p>
            <span className="relative mt-2 block h-[104px] w-[124px]">
              <svg width="124" height="104" viewBox="0 0 124 104">
                <path
                  d="M10 68A52 52 0 0 1 114 68"
                  fill="none"
                  className="stroke-relvo/15"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                <path
                  d="M62 16A52 52 0 0 1 91.3 25.1"
                  fill="none"
                  className="stroke-relvo"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                <path
                  d="M62 7V25"
                  className="stroke-encre"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle
                  cx="91.3"
                  cy="25.1"
                  r="7.5"
                  className="fill-white stroke-relvo"
                  strokeWidth="3.4"
                />
              </svg>
              <span className="absolute inset-x-0 top-[52px] text-center text-[25px] leading-[30px] font-extrabold tracking-[-0.02em] tabular-nums">
                {p.ecart}
                <span className="ml-0.5 text-sm">%</span>
              </span>
            </span>
            <p className="mt-2 text-[13px] leading-[18px] font-bold">
              {p.dire}
            </p>
            <p className="text-xs leading-[17px] text-secondaire">{p.note}</p>
          </div>
        </div>
        <div className="mt-2 rounded-(--rayon-ligne) border border-verre-lisere bg-verre px-3.5 py-3">
          <p className="flex items-baseline justify-between">
            <span className="text-[15px] leading-5 font-extrabold">
              {BILAN.elan.nom}
            </span>
            <span className="text-[12.5px] text-secondaire">
              {BILAN.elan.sous}
            </span>
          </p>
          <div className="relative mt-0.5 grid grid-cols-6">
            <Tirets className="absolute inset-x-0 bottom-14 w-full" />
            {semainesDeLElan(aujourdhui).map((s) => (
              <span
                key={s.dire}
                className="flex h-[108px] flex-col items-center justify-end gap-[3px]"
              >
                <span className="flex h-4">
                  {s.etoile ? <Etoile taille={14} /> : null}
                </span>
                <span className="text-xs font-bold tabular-nums">{s.n}</span>
                <span
                  className={cn(
                    "w-[26px] rounded-(--rayon-case)",
                    s.courante ? "bg-relvo" : "bg-relvo/40",
                  )}
                  style={{ height: Math.round(s.n * 3.1) }}
                />
                <span
                  className={cn(
                    "text-[10.5px] leading-[14px] whitespace-nowrap",
                    s.courante ? "font-extrabold" : "text-secondaire",
                  )}
                >
                  {s.dire}
                </span>
              </span>
            ))}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs leading-[18px] text-secondaire">
            <Etoile taille={13} />
            <span>{BILAN.elan.legende.etoile}</span>
            <Tirets className="ml-auto w-[18px] flex-none" />
            <span>{BILAN.elan.legende.moyenne}</span>
          </p>
        </div>
      </div>
    </Miniature>
  );
}

// ── L'arbre d'une activité (écran 3) ─────────────────────────────────────────

const ARBRE = {
  nom: "Le Comptoir des Arènes",
  boites: 2,
  dossiers: [
    {
      nom: "Fournisseurs",
      signe: (
        <>
          <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
          <path d="M4 8l8 4 8-4M12 12v8" />
        </>
      ),
      sujets: ["Réassort de janvier", "Fuite en cuisine"],
    },
    {
      nom: "Équipe",
      signe: (
        <>
          <circle cx="9" cy="9" r="3" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.500M17.5 14.5a5 5 0 0 1 3 4.500" />
        </>
      ),
      sujets: [],
    },
    {
      nom: "Comptabilité",
      signe: (
        <>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
          <path d="M9 8h6M9 12h6" />
        </>
      ),
      sujets: [],
    },
  ],
} as const;

const PILULE =
  "flex h-[26px] flex-none items-center gap-1 rounded-full bg-white/25 px-2 text-[12.5px] font-extrabold";

/** Une activité, ses dossiers, et des sujets dans un dossier (planche `B-Change-3`). */
export function ArbreDUneActivite() {
  const dernier = ARBRE.dossiers.length - 1;
  return (
    <div
      role="img"
      aria-label="Une activité, ses dossiers, et des sujets dans un dossier"
      className="flex w-full flex-col"
    >
      <p className="px-1 pb-1.5 text-xs leading-4 font-extrabold text-secondaire">
        Une activité
      </p>
      <div
        className="flex h-[46px] items-center gap-1.5 rounded-(--rayon-champ) pr-2.5 pl-3.5 text-white"
        style={{ background: TEINTE }}
      >
        <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">
          {ARBRE.nom}
        </span>
        <span className={PILULE}>
          <Signe taille={15}>
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 7l9 6 9-6" />
          </Signe>
          {ARBRE.boites}
        </span>
        <span className={PILULE}>
          <Signe taille={15}>
            <path d="M11 4l1.7 4.8 4.8 1.7-4.8 1.7L11 17l-1.7-4.8-4.8-1.7 4.8-1.7z" />
            <path d="M18 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
          </Signe>
        </span>
      </div>
      <div className="ml-[22px]">
        {ARBRE.dossiers.map((d, i) => (
          <div key={d.nom} className="relative">
            <span
              className={cn(
                "absolute top-0 left-0 w-0.5",
                i === dernier ? "h-[21px]" : "bottom-0",
              )}
              style={{ background: teinte(45) }}
            />
            <span
              className="absolute top-5 left-0 h-0.5 w-4"
              style={{ background: teinte(45) }}
            />
            <p className="flex h-[42px] items-center gap-2.5 pl-6">
              <span
                className="grid size-[30px] flex-none place-items-center rounded-[10px]"
                style={{ background: teinte(14), color: TEINTE }}
              >
                <Signe taille={18} epaisseur={1.9}>
                  {d.signe}
                </Signe>
              </span>
              <span className="text-[14.5px] font-extrabold">{d.nom}</span>
              <span className="text-[11.5px] text-secondaire">dossier</span>
            </p>
            {d.sujets.map((s) => (
              <p
                key={s}
                className="flex h-7 items-center gap-2 pl-16 text-[13px] font-semibold"
              >
                <span className="flex flex-none text-secondaire">
                  <Signe taille={15} epaisseur={1.9}>
                    <path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.500a3.500 3.500 0 0 0 7 0H20" />
                  </Signe>
                </span>
                {s}
              </p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Ses activités (écran 5) ──────────────────────────────────────────────────

const LIGNE =
  "verre flex min-h-[62px] items-center gap-3 rounded-(--rayon-ligne) py-2 pr-3.5 pl-3";

const Coche = () => (
  <Check
    aria-hidden
    className="size-[18px] flex-none text-relvo"
    strokeWidth={3}
  />
);

/**
 * LES ACTIVITÉS DU COMPTE, telles que le passage les a reprises, puis ses
 * boîtes partagées : « À vérifier » tant qu'on n'y est pas passé.
 */
export function ActivitesReprises({
  activites,
  partagees,
  verifiees,
}: {
  activites: readonly ActiviteReprise[];
  partagees: readonly BoitePartagee[];
  verifiees: readonly string[];
}) {
  return (
    <ul className="flex flex-col gap-1.5">
      {activites.map((a) => (
        <li key={a.id} className={LIGNE}>
          <span
            aria-hidden
            className="size-[38px] flex-none rounded-(--rayon-champ)"
            style={{ background: couleurActivite(a.color) ?? "var(--contour)" }}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-base leading-[22px] font-extrabold break-words">
              {a.name}
            </span>
            <span className="block text-[12.5px] leading-[17px] text-secondaire">
              {a.dire}
            </span>
          </span>
          <Coche />
        </li>
      ))}
      {partagees.map((b) => {
        const vue = verifiees.includes(b.id);
        return (
          <li key={b.id} className={LIGNE}>
            <span className="grid size-[38px] flex-none place-items-center rounded-(--rayon-champ) bg-relvo-voile text-relvo">
              <EnvelopeTrait className="size-[21px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base leading-[22px] font-extrabold break-words">
                {b.courte}
              </span>
              <span className="block text-[12.5px] leading-[17px] text-secondaire">
                {direDeLaPartagee(b)}
              </span>
            </span>
            {vue ? (
              <>
                <span className="sr-only">{MOTS.activites.verifiee}</span>
                <Coche />
              </>
            ) : (
              <span className="flex h-6 flex-none items-center rounded-full bg-attente-fond px-[9px] text-xs font-extrabold text-attente-texte">
                {MOTS.activites.aVerifier}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ── Les repères, les corrections (écrans 7 et 8) ─────────────────────────────

/** Où est passé ce qu'on connaissait : l'ancien nom, puis où il est. */
export function ReperesQuiOntBouge() {
  return (
    <dl className="flex flex-col gap-1.5">
      {MOTS.reperes.lignes.map((l) => (
        <div
          key={l.avant}
          className="verre flex min-h-[58px] flex-col justify-center rounded-(--rayon-ligne) px-3.5 py-2"
        >
          <dt className="text-[12.5px] leading-[17px] text-secondaire">
            {l.avant}
          </dt>
          <dd className="text-[15px] leading-[21px] font-extrabold">
            {l.maintenant}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Ce qui a été corrigé, une coche par phrase. */
export function Corrections() {
  return (
    <ul className="flex flex-col gap-2.5 px-1.5">
      {MOTS.corrections.lignes.map((phrase) => (
        <li
          key={phrase}
          className="flex items-start gap-2.5 text-[15px] leading-[21px] font-bold"
        >
          <span className="mt-0.5 flex flex-none">
            <Coche />
          </span>
          <span>{phrase}</span>
        </li>
      ))}
    </ul>
  );
}
