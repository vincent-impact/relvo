import { ListPanel } from "@/components/shared/list-panel";
import { ZoneHeading } from "@/components/shared/zone-heading";
import { veillerSurLeServeur, type Veille } from "@/server/waha/veille";
import { Ligne } from "./ligne";

// LE SERVEUR WHATSAPP, au backoffice (M51.13) : répond-il, dans quelle
// version, et où en sont les messageries qu'il sert. Une LECTURE — elle ne
// corrige rien, ce sont les crons qui corrigent — et aucun geste : ce qui se
// répare se répare sur la machine (`infra/whatsapp/README.md`). Absent tant
// qu'aucun serveur n'est réglé.

/** La section, qui va demander au serveur elle-même. */
export async function ServeurWhatsAppEnDirect() {
  return (
    <ServeurWhatsApp veille={await veillerSurLeServeur({ corriger: false })} />
  );
}

const compte = (n: number, un: string, plusieurs: string) =>
  `${n} ${n > 1 ? plusieurs : un}`;

export function ServeurWhatsApp({ veille }: { veille: Veille }) {
  if (!veille.regle) return null;
  return (
    <section>
      <ZoneHeading
        label="Serveur WhatsApp"
        hint={compte(veille.messageries, "messagerie", "messageries")}
      />
      <ListPanel>
        {veille.repond ? (
          <>
            <Ligne label="État">
              Répond
              {veille.version ? (
                <span className="font-light text-gris">
                  {" "}
                  · version {veille.version}
                </span>
              ) : null}
            </Ligne>
            <Ligne label="Reliées">{veille.reliees}</Ligne>
            <Ligne
              label="À reconnecter"
              tone={veille.aReconnecter ? "attente" : undefined}
            >
              {veille.aReconnecter}
            </Ligne>
            <Ligne
              label="Bloquées par WhatsApp"
              tone={veille.bloquees ? "attente" : undefined}
            >
              {veille.bloquees}
            </Ligne>
            {veille.sansMessagerie ? (
              <Ligne label="Sessions sans messagerie" tone="urgent">
                {veille.sansMessagerie}
              </Ligne>
            ) : null}
          </>
        ) : (
          <Ligne label="État" tone="urgent">
            Ne répond pas
          </Ligne>
        )}
      </ListPanel>
    </section>
  );
}
