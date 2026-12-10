// Pure helper functions (no React, no Firebase) so they are easy to test.
// Thresholds are NEVER written here: they come from shared/rules.json.

const EARTH_RADIUS_KM = 6371;

// Haversine: straight-line distance between two lat/lon points, in km.
export function haversineKm(lat1, lon1, lat2, lon2) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

// Return the FIRST rule (in file order) that the quake satisfies, or null.
// rules = shared/rules.json
export function matchEarthquakeRule(rules, magnitude, distanceKm) {
  const list = rules?.earthquake?.rules ?? [];
  for (const r of list) {
    if (magnitude >= r.minMagnitude && distanceKm <= r.maxDistanceKm) return r;
  }
  return null;
}

// Turn a USGS GeoJSON feed into suggestions (only quakes that match a rule).
// Biggest magnitude first. fetchedAt is an ISO string.
export function earthquakeSuggestions(geojson, school, rules, fetchedAt) {
  const out = [];
  for (const f of geojson?.features ?? []) {
    const mag = f?.properties?.mag;
    const coords = f?.geometry?.coordinates; // [lon, lat, depth]
    if (typeof mag !== 'number' || !Array.isArray(coords)) continue;
    const distanceKm = haversineKm(school.latitude, school.longitude, coords[1], coords[0]);
    const rule = matchEarthquakeRule(rules, mag, distanceKm);
    if (!rule) continue;
    const updated = f.properties.updated ?? f.properties.time;
    out.push({
      level: rule.level,
      place: f.properties.place || 'unknown place',
      suggestion: {
        feed: 'usgs',
        eventId: String(f.id ?? ''),
        magnitude: mag,
        distanceKm: Math.round(distanceKm),
        eventTime: new Date(f.properties.time).toISOString(),
        publishedTime: new Date(updated).toISOString(),
        fetchedAt,
      },
    });
  }
  return out.sort((a, b) => b.suggestion.magnitude - a.suggestion.magnitude);
}

// Max wind / gust / rain in the next 24 hours from an Open-Meteo response.
export function weatherSummary(data) {
  const h = data?.hourly;
  if (!h) return null;
  const max = (arr) => {
    const nums = Array.isArray(arr) ? arr.filter((n) => typeof n === 'number') : [];
    return nums.length ? Math.max(...nums) : null;
  };
  return {
    windKmh: max(h.wind_speed_10m?.slice(0, 24)),
    gustKmh: max(h.wind_gusts_10m?.slice(0, 24)),
    rainMm: max(h.precipitation?.slice(0, 24)),
  };
}
