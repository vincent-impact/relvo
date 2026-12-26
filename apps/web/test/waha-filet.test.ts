import { beforeEach, describe, expect, it, vi } from "vitest";

// LE FILET DE LA RÉCEPTION (M51.18). Ce que ce fichier tient : d'où la
// relecture reprend — un peu avant le dernier message connu, JAMAIS avant la
// liaison, le serveur gardant des années d'historique (PITFALLS #98) — ; que
// tout passe par la réception commune, dans l'ordre du temps ; et qu'un
// serveur muet n'arrête rien.

const doubles = vi.hoisted(() => ({
  dernierMessage: vi.fn(),
  config: vi.fn(),
  canaux: vi.fn(),
  listerMessages: vi.fn(),
  numeroDuMasque: vi.fn(),
  recevoirMessagerie: vi.fn(),
  relancerSession: vi.fn(),
}));

// Du domaine, la lecture PURE d'un blocage — la vraie ; le module entier charge la base.
vi.mock("@relvo/db", async () => {
  const reel = await import("../../../packages/db/src/domain/channels");
  return { blocageDe: reel.blocageDe };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    message: { findFirst: doubles.dernierMessage },
    channelConfig: {
      findUnique: doubles.config,
      findMany: doubles.canaux,
    },
  },
}));
vi.mock("@/server/messagerie/reception", () => ({
  recevoirMessagerie: doubles.recevoirMessagerie,
}));
vi.mock("@/server/waha/messagerie", () => ({
  messagerieWaha: { nom: "waha" },
}));
vi.mock("@/server/waha/client", () => ({
  EchecWaha: class EchecWaha extends Error {},
  listerMessages: doubles.listerMessages,
  numeroDuMasque: doubles.numeroDuMasque,
  relancerSession: doubles.relancerSession,
}));

import { EchecWaha } from "@/server/waha/client";
import {
  rattraperLaMessagerie,
  rattraperLesMessageries,
  relancerLesMessageriesDebloquees,
} from "@/server/waha/filet";

const CANAL = "0b0f6a0e-5a53-4e3e-9c1b-2f6f6c1d7a10";
const canal = {
  accountId: "compte",
  channelId: CANAL,
  provider: "waha",
  externalAccountId: CANAL,
};
const LIAISON = new Date("2026-12-20T08:00:00Z");
const t = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

/** Un message texte d'une personne, tel que le serveur le rend. */
const texte = (id: string, quand: string, fromMe = false) => ({
  id: `${fromMe}_100000000000002@lid_${id}`,
  timestamp: t(quand),
  from: "100000000000002@lid",
  fromMe,
  body: "Bonjour",
  _data: {
    Info: {
      Chat: "100000000000002@lid",
      Sender: fromMe ? "100000000000001@lid" : "100000000000002@lid",
      SenderAlt: fromMe ? "" : "33600000002@s.whatsapp.net",
      RecipientAlt: fromMe ? "33600000002@s.whatsapp.net" : "",
      ID: id,
      Type: "text",
    },
    Message: { conversation: "Bonjour" },
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  doubles.config.mockResolvedValue({ lastSyncAt: LIAISON });
  doubles.dernierMessage.mockResolvedValue(null);
  doubles.listerMessages.mockResolvedValue([]);
  doubles.numeroDuMasque.mockResolvedValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
  doubles.recevoirMessagerie.mockResolvedValue({
    issue: "recu",
    created: true,
  });
});

describe("d'où le filet reprend", () => {
  const depuis = () => doubles.listerMessages.mock.calls[0][1].depuis as Date;

  it("un peu avant le dernier message connu", async () => {
    doubles.dernierMessage.mockResolvedValue({
      receivedAt: new Date("2026-12-26T10:00:00Z"),
      sentAt: null,
      createdAt: new Date("2026-12-26T10:00:05Z"),
    });
    await rattraperLaMessagerie(canal, { budgetMs: 10_000 });
    expect(depuis()).toEqual(new Date("2026-12-26T09:50:00Z"));
    expect(doubles.listerMessages.mock.calls[0][0]).toBe(CANAL);
  });

  it("jamais avant la liaison — ni sans message connu, ni quand le dernier la précède de peu", async () => {
    await rattraperLaMessagerie(canal, { budgetMs: 10_000 });
    expect(depuis()).toEqual(LIAISON);

    doubles.listerMessages.mockClear();
    doubles.dernierMessage.mockResolvedValue({
      receivedAt: new Date("2026-12-20T08:03:00Z"),
      sentAt: null,
      createdAt: new Date("2026-12-20T08:03:00Z"),
    });
    await rattraperLaMessagerie(canal, { budgetMs: 10_000 });
    expect(depuis()).toEqual(LIAISON);
  });

  it("sans date de liaison, ou sans session, rien n'est relu : l'historique du serveur n'est pas à importer", async () => {
    doubles.config.mockResolvedValue({ lastSyncAt: null });
    expect(await rattraperLaMessagerie(canal, { budgetMs: 10_000 })).toEqual({
      relus: 0,
      entres: 0,
      complet: true,
    });
    await rattraperLaMessagerie(
      { ...canal, externalAccountId: null },
      { budgetMs: 10_000 },
    );
    expect(doubles.listerMessages).not.toHaveBeenCalled();
  });
});

describe("ce que le filet fait de ce qu'il relit", () => {
  it("tout passe par la réception commune, dans l'ordre du temps ; ce qui n'est pas un message est laissé", async () => {
    doubles.listerMessages.mockResolvedValue([
      texte("AC03", "2026-12-26T10:03:00Z"),
      {
        ...texte("AC02", "2026-12-26T10:02:00Z"),
        _data: { Info: { Chat: "100000000000002@lid", Type: "reaction" } },
      },
      texte("AC01", "2026-12-26T10:01:00Z", true),
    ]);
    // Le premier manquait ; le second était déjà là.
    doubles.recevoirMessagerie
      .mockResolvedValueOnce({ issue: "envoye", messageId: "m1" })
      .mockResolvedValueOnce({
        issue: "recu",
        messageId: "m3",
        created: false,
      });
    expect(await rattraperLaMessagerie(canal, { budgetMs: 10_000 })).toEqual({
      relus: 3,
      entres: 1,
      complet: true,
    });
    const passes = doubles.recevoirMessagerie.mock.calls.map(
      ([leCanal, message, fournisseur]) => ({
        leCanal,
        id: message.externalId,
        sens: message.sens,
        fournisseur,
      }),
    );
    expect(passes).toEqual([
      {
        leCanal: canal,
        id: "AC01",
        sens: "envoye",
        fournisseur: { nom: "waha" },
      },
      {
        leCanal: canal,
        id: "AC03",
        sens: "recu",
        fournisseur: { nom: "waha" },
      },
    ]);
  });

  it("un identifiant masqué sans numéro se demande une fois par passage", async () => {
    const sansNumero = (id: string, quand: string) => {
      const m = texte(id, quand);
      m._data.Info.SenderAlt = "";
      return m;
    };
    doubles.listerMessages.mockResolvedValue([
      sansNumero("AC01", "2026-12-26T10:01:00Z"),
      sansNumero("AC02", "2026-12-26T10:02:00Z"),
    ]);
    doubles.numeroDuMasque.mockResolvedValue("33600000002@c.us");
    await rattraperLaMessagerie(canal, { budgetMs: 10_000 });
    expect(doubles.numeroDuMasque).toHaveBeenCalledTimes(1);
    for (const [, message] of doubles.recevoirMessagerie.mock.calls) {
      expect(message.entrant.externalThreadId).toBe("33600000002@c.us");
    }
  });

  it("une pleine page appelle la suivante ; un serveur muet n'arrête rien et ne prétend pas avoir fini", async () => {
    const page = Array.from({ length: 100 }, (_, i) =>
      texte(`AC${String(i).padStart(4, "0")}`, "2026-12-26T10:00:00Z"),
    );
    doubles.listerMessages
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce([texte("ACFIN", "2026-12-26T11:00:00Z")]);
    const bilan = await rattraperLaMessagerie(canal, { budgetMs: 10_000 });
    expect(bilan).toMatchObject({ relus: 101, complet: true });
    expect(doubles.listerMessages.mock.calls.map((c) => c[1].offset)).toEqual([
      0, 100,
    ]);

    doubles.listerMessages.mockReset();
    doubles.listerMessages.mockRejectedValue(new EchecWaha("muet", null));
    expect(await rattraperLaMessagerie(canal, { budgetMs: 10_000 })).toEqual({
      relus: 0,
      entres: 0,
      complet: false,
    });
  });
});

describe("le filet de toutes les messageries, aux deux crons", () => {
  it("ne regarde que les messageries reliées que ce serveur sert, et dit ce qui reste", async () => {
    doubles.canaux.mockResolvedValue([canal, { ...canal, channelId: "autre" }]);
    doubles.listerMessages
      .mockResolvedValueOnce([texte("AC01", "2026-12-26T10:01:00Z")])
      .mockRejectedValueOnce(new EchecWaha("muet", null));
    expect(await rattraperLesMessageries({ budgetMs: 10_000 })).toEqual({
      messageries: 2,
      entres: 1,
      incompletes: 1,
    });
    expect(doubles.canaux.mock.calls[0][0].where).toEqual({
      provider: "waha",
      externalAccountId: { not: null },
      status: "connected",
    });
  });
});

describe("un numéro bloqué par WhatsApp se relance à l'échéance (M51.10)", () => {
  const maintenant = new Date("2026-12-26T12:50:00Z");
  const ligne = (session: string, connectionData: unknown) => ({
    externalAccountId: session,
    connectionData,
  });

  it("échu, ou sans échéance connue : la session est relancée ; encore bloqué, on attend ; une simple déconnexion n'est pas relancée", async () => {
    doubles.canaux.mockResolvedValue([
      ligne("echu", { blocage: { jusqua: "2026-12-26T10:00:00Z" } }),
      ligne("encore", { blocage: { jusqua: "2026-12-27T10:00:00Z" } }),
      ligne("inconnu", { blocage: { jusqua: null } }),
      ligne("deconnectee", null),
    ]);
    doubles.relancerSession.mockResolvedValue(undefined);
    expect(await relancerLesMessageriesDebloquees(maintenant)).toEqual({
      bloquees: 3,
      relancees: 2,
    });
    expect(doubles.relancerSession.mock.calls.map((c) => c[0])).toEqual([
      "echu",
      "inconnu",
    ]);
    expect(doubles.canaux.mock.calls[0][0].where).toEqual({
      provider: "waha",
      status: "error",
      externalAccountId: { not: null },
    });
  });

  it("un serveur muet laisse la relance pour le passage suivant", async () => {
    doubles.canaux.mockResolvedValue([
      ligne("echu", { blocage: { jusqua: "2026-12-26T10:00:00Z" } }),
    ]);
    doubles.relancerSession.mockRejectedValue(new EchecWaha("muet", null));
    expect(await relancerLesMessageriesDebloquees(maintenant)).toEqual({
      bloquees: 1,
      relancees: 0,
    });
  });
});
