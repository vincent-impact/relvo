import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// L'ÉTAT D'UNE MESSAGERIE (M51.10). Deux états ne sont pas « à reconnecter »,
// parce que le dirigeant n'y peut rien : WhatsApp a bloqué son numéro pour un
// temps — il faut attendre, le relier à nouveau ne lève pas le blocage — ; ou
// le serveur de Relvo ne répond plus. Ce fichier tient leurs mots, leur
// couleur, l'absence de tout geste, et d'où la fiche les apprend.

const doubles = vi.hoisted(() => ({
  etat: vi.fn(),
  joignable: vi.fn(),
  setChannelConfigStatus: vi.fn(),
}));

vi.mock("@relvo/db", () => ({
  isNeverConnected: () => false,
  setChannelConfigStatus: doubles.setChannelConfigStatus,
}));
vi.mock("@/server/comptes", () => ({
  compteChezLeFournisseur: async () => ({
    etat: doubles.etat,
    joignable: doubles.joignable,
  }),
}));
// La veille sur les lectures n'est pas le sujet : ses modules chargent le modèle.
vi.mock("@/server/ia/pipeline/rattrapage", () => ({
  demanderLecturesManquantes: vi.fn(),
  relancerLignesEnPanne: vi.fn(),
}));
vi.mock("@/server/lecture-en-cours", () => ({ boiteEnMiseEnRoute: vi.fn() }));

import {
  type BoiteDeFiche,
  MOT_BLOQUE,
  MOT_INTERROMPU,
  direDeLaMessagerie,
  direDeWhatsApp,
  etatDeWhatsApp,
  jusquA,
} from "@/lib/construction";
import { avecLeurEtat } from "@/server/boites";
import { blocageDepuisWaha } from "@/server/waha/statut";

const lire = (f: string) =>
  readFileSync(resolve(import.meta.dirname, "..", f), "utf8");

// Samedi 26 décembre 2026, 12 h 50 à Paris.
const now = new Date("2026-12-26T12:50:00+01:00");
const whatsapp = (b: Partial<BoiteDeFiche> = {}): BoiteDeFiche => ({
  nom: "WhatsApp",
  activites: [{ id: "c", name: "Le Comptoir des Arènes" }],
  dernierMessage: new Date("2026-12-25T18:00:00+01:00"),
  enLecture: false,
  statut: "error",
  provider: "waha",
  ...b,
});

describe("jusqu'à quand un numéro est bloqué", () => {
  it("à l'échelle où cela se lit : l'heure aujourd'hui, « demain », le jour dans la semaine, puis la date", () => {
    expect(jusquA("2026-12-26T18:30:00+01:00", now)).toBe(
      "jusqu’à 18\u00a0h\u00a030",
    );
    expect(jusquA("2026-12-27T14:00:00+01:00", now)).toBe(
      "jusqu’à demain 14\u00a0h",
    );
    expect(jusquA("2026-12-30T09:00:00+01:00", now)).toBe("jusqu’à mercredi");
    expect(jusquA("2027-01-12T09:00:00+01:00", now)).toBe("jusqu’au 12 janv.");
  });

  it("rien quand WhatsApp ne l'a pas dit, ou que c'est passé", () => {
    expect(jusquA(null, now)).toBeNull();
    expect(jusquA("2026-12-26T12:00:00+01:00", now)).toBeNull();
  });
});

describe("bloqué par WhatsApp", () => {
  const bloque = whatsapp({
    empechement: { nature: "bloque", jusqua: "2026-12-27T14:00:00+01:00" },
  });

  it("la ligne le dit, avec l'échéance — à la place de « À reconnecter »", () => {
    expect(direDeWhatsApp(bloque, "c", now)).toEqual({
      sert: true,
      dire: "jusqu’à demain 14\u00a0h",
      alerte: false,
      aReconnecter: false,
      avecGoogle: false,
      empeche: "bloque",
    });
    expect(MOT_BLOQUE).toBe("Bloqué par WhatsApp");
    // Hors d'une fiche aussi — le compte qui attend ses activités.
    expect(direDeLaMessagerie(bloque, now).empeche).toBe("bloque");
    // Sans échéance connue, le mot seul.
    expect(
      direDeWhatsApp(
        whatsapp({ empechement: { nature: "bloque", jusqua: null } }),
        "c",
        now,
      ).dire,
    ).toBe("");
  });

  it("la feuille dit d'attendre, et n'offre AUCUN geste : relier à nouveau ne lève pas le blocage", () => {
    expect(etatDeWhatsApp({ ...bloque, numero: null }, now)).toEqual({
      ton: "alerte",
      titre: "Bloqué par WhatsApp",
      phrase:
        "WhatsApp a bloqué ce numéro jusqu’à demain 14\u00a0h. Il n’y a rien à faire qu’attendre : le relier à nouveau ne lève pas le blocage.",
      aReconnecter: false,
    });
    // Sans échéance connue : « pour un temps ».
    expect(
      etatDeWhatsApp(
        {
          ...whatsapp({ empechement: { nature: "bloque", jusqua: null } }),
          numero: null,
        },
        now,
      ).phrase,
    ).toBe(
      "WhatsApp a bloqué ce numéro pour un temps. Il n’y a rien à faire qu’attendre : le relier à nouveau ne lève pas le blocage.",
    );
  });
});

describe("service interrompu", () => {
  const interrompu = whatsapp({
    statut: "connected",
    empechement: { nature: "interrompu" },
  });

  it("la ligne le dit, sans échéance ni alerte", () => {
    expect(direDeWhatsApp(interrompu, "c", now)).toEqual({
      sert: true,
      dire: "",
      alerte: false,
      aReconnecter: false,
      avecGoogle: false,
      empeche: "interrompu",
    });
    expect(MOT_INTERROMPU).toBe("Service interrompu");
  });

  it("la feuille dit que ce n'est pas de son fait, en gris, sans geste", () => {
    expect(etatDeWhatsApp({ ...interrompu, numero: null }, now)).toEqual({
      ton: "neutre",
      titre: "Service interrompu",
      phrase:
        "Relvo ne joint plus son serveur WhatsApp. Ce n’est pas de votre fait : vos messages reviendront dès qu’il répond.",
      aReconnecter: false,
    });
  });
});

describe("ce que l'écran en fait", () => {
  it("la ligne : ambre pour le blocage, gris pour l'interruption — le violet reste à l'invitation", () => {
    const liste = lire("src/components/activites/messageries.tsx");
    // L'échéance d'un blocage se lit en entier, à côté de l'interrupteur.
    expect(liste).toMatch(/entiere=\{dW\.empeche === "bloque"\}/);
    expect(liste).toMatch(/d\.empeche === "interrompu"\s+\? "text-secondaire"/);
    expect(liste).toMatch(
      /d\.empeche === "bloque" \|\| d\.aReconnecter\s+\? "text-attente-texte"/,
    );
  });

  it("« Reconnecter » ne s'offre que pour ce qui se reconnecte — dans les trois feuilles", () => {
    for (const f of [
      "src/components/activites/feuille-whatsapp.tsx",
      "src/components/activites/feuille-de-boite.tsx",
      "src/components/activites/messageries-du-compte.tsx",
    ]) {
      expect(lire(f)).toMatch(/etat\.aReconnecter \? \(/);
      expect(lire(f)).not.toMatch(/etat\.ton === "alerte" \? \(/);
    }
    // Et le point de la carte d'état est gris pour un service interrompu.
    expect(lire("src/components/activites/feuille-de-boite.tsx")).toMatch(
      /etat\.ton === "neutre"\s+\? "bg-secondaire"/,
    );
  });
});

describe("d'où la fiche l'apprend", () => {
  const db = {} as never;
  const boite = {
    id: "canal",
    provider: "waha",
    statut: "connected" as const,
    externalAccountId: "canal",
    blocage: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    doubles.joignable.mockResolvedValue(true);
    doubles.etat.mockResolvedValue(null);
  });

  it("le serveur ne répond pas : service interrompu — on ne lui demande rien de plus, et le statut gardé ne bouge pas", async () => {
    doubles.joignable.mockResolvedValue(false);
    const [vue] = await avecLeurEtat(db, [boite]);
    expect(vue).toMatchObject({
      statut: "connected",
      empechement: { nature: "interrompu" },
    });
    expect(doubles.etat).not.toHaveBeenCalled();
    expect(doubles.setChannelConfigStatus).not.toHaveBeenCalled();
  });

  it("un blocage noté ne se dit que tant que rien ne s'y lit", async () => {
    const jusqua = new Date("2026-12-27T14:00:00+01:00");
    const [bloquee] = await avecLeurEtat(db, [
      { ...boite, statut: "error" as const, blocage: { jusqua } },
    ]);
    expect(bloquee.empechement).toEqual({ nature: "bloque", jusqua });
    // La session est revenue : le fournisseur dit « reliée », le blocage ne se dit plus.
    doubles.etat.mockResolvedValue("connected");
    const [revenue] = await avecLeurEtat(db, [
      { ...boite, statut: "error" as const, blocage: { jusqua } },
    ]);
    expect(revenue).toMatchObject({ statut: "connected", empechement: null });
  });

  it("le service se joint une fois par lecture, quel que soit le nombre de boîtes ; une boîte sans configuration ne demande rien", async () => {
    const vues = await avecLeurEtat(db, [
      boite,
      { ...boite, id: "autre" },
      { ...boite, id: "sans", statut: null },
    ]);
    expect(doubles.joignable).toHaveBeenCalledTimes(1);
    expect(vues.map((v) => v.empechement)).toEqual([null, null, null]);
  });
});

describe("un échec de session est-il un blocage ?", () => {
  it("le motif du serveur le dit, avec sa durée en nanosecondes", () => {
    expect(
      blocageDepuisWaha(
        { reason: { event: "TemporaryBan", Code: 101, Expire: 86400e9 } },
        now,
      ),
    ).toEqual({ jusqua: new Date("2026-12-27T12:50:00+01:00") });
    // WhatsApp ne dit pas toujours quand le blocage finit.
    expect(
      blocageDepuisWaha({ reason: { event: "TemporaryBan", Expire: 0 } }, now),
    ).toEqual({ jusqua: null });
  });

  it("une déconnexion, ou rien, n'en est pas un", () => {
    expect(
      blocageDepuisWaha({ reason: { event: "LoggedOut", Reason: 401 } }, now),
    ).toBeNull();
    expect(blocageDepuisWaha(null, now)).toBeNull();
    expect(blocageDepuisWaha({ messageCapping: {} }, now)).toBeNull();
  });
});
