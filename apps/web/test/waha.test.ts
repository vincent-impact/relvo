import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// LE SERVEUR WHATSAPP DE L'ORGANISATION (M51.5). Ce que ce fichier tient : le
// client — sa clé, sa limite de temps, ce qu'il fait d'un refus et d'une
// panne —, la session d'un canal — créée à l'arrêt, sans nom d'appareil,
// retirée en deux temps —, la table des états, et le choix de la frontière
// pour l'état et le retrait d'un compte. Aucun serveur : `fetch` est doublé.

const doubles = vi.hoisted(() => ({
  supprimerCompte: vi.fn(),
  retirerUnipile: vi.fn(),
}));

// Du domaine, seule l'erreur qu'il sait lire : le vrai module charge la base.
vi.mock("@relvo/db", () => ({
  DomainError: class DomainError extends Error {
    constructor(
      readonly code: string,
      message: string,
      readonly options?: { details?: Record<string, unknown> },
    ) {
      super(message);
    }
  },
}));
// Le courrier et l'agrégateur chargent la base : seuls leurs contrats comptent ici.
vi.mock("@/server/courrier/fournisseur", () => ({
  fournisseurDe: async () => ({
    etatDuCompte: async () => "connected",
    supprimerCompte: doubles.supprimerCompte,
  }),
}));
vi.mock("@/server/unipile/messagerie", () => ({
  messagerieUnipile: { nom: "unipile", retirer: doubles.retirerUnipile },
}));

import { compteChezLeFournisseur } from "@/server/comptes";
import {
  fournisseurDeMessagerie,
  fournisseurDesNouvelles,
  porteLaMessagerie,
} from "@/server/messagerie/fournisseur";
import {
  EchecWaha,
  appelWaha,
  creerSession,
  lireSession,
  retirerSession,
  wahaConfigure,
} from "@/server/waha/client";
import { messagerieWaha } from "@/server/waha/messagerie";
import { statutDepuisWaha } from "@/server/waha/statut";

const CANAL = "0b0f6a0e-5a53-4e3e-9c1b-2f6f6c1d7a10";

type Appel = { methode: string; adresse: string; init: RequestInit };
let appels: Appel[] = [];
/** Ce que le serveur répond, dans l'ordre des appels. */
let reponses: (Response | Error)[] = [];

const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status });

beforeEach(() => {
  appels = [];
  reponses = [];
  vi.clearAllMocks();
  vi.stubEnv("WAHA_URL", "https://wa.exemple/");
  vi.stubEnv("WAHA_API_KEY", "cle-en-clair");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adresse: string, init: RequestInit) => {
      appels.push({ methode: init.method ?? "GET", adresse, init });
      const r = reponses.shift() ?? json(null);
      if (r instanceof Error) throw r;
      return r;
    }),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("le client du serveur", () => {
  it("chaque appel porte la clé, une limite de temps, et un chemin échappé", async () => {
    reponses = [json({ ok: true })];
    expect(
      await appelWaha("GET", ["api", CANAL, "chats", "1203630001@g.us"], {
        requete: { limit: 20, vide: undefined },
      }),
    ).toEqual({ ok: true });
    const [appel] = appels;
    expect(appel.adresse).toBe(
      `https://wa.exemple/api/${CANAL}/chats/1203630001%40g.us?limit=20`,
    );
    expect(appel.init.headers).toMatchObject({ "X-Api-Key": "cle-en-clair" });
    expect(appel.init.signal).toBeInstanceOf(AbortSignal);
  });

  it("un refus dit son statut ; une panne ou un délai dépassé, qu'il n'a pas répondu — sans jamais citer l'adresse", async () => {
    reponses = [json({ message: "non" }, 401)];
    await expect(appelWaha("GET", ["api", "sessions"])).rejects.toMatchObject({
      name: "EchecWaha",
      status: 401,
    });
    const delai = Object.assign(new Error("trop long"), {
      name: "TimeoutError",
    });
    reponses = [delai, new TypeError("fetch failed")];
    for (const attendu of [/dans le délai/, /injoignable/]) {
      const echec = (await appelWaha("GET", ["api", CANAL]).catch(
        (e: unknown) => e,
      )) as EchecWaha;
      expect(echec).toBeInstanceOf(EchecWaha);
      expect(echec.status).toBeNull();
      expect(echec.message).toMatch(attendu);
      expect(echec.message).not.toContain(CANAL);
    }
  });

  it("sans réglage, il le dit et n'appelle personne", async () => {
    vi.stubEnv("WAHA_URL", "");
    expect(wahaConfigure()).toBe(false);
    await expect(appelWaha("GET", ["ping"])).rejects.toBeInstanceOf(EchecWaha);
    expect(appels).toEqual([]);
  });
});

describe("la session d'un canal", () => {
  it("se crée à l'arrêt, au nom du canal, sans statuts ni diffusions ni chaînes — et sans nom d'appareil", async () => {
    reponses = [json({}, 404), json({ name: CANAL, status: "STOPPED" })];
    expect(await creerSession(CANAL)).toMatchObject({ status: "STOPPED" });
    expect(appels.map((a) => a.methode)).toEqual(["GET", "POST"]);
    const corps = JSON.parse(String(appels[1].init.body));
    expect(corps).toEqual({
      name: CANAL,
      start: false,
      config: {
        ignore: {
          status: true,
          channels: true,
          broadcast: true,
          groups: false,
        },
      },
    });
    // Le code d'appairage échoue sans doute avec un nom d'appareil à soi.
    expect(corps.config.client).toBeUndefined();
  });

  it("ne se crée pas deux fois", async () => {
    reponses = [json({ name: CANAL, status: "WORKING" })];
    expect(await creerSession(CANAL)).toMatchObject({ status: "WORKING" });
    expect(appels.map((a) => a.methode)).toEqual(["GET"]);
  });

  it("inconnue du serveur, elle se lit comme absente", async () => {
    reponses = [json({}, 404)];
    expect(await lireSession(CANAL)).toBeNull();
  });

  it("se retire en deux temps : déconnectée — l'appareil quitte WhatsApp — puis supprimée", async () => {
    reponses = [json({ name: CANAL }, 201), json(null)];
    expect(await retirerSession(CANAL)).toBe(true);
    expect(
      appels.map((a) => `${a.methode} ${new URL(a.adresse).pathname}`),
    ).toEqual([
      `POST /api/sessions/${CANAL}/logout`,
      `DELETE /api/sessions/${CANAL}`,
    ]);
  });

  it("déjà partie, elle est retirée ; serveur en panne, on ne le prétend pas", async () => {
    reponses = [json({}, 404), json({}, 404)];
    expect(await retirerSession(CANAL)).toBe(true);
    reponses = [new TypeError("fetch failed")];
    await expect(retirerSession(CANAL)).rejects.toBeInstanceOf(EchecWaha);
    // Derrière la frontière, la panne se dit par `false` : rien n'est retiré.
    reponses = [new TypeError("fetch failed")];
    expect(
      await messagerieWaha.retirer({
        channelId: CANAL,
        externalAccountId: null,
      }),
    ).toBe(false);
  });
});

describe("ce que la session dit devient un statut du domaine", () => {
  it("reliée, à reconnecter, ou rien à en conclure", () => {
    expect(statutDepuisWaha("WORKING")).toBe("connected");
    for (const etat of [
      "FAILED",
      "SCAN_QR_CODE",
      "PASSKEY_REQUIRED",
      "PASSKEY_CONFIRMATION_REQUIRED",
    ]) {
      expect(statutDepuisWaha(etat)).toBe("error");
    }
    // Un passage — le serveur redémarre — ou un état inconnu : on ne devine pas.
    for (const etat of ["STARTING", "STOPPED", "AUTRE", "", null, undefined]) {
      expect(statutDepuisWaha(etat)).toBeNull();
    }
  });

  it("l'état d'un compte se lit de sa session ; disparue, elle est à reconnecter ; serveur muet, on garde ce qu'on savait", async () => {
    reponses = [json({ name: CANAL, status: "WORKING" })];
    expect(await messagerieWaha.etatDuCompte(CANAL)).toBe("connected");
    reponses = [json({}, 404)];
    expect(await messagerieWaha.etatDuCompte(CANAL)).toBe("error");
    reponses = [new TypeError("fetch failed")];
    expect(await messagerieWaha.etatDuCompte(CANAL)).toBeNull();
  });
});

describe("relier chez ce serveur", () => {
  it("le canal préparé a sa session, et la liaison se fera par un code", async () => {
    reponses = [json({}, 404), json({ name: CANAL, status: "STOPPED" })];
    expect(
      await messagerieWaha.relier({ channelId: CANAL, retour: "activites" }),
    ).toEqual({ mode: "code", session: CANAL });
    expect(JSON.parse(String(appels[1].init.body)).name).toBe(CANAL);
  });

  it("une messagerie neuve passe par l'agrégateur, sauf réglage contraire", () => {
    expect(fournisseurDesNouvelles()).toBe("unipile");
    vi.stubEnv("WHATSAPP_FOURNISSEUR", "waha");
    expect(fournisseurDesNouvelles()).toBe("waha");
    // Le relais Gmail ne porte pas la messagerie : le réglage est ignoré.
    vi.stubEnv("WHATSAPP_FOURNISSEUR", "gmail");
    expect(fournisseurDesNouvelles()).toBe("unipile");
  });
});

describe("l'état et le retrait d'un compte passent par la frontière de ce que le canal porte", () => {
  it("ce serveur porte la messagerie, et il est choisi par le nom que la base garde", async () => {
    expect(porteLaMessagerie("waha")).toBe(true);
    expect(await fournisseurDeMessagerie("waha")).toBe(messagerieWaha);
  });

  it("chez ce serveur, un canal se retire par son nom — même préparé et jamais relié", async () => {
    reponses = [json({}, 201), json(null)];
    const compte = await compteChezLeFournisseur("waha");
    expect(await compte.retirer({ id: CANAL, externalAccountId: null })).toBe(
      true,
    );
    expect(new URL(appels[1].adresse).pathname).toBe(`/api/sessions/${CANAL}`);
    expect(doubles.supprimerCompte).not.toHaveBeenCalled();
  });

  it("chez l'agrégateur et le relais, par le contrat du courrier — et un canal jamais relié n'y a rien", async () => {
    doubles.supprimerCompte.mockResolvedValue(true);
    for (const provider of ["unipile", "gmail", null]) {
      const compte = await compteChezLeFournisseur(provider);
      expect(await compte.retirer({ id: CANAL, externalAccountId: null })).toBe(
        true,
      );
      expect(doubles.supprimerCompte).not.toHaveBeenCalled();
      await compte.retirer({
        id: CANAL,
        externalAccountId: "compte-1",
        connectionData: { jeton: "x" },
      });
      expect(doubles.supprimerCompte).toHaveBeenLastCalledWith("compte-1", {
        jeton: "x",
      });
      doubles.supprimerCompte.mockClear();
      expect(await compte.etat("compte-1")).toBe("connected");
    }
    expect(appels).toEqual([]);
  });
});

describe("écrire, par ce serveur (M51.9)", () => {
  const envoi = {
    provider: "waha" as const,
    externalAccountId: CANAL,
    chatId: "33600000002@c.us",
    text: "Je passe demain",
  };

  it("le texte part dans le fil, seul — ni « lu », ni « en train d'écrire » — et l'identifiant rendu est celui de WhatsApp", async () => {
    reponses = [
      json({
        id: "true_100000000000002@lid_3A100000000000000000",
        _data: { Info: { ID: "3A100000000000000000" } },
      }),
    ];
    expect(await messagerieWaha.ecrire(envoi)).toEqual({
      messageId: "3A100000000000000000",
    });
    expect(appels).toHaveLength(1);
    expect(new URL(appels[0].adresse).pathname).toBe("/api/sendText");
    expect(JSON.parse(String(appels[0].init.body))).toEqual({
      session: CANAL,
      chatId: "33600000002@c.us",
      text: "Je passe demain",
    });
  });

  it("refusé parce que la session n'est plus reliée : la messagerie est à reconnecter ; sinon l'échec est passager", async () => {
    reponses = [json({}, 422), json({ name: CANAL, status: "FAILED" })];
    await expect(messagerieWaha.ecrire(envoi)).rejects.toMatchObject({
      code: "INVALID_STATE",
      options: { details: { channelUnhealthy: true } },
    });
    reponses = [json({}, 500), json({ name: CANAL, status: "WORKING" })];
    const passager = await messagerieWaha
      .ecrire(envoi)
      .catch((e: unknown) => e);
    expect(passager).toMatchObject({ code: "INVALID_STATE" });
    expect((passager as { options?: unknown }).options).toBeUndefined();
    // Le serveur ne répond plus du tout : on ne conclut rien sur la session.
    reponses = [new TypeError("fetch failed"), new TypeError("fetch failed")];
    const panne = await messagerieWaha.ecrire(envoi).catch((e: unknown) => e);
    expect((panne as { options?: unknown }).options).toBeUndefined();
  });
});

describe("un fil et ses membres (M51.7)", () => {
  const compte = { provider: "waha", externalAccountId: CANAL };
  const GROUPE = "120363000000000001@g.us";

  it("un groupe se reconnaît à son identifiant, et son nom se demande ; une personne ne demande rien", async () => {
    reponses = [json({ JID: GROUPE, Name: " Chantier Dupont " })];
    expect(await messagerieWaha.decrireLeFil(compte, GROUPE)).toEqual({
      name: "Chantier Dupont",
      isGroup: true,
    });
    expect(new URL(appels[0].adresse).pathname).toBe(
      `/api/${CANAL}/groups/${encodeURIComponent(GROUPE)}`,
    );
    expect(
      await messagerieWaha.decrireLeFil(compte, "33600000002@c.us"),
    ).toEqual({ name: null, isGroup: false });
    expect(appels).toHaveLength(1);
  });

  it("ses membres, tels que l'annuaire les note — le compte relié y est « c'est moi »", async () => {
    reponses = [
      json([
        {
          id: "100000000000001@lid",
          pn: "33600000001@c.us",
          role: "superadmin",
        },
        {
          id: "100000000000002@lid",
          pn: "33600000002@c.us",
          role: "participant",
        },
        { id: "100000000000003@lid", pn: null, role: "participant" },
      ]),
      json({
        name: CANAL,
        status: "WORKING",
        me: { id: "33600000001@c.us", lid: "100000000000001:7@lid" },
      }),
    ];
    expect(await messagerieWaha.participants(compte, GROUPE)).toEqual([
      {
        internalId: "100000000000001@lid",
        phone: "+33600000001",
        isSelf: true,
      },
      {
        internalId: "100000000000002@lid",
        phone: "+33600000002",
        isSelf: false,
      },
      { internalId: "100000000000003@lid", phone: null, isSelf: false },
    ]);
    expect(
      await messagerieWaha.participants(compte, "33600000002@c.us"),
    ).toEqual([]);
  });

  it("une messagerie qui n'est pas reliée n'a pas de session : on ne demande rien au hasard", async () => {
    await expect(
      messagerieWaha.decrireLeFil(
        { provider: "waha", externalAccountId: null },
        GROUPE,
      ),
    ).rejects.toThrow(/pas reliée/);
    expect(appels).toEqual([]);
  });
});

describe("la pièce d'un message, à la demande (M51.8)", () => {
  const compte = { provider: "waha", externalAccountId: CANAL };
  const piece = {
    externalMessageId: "AC010000000000000000000000000000",
    externalThreadId: "33600000002@c.us",
    pieceId: "AC010000000000000000000000000000",
  };

  it("le serveur la télécharge, on la prend aussitôt à l'adresse où NOUS le joignons, derrière la clé", async () => {
    reponses = [
      json({
        media: {
          url: "http://localhost:3000/api/files/session/abc.jpeg",
          mimetype: "image/jpeg",
        },
      }),
      new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), { status: 200 }),
    ];
    const lue = await messagerieWaha.lireUnePiece(compte, piece);
    expect(Array.from(lue.bytes)).toEqual([0xff, 0xd8, 0xff, 0xe0]);
    expect(lue.contentType).toBe("image/jpeg");
    // Le message se retrouve par son seul identifiant, quel que soit son fil.
    expect(appels[0].adresse).toBe(
      `https://wa.exemple/api/${CANAL}/chats/all/messages/${piece.externalMessageId}?downloadMedia=true`,
    );
    // Jamais l'adresse que le serveur se donne à lui-même.
    expect(appels[1].adresse).toBe(
      "https://wa.exemple/api/files/session/abc.jpeg",
    );
    expect(appels[1].init.headers).toMatchObject({
      "X-Api-Key": "cle-en-clair",
    });
  });

  it("WhatsApp ne la sert plus : elle est introuvable, et se dira indisponible ; un délai dépassé, lui, se retentera", async () => {
    reponses = [json({ media: { url: null, error: { code: 5 } } })];
    const perdue = await messagerieWaha
      .lireUnePiece(compte, piece)
      .catch((e: unknown) => e);
    expect(messagerieWaha.estIntrouvable(perdue)).toBe(true);

    const delai = Object.assign(new Error("trop long"), {
      name: "TimeoutError",
    });
    reponses = [delai];
    const lente = await messagerieWaha
      .lireUnePiece(compte, piece)
      .catch((e: unknown) => e);
    expect(lente).toBeInstanceOf(EchecWaha);
    expect(messagerieWaha.estIntrouvable(lente)).toBe(false);
  });
});

describe("relire un fil (M25.10, M51.18)", () => {
  const compte = { provider: "waha", externalAccountId: CANAL };
  const fil = {
    channelId: CANAL,
    chatId: "33600000002@c.us",
    groupe: false,
    interlocuteur: "+33600000002",
  };
  const ligne = (
    id: string,
    quand: number,
    body: string | null,
    fromMe = false,
  ) => ({
    id: `${fromMe}_100000000000002@lid_${id}`,
    timestamp: quand,
    from: "100000000000002@lid",
    fromMe,
    body,
    _data: {
      Info: {
        Chat: "100000000000002@lid",
        Sender: "100000000000002@lid",
        ID: id,
      },
      Message: body ? { conversation: body } : { imageMessage: {} },
    },
  });

  it("le serveur range une personne sous son identifiant masqué : on le demande, puis on relit — le texte seul, du plus récent au plus ancien", async () => {
    reponses = [
      json({ lid: "100000000000002@lid", pn: "33600000002@c.us" }),
      json([
        ligne("AC01", 100, "Premier"),
        ligne("AC03", 300, "Je passe demain", true),
        ligne("AC02", 200, null),
      ]),
    ];
    const lu = await messagerieWaha.relireLeFil(compte, fil, {
      after: new Date("2026-12-20T08:00:00Z"),
      cursor: null,
    });
    expect(new URL(appels[0].adresse).pathname).toBe(
      `/api/${CANAL}/lids/pn/33600000002`,
    );
    expect(new URL(appels[1].adresse).pathname).toBe(
      `/api/${CANAL}/chats/${encodeURIComponent("100000000000002@lid")}/messages`,
    );
    expect(lu.cursor).toBeNull();
    expect(lu.items).toMatchObject([
      {
        sens: "envoye",
        sortant: { externalId: "AC03", content: "Je passe demain" },
      },
      // Une photo sans texte n'est pas rapatriée.
      { sens: "laisse", motif: "sans-texte" },
      {
        sens: "recu",
        entrant: {
          externalId: "AC01",
          // Le numéro est celui du fil : la conversation est la même.
          externalThreadId: "33600000002@c.us",
          senderRaw: "+33600000002",
        },
      },
    ]);
    // Tout tient en une page : il n'y a pas de suite.
    expect(
      await messagerieWaha.relireLeFil(compte, fil, {
        after: new Date(),
        cursor: "suite",
      }),
    ).toEqual({ items: [], cursor: null });
  });
});

describe("le serveur répond-il ? (M51.10)", () => {
  it("« /ping », sans clé ; muet ou non réglé, il ne répond pas — et rien ne lève", async () => {
    reponses = [json({ message: "pong" })];
    expect(await messagerieWaha.joignable()).toBe(true);
    expect(appels[0].adresse).toBe("https://wa.exemple/ping");
    expect(appels[0].init.headers).toBeUndefined();

    reponses = [new TypeError("fetch failed")];
    expect(await messagerieWaha.joignable()).toBe(false);
    reponses = [json({}, 502)];
    expect(await messagerieWaha.joignable()).toBe(false);
    vi.stubEnv("WAHA_URL", "");
    expect(await messagerieWaha.joignable()).toBe(false);
  });

  it("un fournisseur tiers est tenu pour joignable ; ce serveur, on le lui demande", async () => {
    expect(await (await compteChezLeFournisseur("unipile")).joignable()).toBe(
      true,
    );
    reponses = [new TypeError("fetch failed")];
    expect(await (await compteChezLeFournisseur("waha")).joignable()).toBe(
      false,
    );
  });
});

describe("relier par un code (M51.11)", () => {
  const demander = () =>
    messagerieWaha.demanderLeCode!({
      channelId: CANAL,
      numero: "+33600000001",
    });
  const chemins = () =>
    appels.map((a) => `${a.methode} ${new URL(a.adresse).pathname}`);

  it("la session est démarrée, attendue, puis le code demandé pour le numéro — en chiffres seuls", async () => {
    reponses = [
      json({ name: CANAL, status: "STOPPED" }),
      json(null),
      json({ name: CANAL, status: "STARTING" }),
      json({ name: CANAL, status: "SCAN_QR_CODE" }),
      json({ code: "ABCD-EFGH" }),
    ];
    expect(await demander()).toEqual({ code: "ABCD-EFGH" });
    expect(chemins()).toEqual([
      `GET /api/sessions/${CANAL}`,
      `POST /api/sessions/${CANAL}/start`,
      `GET /api/sessions/${CANAL}`,
      `GET /api/sessions/${CANAL}`,
      `POST /api/${CANAL}/auth/request-code`,
    ]);
    expect(JSON.parse(String(appels[4].init.body))).toEqual({
      phoneNumber: "33600000001",
    });
  });

  it("une session en échec — un code refusé ou expiré — est relancée ; une session qui attend déjà ne l'est pas", async () => {
    reponses = [
      json({ name: CANAL, status: "FAILED" }),
      json(null),
      json({ name: CANAL, status: "SCAN_QR_CODE" }),
      json({ code: "IJKL-MNOP" }),
    ];
    await demander();
    expect(chemins()[1]).toBe(`POST /api/sessions/${CANAL}/restart`);

    appels = [];
    reponses = [
      json({ name: CANAL, status: "SCAN_QR_CODE" }),
      json({ code: "QRST-UVWX" }),
    ];
    await demander();
    expect(chemins()).toEqual([
      `GET /api/sessions/${CANAL}`,
      `POST /api/${CANAL}/auth/request-code`,
    ]);
  });

  it("déjà relié, il ne demande rien ; serveur muet, il le dit sans rien révéler — ni le numéro, ni un code, au journal", async () => {
    reponses = [json({ name: CANAL, status: "WORKING" })];
    await expect(demander()).rejects.toMatchObject({ code: "CONFLICT" });
    expect(appels).toHaveLength(1);

    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    reponses = [new TypeError("fetch failed")];
    await expect(demander()).rejects.toMatchObject({ code: "INVALID_STATE" });
    expect(JSON.stringify(journal.mock.calls)).not.toMatch(/33600000001/);
  });

  it("où en est la liaison, pour l'écran qui l'attend", async () => {
    const etats: [string | null, string | null][] = [
      ["SCAN_QR_CODE", "attente"],
      ["STARTING", "attente"],
      ["PASSKEY_REQUIRED", "cle-d-acces"],
      ["PASSKEY_CONFIRMATION_REQUIRED", "cle-d-acces"],
      ["FAILED", "echec"],
      // Reliée, vue du serveur : le passage d'un compte s'en sert (M51.15).
      ["WORKING", "reliee"],
      ["STOPPED", null],
    ];
    for (const [etat, attendu] of etats) {
      reponses = [json({ name: CANAL, status: etat })];
      expect(await messagerieWaha.etatDeLaLiaison!(CANAL)).toBe(attendu);
    }
    reponses = [new TypeError("fetch failed")];
    expect(await messagerieWaha.etatDeLaLiaison!(CANAL)).toBeNull();
  });
});
