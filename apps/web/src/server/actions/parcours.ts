"use server";

import {
  type ActionResult,
  avancerLeParcours,
  err,
  etatDuParcours,
  numeroCanonique,
  type FonderLActiviteInput,
  appliquerLaProposition,
  fonderLActivite,
  type GenreDeProposition,
  terminerLeParcours,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import {
  ACTIVITE,
  BOITE,
  INSTALLER,
  WHATSAPP,
  parcoursDe,
  retourSur,
} from "@/lib/parcours";
import {
  type BrouillonDeWhatsApp,
  DEPART_DE_WHATSAPP,
  MOTS_PAR_CODE,
  codesApres,
  codesPermis,
  lireLeBrouillonDeWhatsApp,
  rangDeLEcranWhatsApp,
  rangParCode,
} from "@/lib/parcours-whatsapp";
import {
  ouvertureDansLApplication,
  relvoEstInstalle,
} from "@/lib/parcours-installer";
import {
  demanderLeCodeWhatsApp,
  relierWhatsApp,
} from "@/server/messagerie/relier";
import { demanderLeCodeDuPassage } from "@/server/waha/passage";
import {
  type ActiviteACreer,
  BROUILLON_VIDE,
  type BrouillonDActivite,
  rangDeLEcran,
} from "@/lib/parcours-activite";
import {
  type BrouillonDeBoite,
  rangDeLEcranDeBoite,
} from "@/lib/parcours-boite";
import { rangDeLEcranDuRelais } from "@/lib/parcours-relais";
import { revalidateTenantData } from "@/server/cached";
import {
  passerUneBoiteAuRelais,
  relierUneBoiteGmail,
} from "@/server/gmail/relier";

// Server Actions des PARCOURS (M46.1) : où l'on en est, et qu'il est joué. La
// trace vit dans le domaine, jamais dans le navigateur. Seul un parcours que
// l'application connaît se garde.
//
// ⚠️ Aucune `redirect()` ici (`PITFALLS.md` #60) : l'état d'un parcours décide
// d'une redirection du layout ; c'est l'écran qui navigue, d'une navigation
// complète, une fois l'action rendue.

/** On est arrivé sur cet écran, avec ce qui a été saisi jusque-là. */
export async function avancerLeParcoursAction(input: {
  cle: string;
  etape: number;
  brouillon?: unknown;
}): Promise<ActionResult<null>> {
  if (!parcoursDe(input.cle)) {
    return { ok: false, code: "NOT_FOUND", message: "Parcours inconnu." };
  }
  return domainAction(async (db) => {
    await avancerLeParcours(db, input);
    return null;
  });
}

/** Le parcours est joué jusqu'au bout. */
export async function terminerLeParcoursAction(
  cle: string,
): Promise<ActionResult<null>> {
  if (!parcoursDe(cle)) {
    return { ok: false, code: "NOT_FOUND", message: "Parcours inconnu." };
  }
  return domainAction(async (db) => {
    await terminerLeParcours(db, cle);
    return null;
  });
}

/**
 * CRÉE L'ACTIVITÉ du parcours « Créer une activité » (M46.4) : elle, ses
 * dossiers, sa messagerie notée — d'un geste, par le domaine. Le parcours
 * passe aussitôt à son dernier écran, et ne garde que ce qu'il a à en dire :
 * rouvert, il ne la créera pas une seconde fois.
 */
export async function fonderLActiviteAction(
  input: ActiviteACreer,
): Promise<ActionResult<BrouillonDActivite>> {
  const r = await domainAction(async (db) => {
    // La couleur arrive en texte : c'est le domaine qui dit si elle est de la palette.
    const a = await fonderLActivite(db, input as FonderLActiviteInput);
    const brouillon: BrouillonDActivite = {
      ...BROUILLON_VIDE,
      nom: a.name,
      couleur: a.color,
      creee: {
        id: a.id,
        nom: a.name,
        dossiers: a.dossiers,
        reliees: a.reliees,
        notees: a.notees,
      },
    };
    // L'activité existe : la trace suit. La perdre ne la recréerait pas — son
    // nom est pris, et l'écran la garde de son côté.
    await avancerLeParcours(db, {
      cle: ACTIVITE.cle,
      etape: rangDeLEcran("prete"),
      brouillon,
    }).catch(() => undefined);
    return brouillon;
  });
  if (r.ok) {
    // Chaque page qui liste des activités, des dossiers ou leur couleur se relit.
    revalidatePath("/activites", "layout");
    revalidatePath("/parametres");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return r;
}

/**
 * LE PARCOURS « RELIER UNE BOÎTE E-MAIL » PART CHEZ GOOGLE (M46.5) : la boîte
 * se prépare, et le compte garde — AVANT de partir — ce que le parcours devra
 * retrouver en revenant par une adresse neuve : la boîte, l'activité d'où on
 * l'a lancé, la page où ramène sa croix. Rend l'URL de Google ; c'est l'écran
 * qui y va.
 */
export async function partirChezGoogleAction(input: {
  activite: string | null;
  retour: string | null;
}): Promise<ActionResult<{ url: string }>> {
  const r = await relierUneBoiteGmail("parcours", input.activite);
  if (!r.ok) return r;
  const brouillon: BrouillonDeBoite = {
    channelId: r.data.channelId,
    activite: input.activite,
    retour: input.retour ? retourSur(input.retour) : null,
    relais: false,
  };
  // Sans cette trace, le retour de Google ne saurait plus de quelle boîte il
  // s'agit : on ne part pas.
  const garde = await domainAction(async (db) => {
    await avancerLeParcours(db, {
      cle: BOITE.cle,
      etape: rangDeLEcranDeBoite("cases"),
      brouillon,
    });
    return null;
  });
  if (!garde.ok) return garde;
  return { ok: true, data: { url: r.data.url } };
}

/**
 * LE PARCOURS PART CHEZ GOOGLE POUR UNE BOÎTE QUE LE COMPTE A DÉJÀ (M45.10) :
 * Google s'ouvre sur son adresse, et le compte garde — AVANT de partir — que
 * ce passage la relie à nouveau, et la page où ramène sa croix. Rien n'est
 * préparé : c'est le retour de Google qui la fait passer au relais.
 */
export async function partirAuRelaisAction(input: {
  channelId: string;
  retour: string | null;
}): Promise<ActionResult<{ url: string }>> {
  const r = await passerUneBoiteAuRelais(input.channelId, "parcours");
  if (!r.ok) return r;
  const brouillon: BrouillonDeBoite = {
    channelId: input.channelId,
    activite: null,
    retour: input.retour ? retourSur(input.retour) : null,
    relais: true,
  };
  const garde = await domainAction(async (db) => {
    await avancerLeParcours(db, {
      cle: BOITE.cle,
      etape: rangDeLEcranDuRelais("cases"),
      brouillon,
    });
    return null;
  });
  if (!garde.ok) return garde;
  return { ok: true, data: { url: r.data.url } };
}

/**
 * LE PARCOURS « RELIER WHATSAPP » PART CHEZ L'AGRÉGATEUR (M46.7) : le canal se
 * prépare, et le compte garde — AVANT de partir — l'activité d'où on l'a lancé
 * et la page où ramène sa croix. Rend l'adresse de la page où le numéro se
 * donne et le code se reçoit ; c'est l'écran qui y va.
 */
export async function partirPourWhatsAppAction(input: {
  activite: string | null;
  retour: string | null;
}): Promise<ActionResult<{ url: string }>> {
  const r = await relierWhatsApp("parcours-whatsapp", input.activite);
  if (!r.ok) return r;
  const brouillon: BrouillonDeWhatsApp = {
    activite: input.activite,
    retour: input.retour ? retourSur(input.retour) : null,
  };
  const garde = await domainAction(async (db) => {
    await avancerLeParcours(db, {
      cle: WHATSAPP.cle,
      etape: rangDeLEcranWhatsApp(DEPART_DE_WHATSAPP),
      brouillon,
    });
    return null;
  });
  if (!garde.ok) return garde;
  return { ok: true, data: { url: r.data.url } };
}

/**
 * LE PARCOURS « RELIER WHATSAPP » DEMANDE UN CODE (M51.11) — quand WhatsApp est
 * servi par le serveur de l'organisation : le numéro se saisit dans Relvo, et
 * le code revient ici pour s'y afficher. ⚠️ Il ne s'écrit nulle part : le
 * compte ne garde que l'heure de la demande, pour n'en donner que DEUX de
 * suite — WhatsApp bloque un numéro après trop d'essais.
 */
export async function demanderLeCodeWhatsAppAction(input: {
  numero: string;
  activite: string | null;
  retour: string | null;
}): Promise<ActionResult<{ code: string; dernier: boolean }>> {
  const numero = numeroCanonique(input.numero);
  if (!numero) return err("VALIDATION", MOTS_PAR_CODE.numero.illisible);

  const maintenant = new Date();
  const avant = await domainAction(async (db) =>
    lireLeBrouillonDeWhatsApp(
      (await etatDuParcours(db, WHATSAPP.cle))?.brouillon,
    ),
  );
  if (!avant.ok) return avant;
  if (!codesPermis(avant.data.codes, maintenant).permis) {
    return err("INVALID_STATE", MOTS_PAR_CODE.attendre.message);
  }

  // La demande se compte AVANT de partir : un code qui se perd en route est
  // un essai fait, du point de vue de WhatsApp.
  const codes = codesApres(avant.data.codes, maintenant);
  const brouillon: BrouillonDeWhatsApp = {
    activite: input.activite,
    retour: input.retour ? retourSur(input.retour) : null,
    codes,
  };
  const garde = await domainAction(async (db) => {
    await avancerLeParcours(db, {
      cle: WHATSAPP.cle,
      etape: rangParCode("numero"),
      brouillon,
    });
    return null;
  });
  if (!garde.ok) return garde;

  const r = await demanderLeCodeWhatsApp(input.activite, numero);
  if (!r.ok) return r;
  return {
    ok: true,
    data: {
      code: r.data.code,
      dernier: !codesPermis(codes, maintenant).permis,
    },
  };
}

/**
 * LE PASSAGE DE WHATSAPP DEMANDE SON CODE (M51.15) — pour le numéro que le
 * canal porte déjà : rien ne se saisit. Les mêmes deux codes de suite que le
 * parcours ordinaire, comptés sur le même compte ; le code n'est jamais gardé.
 */
export async function demanderLeCodeDuPassageAction(input: {
  canal: string;
  retour: string | null;
}): Promise<ActionResult<{ code: string; dernier: boolean }>> {
  const maintenant = new Date();
  const avant = await domainAction(async (db) =>
    lireLeBrouillonDeWhatsApp(
      (await etatDuParcours(db, WHATSAPP.cle))?.brouillon,
    ),
  );
  if (!avant.ok) return avant;
  if (!codesPermis(avant.data.codes, maintenant).permis) {
    return err("INVALID_STATE", MOTS_PAR_CODE.attendre.message);
  }
  // La demande se compte AVANT de partir, comme pour un WhatsApp neuf.
  const codes = codesApres(avant.data.codes, maintenant);
  const brouillon: BrouillonDeWhatsApp = {
    activite: null,
    retour: input.retour ? retourSur(input.retour) : null,
    codes,
    passage: input.canal,
  };
  const r = await domainAction(async (db) => {
    await avancerLeParcours(db, {
      cle: WHATSAPP.cle,
      etape: rangParCode("numero"),
      brouillon,
    });
    return demanderLeCodeDuPassage(db, input.canal);
  });
  if (!r.ok) return r;
  if (!r.data.ok) return r.data;
  return {
    ok: true,
    data: {
      code: r.data.data.code,
      dernier: !codesPermis(codes, maintenant).permis,
    },
  };
}

/**
 * L'APPLICATION INSTALLÉE S'OUVRE (M46.8) : le compte retient que Relvo est
 * installé — « Installer Relvo » n'est plus à faire —, et elle demande si elle
 * rouvre le parcours : oui s'il est commencé et pas fini, une seule fois. Les
 * deux traces se posent ici, sur le compte (`ouvertureDansLApplication`).
 */
export async function rouvrirLInstallationAction(): Promise<
  ActionResult<{ rouvrir: boolean; constate: boolean }>
> {
  return domainAction(async (db) => {
    const etat = await etatDuParcours(db, INSTALLER.cle);
    const { rouvrir, aGarder } = ouvertureDansLApplication(etat);
    if (aGarder) {
      await avancerLeParcours(db, {
        cle: INSTALLER.cle,
        etape: etat?.etape ?? 0,
        brouillon: aGarder,
      });
    }
    // Constaté à l'instant : les listes qui montrent le parcours le relisent.
    return { rouvrir, constate: aGarder != null && !relvoEstInstalle(etat) };
  });
}

/**
 * LE DIRIGEANT PREND UNE PROPOSITION DE LA LECTURE (M46.5) — sur le dernier
 * écran de « Relier une boîte e-mail » ou sur l'annonce de sa fin : un dossier
 * à créer, où entrent les sujets qui l'appelaient et ceux que Relvo a désignés
 * pour lui ; un dossier vide à retirer ;
 * un mot à ajouter ou à retirer à son métier. Par le domaine, journalisé comme
 * un geste de sa main.
 */
export async function appliquerLaPropositionAction(input: {
  genre: GenreDeProposition;
  activityId: string;
  nom: string;
  lectureId?: string;
}): Promise<ActionResult<{ nom: string; ranges: number }>> {
  const r = await domainAction(async (db) => {
    const fait = await appliquerLaProposition(db, input);
    return { nom: fait.nom, ranges: fait.ranges };
  });
  if (r.ok) {
    revalidatePath("/activites", "layout");
    revalidatePath("/parametres");
    revalidatePath("/fil");
    revalidatePath("/relvo");
    revalidateTenantData();
  }
  return r;
}
