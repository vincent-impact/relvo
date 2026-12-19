import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import {
  ChatTrait,
  EnvelopeTrait,
  PencilSimpleTrait,
  PhoneTrait,
  User,
} from "@/components/shared/picto";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import {
  BOUTON_D_ENTETE,
  RetourDeFiche,
} from "@/components/subject/fiche-entete";
import {
  compteDeSujetsEnCours,
  type ConversationDeFiche,
  type Coordonnee,
  type EnteteDeContact,
  MOT_ECRIT_D_ICI,
  sujetDepuisLaFiche,
} from "@/lib/contact-fiche";

// LA FICHE D'UN CONTACT (M44.7, planche `M-Contact`) — sans ciel. La flèche et
// le crayon ; qui c'est, dans un disque blanc, avec son rôle et ses activités
// en puces ; ce que Relvo en sait, dans sa carte ; puis ce qu'on vient y
// chercher : sa conversation, ses coordonnées, ses sujets en cours. Elle MÈNE
// à la conversation et aux sujets, elle n'en montre rien : aucun message ne se
// lit ici (invariant n° 11). Les mots et les lignes viennent de
// `lib/contact-fiche.ts` ; la note du dirigeant, en pied, est `FicheNote`.

const PUCE =
  "flex h-6 items-center rounded-full text-[12px] font-bold whitespace-nowrap text-encre";

export function EnteteDeFicheContact({
  retour,
  modifier,
  entete,
}: {
  retour: string;
  /** L'écran où la fiche se modifie. */
  modifier: string;
  entete: EnteteDeContact;
}) {
  return (
    <header
      style={{ paddingTop: "calc(max(env(safe-area-inset-top), 0px) + 14px)" }}
    >
      <div className="flex justify-between px-4">
        <RetourDeFiche href={retour} />
        <Link
          href={modifier}
          aria-label="Modifier le contact"
          transitionTypes={[ECRAN_POUSSE]}
          className={BOUTON_D_ENTETE}
        >
          <PencilSimpleTrait className="size-[19px]" />
        </Link>
      </div>

      <div className="flex items-center gap-3.5 px-5 pt-2.5 pb-3.5">
        <span
          aria-hidden
          className="grid size-16 flex-none place-items-center rounded-full bg-white text-[22px] font-extrabold text-relvo-texte"
        >
          {entete.initiales ?? <User className="size-7" />}
        </span>
        <div className="min-w-0">
          <h1 className="text-[24px] leading-[30px] font-extrabold tracking-[-0.01em] wrap-anywhere text-encre">
            {entete.nom}
          </h1>
          {entete.entreprise ? (
            <p className="text-[14px] leading-5 text-secondaire">
              {entete.entreprise}
            </p>
          ) : null}
          {entete.role || entete.aCompleter || entete.activites.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {entete.role ? (
                <span className={`${PUCE} bg-fond-puce px-2.5`}>
                  {entete.role}
                </span>
              ) : null}
              {entete.activites.map((a) => (
                <span
                  key={a.nom}
                  className={`${PUCE} gap-1.5 pr-2.5 pl-2`}
                  style={{
                    background: `color-mix(in srgb, ${a.couleur} 12%, transparent)`,
                  }}
                >
                  <span
                    aria-hidden
                    className="size-2 rounded-full"
                    style={{ background: a.couleur }}
                  />
                  {a.nom}
                </span>
              ))}
              {entete.aCompleter ? (
                <span
                  className={`${PUCE} bg-attente-fond px-2.5 text-attente-texte`}
                >
                  À compléter
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/** Ce que Relvo sait de lui, en une ou deux phrases — signé. */
export function MotDeRelvo({ mot }: { mot: string }) {
  return (
    <section
      aria-label="Ce que Relvo en sait"
      className="verre rounded-(--rayon-ligne) px-3.5 py-3"
    >
      <p className="text-[12px] leading-[18px] font-extrabold text-relvo-texte">
        Relvo
      </p>
      <p className="text-[14px] leading-5 text-encre">{mot}</p>
    </section>
  );
}

/** Sa conversation : une ligne, qui l'ouvre. Aucun message ne se lit ici. */
export function ConversationsDuContact({
  conversations,
}: {
  conversations: ConversationDeFiche[];
}) {
  return (
    <>
      {conversations.map((c) => (
        <Link
          key={c.id}
          href={c.href}
          transitionTypes={[ECRAN_POUSSE]}
          className="verre flex min-h-15 items-center gap-3 rounded-(--rayon-ligne) px-3 py-2 text-left transition-transform duration-(--dur-presse) active:translate-y-px"
        >
          <span
            aria-hidden
            className="grid size-10 flex-none place-items-center rounded-[13px] bg-relvo-pale text-relvo-texte"
          >
            <ChatTrait className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] leading-[21px] font-extrabold text-encre">
              Conversation
            </span>
            <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
              {c.dessous}
            </span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-[18px] flex-none text-secondaire"
            strokeWidth={2.4}
          />
        </Link>
      ))}
    </>
  );
}

const PICTO_DE_COORDONNEE = { email: EnvelopeTrait, telephone: PhoneTrait };

/** Ses coordonnées, dans une carte : une adresse écrit, un numéro appelle. */
export function CoordonneesDuContact({
  coordonnees,
}: {
  coordonnees: Coordonnee[];
}) {
  if (coordonnees.length === 0) return null;
  return (
    <section
      aria-label="Ses coordonnées"
      className="verre overflow-hidden rounded-(--rayon-ligne)"
    >
      {coordonnees.map((c, i) => {
        const Picto = PICTO_DE_COORDONNEE[c.genre];
        return (
          <a
            key={`${c.genre}-${c.valeur}`}
            href={c.href}
            className={`flex min-h-14 items-center gap-3 px-3.5 py-2 active:bg-relvo-voile ${
              i > 0 ? "border-t border-filet" : ""
            }`}
          >
            <Picto aria-hidden className="size-5 flex-none text-secondaire" />
            <span className="min-w-0 flex-1">
              <span className="block text-[11.5px] leading-4 font-bold text-secondaire">
                {c.nom}
                {c.ecritDIci ? (
                  <span className="font-extrabold text-relvo-texte">
                    {" "}
                    · {MOT_ECRIT_D_ICI}
                  </span>
                ) : null}
              </span>
              <span className="block text-[15px] leading-[21px] font-bold wrap-anywhere text-encre">
                {c.valeur}
              </span>
            </span>
          </a>
        );
      })}
    </section>
  );
}

/** Ses sujets en cours : la ligne de toutes les pages, qui ouvre le sujet. */
export function SujetsDuContact({
  contactId,
  sujets,
}: {
  contactId: string;
  sujets: SubjectRowData[];
}) {
  const compte = compteDeSujetsEnCours(sujets.length);
  if (!compte) return null;
  return (
    <section aria-label={compte} className="flex flex-col gap-2.5">
      <h2 className="px-1 pt-1.5 text-[13px] leading-[18px] font-extrabold text-encre">
        {compte}
      </h2>
      <ListeDeSujets>
        {sujets.map((s) => (
          <Link
            key={s.id}
            href={sujetDepuisLaFiche(s.id, contactId)}
            transitionTypes={[ECRAN_POUSSE]}
            className="block"
          >
            <SubjectRow data={s} linkable={false} />
          </Link>
        ))}
      </ListeDeSujets>
    </section>
  );
}
