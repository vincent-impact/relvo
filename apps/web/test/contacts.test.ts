import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  annuaireParLettre,
  annuaireVide,
  chercherDesContacts,
  compteDeContacts,
  type ContactDAnnuaire,
  ligneDeContact,
  lignesTrouvees,
  motDuRole,
  pointsDActivite,
  ROLES,
  surligner,
} from "@/lib/contacts";

// L'annuaire (M44.5, planches `M-Contacts`, `M-Contacts-Recherche`,
// `M-Contacts-Vide`). Ce test tient ce qu'une ligne dit d'un contact, le
// rangement par lettre, ce que la recherche « Nom ou entreprise » trouve et
// marque, les points d'activité, et l'annuaire vide.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const COMPTOIR = { id: "a1", name: "Le Comptoir", color: "teal" };
const COACHING = { id: "a2", name: "VM Coaching", color: "pink" };

const contact = (
  c: Partial<ContactDAnnuaire> & { lastName: string },
): ContactDAnnuaire => ({
  id: c.lastName,
  firstName: null,
  company: null,
  role: null,
  status: "complete",
  activites: [],
  ...c,
});

const HUGO = contact({
  firstName: "Hugo",
  lastName: "Baron",
  company: "Atelier Lumen",
  role: "supplier",
  activites: [COMPTOIR],
});
const KARIM = contact({
  firstName: "Karim",
  lastName: "Benali",
  company: "Fournil Benali",
  role: "supplier",
  activites: [COMPTOIR],
});
const ANNE = contact({
  firstName: "Anne",
  lastName: "Garcia",
  company: "Crédit du Midi",
  role: "partner",
  activites: [COMPTOIR, COACHING],
});
const JULIE = contact({
  firstName: "Julie",
  lastName: "Roche",
  role: "customer",
});
const MAITRE = contact({
  firstName: "Maître",
  lastName: "Roche",
  company: "Étude Roche",
  role: "partner",
});
const URSSAF = contact({ lastName: "URSSAF", company: "URSSAF" });
const NUMERO = contact({ lastName: "+33 6 12 34 56 78" });

describe("l'annuaire — la ligne d'un contact", () => {
  it("dit son nom, ses initiales, puis son entreprise et son rôle", () => {
    expect(ligneDeContact(HUGO)).toEqual({
      id: "Baron",
      nom: "Hugo Baron",
      initiales: "HB",
      dessous: "Atelier Lumen · Fournisseur",
      aCompleter: false,
      points: [{ nom: "Le Comptoir", couleur: "var(--activite-sarcelle)" }],
    });
    expect(ligneDeContact(JULIE).dessous).toBe("Client");
  });

  it("ne redit pas l'entreprise quand le contact est l'entreprise, et se tait sans rien à dire", () => {
    expect(ligneDeContact(URSSAF).dessous).toBeNull();
    expect(ligneDeContact(NUMERO)).toMatchObject({
      initiales: null,
      dessous: null,
      points: [],
    });
  });

  it("dit « à compléter » tant qu'une fiche créée par Relvo n'est pas vérifiée", () => {
    expect(ligneDeContact({ ...HUGO, status: "auto" }).aCompleter).toBe(true);
    expect(ligneDeContact(HUGO).aCompleter).toBe(false);
    expect(lire("src/components/contacts/annuaire.tsx")).toMatch(
      /ligne\.aCompleter \? \(\s*<span className=\{ETIQUETTE_D_ANNUAIRE\}>À compléter/,
    );
  });

  it("nomme les cinq rôles ; « autre » ne dit rien", () => {
    expect(ROLES.map((r) => r.mot)).toEqual([
      "Fournisseur",
      "Client",
      "Équipe",
      "Administration",
      "Partenaire",
    ]);
    expect(motDuRole("employee")).toBe("Équipe");
    expect(motDuRole("other")).toBeNull();
    expect(motDuRole(null)).toBeNull();
  });

  it("pose un point par activité servie, à sa couleur, dans l'ordre reçu", () => {
    expect(ligneDeContact(ANNE).points).toEqual([
      { nom: "Le Comptoir", couleur: "var(--activite-sarcelle)" },
      { nom: "VM Coaching", couleur: "var(--activite-rose)" },
    ]);
    // une clé hors palette ne dessine pas un point sans couleur
    expect(pointsDActivite([{ name: "?", color: "fuchsia" }])).toEqual([]);
  });
});

describe("l'annuaire — par lettre", () => {
  it("range sous la première lettre du nom affiché, sans accent, « # » en dernier", () => {
    const sections = annuaireParLettre([
      NUMERO,
      MAITRE,
      KARIM,
      HUGO,
      contact({ firstName: "Élodie", lastName: "Martin" }),
      ANNE,
    ]);
    expect(sections.map((s) => s.lettre)).toEqual([
      "A",
      "E",
      "H",
      "K",
      "M",
      "#",
    ]);
    expect(sections.at(-1)!.lignes.map((l) => l.nom)).toEqual([
      "+33 6 12 34 56 78",
    ]);
    expect(sections[1]!.lignes.map((l) => l.nom)).toEqual(["Élodie Martin"]);
  });

  it("trie les lignes d'une lettre par nom", () => {
    const [h] = annuaireParLettre([
      contact({ firstName: "Hugo", lastName: "Vidal" }),
      HUGO,
    ]);
    expect(h!.lignes.map((l) => l.nom)).toEqual(["Hugo Baron", "Hugo Vidal"]);
  });
});

describe("l'annuaire — la recherche « Nom ou entreprise »", () => {
  const tous = [HUGO, KARIM, ANNE, JULIE, MAITRE];

  it("trouve par le nom ou par l'entreprise, sans casse ni accent", () => {
    expect(lignesTrouvees(tous, "roche").map((l) => l.nom)).toEqual([
      "Julie Roche",
      "Maître Roche",
    ]);
    expect(lignesTrouvees(tous, "CREDIT").map((l) => l.nom)).toEqual([
      "Anne Garcia",
    ]);
    expect(lignesTrouvees(tous, "maitre").map((l) => l.nom)).toEqual([
      "Maître Roche",
    ]);
    expect(lignesTrouvees(tous, "zzz")).toEqual([]);
  });

  it("ne cherche ni dans le rôle ni dans l'activité ; vide, rend tout", () => {
    expect(chercherDesContacts(tous, "fournisseur")).toEqual([]);
    expect(chercherDesContacts(tous, "comptoir")).toEqual([]);
    expect(chercherDesContacts(tous, "  ")).toEqual(tous);
  });

  it("marque dans le nom ce qui est trouvé, accent compris", () => {
    expect(surligner("Julie Roche", "roche")).toEqual([
      { texte: "Julie ", trouve: false },
      { texte: "Roche", trouve: true },
    ]);
    expect(surligner("AS Épinay Football", "epi")).toEqual([
      { texte: "AS ", trouve: false },
      { texte: "Épi", trouve: true },
      { texte: "nay Football", trouve: false },
    ]);
    // trouvé par l'entreprise : le nom reste nu
    expect(surligner("Anne Garcia", "crédit")).toEqual([
      { texte: "Anne Garcia", trouve: false },
    ]);
    expect(surligner("Anna", "a").filter((m) => m.trouve)).toHaveLength(2);
    expect(surligner("Hugo", "")).toEqual([{ texte: "Hugo", trouve: false }]);
  });

  it("compte ce qu'elle trouve, le mot accordé", () => {
    expect(compteDeContacts(0)).toBe("Aucun contact");
    expect(compteDeContacts(1)).toBe("1 contact");
    expect(compteDeContacts(2)).toBe("2 contacts");
  });
});

describe("l'annuaire — vide", () => {
  it("dit qu'il se remplit tout seul, et mène à relier une boîte quand il n'y en a pas", () => {
    expect(annuaireVide(true)).toEqual({
      titre: "L’annuaire se remplit tout seul.",
      detail:
        "Chaque personne qui vous écrit devient un contact, avec son entreprise et son rôle.",
      lien: null,
    });
    const sansBoite = annuaireVide(false);
    expect(sansBoite.detail).toMatch(/Reliez d’abord une messagerie\.$/);
    expect(sansBoite.lien).toEqual({
      href: "/canaux",
      mot: "Relier une boîte e-mail",
    });
  });
});

describe("l'annuaire — la page", () => {
  const page = lire("src/app/(shell)/(app)/contacts/page.tsx");
  const annuaire = lire("src/components/contacts/annuaire.tsx");

  it("est un écran poussé depuis Paramètres, lu d'une seule lecture du domaine", () => {
    expect(page).toContain(
      '<EnteteDEcran retour={PARAMETRES} titre="Contacts"',
    );
    expect(page).toContain("listerAnnuaire(db)");
    expect(page).not.toContain("RelvoHeader");
  });

  it("pose la recherche, les deux onglets soulignés avec leur compte, puis « Ajouter un contact »", () => {
    const ordre = [
      "<BarreRecherche",
      "<SegTabs",
      "<LigneAjouterContenu>Ajouter un contact",
      "sections.map",
    ].map((m) => annuaire.indexOf(m));
    expect(ordre.every((i) => i > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
    expect(annuaire).toContain('placeholder="Nom ou entreprise"');
    expect(annuaire).toMatch(/<SegTabs\s+comptes/);
    expect(annuaire).toContain('label: "Contacts"');
    expect(annuaire).toContain('label: "Groupes"');
  });

  it("prend les pièces communes : la barre de recherche, la ligne d'ajout, la liste vide, le verre", () => {
    for (const piece of [
      "@/components/shared/recherche",
      "@/components/shared/ligne-ajouter",
      "@/components/shared/liste-vide",
      "@/components/shared/seg-tabs",
    ]) {
      expect(annuaire, piece).toContain(piece);
    }
    expect(annuaire).toContain(
      '"verre overflow-hidden rounded-(--rayon-ligne)"',
    );
    expect(annuaire).not.toMatch(/bg-white|shadow-carte/);
  });

  it("dit les activités d'une ligne à qui ne voit pas les points", () => {
    expect(annuaire).toMatch(/role="img"\s+aria-label=\{points\.map/);
  });

  it("n'a plus son ancien annuaire sous le ciel", () => {
    for (const ancien of [
      "contacts-directory",
      "contacts-tabs",
      "contacts-search-context",
      "contacts-search-field",
    ]) {
      expect(
        existsSync(join(ROOT, `src/components/contacts/${ancien}.tsx`)),
        ancien,
      ).toBe(false);
    }
  });
});
