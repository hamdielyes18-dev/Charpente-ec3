// Localisation automatique d'un site à partir du code postal : communes, altitude, suggestion de catégorie de terrain.
// Fonctions pures (adresses de requête, lecture des réponses, heuristique) + une enveloppe réseau exécutée dans le navigateur.
// Services publics interrogés : geo.api.gouv.fr (communes), data.geopf.fr (altimétrie IGN), open-meteo.com (secours altitude).
// Aucune donnée personnelle n'est envoyée : seulement le code postal et les coordonnées de la commune.

export const urlCommunes = cp => `https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(cp)}&fields=nom,code,codeDepartement,population,surface,centre&format=json`;
export const urlAltitudeIGN = (lon, lat) => `https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${lon}&lat=${lat}&resource=ign_rge_alti_wld&zonly=true`;
export const urlAltitudeOM = (lon, lat) => `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`;

// Réponse de geo.api.gouv.fr → communes { nom, code (INSEE), dep, population, surface (km²), densite (hab/km²), lon, lat }
export function lireCommunes(json) {
  if (!Array.isArray(json)) return [];
  return json.map(c => {
    const [lon, lat] = c?.centre?.coordinates ?? [];
    const km2 = (+c.surface || 0) / 100;      // surface fournie en hectares
    const pop = +c.population || 0;
    return { nom: String(c.nom ?? ""), code: String(c.code ?? ""), dep: String(c.codeDepartement ?? ""), population: pop, surface: km2, densite: km2 > 0 ? pop / km2 : 0, lon, lat };
  }).filter(c => c.nom && Number.isFinite(c.lon) && Number.isFinite(c.lat)).sort((a, b) => b.population - a.population);
}

// Altitude (m) depuis la réponse IGN { elevations: [z] } ou Open-Meteo { elevation: [z] } ; null si invalide (valeur « no data » IGN : -99999)
export function lireAltitude(json) {
  const z = json?.elevations?.[0] ?? json?.elevation?.[0];
  const v = typeof z === "object" && z !== null ? z.z : z;
  return Number.isFinite(+v) && +v > -500 ? Math.max(0, Math.round(+v)) : null;
}

// Suggestion de catégorie de terrain d'après la densité de population de la commune. Heuristique : la catégorie réelle
// dépend de la rugosité autour du bâtiment (obstacles, bâti, végétation), qu'aucune base communale ne donne. À VÉRIFIER.
export function suggererTerrain(commune) {
  const d = commune?.densite ?? 0, p = commune?.population ?? 0;
  if (p >= 100000 && d >= 3000) return { terrain: "IV", motif: `grande ville dense (${Math.round(d)} hab/km²)` };
  if (d >= 500 || p >= 20000) return { terrain: "IIIb", motif: `zone urbaine (${Math.round(d)} hab/km²)` };
  if (d >= 80) return { terrain: "IIIa", motif: `zone rurale bâtie ou boisée (${Math.round(d)} hab/km²)` };
  return { terrain: "II", motif: `campagne peu bâtie (${Math.round(d)} hab/km²)` };
}

// Enveloppe réseau. f : fetch (injectable pour les tests). Renvoie { communes } ou { erreur }.
async function lireJson(f, url) {
  const r = await f(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function chercherCommunes(cp, f = globalThis.fetch) {
  try {
    const communes = lireCommunes(await lireJson(f, urlCommunes(cp)));
    return communes.length ? { communes } : { erreur: `Aucune commune pour le code postal ${cp}.` };
  } catch (e) { return { erreur: "Service des communes injoignable : saisissez l'altitude et le terrain à la main." }; }
}
export async function chercherAltitude(lon, lat, f = globalThis.fetch) {
  for (const [u, nom] of [[urlAltitudeIGN(lon, lat), "IGN"], [urlAltitudeOM(lon, lat), "Open-Meteo"]]) {
    try { const z = lireAltitude(await lireJson(f, u)); if (z !== null) return { altitude: z, source: nom }; } catch (e) { /* source suivante */ }
  }
  return { erreur: "Altitude non obtenue : saisissez-la à la main." };
}
