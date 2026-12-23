import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  annuaireParLettre,
  annuaireVide,
  chercherDesContacts,
  chercherDesGroupes,
  compteDeContacts,
  type ContactDAnnuaire,
  groupesVides,
  ligneDeContact,
  ligneDeGroupe,
  lignesTrouvees,
  motDuRole,
  pointsDActivite,
  quandLeDernierMessage,
  RETOUR_AUX_GROUPES,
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
      href: "/activites",
      mot: "Relier une boîte e-mail",
    });
  });
});

describe("l'annuaire — la page", () => {
  const page = lire("src/app/(shell)/(app)/contacts/page.tsx");
  const annuaire = lire("src/components/contacts/annuaire.tsx");

  it("est un écran poussé depuis Paramètres, lu d'une seule lecture du domaine", () => {
    expect(page).toMatch(
      /<EnteteDEcran\s+retour=\{PARAMETRES\}\s+titre="Contacts"/,
    );
    expect(page).toContain("listerAnnuaire(db)");
    expect(page).not.toContain("RelvoHeader");
  });

  it("pose la recherche, puis les deux onglets soulignés avec leur compte ; « Ajouter un contact » est le « + » de l'en-tête", () => {
    expect(page).toContain(
      'action={<BoutonAjouter libelle="Ajouter un contact" />}',
    );
    expect(annuaire).toContain("useAjout(() => setNouveau(true))");
    expect(annuaire).not.toContain("LigneAjouter");
    const ordre = ["<BarreRecherche", "<SegTabs", "sections.map"].map((m) =>
      annuaire.indexOf(m),
    );
    expect(ordre.every((i) => i > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
    expect(annuaire).toContain('placeholder="Nom ou entreprise"');
    expect(annuaire).toMatch(/<SegTabs\s+comptes/);
    expect(annuaire).toContain('label: "Contacts"');
    expect(annuaire).toContain('label: "Groupes"');
  });

  it("prend les pièces communes : la barre de recherche, le « + » de l'en-tête, la liste vide, le verre", () => {
    for (const piece of [
      "@/components/shared/recherche",
      "@/components/shared/bouton-ajouter",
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
    expect(lire("src/components/contacts/annuaire-ligne.tsx")).toMatch(
      /role="img"\s+aria-label=\{points\.map/,
    );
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

// Les groupes (M44.6, planche `M-Contacts-Groupes`) : un groupe s'ouvre sur sa
// conversation, dit quand il a parlé pour la dernière fois, porte les points de
// ses activités — et « Ignoré » à leur place quand il l'est.
describe("l'annuaire — les groupes", () => {
  // Un vendredi, 10 h 30 à Paris.
  const now = new Date("2026-12-18T09:30:00Z");

  it("dit quand le dernier message est arrivé, à l'échelle où cela se lit", () => {
    const quand = (iso: string) => quandLeDernierMessage(iso, now);
    expect(quand("2026-12-18T08:12:00Z")).toBe("à 9 h 12");
    expect(quand("2026-12-17T20:00:00Z")).toBe("hier");
    expect(quand("2026-12-14T08:00:00Z")).toBe("lundi");
    expect(quand("2026-12-09T08:00:00Z")).toBe("le 9 déc.");
    expect(quand("2025-11-03T08:00:00Z")).toBe("le 3 nov. 2025");
    expect(quandLeDernierMessage(null, now)).toBeNull();
  });

  it("compte les jours à Paris, pas en heures écoulées", () => {
    // 23 h 50 la veille à Paris : c'est « hier », quarante minutes plus tôt.
    const minuit = new Date("2026-12-17T23:30:00Z"); // 0 h 30 le 18, à Paris
    expect(quandLeDernierMessage("2026-12-17T22:50:00Z", minuit)).toBe("hier");
    expect(quandLeDernierMessage("2026-12-17T23:10:00Z", minuit)).toBe(
      "à 0 h 10",
    );
  });

  it("la ligne dit le nom, le dernier message, et les points de ses activités", () => {
    expect(
      ligneDeGroupe(
        {
          id: "g1",
          title: "Équipe du Comptoir",
          lastMessageAt: "2026-12-18T08:12:00Z",
          ignore: false,
          activites: [COMPTOIR],
        },
        now,
      ),
    ).toEqual({
      id: "g1",
      nom: "Équipe du Comptoir",
      dessous: "Dernier message à 9 h 12",
      ignore: false,
      points: [{ nom: "Le Comptoir", couleur: "var(--activite-sarcelle)" }],
    });
  });

  it("un groupe ignoré le dit, et ne porte pas de point ; un groupe muet ne dit pas de date", () => {
    const ignore = ligneDeGroupe(
      {
        id: "g2",
        title: "Famille",
        lastMessageAt: "2026-12-17T10:00:00Z",
        ignore: true,
        activites: [COMPTOIR],
      },
      now,
    );
    expect(ignore).toMatchObject({
      ignore: true,
      points: [],
      dessous: "Dernier message hier",
    });
    expect(
      ligneDeGroupe(
        {
          id: "g3",
          title: "Neuf",
          lastMessageAt: null,
          ignore: false,
          activites: [],
        },
        now,
      ).dessous,
    ).toBeNull();
  });

  it("se cherche par son nom, sans casse ni accent", () => {
    const groupes = [{ nom: "Équipe du Comptoir" }, { nom: "Famille" }];
    expect(chercherDesGroupes(groupes, "equipe")).toEqual([groupes[0]]);
    expect(chercherDesGroupes(groupes, "")).toEqual(groupes);
    expect(chercherDesGroupes(groupes, "roche")).toEqual([]);
  });

  it("vide, dit pourquoi : aucun groupe encore, ou aucun qui corresponde", () => {
    expect(groupesVides("")).toEqual({
      titre: "Aucun groupe pour le moment.",
      detail: "Un groupe WhatsApp apparaît ici dès son premier message.",
    });
    expect(groupesVides("roche")).toEqual({
      titre: "Aucun groupe ne correspond.",
      detail: null,
    });
  });

  it("s'ouvre sur sa conversation, d'où la flèche ramène à l'onglet", () => {
    const onglet = lire("src/components/contacts/contacts-groups.tsx");
    expect(RETOUR_AUX_GROUPES).toBe("/contacts?tab=groupes");
    expect(onglet).toContain(
      "href={`/conversations/${g.id}?from=${encodeURIComponent(RETOUR_AUX_GROUPES)}`}",
    );
    expect(onglet).toContain("{MOT_DES_GROUPES}");
    expect(onglet).toMatch(
      /g\.ignore \? \(\s*<span className=\{ETIQUETTE_D_ANNUAIRE\}>Ignoré<\/span>\s*\) : \(\s*<PointsDActivite/,
    );
    expect(lire("src/app/(shell)/(app)/contacts/page.tsx")).toContain(
      "listerGroupes(db)",
    );
  });

  it("la ligne d'un groupe est celle d'un contact : les mêmes pièces", () => {
    const pieces = lire("src/components/contacts/annuaire-ligne.tsx");
    for (const piece of [
      "LIGNE_D_ANNUAIRE",
      "DISQUE_D_ANNUAIRE",
      "ETIQUETTE_D_ANNUAIRE",
      "PointsDActivite",
    ]) {
      expect(pieces, piece).toContain(
        `export ${piece === "PointsDActivite" ? "function" : "const"} ${piece}`,
      );
      for (const fichier of ["annuaire", "contacts-groups"]) {
        expect(
          lire(`src/components/contacts/${fichier}.tsx`),
          `${fichier} · ${piece}`,
        ).toContain(piece);
      }
    }
  });
});
