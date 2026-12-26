import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// LE PASSAGE D'UN COMPTE AU SERVEUR WHATSAPP (M51.15), autour de la bascule
// du domaine. Ce que ce fichier tient : l'ORDRE — les pièces, les
// identifiants, la bascule, le retrait de l'ancien compte, le filet — ; que
// RIEN NE BOUGE tant que tout n'est pas lu — un autre numéro, des pièces qui
// restent, un agrégateur qui se tait — ; et que ce que rien n'a fini se
// reprend.

class ErreurDuDomaine extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const doubles = vi.hoisted(() => ({
  config: vi.fn(),
  auPassage: vi.fn(),
  passer: vi.fn(),
  noterIdentites: vi.fn(),
  noterRetire: vi.fn(),
  enRoute: vi.fn(),
  pieces: vi.fn(),
  identifiants: vi.fn(),
  retirerChezLAgregateur: vi.fn(),
  session: vi.fn(),
  retirerSession: vi.fn(),
  regle: vi.fn(),
  filet: vi.fn(),
  demanderLeCode: vi.fn(),
  ordre: [] as string[],
}));

vi.mock("@relvo/db", () => ({
  // Le jour où l'agrégateur s'arrête — celui du domaine.
  FIN_DE_L_AGREGATEUR: new Date("2027-01-03T23:00:00.000Z"),
  err: (code: string, message: string) => ({ ok: false, code, message }),
  ok: (data: unknown) => ({ ok: true, data }),
  isDomainError: (e: unknown) =>
    e instanceof Error && typeof (e as { code?: unknown }).code === "string",
  tenantDb: (id: string) => ({ compte: id }),
  whatsappAuPassage: doubles.auPassage,
  passerWhatsAppAuServeur: doubles.passer,
  noterIdentites: doubles.noterIdentites,
  noterLAncienCompteRetire: doubles.noterRetire,
  passagesEnRoute: doubles.enRoute,
}));
vi.mock("@/lib/db", () => ({
  prisma: { channelConfig: { findUnique: doubles.config } },
}));
vi.mock("@/server/cached", () => ({ expireTenantData: vi.fn() }));
vi.mock("@/server/medias", () => ({
  completerLesPiecesPortees: doubles.pieces,
}));
vi.mock("@/server/messagerie/fournisseur", () => ({
  fournisseurDeMessagerie: async () => ({
    identifiantsDeWhatsApp: doubles.identifiants,
    retirer: doubles.retirerChezLAgregateur,
  }),
}));
vi.mock("@/server/waha/client", () => ({
  EchecWaha: class EchecWaha extends Error {},
  lireSession: doubles.session,
  retirerSession: doubles.retirerSession,
  wahaConfigure: doubles.regle,
}));
vi.mock("@/server/waha/filet", () => ({
  rattraperLaMessagerie: doubles.filet,
}));
vi.mock("@/server/waha/messagerie", () => ({
  messagerieWaha: { demanderLeCode: doubles.demanderLeCode },
}));

import { EchecWaha } from "@/server/waha/client";
import {
  demanderLeCodeDuPassage,
  finirLesPassages,
  terminerLePassage,
} from "@/server/waha/passage";

const CANAL = "0b0f6a0e-5a53-4e3e-9c1b-2f6f6c1d7a10";
const COMPTE_AGREGATEUR = "acc-unipile-1";
const BILAN = {
  channelId: CANAL,
  ancienCompte: COMPTE_AGREGATEUR,
  groupes: { renommes: 2, laisses: 0 },
  personnes: { renommees: 3, laissees: 0 },
  messages: 1,
};
const IDENTIFIANTS = {
  groupes: [{ ancien: "fil-1", neuf: "120363000000000001@g.us" }],
  messages: [{ ancien: "msg-1", neuf: "3EB0AAAA" }],
};
const SESSION = {
  name: CANAL,
  status: "WORKING",
  me: {
    id: "33600000001@c.us",
    lid: "100000000000001@lid",
    pushName: "Le dirigeant",
  },
};

/** Chaque double note son passage : c'est l'ordre qu'on tient. */
const noter =
  <T>(nom: string, rend: T) =>
  async () => {
    doubles.ordre.push(nom);
    return rend;
  };

beforeEach(() => {
  vi.clearAllMocks();
  doubles.ordre.length = 0;
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  doubles.regle.mockReturnValue(true);
  doubles.config.mockResolvedValue({
    accountId: "compte",
    provider: "unipile",
    externalAccountId: COMPTE_AGREGATEUR,
  });
  doubles.auPassage.mockResolvedValue({
    id: CANAL,
    numero: "33600000001",
    etat: "a-relier",
  });
  doubles.session.mockResolvedValue(SESSION);
  doubles.pieces.mockImplementation(
    noter("pieces", { completees: 0, restantes: false }),
  );
  doubles.identifiants.mockImplementation(noter("identifiants", IDENTIFIANTS));
  doubles.passer.mockImplementation(noter("bascule", BILAN));
  doubles.retirerChezLAgregateur.mockImplementation(noter("retrait", true));
  doubles.filet.mockImplementation(noter("filet", { entres: 0 }));
  doubles.noterIdentites.mockResolvedValue(undefined);
  doubles.noterRetire.mockResolvedValue({ note: true });
});

describe("terminerLePassage", () => {
  it("dans l'ordre : les pièces, les identifiants, la bascule, l'ancien compte, le filet", async () => {
    const avant = Date.now();
    const fin = await terminerLePassage(CANAL);
    expect(fin).toEqual({
      issue: "passe",
      bilan: BILAN,
      ancienCompteRetire: true,
    });
    expect(doubles.ordre).toEqual([
      "pieces",
      "identifiants",
      "bascule",
      "retrait",
      "filet",
    ]);

    // Les pièces de CE compte, tant que l'agrégateur les sert.
    expect(doubles.pieces).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "compte" }),
    );
    // Les identifiants de l'ancien compte, sur une fenêtre plus large que
    // celle d'où la réception reprendra.
    const lu = doubles.identifiants.mock.calls[0]![0];
    expect(lu.externalAccountId).toBe(COMPTE_AGREGATEUR);
    const bascule = doubles.passer.mock.calls[0]!;
    expect(bascule[0]).toEqual({ compte: "compte" });
    expect(bascule[1]).toBe(CANAL);
    expect(bascule[2]).toMatchObject({
      session: CANAL,
      numero: "33600000001",
      ...IDENTIFIANTS,
    });
    const depuis: Date = bascule[2].depuis;
    expect(avant - depuis.getTime()).toBeGreaterThanOrEqual(10 * 60_000 - 5);
    expect(avant - depuis.getTime()).toBeLessThan(10 * 60_000 + 5_000);
    expect(lu.depuis.getTime()).toBeLessThan(depuis.getTime());

    // « C'est moi », pour les mentions ; l'ancien compte, retiré et noté.
    expect(doubles.noterIdentites).toHaveBeenCalledWith(
      { compte: "compte" },
      CANAL,
      [expect.objectContaining({ isSelf: true, phone: "+33600000001" })],
    );
    expect(doubles.retirerChezLAgregateur).toHaveBeenCalledWith({
      channelId: CANAL,
      externalAccountId: COMPTE_AGREGATEUR,
    });
    expect(doubles.noterRetire).toHaveBeenCalledWith(
      { compte: "compte" },
      CANAL,
    );
    // Le filet relit par le serveur, sur le canal tel qu'il est devenu.
    expect(doubles.filet).toHaveBeenCalledWith(
      {
        accountId: "compte",
        channelId: CANAL,
        provider: "waha",
        externalAccountId: CANAL,
      },
      expect.any(Object),
    );
  });

  it("rien à passer : un canal déjà au serveur, ou que rien ne propose", async () => {
    doubles.config.mockResolvedValue({
      accountId: "compte",
      provider: "waha",
      externalAccountId: CANAL,
    });
    expect(await terminerLePassage(CANAL)).toEqual({ issue: "rien-a-passer" });
    doubles.config.mockResolvedValue(null);
    expect(await terminerLePassage(CANAL)).toEqual({ issue: "rien-a-passer" });

    doubles.config.mockResolvedValue({
      accountId: "compte",
      provider: "unipile",
      externalAccountId: COMPTE_AGREGATEUR,
    });
    doubles.auPassage.mockResolvedValue(null);
    expect(await terminerLePassage(CANAL)).toEqual({ issue: "rien-a-passer" });
    expect(doubles.session).not.toHaveBeenCalled();
    expect(doubles.passer).not.toHaveBeenCalled();
  });

  it("la session n'est pas reliée : on attend, rien ne bouge", async () => {
    for (const status of ["SCAN_QR_CODE", "STARTING", "FAILED"]) {
      doubles.session.mockResolvedValue({ name: CANAL, status, me: null });
      expect(await terminerLePassage(CANAL)).toEqual({ issue: "pas-relie" });
    }
    doubles.session.mockResolvedValue(null);
    expect(await terminerLePassage(CANAL)).toEqual({ issue: "pas-relie" });
    expect(doubles.ordre).toEqual([]);
    expect(doubles.retirerSession).not.toHaveBeenCalled();
  });

  it("un autre numéro : la session est retirée, l'agrégateur continue de lire", async () => {
    doubles.session.mockResolvedValue({
      ...SESSION,
      me: { ...SESSION.me, id: "33699999999@c.us" },
    });
    expect(await terminerLePassage(CANAL)).toEqual({ issue: "autre-numero" });
    expect(doubles.retirerSession).toHaveBeenCalledWith(CANAL);
    expect(doubles.ordre).toEqual([]);
    expect(doubles.retirerChezLAgregateur).not.toHaveBeenCalled();
  });

  it("des pièces restent à compléter : on ne bascule pas, les crons reprendront", async () => {
    doubles.pieces.mockImplementation(
      noter("pieces", { completees: 40, restantes: true }),
    );
    expect(await terminerLePassage(CANAL)).toMatchObject({
      issue: "a-reprendre",
    });
    expect(doubles.ordre).toEqual(["pieces"]);
  });

  it("l'agrégateur se tait : rien n'a bougé, et aucun compte n'est retiré", async () => {
    doubles.identifiants.mockRejectedValue(new Error("502"));
    expect(await terminerLePassage(CANAL)).toMatchObject({
      issue: "a-reprendre",
    });
    expect(doubles.passer).not.toHaveBeenCalled();
    expect(doubles.retirerChezLAgregateur).not.toHaveBeenCalled();
    expect(doubles.retirerSession).not.toHaveBeenCalled();
  });

  it("le serveur se tait : à reprendre, sans bruit au journal", async () => {
    doubles.session.mockRejectedValue(new EchecWaha("muet", null));
    expect(await terminerLePassage(CANAL)).toEqual({
      issue: "a-reprendre",
      pourquoi: "le serveur n'a pas répondu",
    });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("un autre passage l'a fini entre-temps : ce n'est pas une erreur", async () => {
    doubles.passer.mockRejectedValue(
      new ErreurDuDomaine("INVALID_STATE", "déjà lu par le serveur"),
    );
    expect(await terminerLePassage(CANAL)).toEqual({ issue: "rien-a-passer" });
    expect(doubles.retirerChezLAgregateur).not.toHaveBeenCalled();
  });

  it("l'ancien compte ne se retire pas : le passage est fait, et rien n'est noté — un cron le retentera", async () => {
    doubles.retirerChezLAgregateur.mockResolvedValue(false);
    expect(await terminerLePassage(CANAL)).toMatchObject({
      issue: "passe",
      ancienCompteRetire: false,
    });
    expect(doubles.noterRetire).not.toHaveBeenCalled();
    expect(doubles.filet).toHaveBeenCalled();
  });
});

describe("après l'arrêt de l'agrégateur", () => {
  const LE_LENDEMAIN = new Date("2027-01-05T09:00:00.000Z");
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(LE_LENDEMAIN);
  });
  afterEach(() => vi.useRealTimers());

  it("il ne répondra plus : le compte passe quand même, sans le nom de ses groupes, et sans relire avant la bascule", async () => {
    doubles.identifiants.mockRejectedValue(new Error("arrêté"));
    doubles.retirerChezLAgregateur.mockResolvedValue(false);
    const fin = await terminerLePassage(CANAL);
    expect(fin).toMatchObject({ issue: "passe", ancienCompteRetire: false });
    const bascule = doubles.passer.mock.calls[0]![2];
    expect(bascule.groupes).toEqual([]);
    expect(bascule.messages).toEqual([]);
    // Sans traduction des messages récents, relire avant la bascule les
    // ferait entrer deux fois.
    expect(bascule.depuis.getTime()).toBe(LE_LENDEMAIN.getTime());
    // Plus rien à retirer chez lui : on le note, les crons ne le retentent pas.
    expect(doubles.noterRetire).toHaveBeenCalledWith(
      { compte: "compte" },
      CANAL,
    );
  });

  it("des pièces qu'il ne servira plus ne retiennent pas le passage", async () => {
    doubles.pieces.mockResolvedValue({ completees: 0, restantes: true });
    expect(await terminerLePassage(CANAL)).toMatchObject({ issue: "passe" });
  });

  it("s'il répond encore, rien ne change : ses identifiants servent", async () => {
    await terminerLePassage(CANAL);
    expect(doubles.passer.mock.calls[0]![2]).toMatchObject(IDENTIFIANTS);
  });
});

describe("finirLesPassages — ce que les crons reprennent", () => {
  it("sans serveur réglé, rien ne se lit", async () => {
    doubles.regle.mockReturnValue(false);
    expect(await finirLesPassages()).toEqual({
      enRoute: 0,
      passes: 0,
      retires: 0,
    });
    expect(doubles.enRoute).not.toHaveBeenCalled();
  });

  it("une session reliée se bascule, un ancien compte resté se retire", async () => {
    doubles.enRoute.mockResolvedValue([
      {
        accountId: "compte",
        channelId: CANAL,
        reste: "a-basculer",
        compte: COMPTE_AGREGATEUR,
      },
      {
        accountId: "autre",
        channelId: "canal-passe",
        reste: "a-retirer",
        compte: "acc-unipile-2",
      },
    ]);
    expect(await finirLesPassages()).toEqual({
      enRoute: 2,
      passes: 1,
      retires: 1,
    });
    expect(doubles.retirerChezLAgregateur).toHaveBeenCalledWith({
      channelId: "canal-passe",
      externalAccountId: "acc-unipile-2",
    });
    expect(doubles.noterRetire).toHaveBeenCalledWith(
      { compte: "autre" },
      "canal-passe",
    );
  });

  it("un passage proposé dont le dirigeant n'a pas saisi le code n'est pas un passage fini", async () => {
    doubles.enRoute.mockResolvedValue([
      {
        accountId: "compte",
        channelId: CANAL,
        reste: "a-basculer",
        compte: COMPTE_AGREGATEUR,
      },
    ]);
    doubles.session.mockResolvedValue(null);
    expect(await finirLesPassages()).toEqual({
      enRoute: 1,
      passes: 0,
      retires: 0,
    });
    expect(doubles.passer).not.toHaveBeenCalled();
  });
});

describe("le code du passage", () => {
  const db = { compte: "compte" } as never;

  it("se demande pour le numéro que le canal porte — il ne se saisit pas", async () => {
    doubles.demanderLeCode.mockResolvedValue({ code: "ABCD-1234" });
    expect(await demanderLeCodeDuPassage(db, CANAL)).toEqual({
      ok: true,
      data: { code: "ABCD-1234" },
    });
    expect(doubles.demanderLeCode).toHaveBeenCalledWith({
      channelId: CANAL,
      numero: "33600000001",
    });
  });

  it("ne se demande que pour un WhatsApp dont le passage est proposé", async () => {
    for (const lu of [
      null,
      { id: CANAL, numero: "33600000001", etat: "relie" },
    ]) {
      doubles.auPassage.mockResolvedValue(lu);
      expect(await demanderLeCodeDuPassage(db, CANAL)).toMatchObject({
        ok: false,
        code: "INVALID_STATE",
      });
    }
    expect(doubles.demanderLeCode).not.toHaveBeenCalled();
  });

  it("rend le refus du serveur tel qu'il le dit", async () => {
    doubles.demanderLeCode.mockRejectedValue(
      new ErreurDuDomaine("CONFLICT", "WhatsApp est déjà relié."),
    );
    expect(await demanderLeCodeDuPassage(db, CANAL)).toEqual({
      ok: false,
      code: "CONFLICT",
      message: "WhatsApp est déjà relié.",
    });
  });
});
