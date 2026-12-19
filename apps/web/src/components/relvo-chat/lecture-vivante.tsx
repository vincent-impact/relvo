import {
  phraseLecture,
  type CarteVivanteData,
} from "@/components/shared/carte-vivante";
import {
  BarreDAvancement,
  BLOC_VIOLET,
  Phrase,
  PointsVivants,
  TourDeRelvo,
} from "@/components/relvo-chat/tour";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import { motDeLecture } from "@/lib/echange-relvo";
import { avancementDeLecture } from "@/lib/relvo-portail";
import { cn } from "@/lib/utils";

// LA LECTURE D'UNE BOÎTE, DANS SON ÉCHANGE (M43.2, planche `R-Lecture`, 05
// §11.11) — Relvo dit ce qu'il fait, en texte fixe, jamais par un appel au
// modèle ; dessous, UNE carte vivante : où il en est — ce qui est lu sur ce
// qu'il y a à lire, les points, la barre dès que le total est connu —, et
// trois chiffres qui se posent à mesure. Puis les premiers sujets qu'il a
// ouverts, en lignes de sujet, comme sur leur page.

/** Ce que Relvo dit en tête de la lecture. */
export function introDeLecture(c: CarteVivanteData): string {
  if (c.status !== "pending" && c.status !== "running") return phraseLecture(c);
  const quoi = c.channelName
    ? `votre boîte ${c.channelName}`
    : "votre courrier";
  return `Je lis ${quoi}, sur les deux dernières semaines. Vous pouvez fermer cet écran : je continue, et je vous préviens à la fin.`;
}

/** Un chiffre de lecture et ce qu'il compte, accordé. */
export function Chiffre({
  n,
  un,
  des,
}: {
  n: number;
  un: string;
  des: string;
}) {
  return (
    <div className="min-w-0 rounded-(--rayon-champ) bg-white px-2.5 py-2">
      {/* La clé change avec le chiffre : il se pose à nouveau (`.arrive`). */}
      <div
        key={n}
        className="chiffre arrive text-[20px] leading-6 font-extrabold text-encre tabular-nums"
      >
        {n}
      </div>
      <div className="truncate text-[12px] leading-4 text-secondaire">
        {n > 1 ? des : un}
      </div>
    </div>
  );
}

/** La carte vivante d'une lecture : où elle en est, et ce qu'elle a donné. */
export function LectureVivante({
  data,
  className,
}: {
  data: CarteVivanteData;
  className?: string;
}) {
  const tourne = data.status === "pending" || data.status === "running";
  // Tant qu'elle n'a pas commencé, elle n'a rien à compter.
  const avancement =
    data.status === "running" ? avancementDeLecture(data) : null;
  const titre = avancement?.sousTitre ?? motDeLecture(data.status);
  return (
    <div
      role="group"
      aria-label="La lecture du courrier"
      className={cn(BLOC_VIOLET, "px-3.5 pt-3 pb-3.5", className)}
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-[15px] leading-5 font-extrabold text-encre">
          {data.channelName && !tourne ? `${data.channelName} · ` : ""}
          {titre}
        </p>
        {tourne ? <PointsVivants /> : null}
      </div>
      {avancement && avancement.part !== null ? (
        <BarreDAvancement
          part={avancement.part}
          label={titre}
          className="mt-2"
        />
      ) : null}
      {data.status !== "pending" ? (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          <Chiffre
            n={data.subjectsOpened}
            un="sujet ouvert"
            des="sujets ouverts"
          />
          <Chiffre n={data.messagesImported} un="message" des="messages" />
          <Chiffre n={data.conversationsIgnored} un="ignorée" des="ignorées" />
        </div>
      ) : null}
    </div>
  );
}

/** Le tour de Relvo qui porte une lecture : sa phrase, sa carte, ses premiers sujets. */
export function LectureDeRelvo({
  lecture,
  sujets,
}: {
  lecture: CarteVivanteData;
  /** Les sujets nés de cette lecture, les plus récents d'abord. */
  sujets: SubjectRowData[];
}) {
  return (
    <TourDeRelvo label="Relvo lit le courrier">
      <Phrase>{introDeLecture(lecture)}</Phrase>
      <LectureVivante data={{ ...lecture, channelName: null }} />
      {sujets.length > 0 ? (
        <>
          <Phrase>Voici les premiers sujets que j’ai ouverts.</Phrase>
          <ListeDeSujets>
            {sujets.map((a) => (
              <SubjectRow key={a.id} data={a} />
            ))}
          </ListeDeSujets>
        </>
      ) : null}
    </TourDeRelvo>
  );
}
