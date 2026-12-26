import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// LA RÉCEPTION PAR LE SERVEUR WHATSAPP (M51.6). Ce que ce fichier tient :
//
//   · la SIGNATURE — rien n'est lu d'une requête non signée ;
//   · la TRADUCTION — les messages de l'essai du 2026-12-26, rendus anonymes
//     (`backlog/etudes/whatsapp-serveur-a-nous/exemples/`), deviennent le
//     message de la frontière : une personne se nomme par son numéro, un
//     message par son identifiant WhatsApp, et ce qui n'est pas un message
//     est laissé ;
//   · le WEBHOOK — il trouve le canal par le nom de la session, confie le
//     message à la réception commune, et finalise la liaison.

const doubles = vi.hoisted(() => ({
  trouverCanal: vi.fn(),
  recevoirMessagerie: vi.fn(),
  completeChannelConnection: vi.fn(),
  setChannelConfigStatus: vi.fn(),
  noterIdentites: vi.fn(),
  honorerLesNotes: vi.fn(),
  numeroDuMasque: vi.fn(),
  apres: vi.fn(),
  rattraperLaMessagerie: vi.fn(),
  noterBlocageDeMessagerie: vi.fn(),
  leverBlocageDeMessagerie: vi.fn(),
  leCanal: vi.fn(),
  retirer: vi.fn(),
  terminerLePassage: vi.fn(),
}));

// `after` n'existe que dans une requête : ici, on retient ce qu'il aurait lancé.
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: doubles.apres,
}));
vi.mock("@/server/waha/filet", () => ({
  rattraperLaMessagerie: doubles.rattraperLaMessagerie,
}));
// Le passage d'un compte charge les pièces, l'agrégateur, le stockage : doublé.
vi.mock("@/server/waha/passage", () => ({
  terminerLePassage: doubles.terminerLePassage,
}));

vi.mock("@relvo/db", () => ({
  completeChannelConnection: doubles.completeChannelConnection,
  setChannelConfigStatus: doubles.setChannelConfigStatus,
  noterIdentites: doubles.noterIdentites,
  honorerLesNotes: doubles.honorerLesNotes,
  noterBlocageDeMessagerie: doubles.noterBlocageDeMessagerie,
  leverBlocageDeMessagerie: doubles.leverBlocageDeMessagerie,
}));
vi.mock("@/lib/db", () => ({
  prisma: { channelConfig: { findUnique: doubles.trouverCanal } },
}));
vi.mock("@/lib/tenant-db", () => ({
  tenantDb: (id: string) => ({ id, channel: { findFirst: doubles.leCanal } }),
}));
/** La base du compte, telle que les doublures du domaine la reçoivent. */
const base = expect.objectContaining({ id: "compte" });
vi.mock("@/server/cached", () => ({ expireTenantData: vi.fn() }));
vi.mock("@/server/messagerie", () => ({
  recevoirMessagerie: doubles.recevoirMessagerie,
  reponseDuWebhook: (bilan: unknown) => ({ ok: true, bilan }),
}));
vi.mock("@/server/waha/messagerie", () => ({
  messagerieWaha: { nom: "waha", retirer: doubles.retirer },
}));
vi.mock("@/server/waha/client", () => ({
  numeroDuMasque: doubles.numeroDuMasque,
}));

import { POST } from "@/app/api/webhooks/waha/route";
import {
  filDuNumero,
  identiteDuCompte,
  messageDepuisWaha,
  numeroDe,
  numeroManquant,
  piecesDuMessageWaha,
} from "@/server/waha/map";
import { signatureValide } from "@/server/waha/signature";
import type { WahaMessagePayload } from "@/server/waha/types";

const EXEMPLES = resolve(
  import.meta.dirname,
  "../../../backlog/etudes/whatsapp-serveur-a-nous/exemples",
);
const exemple = (nom: string) =>
  JSON.parse(readFileSync(resolve(EXEMPLES, nom), "utf8"));
const message = (nom: string): WahaMessagePayload => exemple(nom).corps.payload;

// Les personnages des exemples.
const DIRIGEANT = { masque: "100000000000001@lid", numero: "+33600000001" };
const CAMILLE = { masque: "100000000000002@lid", numero: "+33600000002" };
const CANAL = "0b0f6a0e-5a53-4e3e-9c1b-2f6f6c1d7a10";
const canal = { channelId: CANAL };
const CLE = "cle-des-webhooks";

const signer = (corps: string) =>
  createHmac("sha512", CLE).update(corps, "utf8").digest("hex");

beforeEach(() => {
  vi.clearAllMocks();
  // Le canal relié porte le numéro du dirigeant des exemples.
  doubles.leCanal.mockResolvedValue({ identifier: "+33600000001" });
  vi.stubEnv("WAHA_WEBHOOK_HMAC_KEY", CLE);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe("la signature d'un webhook", () => {
  it("le HMAC SHA-512 du corps brut, en hexadécimal — rien d'autre ne passe", () => {
    const corps = '{"event":"message.any"}';
    expect(signatureValide(corps, signer(corps))).toBe(true);
    expect(signatureValide(corps, signer(corps).toUpperCase())).toBe(true);
    expect(signatureValide(`${corps} `, signer(corps))).toBe(false);
    expect(signatureValide(corps, "abc")).toBe(false);
    expect(signatureValide(corps, null)).toBe(false);
  });

  it("sans clé réglée, tout est refusé — même en développement", () => {
    vi.stubEnv("WAHA_WEBHOOK_HMAC_KEY", "");
    const corps = "{}";
    expect(signatureValide(corps, signer(corps))).toBe(false);
  });
});

describe("un message de l'essai devient le message de la frontière", () => {
  it("un texte d'une personne : rangée par son NUMÉRO, que le message porte à côté de l'identifiant masqué", () => {
    const m = messageDepuisWaha(message("01-message-direct.json"), canal);
    expect(m).toMatchObject({
      sens: "recu",
      externalId: "AC010000000000000000000000000000",
      entrant: {
        channelId: CANAL,
        externalId: "AC010000000000000000000000000000",
        // Le fil d'une personne se nomme par son numéro, jamais par `@lid`.
        externalThreadId: "33600000002@c.us",
        // Écrit comme l'agrégateur l'écrivait : la clé `wa-direct:+33…` tient.
        senderRaw: CAMILLE.numero,
        senderName: "Camille Durand",
        isGroup: false,
        content: "Bonjour, où en est la commande ?",
        receivedAt: new Date(1798279000 * 1000),
      },
      auteur: [
        {
          internalId: CAMILLE.masque,
          phone: CAMILLE.numero,
          name: "Camille Durand",
        },
      ],
      aDesPieces: false,
      // Le message dit toujours ce qu'il cite : ici rien, et on ne redemande pas.
      cite: null,
    });
  });

  it("un texte dans un groupe : le fil est le groupe, l'auteur son numéro", () => {
    const m = messageDepuisWaha(message("02-message-de-groupe.json"), canal);
    expect(m).toMatchObject({
      sens: "recu",
      entrant: {
        externalThreadId: "120363000000000001@g.us",
        senderRaw: CAMILLE.numero,
        isGroup: true,
      },
    });
  });

  it("une mention du dirigeant : le texte la porte sous la forme que l'annuaire lit déjà", () => {
    const m = messageDepuisWaha(message("03-mention-du-dirigeant.json"), canal);
    expect(m.sens === "recu" && m.entrant.content).toBe(
      "@100000000000001 pouvez-vous confirmer ?",
    );
    // Et le compte relié se note « c'est moi » sous ce même identifiant.
    expect(identiteDuCompte(exemple("15-etat-reliee.json").corps.me)).toEqual([
      {
        internalId: DIRIGEANT.masque,
        phone: DIRIGEANT.numero,
        name: "Le dirigeant",
        isSelf: true,
      },
    ]);
  });

  it("une réponse : le message cité, son auteur, son texte", () => {
    const m = messageDepuisWaha(
      exemple("04-reponse-citee.json").message,
      canal,
    );
    expect(m.sens === "recu" && m.cite).toEqual({
      messageExternalId: "3A120000000000000000",
      auteur: DIRIGEANT.masque,
      texte: "Bonjour, où en est la commande ?",
    });
  });

  it("une image : sa pièce est décrite par le message — rien à demander au serveur", async () => {
    const m = messageDepuisWaha(message("05-image.json"), canal);
    if (m.sens !== "recu") throw new Error("un message reçu était attendu");
    expect(m.aDesPieces).toBe(true);
    expect(await m.pieces()).toEqual([
      {
        id: m.externalId,
        famille: "image",
        mime: "image/jpeg",
        nom: "photo",
        taille: 117888,
        autocollant: false,
        gif: false,
        vocal: false,
        // L'exemple anonyme n'a plus sa vignette ; une vraie est gardée.
        vignette: null,
      },
    ]);
    const avecVignette = structuredClone(message("05-image.json"));
    avecVignette._data!.Message!.imageMessage!.JPEGThumbnail =
      "/9j/4AAQSkZJRg==";
    expect(piecesDuMessageWaha("id", avecVignette)[0].vignette).toBe(
      "/9j/4AAQSkZJRg==",
    );
  });

  it("la version haute définition d'une photo déjà reçue n'est pas une seconde pièce", () => {
    expect(
      messageDepuisWaha(
        message("06-image-version-haute-definition.json"),
        canal,
      ),
    ).toEqual({ sens: "laisse", motif: "doublon-haute-definition" });
  });

  it("un vocal et un document se disent tels", () => {
    expect(piecesDuMessageWaha("v", message("07-vocal.json"))).toMatchObject([
      { famille: "audio", vocal: true, nom: "message vocal", taille: 117888 },
    ]);
    expect(piecesDuMessageWaha("d", message("08-document.json"))).toMatchObject(
      [{ famille: "autre", mime: "application/pdf", nom: "devis.pdf" }],
    );
  });

  it("ce que le dirigeant écrit depuis son téléphone, et l'écho d'un envoi du serveur : un envoi, dans le fil de la personne", () => {
    for (const nom of [
      "09-ecrit-depuis-le-telephone.json",
      "10-envoi-par-le-serveur.json",
    ]) {
      const m = messageDepuisWaha(message(nom), canal);
      expect(m).toMatchObject({
        sens: "envoye",
        sortant: {
          channelId: CANAL,
          externalThreadId: "33600000002@c.us",
          content: "Bonjour, où en est la commande ?",
        },
        auteur: [{ internalId: DIRIGEANT.masque, isSelf: true }],
      });
      // L'identifiant est celui de WhatsApp — celui que l'envoi a rendu.
      expect(m.sens === "envoye" && m.externalId).toBe(
        message(nom)._data!.Info!.ID,
      );
    }
    // Dans un groupe aussi (le vocal de l'essai y a été écrit).
    expect(messageDepuisWaha(message("07-vocal.json"), canal)).toMatchObject({
      sens: "envoye",
      sortant: { externalThreadId: "120363000000000001@g.us" },
    });
  });

  it("une réaction n'est pas un message ; un statut, une chaîne ne sont pas une conversation", () => {
    expect(messageDepuisWaha(message("11-reaction.json"), canal)).toEqual({
      sens: "laisse",
      motif: "pas-un-message",
    });
    for (const fil of ["status@broadcast", "120363000000000009@newsletter"]) {
      const p = structuredClone(message("01-message-direct.json"));
      p.from = fil;
      p._data!.Info!.Chat = fil;
      expect(messageDepuisWaha(p, canal)).toEqual({
        sens: "laisse",
        motif: "hors-conversation",
      });
    }
  });

  it("un message qui ne porte pas le numéro : on sait lequel demander, et sans réponse il entre sous l'identifiant masqué", () => {
    const p = structuredClone(message("01-message-direct.json"));
    p._data!.Info!.SenderAlt = "";
    expect(numeroManquant(message("01-message-direct.json"))).toBeNull();
    expect(numeroManquant(p)).toBe(CAMILLE.masque);
    // Le serveur a répondu : la conversation est la même qu'avec le numéro.
    expect(
      messageDepuisWaha(p, canal, new Map([[CAMILLE.masque, CAMILLE.numero]])),
    ).toMatchObject({
      entrant: {
        externalThreadId: "33600000002@c.us",
        senderRaw: CAMILLE.numero,
      },
    });
    // Il n'a pas répondu : le message entre quand même.
    expect(messageDepuisWaha(p, canal)).toMatchObject({
      sens: "recu",
      entrant: {
        externalThreadId: CAMILLE.masque,
        senderRaw: CAMILLE.masque,
      },
    });
  });

  it("un numéro se lit de ses deux écritures, et donne le fil d'une personne", () => {
    expect(numeroDe("33600000002@c.us")).toBe("+33600000002");
    expect(numeroDe("33600000002:14@s.whatsapp.net")).toBe("+33600000002");
    expect(numeroDe(CAMILLE.masque)).toBeNull();
    expect(filDuNumero("+33600000002")).toBe("33600000002@c.us");
  });
});

describe("le webhook du serveur", () => {
  const appeler = (corps: unknown, signature?: string | null) => {
    const brut = JSON.stringify(corps);
    return POST(
      new Request("https://app.exemple/api/webhooks/waha", {
        method: "POST",
        body: brut,
        headers:
          signature === null
            ? {}
            : { "X-Webhook-Hmac": signature ?? signer(brut) },
      }),
    );
  };
  const relie = {
    accountId: "compte",
    channelId: CANAL,
    provider: "waha",
    externalAccountId: CANAL,
  };
  const evenement = (nom: string) => ({
    ...exemple(nom).corps,
    session: CANAL,
  });

  it("non signé, ou mal : 401, et rien n'est lu — ni le canal, ni le message", async () => {
    for (const signature of [null, "0".repeat(128)]) {
      const res = await appeler(evenement("01-message-direct.json"), signature);
      expect(res.status).toBe(401);
    }
    expect(doubles.trouverCanal).not.toHaveBeenCalled();
    expect(doubles.recevoirMessagerie).not.toHaveBeenCalled();
  });

  it("une session qui n'est pas un canal de ce serveur ne range rien", async () => {
    doubles.trouverCanal.mockResolvedValue({ ...relie, provider: "unipile" });
    expect(
      await (await appeler(evenement("01-message-direct.json"))).json(),
    ).toEqual({ ok: true, ignored: "unknown_session" });
    const pasUnCanal = { ...evenement("01-message-direct.json"), session: "x" };
    expect(await (await appeler(pasUnCanal)).json()).toEqual({
      ok: true,
      ignored: "unknown_session",
    });
    expect(doubles.recevoirMessagerie).not.toHaveBeenCalled();
  });

  it("un message : traduit, puis confié à la réception commune, avec son canal", async () => {
    doubles.trouverCanal.mockResolvedValue(relie);
    doubles.recevoirMessagerie.mockResolvedValue({ issue: "recu" });
    const res = await appeler(evenement("01-message-direct.json"));
    expect(await res.json()).toEqual({ ok: true, bilan: { issue: "recu" } });
    expect(doubles.trouverCanal).toHaveBeenCalledWith(
      expect.objectContaining({ where: { channelId: CANAL } }),
    );
    const [leCanal, leMessage, fournisseur] =
      doubles.recevoirMessagerie.mock.calls[0];
    expect(leCanal).toEqual(relie);
    expect(leMessage).toMatchObject({
      sens: "recu",
      entrant: { senderRaw: CAMILLE.numero },
    });
    expect(fournisseur).toMatchObject({ nom: "waha" });
    // Le message portait le numéro : rien n'a été demandé au serveur.
    expect(doubles.numeroDuMasque).not.toHaveBeenCalled();
  });

  it("seul « message.any » porte les messages : les autres événements sont laissés, la réaction aussi", async () => {
    doubles.trouverCanal.mockResolvedValue(relie);
    for (const nom of ["11-reaction.json", "12-accuse-de-lecture.json"]) {
      const res = await appeler(evenement(nom));
      expect((await res.json()).ignored).toBe(exemple(nom).corps.event);
    }
    const doublon = {
      ...evenement("01-message-direct.json"),
      event: "message",
    };
    expect((await (await appeler(doublon)).json()).ignored).toBe("message");
    expect(doubles.recevoirMessagerie).not.toHaveBeenCalled();
  });

  it("un identifiant masqué sans numéro : le serveur est interrogé une fois, et sa réponse range le message", async () => {
    doubles.trouverCanal.mockResolvedValue(relie);
    doubles.recevoirMessagerie.mockResolvedValue({ issue: "recu" });
    doubles.numeroDuMasque.mockResolvedValue("33600000002@c.us");
    const evt = evenement("01-message-direct.json");
    evt.payload._data.Info.SenderAlt = "";
    await appeler(evt);
    expect(doubles.numeroDuMasque).toHaveBeenCalledWith(CANAL, CAMILLE.masque);
    expect(doubles.recevoirMessagerie.mock.calls[0][1]).toMatchObject({
      entrant: { externalThreadId: "33600000002@c.us" },
    });
  });

  it("la session reliée finalise un canal préparé : la session pour compte, le numéro pour nom, le dirigeant dans l'annuaire", async () => {
    doubles.trouverCanal.mockResolvedValue({
      ...relie,
      externalAccountId: null,
    });
    const res = await appeler(evenement("15-etat-reliee.json"));
    expect(await res.json()).toMatchObject({ ok: true, status: "connected" });
    expect(doubles.completeChannelConnection).toHaveBeenCalledWith(
      base,
      CANAL,
      { externalAccountId: CANAL, identifier: DIRIGEANT.numero },
    );
    expect(doubles.noterIdentites).toHaveBeenCalledWith(base, CANAL, [
      expect.objectContaining({ internalId: DIRIGEANT.masque, isSelf: true }),
    ]);
    expect(doubles.honorerLesNotes).toHaveBeenCalledTimes(1);
  });

  it("un canal préparé qui attend encore sa liaison ne change pas d'état ; un canal relié, si", async () => {
    doubles.trouverCanal.mockResolvedValue({
      ...relie,
      externalAccountId: null,
    });
    await appeler(evenement("14-etat-attend-la-liaison.json"));
    expect(doubles.completeChannelConnection).not.toHaveBeenCalled();
    expect(doubles.setChannelConfigStatus).not.toHaveBeenCalled();

    doubles.trouverCanal.mockResolvedValue(relie);
    // Relié, puis la session redemande une liaison : à reconnecter.
    await appeler(evenement("14-etat-attend-la-liaison.json"));
    expect(doubles.setChannelConfigStatus).toHaveBeenLastCalledWith(
      base,
      CANAL,
      "error",
      expect.any(Date),
    );
    expect(doubles.apres).not.toHaveBeenCalled();
    // Elle revient : reliée, sans refaire la liaison.
    await appeler(evenement("15-etat-reliee.json"));
    expect(doubles.setChannelConfigStatus).toHaveBeenLastCalledWith(
      base,
      CANAL,
      "connected",
      expect.any(Date),
    );
    expect(doubles.completeChannelConnection).not.toHaveBeenCalled();
    // Et ce qui est arrivé pendant son absence se relit, après la réponse
    // (le filet, M51.18).
    expect(doubles.apres).toHaveBeenCalledTimes(1);
    doubles.rattraperLaMessagerie.mockResolvedValue({ entres: 0 });
    vi.spyOn(console, "info").mockImplementation(() => {});
    await doubles.apres.mock.calls[0][0]();
    expect(doubles.rattraperLaMessagerie).toHaveBeenCalledWith(relie, {
      budgetMs: 60_000,
    });
    // Un passage — le serveur redémarre — ne dit rien.
    const passage = evenement("15-etat-reliee.json");
    passage.payload.status = "STARTING";
    await appeler(passage);
    expect(doubles.setChannelConfigStatus).toHaveBeenCalledTimes(2);
  });

  it("un compte qui passe (M51.15) : sa session reliée lance la bascule après la réponse, et rien ne se range pour lui ici", async () => {
    const chezLAgregateur = {
      ...relie,
      provider: "unipile",
      externalAccountId: "acc-unipile-1",
      status: "connected",
    };
    doubles.trouverCanal.mockResolvedValue(chezLAgregateur);
    // La session attend encore sa liaison : rien.
    expect(
      await (await appeler(evenement("14-etat-attend-la-liaison.json"))).json(),
    ).toEqual({ ok: true, ignored: "unknown_session" });
    // Un message : l'agrégateur lit toujours ce compte, le serveur ne range rien.
    await appeler(evenement("01-message-direct.json"));
    expect(doubles.apres).not.toHaveBeenCalled();

    expect(
      await (await appeler(evenement("15-etat-reliee.json"))).json(),
    ).toEqual({ ok: true, passage: true });
    expect(doubles.setChannelConfigStatus).not.toHaveBeenCalled();
    expect(doubles.completeChannelConnection).not.toHaveBeenCalled();
    expect(doubles.recevoirMessagerie).not.toHaveBeenCalled();
    expect(doubles.apres).toHaveBeenCalledTimes(1);
    doubles.terminerLePassage.mockResolvedValue({ issue: "passe" });
    vi.spyOn(console, "info").mockImplementation(() => {});
    await doubles.apres.mock.calls[0][0]();
    expect(doubles.terminerLePassage).toHaveBeenCalledExactlyOnceWith(CANAL);
  });

  it("une session qui redémarre sans changer de statut ne déplace pas la date de la liaison : le filet relit ce qui est arrivé entre-temps", async () => {
    doubles.trouverCanal.mockResolvedValue({ ...relie, status: "connected" });
    await appeler(evenement("15-etat-reliee.json"));
    expect(doubles.setChannelConfigStatus).toHaveBeenLastCalledWith(
      base,
      CANAL,
      "connected",
      undefined,
    );
    // Revenue d'une panne, la date bouge : rien d'avant ne se relit.
    doubles.trouverCanal.mockResolvedValue({ ...relie, status: "error" });
    await appeler(evenement("15-etat-reliee.json"));
    expect(doubles.setChannelConfigStatus).toHaveBeenLastCalledWith(
      base,
      CANAL,
      "connected",
      expect.any(Date),
    );
  });

  it("WhatsApp a bloqué le numéro : le blocage se note, avec son échéance — ce n'est pas une messagerie à reconnecter (M51.10)", async () => {
    doubles.trouverCanal.mockResolvedValue(relie);
    const bloque = evenement("15-etat-reliee.json");
    bloque.payload = {
      status: "FAILED",
      data: { reason: { event: "TemporaryBan", Code: 101, Expire: 3600e9 } },
    };
    const avant = Date.now();
    const res = await appeler(bloque);
    expect(await res.json()).toEqual({
      ok: true,
      status: "error",
      bloque: true,
    });
    const [, canalNote, blocage] =
      doubles.noterBlocageDeMessagerie.mock.calls[0];
    expect(canalNote).toBe(CANAL);
    expect(blocage.jusqua.getTime() - avant).toBeGreaterThanOrEqual(3600e3);
    expect(blocage.jusqua.getTime() - avant).toBeLessThan(3600e3 + 5000);
    // Le statut ne passe pas par le chemin ordinaire : c'est le blocage qui le pose.
    expect(doubles.setChannelConfigStatus).not.toHaveBeenCalled();

    // Déconnectée pour de bon, ou revenue : le blocage noté ne tient plus.
    const deconnectee = evenement("15-etat-reliee.json");
    deconnectee.payload = {
      status: "FAILED",
      data: { reason: { event: "LoggedOut", Reason: 401 } },
    };
    await appeler(deconnectee);
    expect(doubles.leverBlocageDeMessagerie).toHaveBeenCalledWith(base, CANAL);
    expect(doubles.setChannelConfigStatus).toHaveBeenLastCalledWith(
      base,
      CANAL,
      "error",
      expect.any(Date),
    );
  });

  it("relié à nouveau avec un AUTRE numéro : la session est retirée, et le canal reste à reconnecter avec le sien (M51.11)", async () => {
    doubles.trouverCanal.mockResolvedValue(relie);
    doubles.leCanal.mockResolvedValue({ identifier: "+33699999999" });
    const res = await appeler(evenement("15-etat-reliee.json"));
    expect(await res.json()).toEqual({ ok: true, ignored: "autre_numero" });
    expect(doubles.retirer).toHaveBeenCalledWith({
      channelId: CANAL,
      externalAccountId: CANAL,
    });
    expect(doubles.setChannelConfigStatus).toHaveBeenLastCalledWith(
      base,
      CANAL,
      "error",
      expect.any(Date),
    );
    expect(doubles.apres).not.toHaveBeenCalled();
  });
});
