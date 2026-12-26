import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// LA FRONTIÈRE DE LA MESSAGERIE (M51.4). Ce que ce fichier tient :
//
//   · l'INVENTAIRE — plus aucun fichier de l'application ne parle à
//     l'agrégateur en dehors de son dossier et des deux frontières. La liste
//     de ceux qui le font encore est écrite ici, avec ce qui le justifie, et
//     le test échoue dans les deux sens ;
//   · la TRADUCTION — ce que l'agrégateur envoie devient le message de la
//     frontière, sans rien perdre de ce que la réception en faisait ;
//   · le CHOIX — un canal désigne son fournisseur, et l'envoi part par lui.

const doubles = vi.hoisted(() => ({
  getChatMessage: vi.fn(),
  sendWhatsAppMessage: vi.fn(),
  listAccountChats: vi.fn(),
  listAccountMessages: vi.fn(),
}));

// Le client réseau de l'agrégateur, doublé en entier : le vrai charge la base.
vi.mock("@/server/unipile/client", () => ({
  appBaseUrl: () => "https://app.exemple",
  createReconnectHostedAuthLink: vi.fn(),
  createWhatsAppHostedAuthLink: vi.fn(),
  deleteUnipileAccount: vi.fn(),
  estIntrouvable: vi.fn(),
  fetchMessageAttachment: vi.fn(),
  getAccount: vi.fn(),
  getChatIdentity: vi.fn(),
  getChatMessage: doubles.getChatMessage,
  listAccountChats: doubles.listAccountChats,
  listAccountMessages: doubles.listAccountMessages,
  listChatAttendees: vi.fn(),
  listChatMessages: vi.fn(),
  sendWhatsAppMessage: doubles.sendWhatsAppMessage,
}));

import { messagerieSender } from "@/server/messagerie/envoi";
import {
  _poserMessageriePourTest,
  fournisseurDeMessagerie,
  porteLaMessagerie,
} from "@/server/messagerie/fournisseur";
import type { FournisseurMessagerie } from "@/server/messagerie/types";
import {
  messageDepuisUnipile,
  messagerieUnipile,
} from "@/server/unipile/messagerie";

const SRC = resolve(import.meta.dirname, "../src");

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((nom) => {
    const chemin = join(dir, nom);
    if (statSync(chemin).isDirectory()) {
      return nom === "generated" ? [] : fichiers(chemin);
    }
    return /\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

/** Un import — statique ou à la demande — du dossier de l'agrégateur. */
const IMPORTE_L_AGREGATEUR =
  /(?:from|import\()\s*["'](?:@\/server\/unipile|(?:\.\.?\/)+unipile)(?:\/[^"']*)?["']/;

/**
 * Qui parle encore à l'agrégateur hors de `server/unipile/`, et pourquoi.
 * Aucun pour la messagerie : elle passe par `server/messagerie/`.
 */
const AUTORISES: Record<string, string> = {
  "app/api/webhooks/unipile/route.ts":
    "son webhook : il traduit sa matière et la confie aux deux frontières",
  "server/courrier/fournisseur.ts": "la frontière du courrier le charge",
  "server/messagerie/fournisseur.ts": "la frontière de la messagerie le charge",
  "server/actions/channels.ts":
    "reconnecter une boîte E-MAIL que l'agrégateur lit encore",
};

describe("plus personne n'appelle l'agrégateur pour la messagerie", () => {
  it("hors de son dossier, seuls les fichiers listés l'importent — ni plus, ni moins", () => {
    const fautifs = fichiers(SRC)
      .map((f) => relative(SRC, f))
      .filter((f) => !f.startsWith("server/unipile/"))
      .filter((f) =>
        IMPORTE_L_AGREGATEUR.test(readFileSync(join(SRC, f), "utf8")),
      )
      .sort();
    expect(fautifs).toEqual(Object.keys(AUTORISES).sort());
  });

  it("la boîte e-mail est la seule raison d'un appel direct depuis une action", () => {
    const source = readFileSync(
      join(SRC, "server/actions/channels.ts"),
      "utf8",
    );
    // WhatsApp s'y reconnecte par sa frontière ; ce qui reste de l'agrégateur
    // est le lien de reconnexion d'une boîte.
    expect(source).toMatch(/fournisseurDeMessagerie\(/);
    expect(source).not.toMatch(/WhatsAppHostedAuthLink|sendWhatsAppMessage/);
  });
});

const canal = { channelId: "canal-1" };
const base = {
  event: "message_received" as const,
  account_id: "compte-1",
  chat_id: "fil-1",
  message_id: "msg-1",
  timestamp: "2026-12-26T09:55:44.000Z",
};

describe("ce que l'agrégateur envoie devient le message de la frontière", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("un message reçu : l'entrée du domaine, qui parle, et rien à demander s'il n'a pas de pièce", () => {
    const m = messageDepuisUnipile(
      {
        ...base,
        message: "  Bonjour, où en est la commande ?  ",
        is_group: true,
        sender: {
          attendee_provider_id: "100000000000002@lid",
          attendee_name: "Camille Durand",
          attendee_specifics: { phone_number: "+33600000002" },
        },
        quoted: null,
      },
      canal,
    );
    expect(m.sens).toBe("recu");
    if (m.sens !== "recu") return;
    expect(m.externalId).toBe("msg-1");
    expect(m.entrant).toMatchObject({
      channelId: "canal-1",
      externalId: "msg-1",
      externalThreadId: "fil-1",
      senderRaw: "+33600000002",
      senderName: "Camille Durand",
      isGroup: true,
      content: "Bonjour, où en est la commande ?",
    });
    expect(m.auteur).toEqual([
      {
        internalId: "100000000000002@lid",
        phone: "+33600000002",
        name: "Camille Durand",
        isSelf: undefined,
      },
    ]);
    expect(m.aDesPieces).toBe(false);
    // `null` : le webhook dit qu'il ne cite rien — on ne le redemandera pas.
    expect(m.cite).toBeNull();
  });

  it("le message cité : absent du webhook, il reste à demander ; présent, il est traduit", () => {
    const sans = messageDepuisUnipile({ ...base, message: "Ok" }, canal);
    expect(sans.sens === "recu" && sans.cite).toBeUndefined();
    const avec = messageDepuisUnipile(
      {
        ...base,
        message: "Ok",
        quoted: {
          message_id: "envoi-7",
          sender_id: "100000000000001@lid",
          text: "7 h sur place",
        },
      },
      canal,
    );
    expect(avec.sens === "recu" && avec.cite).toEqual({
      messageExternalId: "envoi-7",
      auteur: "100000000000001@lid",
      texte: "7 h sur place",
    });
  });

  it("ses pièces se décrivent en relisant le message — et, s'il ne se relit pas, sur ce que le webhook portait", async () => {
    const m = messageDepuisUnipile(
      {
        ...base,
        attachments: [
          { attachment_id: "p-1", attachment_type: "img", attachment_size: 9 },
        ],
      },
      canal,
    );
    if (m.sens !== "recu") throw new Error("un message reçu était attendu");
    expect(m.aDesPieces).toBe(true);

    doubles.getChatMessage.mockResolvedValueOnce({
      id: "msg-1",
      attachments: [
        { id: "p-1", type: "img", file_size: 117888, sticker: true },
      ],
    });
    expect(await m.pieces()).toMatchObject([
      { id: "p-1", famille: "image", taille: 117888, autocollant: true },
    ]);
    expect(doubles.getChatMessage).toHaveBeenCalledWith("msg-1");

    doubles.getChatMessage.mockRejectedValueOnce(new Error("503"));
    expect(await m.pieces()).toMatchObject([
      { id: "p-1", famille: "image", taille: 9, autocollant: false },
    ]);
  });

  it("ce que le compte envoie : un envoi, dont l'auteur est le dirigeant", () => {
    const m = messageDepuisUnipile(
      {
        ...base,
        is_sender: true,
        message: "Je passe demain",
        sender: { attendee_provider_id: "100000000000001@lid" },
      },
      canal,
    );
    expect(m).toMatchObject({
      sens: "envoye",
      externalId: "msg-1",
      sortant: {
        channelId: "canal-1",
        externalId: "msg-1",
        externalThreadId: "fil-1",
        content: "Je passe demain",
        sentAt: new Date("2026-12-26T09:55:44.000Z"),
      },
    });
    expect(m.auteur).toMatchObject([
      { internalId: "100000000000001@lid", isSelf: true },
    ]);
  });

  it("un envoi qui ne dit pas son fil n'a rien à ranger", () => {
    const m = messageDepuisUnipile(
      { ...base, chat_id: null, is_sender: true, message: "?" },
      canal,
    );
    expect(m.sens === "envoye" && m.sortant).toBeNull();
  });
});

describe("un canal désigne son fournisseur", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _poserMessageriePourTest("unipile", null);
  });

  it("l'agrégateur porte la messagerie ; le relais Gmail, non ; un canal sans fournisseur retombe sur l'agrégateur", async () => {
    expect(porteLaMessagerie("unipile")).toBe(true);
    expect(porteLaMessagerie("gmail")).toBe(false);
    expect(porteLaMessagerie(null)).toBe(false);
    expect(await fournisseurDeMessagerie("unipile")).toBe(messagerieUnipile);
    expect(await fournisseurDeMessagerie(null)).toBe(messagerieUnipile);
    expect(await fournisseurDeMessagerie("gmail")).toBe(messagerieUnipile);
  });

  it("l'envoi part par le fournisseur que le domaine nomme, dans le fil donné", async () => {
    doubles.sendWhatsAppMessage.mockResolvedValue({ messageId: "envoi-1" });
    expect(
      await messagerieSender.sendMessage({
        provider: "unipile",
        externalAccountId: "compte-1",
        chatId: "fil-1",
        text: "Je passe demain",
      }),
    ).toEqual({ messageId: "envoi-1" });
    expect(doubles.sendWhatsAppMessage).toHaveBeenCalledWith({
      chatId: "fil-1",
      text: "Je passe demain",
    });

    // Un autre fournisseur posé à sa place : c'est lui qui écrit.
    const ecrire = vi.fn().mockResolvedValue({ messageId: "autre" });
    _poserMessageriePourTest("unipile", {
      ecrire,
    } as unknown as FournisseurMessagerie);
    await messagerieSender.sendMessage({
      provider: "unipile",
      externalAccountId: "compte-1",
      chatId: "fil-1",
      text: "Bis",
    });
    expect(ecrire).toHaveBeenCalledTimes(1);
    expect(doubles.sendWhatsAppMessage).toHaveBeenCalledTimes(1);
  });
});

describe("ce qu'un compte emporte en quittant l'agrégateur (M51.15)", () => {
  it("pour chaque groupe et chaque message récent, l'identifiant de WhatsApp derrière le sien", async () => {
    doubles.listAccountChats.mockResolvedValue([
      { id: "fil-groupe", provider_id: "120363000000000001@g.us" },
      // Une personne : son fil se tire de son numéro, pas d'ici.
      { id: "fil-direct", provider_id: "33600000002@s.whatsapp.net" },
      // Un fil que l'agrégateur ne sait plus nommer : il garde le sien.
      { id: "fil-sans-nom", provider_id: null },
    ]);
    doubles.listAccountMessages.mockResolvedValue([
      { id: "msg-1", provider_id: "3EB0AAAA" },
      { id: "msg-sans-identifiant", provider_id: null },
    ]);
    const depuis = new Date("2026-12-26T10:00:00Z");
    expect(
      await messagerieUnipile.identifiantsDeWhatsApp!({
        externalAccountId: "acc-1",
        depuis,
      }),
    ).toEqual({
      groupes: [{ ancien: "fil-groupe", neuf: "120363000000000001@g.us" }],
      messages: [{ ancien: "msg-1", neuf: "3EB0AAAA" }],
    });
    expect(doubles.listAccountChats).toHaveBeenCalledWith("acc-1");
    expect(doubles.listAccountMessages).toHaveBeenCalledWith({
      accountId: "acc-1",
      after: depuis,
    });
  });

  it("si l'agrégateur ne répond pas, rien n'est rendu : un passage ne se fait pas sur une traduction incomplète", async () => {
    doubles.listAccountChats.mockRejectedValue(new Error("502"));
    doubles.listAccountMessages.mockResolvedValue([]);
    await expect(
      messagerieUnipile.identifiantsDeWhatsApp!({
        externalAccountId: "acc-1",
        depuis: new Date(),
      }),
    ).rejects.toThrow("502");
  });
});
