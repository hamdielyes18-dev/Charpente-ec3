// Nombre au format français, nombre de décimales fixe.
export const fmt = (x, d = 1) =>
  Number(x).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
