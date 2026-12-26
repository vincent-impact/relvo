import { beforeEach, describe, expect, it, vi } from "vitest";

// VEILLER SUR LE SERVEUR WHATSAPP (M51.13). Ce que ce fichier tient : ce que
// la veille conclut de l'état des sessions — un webhook perdu se corrige, un
// passage ne dit rien, une session disparue est à reconnecter — ; qu'une
// simple lecture ne corrige rien ; qu'un serveur qui se tait ne fait passer
// aucune messagerie « à reconnecter » ; et quand l'administrateur est prévenu.

const doubles = vi.hoisted(() => ({
  canaux: vi.fn(),
  admins: vi.fn(),
  poser: vi.fn(),
  joignable: vi.fn(),
  sessions: vi.fn(),
  version: vi.fn(),
  regle: vi.fn(),
  email: vi.fn(),
}));

// Du domaine, la lecture PURE d'un blocage — la vraie ; le module entier charge la base.
vi.mock("@relvo/db", async () => {
  const reel = await import("../../../packages/db/src/domain/channels");
  return {
    messagerieBloquee: reel.messagerieBloquee,
    setChannelConfigStatus: doubles.poser,
    tenantDb: (id: string) => ({ compte: id }),
  };
});
vi.mock("@/lib/db", () => ({
  prisma: {
    channelConfig: { findMany: doubles.canaux },
    account: { findMany: doubles.admins },
  },
}));
vi.mock("@/lib/email", () => ({ sendAdminAlertEmail: doubles.email }));
vi.mock("@/server/waha/client", () => ({
  EchecWaha: class EchecWaha extends Error {},
  listerSessions: doubles.sessions,
  serveurJoignable: doubles.joignable,
  versionDuServeur: doubles.version,
  wahaConfigure: doubles.regle,
}));

import { EchecWaha } from "@/server/waha/client";
import { versionRefusee } from "@/server/waha/statut";
import {
  alerteDeVeille,
  alerteDeVersion,
  bilanDeVeille,
  veilleDesCrons,
  veillerSurLeServeur,
  type MessagerieVeillee,
} from "@/server/waha/veille";

const MAINTENANT = new Date("2026-12-27T06:00:00Z");

const messagerie = (
  channelId: string,
  statut: MessagerieVeillee["statut"],
  plus: Partial<MessagerieVeillee> = {},
): MessagerieVeillee => ({
  accountId: `compte-${channelId}`,
  channelId,
  statut,
  reliee: true,
  bloquee: false,
  ...plus,
});

describe("bilanDeVeille — ce que le serveur dit, face à ce que la base sait", () => {
  it("laisse tranquille ce qui concorde", () => {
    const bilan = bilanDeVeille(
      [messagerie("a", "connected"), messagerie("b", "error")],
      [
        { name: "a", status: "WORKING" },
        { name: "b", status: "FAILED" },
      ],
    );
    expect(bilan).toEqual({
      reliees: 1,
      aReconnecter: 1,
      bloquees: 0,
      sansMessagerie: 0,
      corrections: [],
    });
  });

  it("corrige ce qu'un webhook perdu a laissé faux, dans les deux sens", () => {
    const bilan = bilanDeVeille(
      [messagerie("tombee", "connected"), messagerie("revenue", "error")],
      [
        { name: "tombee", status: "FAILED" },
        { name: "revenue", status: "WORKING" },
      ],
    );
    expect(bilan.corrections).toEqual([
      { accountId: "compte-tombee", channelId: "tombee", statut: "error" },
      {
        accountId: "compte-revenue",
        channelId: "revenue",
        statut: "connected",
      },
    ]);
    expect(bilan).toMatchObject({ reliees: 1, aReconnecter: 1 });
  });

  it("ne conclut rien d'un passage : le serveur redémarre", () => {
    const bilan = bilanDeVeille(
      [messagerie("a", "connected"), messagerie("b", "error")],
      [
        { name: "a", status: "STARTING" },
        { name: "b", status: "STOPPED" },
      ],
    );
    expect(bilan.corrections).toEqual([]);
    expect(bilan).toMatchObject({ reliees: 1, aReconnecter: 1 });
  });

  it("tient pour « à reconnecter » une session que le serveur ne connaît plus", () => {
    const bilan = bilanDeVeille([messagerie("perdue", "connected")], []);
    expect(bilan.corrections).toEqual([
      { accountId: "compte-perdue", channelId: "perdue", statut: "error" },
    ]);
    expect(bilan.aReconnecter).toBe(1);
  });

  it("compte à part une messagerie bloquée par WhatsApp — sauf si elle est revenue", () => {
    const bilan = bilanDeVeille(
      [
        messagerie("bloquee", "error", { bloquee: true }),
        messagerie("levee", "error", { bloquee: true }),
      ],
      [
        { name: "bloquee", status: "FAILED" },
        { name: "levee", status: "WORKING" },
      ],
    );
    expect(bilan).toMatchObject({ bloquees: 1, reliees: 1, aReconnecter: 0 });
  });

  it("ne compte ni ne corrige une messagerie en cours de liaison, ni une désactivée", () => {
    const bilan = bilanDeVeille(
      [
        messagerie("en-liaison", "pending", { reliee: false }),
        messagerie("coupee", "disabled"),
      ],
      [
        { name: "en-liaison", status: "SCAN_QR_CODE" },
        { name: "coupee", status: "WORKING" },
      ],
    );
    expect(bilan).toEqual({
      reliees: 0,
      aReconnecter: 0,
      bloquees: 0,
      sansMessagerie: 0,
      corrections: [],
    });
  });

  it("signale une session que plus aucune messagerie ne porte", () => {
    const bilan = bilanDeVeille(
      [messagerie("a", "connected")],
      [
        { name: "a", status: "WORKING" },
        { name: "orpheline", status: "WORKING" },
      ],
    );
    expect(bilan.sansMessagerie).toBe(1);
  });
});

describe("veillerSurLeServeur", () => {
  const ligne = (channelId: string, status: string, plus = {}) => ({
    accountId: `compte-${channelId}`,
    channelId,
    status,
    externalAccountId: channelId,
    connectionData: null,
    ...plus,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    doubles.regle.mockReturnValue(true);
    doubles.joignable.mockResolvedValue(true);
    doubles.version.mockResolvedValue("2026.11.1");
    doubles.admins.mockResolvedValue([{ email: "admin@relvo.test" }]);
    doubles.canaux.mockResolvedValue([
      ligne("a", "connected"),
      ligne("b", "connected"),
    ]);
    doubles.sessions.mockResolvedValue([
      { name: "a", status: "WORKING" },
      { name: "b", status: "FAILED" },
    ]);
  });

  it("ne demande rien quand aucun serveur n'est réglé", async () => {
    doubles.regle.mockReturnValue(false);
    expect(await veillerSurLeServeur({ corriger: true })).toEqual({
      regle: false,
    });
    expect(doubles.canaux).not.toHaveBeenCalled();
  });

  it("corrige par le domaine quand ce sont les crons qui veillent", async () => {
    const veille = await veillerSurLeServeur({
      corriger: true,
      maintenant: MAINTENANT,
    });
    expect(doubles.poser).toHaveBeenCalledExactlyOnceWith(
      { compte: "compte-b" },
      "b",
      "error",
      MAINTENANT,
    );
    expect(veille).toEqual({
      regle: true,
      repond: true,
      version: "2026.11.1",
      messageries: 2,
      corrigees: 1,
      reliees: 1,
      aReconnecter: 1,
      bloquees: 0,
      sansMessagerie: 0,
    });
  });

  it("ne corrige rien quand c'est le backoffice qui regarde", async () => {
    const veille = await veillerSurLeServeur({ corriger: false });
    expect(doubles.poser).not.toHaveBeenCalled();
    expect(veille).toMatchObject({ corrigees: 0, aReconnecter: 1 });
  });

  it("un serveur qui se tait ne fait passer aucune messagerie « à reconnecter »", async () => {
    doubles.joignable.mockResolvedValue(false);
    const veille = await veillerSurLeServeur({ corriger: true });
    expect(veille).toEqual({ regle: true, repond: false, messageries: 2 });
    expect(doubles.sessions).not.toHaveBeenCalled();
    expect(doubles.poser).not.toHaveBeenCalled();
  });

  it("un serveur qui répond au ping puis se tait est un serveur qui ne répond pas", async () => {
    doubles.sessions.mockRejectedValue(new EchecWaha("muet", null));
    const veille = await veillerSurLeServeur({ corriger: true });
    expect(veille).toEqual({ regle: true, repond: false, messageries: 2 });
    expect(doubles.poser).not.toHaveBeenCalled();
  });

  it("les crons préviennent chaque administrateur quand le serveur se tait", async () => {
    doubles.joignable.mockResolvedValue(false);
    await veilleDesCrons(MAINTENANT);
    expect(doubles.email).toHaveBeenCalledExactlyOnceWith(
      "admin@relvo.test",
      expect.objectContaining({
        titre: "Le serveur WhatsApp ne répond pas",
        cle: "waha-muet/2026-12-27",
      }),
    );
  });

  it("les crons ne préviennent personne quand il répond", async () => {
    await veilleDesCrons(MAINTENANT);
    expect(doubles.email).not.toHaveBeenCalled();
  });

  it("une alerte qui ne part pas n'arrête pas le cron", async () => {
    doubles.joignable.mockResolvedValue(false);
    doubles.email.mockRejectedValue(
      new Error("le service d'e-mail est en panne"),
    );
    await expect(veilleDesCrons(MAINTENANT)).resolves.toMatchObject({
      repond: false,
    });
  });
});

describe("prévenir l'administrateur", () => {
  it("un serveur muet dont aucune messagerie ne dépend ne réveille personne", () => {
    expect(
      alerteDeVeille(
        { regle: true, repond: false, messageries: 0 },
        MAINTENANT,
      ),
    ).toBeNull();
    expect(alerteDeVeille({ regle: false }, MAINTENANT)).toBeNull();
  });

  it("dit combien de messageries dépendent du serveur, accordé", () => {
    const une = alerteDeVeille(
      { regle: true, repond: false, messageries: 1 },
      MAINTENANT,
    );
    const trois = alerteDeVeille(
      { regle: true, repond: false, messageries: 3 },
      MAINTENANT,
    );
    expect(une?.corps).toContain("1 messagerie en dépend :");
    expect(trois?.corps).toContain("3 messageries en dépendent :");
  });

  it("la même alerte porte la même clé toute la journée, une autre le lendemain", () => {
    const matin = alerteDeVersion(new Date("2026-12-27T06:00:00Z"));
    const soir = alerteDeVersion(new Date("2026-12-27T21:00:00Z"));
    const demain = alerteDeVersion(new Date("2026-12-28T06:00:00Z"));
    expect(matin.cle).toBe(soir.cle);
    expect(demain.cle).not.toBe(matin.cle);
  });

  it("reconnaît une version refusée par WhatsApp à son motif, et rien d'autre", () => {
    expect(versionRefusee({ reason: { event: "ClientOutdated" } })).toBe(true);
    expect(versionRefusee({ reason: { event: "TemporaryBan" } })).toBe(false);
    expect(versionRefusee({ reason: "ClientOutdated" })).toBe(false);
    expect(versionRefusee(null)).toBe(false);
  });
});
