// UN PETIT NOMBRE S'ÉCRIT EN LETTRES dans une phrase de Relvo : « les deux
// dernières semaines », « les cinq parcours ». Au-delà de dix, en chiffres.

const EN_LETTRES = [
  "zéro",
  "un",
  "deux",
  "trois",
  "quatre",
  "cinq",
  "six",
  "sept",
  "huit",
  "neuf",
  "dix",
] as const;

export function enLettres(n: number): string {
  return EN_LETTRES[n] ?? String(n);
}
