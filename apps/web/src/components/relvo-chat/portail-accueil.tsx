// L'ÉCHANGE VIDE (M43.1) — sous les notifications de Relvo, une seule
// phrase : « Que puis-je faire pour vous ? ». L'écran reste VIERGE : ni phrases
// à toucher, ni derniers échanges — on les prenait pour un échange en cours.
// Les échanges passés sont dans l'historique, un bouton de l'en-tête.

export function PortailAccueil() {
  return (
    <h2 className="px-1 text-[24px] leading-[30px] font-extrabold tracking-[-0.02em] text-encre">
      Que puis-je faire pour vous ?
    </h2>
  );
}
