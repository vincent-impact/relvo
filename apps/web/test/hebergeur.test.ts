import { describe, expect, it } from "vitest";
import { domaineDe, estChezGoogle, estUneAdresseGmail } from "@/lib/hebergeur";

// Le relais ne lit que ce que Google héberge : avant de proposer à une boîte
// d'y passer, on regarde où son courrier arrive.

describe("où arrive le courrier d'une adresse", () => {
  it("une adresse Gmail est chez Google, sans rien demander à son domaine", () => {
    expect(domaineDe("  Contact@Gmail.com ")).toBe("gmail.com");
    expect(domaineDe("pas une adresse")).toBeNull();
    expect(domaineDe("contact@")).toBeNull();
    expect(estUneAdresseGmail("contact@gmail.com")).toBe(true);
    expect(estUneAdresseGmail("contact@googlemail.com")).toBe(true);
    expect(estUneAdresseGmail("contact@entreprise.fr")).toBe(false);
    expect(estChezGoogle("contact@gmail.com", [])).toBe(true);
  });

  it("une adresse professionnelle l'est quand son domaine remet son courrier à Google", () => {
    expect(
      estChezGoogle("contact@entreprise.fr", [
        "ASPMX.L.GOOGLE.COM.",
        "alt1.aspmx.l.google.com",
      ]),
    ).toBe(true);
    expect(estChezGoogle("contact@entreprise.fr", ["smtp.google.com"])).toBe(
      true,
    );
    expect(
      estChezGoogle("contact@entreprise.fr", ["aspmx2.googlemail.com"]),
    ).toBe(true);
  });

  it("ailleurs, elle ne l'est pas — ni sans serveur, ni chez un serveur qui porte seulement le nom", () => {
    expect(estChezGoogle("contact@entreprise.fr", [])).toBe(false);
    expect(
      estChezGoogle("contact@entreprise.fr", [
        "entreprise-fr.mail.protection.outlook.com",
      ]),
    ).toBe(false);
    expect(estChezGoogle("contact@entreprise.fr", ["mx1.mail.ovh.net"])).toBe(
      false,
    );
    expect(
      estChezGoogle("contact@entreprise.fr", ["mx.google.com.exemple.net"]),
    ).toBe(false);
    expect(estChezGoogle("contact@entreprise.fr", ["notgoogle.com"])).toBe(
      false,
    );
  });
});
