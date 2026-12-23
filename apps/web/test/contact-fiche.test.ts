import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  compteDeSujetsEnCours,
  conversationsDeFiche,
  coordonneesDuContact,
  enteteDeContact,
  ficheDuContact,
  MOT_ECRIT_D_ICI,
  retourDeLaFiche,
  sujetDepuisLaFiche,
} from "@/lib/contact-fiche";

// LA FICHE D'UN CONTACT (M44.7, planche `M-Contact`) : qui c'est, ce que Relvo
// en sait, puis ce qu'on vient y chercher — sa conversation, ses coordonnées,
// ses sujets en cours. Elle mène à ce qu'on a échangé, elle ne le montre pas
// (invariant n° 11).

const lire = (chemin: string) =>
  readFileSync(join(__dirname, "..", chemin), "utf8");

const HUGO = {
  firstName: "Hugo",
  lastName: "Baron",
  company: "Atelier Lumen",
  role: "supplier",
  status: "complete",
  email: "contact@atelier-lumen.test",
  additionalEmails: ["hugo.baron@exemple.test"],
  phone: "06 12 34 56 78",
  additionalPhones: [],
};
const COMPTOIR = { name: "Le Comptoir", color: "teal" };

describe("la fiche d'un contact — qui c'est", () => {
  it("dit son nom, son entreprise, son rôle et ses activités", () => {
    expect(enteteDeContact(HUGO, [COMPTOIR])).toEqual({
      nom: "Hugo Baron",
      initiales: "HB",
      entreprise: "Atelier Lumen",
      role: "Fournisseur",
      aCompleter: false,
      activites: [{ nom: "Le Comptoir", couleur: "var(--activite-sarcelle)" }],
    });
  });

  it("ne redit pas l'entreprise quand le contact EST l'entreprise, et tait un rôle qui ne dit rien", () => {
    const entete = enteteDeContact(
      {
        firstName: null,
        lastName: "PackPlus SARL",
        company: "PackPlus SARL",
        role: "other",
        status: "auto",
      },
      [],
    );
    expect(entete).toMatchObject({
      nom: "PackPlus SARL",
      entreprise: null,
      role: null,
      activites: [],
    });
  });

  it("dit « À compléter » tant qu'une fiche créée par Relvo n'est pas vérifiée (invariant n° 12)", () => {
    expect(enteteDeContact({ ...HUGO, status: "auto" }, []).aCompleter).toBe(
      true,
    );
    expect(lire("src/components/contacts/fiche-contact.tsx")).toContain(
      "À compléter",
    );
  });

  it("n'invente pas d'initiales à un nom qui n'en est pas un", () => {
    expect(
      enteteDeContact(
        { ...HUGO, firstName: null, lastName: "+33612345678" },
        [],
      ).initiales,
    ).toBeNull();
  });
});

describe("la fiche d'un contact — ce qu'on vient y chercher", () => {
  // Un vendredi, 10 h 30 à Paris.
  const now = new Date("2026-12-18T09:30:00Z");

  it("mène à sa conversation : quand il a écrit, par quelle boîte, et le retour à la fiche", () => {
    expect(
      conversationsDeFiche(
        [
          {
            id: "c1",
            boite: "contact@exemple.fr",
            lastMessageAt: "2026-12-09T08:00:00Z",
          },
          { id: "c2", boite: "WhatsApp", lastMessageAt: null },
        ],
        "hugo",
        now,
      ),
    ).toEqual([
      {
        id: "c1",
        dessous: "Dernier message le 9 déc. · contact@exemple.fr",
        href: "/conversations/c1?from=%2Fcontacts%2Fhugo",
      },
      {
        id: "c2",
        dessous: "WhatsApp",
        href: "/conversations/c2?from=%2Fcontacts%2Fhugo",
      },
    ]);
  });

  it("liste ses coordonnées — les adresses, puis les numéros — et désigne celle d'où il écrit", () => {
    expect(coordonneesDuContact(HUGO, "hugo.baron@exemple.test")).toEqual([
      {
        genre: "email",
        nom: "E-mail",
        valeur: "contact@atelier-lumen.test",
        ecritDIci: false,
        href: "mailto:contact@atelier-lumen.test",
      },
      {
        genre: "email",
        nom: "E-mail 2",
        valeur: "hugo.baron@exemple.test",
        ecritDIci: true,
        href: "mailto:hugo.baron@exemple.test",
      },
      {
        genre: "telephone",
        nom: "Téléphone",
        valeur: "06 12 34 56 78",
        ecritDIci: false,
        href: "tel:0612345678",
      },
    ]);
    expect(MOT_ECRIT_D_ICI).toBe("il vous écrit d'ici");
  });

  it("ne désigne rien tant qu'il n'a rien écrit, et ne répète pas une coordonnée", () => {
    const coordonnees = coordonneesDuContact(
      {
        email: "a@exemple.test",
        additionalEmails: ["a@exemple.test", " "],
        phone: null,
        additionalPhones: ["+33 6 12 34 56 78"],
      },
      null,
    );
    expect(coordonnees.map((c) => [c.nom, c.valeur, c.ecritDIci])).toEqual([
      ["E-mail", "a@exemple.test", false],
      ["Téléphone", "+33 6 12 34 56 78", false],
    ]);
    expect(coordonnees[1]!.href).toBe("tel:+33612345678");
  });

  it("compte ses sujets en cours, le mot accordé — et se tait quand il n'y en a pas", () => {
    expect(compteDeSujetsEnCours(1)).toBe("1 sujet en cours");
    expect(compteDeSujetsEnCours(3)).toBe("3 sujets en cours");
    expect(compteDeSujetsEnCours(0)).toBeNull();
  });

  it("ouvre un sujet d'où la flèche ramène à la fiche", () => {
    expect(sujetDepuisLaFiche("s1", "hugo")).toBe(
      "/sujets/s1?from=%2Fcontacts%2Fhugo",
    );
  });
});

describe("la fiche d'un contact — l'écran", () => {
  const page = lire("src/app/(shell)/(app)/contacts/[id]/page.tsx");
  const fiche = lire("src/components/contacts/fiche-contact.tsx");
  const note = lire("src/components/contacts/fiche-note.tsx");

  it("la flèche ramène d'où l'on vient, si c'est une page de Relvo ; sinon à l'annuaire", () => {
    expect(ficheDuContact("hugo")).toBe("/contacts/hugo");
    expect(retourDeLaFiche("/conversations/c1")).toBe("/conversations/c1");
    expect(retourDeLaFiche("/contacts?tab=groupes")).toBe(
      "/contacts?tab=groupes",
    );
    expect(retourDeLaFiche(undefined)).toBe("/contacts");
    expect(retourDeLaFiche("//ailleurs.test")).toBe("/contacts");
    expect(retourDeLaFiche("https://ailleurs.test")).toBe("/contacts");
  });

  it("se lit d'une seule lecture du domaine, et ne montre aucun message (invariant n° 11)", () => {
    expect(page).toContain("await lireLaFiche(db, id)");
    // Ni fil ni zone de réponse : la conversation reste la seule surface.
    for (const source of [page, fiche, note]) {
      expect(source).not.toMatch(/message\.findMany|getConversationThread/);
      expect(source).not.toMatch(/ZoneDeReponse|Composer/);
    }
  });

  it("est un écran poussé, sans ciel : la flèche, le crayon, le disque des initiales", () => {
    expect(page).toContain("<Screen entree>");
    expect(page).not.toContain("RelvoHeader");
    expect(fiche).toContain("<RetourDeFiche href={retour} />");
    expect(fiche).toContain('aria-label="Modifier le contact"');
    expect(fiche).toContain("<PencilSimpleTrait");
    expect(fiche).not.toMatch(/RelvoHeader|SKY_BTN/);
  });

  it("pose ses blocs dans l'ordre de la planche", () => {
    const ordre = [
      "<MotDeRelvo",
      "<ConversationsDuContact",
      "<CoordonneesDuContact",
      "<SujetsDuContact",
      "<FicheNote",
    ].map((bloc) => page.indexOf(bloc));
    expect(ordre.every((i) => i > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
  });

  it("signe ce que Relvo en sait, et ne le montre que s'il a quelque chose à dire", () => {
    expect(page).toContain("fiche.contact.relvoNote ? (");
    expect(fiche).toContain('aria-label="Ce que Relvo en sait"');
  });

  it("un sujet y est la ligne de toutes les pages", () => {
    expect(fiche).toContain("<SubjectRow data={s} linkable={false} />");
    expect(fiche).toContain("href={sujetDepuisLaFiche(s.id, contactId)}");
    expect(page).toContain("enrichSubjects(db, fiche.sujets, maintenant)");
  });

  it("la note du dirigeant s'ajoute en pointillé, puis se signe « Votre note »", () => {
    expect(note).toContain("<LigneAjouter onClick={ouvrir}>Ajouter une note");
    expect(note).toContain("Votre note");
    expect(note).toContain("notes: saisi || null");
    // Jamais à la place de ce que Relvo en sait.
    expect(note).not.toContain("relvoNote");
    // Pas de mise au point d'office dans une feuille du bas.
    expect(note).not.toContain("autoFocus");
  });
});
