import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  activitesAEnregistrer,
  basculer,
  coutDeSupprimer,
  decouperLeNom,
  ficheAEnregistrer,
  nouvelleSaisie,
  refusDeSaisie,
  roleAEnregistrer,
  type SaisieDeContact,
  saisieDuContact,
} from "@/lib/contact-saisie";

// MODIFIER, CRÉER, SUPPRIMER UN CONTACT (M44.8, planches `M-Contact-Modifier`,
// `M-Contact-Nouveau`). Ce test tient ce que le formulaire part de la fiche,
// ce qu'il refuse, ce qu'il envoie — et seulement ce que le dirigeant a
// touché —, puis les deux écrans qui le portent.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const HUGO = {
  firstName: "Hugo",
  lastName: "Baron",
  company: "Atelier Lumen",
  role: "supplier",
  email: "contact@atelier-lumen.test",
  additionalEmails: ["hugo.baron@exemple.test"],
  phone: "06 12 34 56 78",
  additionalPhones: [],
};
const saisie = (s: Partial<SaisieDeContact> = {}): SaisieDeContact => ({
  ...saisieDuContact(HUGO, [{ id: "comptoir" }]),
  ...s,
});

describe("la saisie d'un contact", () => {
  it("part de la fiche : ses champs, son rôle, ses activités, ses coordonnées", () => {
    expect(saisie()).toEqual({
      firstName: "Hugo",
      lastName: "Baron",
      company: "Atelier Lumen",
      role: "supplier",
      activites: ["comptoir"],
      emails: ["contact@atelier-lumen.test", "hugo.baron@exemple.test"],
      phones: ["06 12 34 56 78"],
    });
  });

  it("garde un champ vide là où la fiche n'a rien, et ne prend pas « autre » pour un rôle", () => {
    const vide = saisieDuContact(
      {
        ...HUGO,
        firstName: null,
        company: null,
        role: "other",
        email: null,
        additionalEmails: [],
        phone: null,
      },
      [],
    );
    expect(vide).toMatchObject({
      firstName: "",
      company: "",
      role: null,
      activites: [],
      emails: [""],
      phones: [""],
    });
  });

  it("un nouveau contact prend d'office la première activité du compte", () => {
    expect(nouvelleSaisie([{ id: "comptoir" }, { id: "coaching" }])).toEqual({
      firstName: "",
      lastName: "",
      company: "",
      role: null,
      activites: ["comptoir"],
      emails: [""],
      phones: [""],
    });
  });

  it("depuis une conversation, ce qu'on sait de lui est déjà écrit — et aucune activité : Relvo la posera", () => {
    expect(
      nouvelleSaisie([], {
        name: "Jean-Marc de La Tour",
        email: " jm@exemple.test ",
        phone: null,
      }),
    ).toMatchObject({
      firstName: "Jean-Marc de La",
      lastName: "Tour",
      activites: [],
      emails: ["jm@exemple.test"],
      phones: [""],
    });
    expect(decouperLeNom("PackPlus")).toEqual({
      firstName: "",
      lastName: "PackPlus",
    });
    expect(decouperLeNom(null)).toEqual({ firstName: "", lastName: "" });
  });

  it("une puce se prend et se lâche", () => {
    expect(basculer(["a"], "b")).toEqual(["a", "b"]);
    expect(basculer(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("ce que le formulaire refuse", () => {
  it("un contact sans nom", () => {
    expect(refusDeSaisie(saisie({ lastName: "  " }))).toEqual({
      lastName: "Le nom est requis.",
    });
  });

  it("une adresse incomplète, à son rang — une adresse vide n'est pas refusée", () => {
    expect(
      refusDeSaisie(saisie({ emails: ["contact@exemple.test", "hugo", ""] })),
    ).toEqual({
      emails: [null, "Cette adresse n'est pas complète.", null],
    });
  });

  it("rien, quand tout va", () => {
    expect(refusDeSaisie(saisie())).toBeNull();
    expect(refusDeSaisie(saisie({ emails: [""], phones: [""] }))).toBeNull();
  });
});

describe("ce que le formulaire envoie", () => {
  it("la fiche, nettoyée : la première coordonnée est la principale, les vides et les doubles tombent", () => {
    expect(
      ficheAEnregistrer(
        saisie({
          firstName: " Hugo ",
          company: " ",
          emails: ["", "Hugo.Baron@Exemple.test", "hugo.baron@exemple.test"],
          phones: ["06 12 34 56 78", " 01 48 20 15 15 ", ""],
        }),
      ),
    ).toEqual({
      firstName: "Hugo",
      lastName: "Baron",
      company: null,
      email: "hugo.baron@exemple.test",
      additionalEmails: [],
      phone: "06 12 34 56 78",
      additionalPhones: ["01 48 20 15 15"],
    });
  });

  it("le rôle seulement s'il a bougé — le lâcher, c'est dire « aucun de ceux-là »", () => {
    const avant = saisie();
    expect(roleAEnregistrer(saisie(), avant)).toBeUndefined();
    expect(roleAEnregistrer(saisie({ role: "customer" }), avant)).toBe(
      "customer",
    );
    expect(roleAEnregistrer(saisie({ role: null }), avant)).toBe("other");
    // Personne ne l'avait dit, personne ne le dit : rien ne part.
    expect(
      roleAEnregistrer(saisie({ role: null }), saisie({ role: null })),
    ).toBeUndefined();
  });

  it("les activités seulement s'il y a touché : confirmer n'est pas corriger", () => {
    const avant = saisie({ activites: ["comptoir", "coaching"] });
    expect(
      activitesAEnregistrer(
        saisie({ activites: ["coaching", "comptoir"] }),
        avant,
      ),
    ).toBeNull();
    expect(
      activitesAEnregistrer(saisie({ activites: ["coaching"] }), avant),
    ).toEqual(["coaching"]);
    expect(activitesAEnregistrer(saisie({ activites: [] }), avant)).toEqual([]);
  });
});

describe("modifier un contact — l'écran", () => {
  const page = lire("src/app/(shell)/(app)/contacts/[id]/modifier/page.tsx");
  const ecran = lire("src/components/contacts/modifier-le-contact.tsx");
  const champs = lire("src/components/contacts/contact-champs.tsx");
  const actions = lire("src/server/actions/contacts.ts");

  it("est un écran poussé depuis la fiche, qui y ramène", () => {
    expect(page).toContain("<Screen entree>");
    expect(page).toContain(
      '<EnteteDEcran retour={ficheDuContact(id)} titre="Modifier le contact" />',
    );
    expect(ecran).toContain("router.push(ficheDuContact(contactId)");
  });

  it("pose ses champs dans l'ordre de la planche, des champs nommés", () => {
    const ordre = [
      'label="Prénom"',
      'label="Nom"',
      'label="Entreprise"',
      'aria-label="Rôle"',
      'aria-label="Activité"',
      'mot="E-mail"',
      'mot="Téléphone"',
    ].map((m) => champs.indexOf(m));
    expect(ordre.every((i) => i > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
    expect(champs).toContain('from "@/components/shared/champ"');
    expect(champs).toContain("Ajouter un e-mail");
    expect(champs).toContain("Ajouter un téléphone");
  });

  it("une puce est un bouton qui s'enfonce, pas une case dessinée à la main", () => {
    expect(champs).toContain("aria-pressed={pris}");
    expect(champs).toContain("aria-pressed={prise}");
    expect(champs).not.toMatch(/role="(checkbox|radio)"/);
  });

  it("le rôle et plusieurs coordonnées se règlent ici, pas à la création", () => {
    expect(ecran).toMatch(/avecRole\s+plusieurs\s+\/>/);
    expect(lire("src/components/contacts/nouveau-contact.tsx")).not.toMatch(
      /avecRole|plusieurs/,
    );
  });

  it("enregistrer une fiche créée par Relvo la rend vérifiée (invariant n° 12)", () => {
    expect(actions).toMatch(
      /avant\?\.status === "auto"\s+\? await completeContact\(db, id, fiche\)\s+: await updateContact\(db, id, fiche\)/,
    );
    // Les activités ne partent que si le dirigeant y a touché.
    expect(actions).toContain("if (activityIds) {");
    expect(ecran).toContain("activitesAEnregistrer(saisie, initiale)");
    expect(ecran).toContain("role: roleAEnregistrer(saisie, initiale)");
  });

  it("supprimer est à l'écart, en rouge, et toujours confirmé", () => {
    expect(ecran).toContain("Supprimer le contact");
    expect(ecran).toContain("text-urgent");
    expect(ecran).toContain("<FeuilleDeConfirmation");
    expect(ecran).toContain('ton="efface"');
    expect(coutDeSupprimer("Hugo Baron")).toEqual({
      question: "Supprimer « Hugo Baron » ?",
      phrase:
        "Il sort de l'annuaire. Ses conversations et ses sujets restent, sans son nom.",
      confirmer: "Supprimer le contact",
      garder: "Garder le contact",
    });
    // Le geste n'est nulle part ailleurs : ni sur la fiche, ni dans l'annuaire.
    for (const ailleurs of ["fiche-contact", "fiche-note", "annuaire"]) {
      expect(
        lire(`src/components/contacts/${ailleurs}.tsx`),
        ailleurs,
      ).not.toContain("deleteContactAction");
    }
  });
});

describe("« Nouveau contact » — la feuille", () => {
  const feuille = lire("src/components/contacts/nouveau-contact.tsx");

  it("est une feuille du bas, sans mise au point d'office", () => {
    expect(feuille).toContain('side="bottom"');
    expect(feuille).toContain("Nouveau contact");
    expect(feuille).toContain("Ajouter le contact");
    expect(feuille).not.toContain("autoFocus");
  });

  it("s'ouvre depuis l'annuaire, et depuis une conversation pour enregistrer un inconnu", () => {
    expect(lire("src/components/contacts/annuaire.tsx")).toContain(
      "<NouveauContact activites={activites} onOpenChange={setNouveau} />",
    );
    const conversation = lire(
      "src/components/conversations/conversation-detail.tsx",
    );
    expect(conversation).toContain("<NouveauContact");
    expect(conversation).toContain("connu={contactPrefill}");
  });

  it("pose les activités choisies, ou rien : Relvo posera celle de sa boîte", () => {
    const actions = lire("src/server/actions/contacts.ts");
    expect(feuille).toContain(
      "ajouterContactAction(\n        ficheAEnregistrer(saisie),\n        saisie.activites,",
    );
    expect(actions).toContain("if (activityIds.length > 0) {");
  });

  it("la page de création et les formulaires d'avant sont partis", () => {
    for (const parti of [
      "src/app/(shell)/(app)/contacts/nouveau/page.tsx",
      "src/components/contacts/contact-detail.tsx",
      "src/components/contacts/contact-create-dialog.tsx",
      "src/components/contacts/new-contact-form.tsx",
      "src/components/contacts/contact-identifier-fields.tsx",
    ]) {
      expect(existsSync(join(ROOT, parti)), parti).toBe(false);
    }
    expect(lire("next.config.ts")).toMatch(
      /source: "\/contacts\/nouveau",\s+destination: "\/contacts"/,
    );
  });
});
