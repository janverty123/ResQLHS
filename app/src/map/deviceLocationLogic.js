import campus from '../../../shared/campus-map.json';
import geography from '../../../shared/campus-geography.json';

// Only these footprint identities have been checked against the school maps.
const buildingByFootprint = new Map([
  [771051030, 'simon'], [771051033, 'covered-court'], [771051034, 'vargas'],
  [771051035, 'sonny'], [771051036, 'mathay'],
]);
const MAX_READING_AGE = 45000;
const MIN_SIGNAL = -82;
const SIGNAL_MARGIN = 10;

function recent(timestamp, now) {
  return Number.isFinite(timestamp) && timestamp <= now + 5000 && now - timestamp <= MAX_READING_AGE;
}

function validPoint(point) {
  const building = campus.buildings.find(({ id }) => id === point?.buildingId);
  return building && Number.isInteger(point.floor) && point.floor >= 1 && point.floor <= building.floors;
}

function contains([x, y], polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function gpsBuilding(gps, now) {
  if (!gps || !recent(gps.timestamp, now) || !Number.isFinite(gps.latitude) ||
      !Number.isFinite(gps.longitude) || !Number.isFinite(gps.accuracy) || gps.accuracy <= 0 || gps.accuracy > 15) return null;
  const scale = 111195;
  const longitudeScale = scale * Math.cos(gps.latitude * Math.PI / 180);
  for (const footprint of geography.buildings) {
    const buildingId = buildingByFootprint.get(footprint.id);
    if (!buildingId) continue;
    const polygon = footprint.points.map(([lon, lat]) => [
      (lon - gps.longitude) * longitudeScale, (lat - gps.latitude) * scale,
    ]);
    if (!contains([0, 0], polygon)) continue;
    // Require the accuracy circle to fit inside the footprint before naming a building.
    const clearOfEdges = polygon.every(([x, y], index) => {
      const [endX, endY] = polygon[(index + 1) % polygon.length];
      const dx = endX - x;
      const dy = endY - y;
      const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy)));
      return Math.hypot(x + t * dx, y + t * dy) >= gps.accuracy;
    });
    if (clearOfEdges) return buildingId;
  }
  return null;
}

function wifiCandidates(wifi, { accessPoints, allowDemoHotspots, demoBuildingId, now }) {
  const candidates = new Map();
  for (const signal of wifi) {
    if (!recent(signal.timestamp, now) || !Number.isFinite(signal.level) || signal.level < MIN_SIGNAL || signal.level >= 0) continue;
    const bssid = typeof signal.bssid === 'string' ? signal.bssid.toLowerCase() : '';
    const matches = accessPoints.filter((point) => typeof point.bssid === 'string' && bssid &&
      point.bssid.toLowerCase() === bssid && validPoint(point));
    const targets = new Set(matches.map((point) => `${point.buildingId}/${point.floor}`));
    if (targets.size > 1) continue;
    let point = matches[0];
    let source = 'wifi';
    if (!point && allowDemoHotspots) {
      const floor = { 'ResQ-Floor-1': 1, 'ResQ-Floor-2': 2 }[signal.ssid];
      const demoPoint = { buildingId: demoBuildingId, floor };
      if (validPoint(demoPoint)) {
        point = demoPoint;
        source = 'demo';
      }
    }
    if (!point) continue;
    const key = `${point.buildingId}/${point.floor}`;
    const previous = candidates.get(key);
    if (!previous || previous.level < signal.level) {
      candidates.set(key, { buildingId: point.buildingId, floor: point.floor, source,
        level: signal.level, timestamp: signal.timestamp });
    }
  }
  return [...candidates.values()].sort((left, right) => right.level - left.level);
}

// This function returns an estimate only. It never stores sensor readings or uploads them.
export function estimateCampusLocation(reading, {
  demoBuildingId = null, allowDemoHotspots = false, accessPoints = [], now = Date.now(),
} = {}) {
  const result = { buildingId: null, floor: null, source: null, status: 'unknown',
    message: 'Location unknown. Choose a building and floor.', updatedAt: null };
  if (!reading || reading.status !== 'ok') {
    const messages = {
      unavailable: 'Automatic location needs the installed Android app.',
      permission: 'Allow precise location to detect your building and floor.',
      disabled: 'Turn on location services to scan nearby Wi-Fi.',
      busy: 'A location scan is already running.',
      error: 'Could not scan. Try again or choose your location.',
    };
    return { ...result, message: messages[reading?.status] || result.message };
  }
  const buildingId = gpsBuilding(reading.gps, now);
  const candidates = wifiCandidates(Array.isArray(reading.wifi) ? reading.wifi : [], {
    accessPoints: Array.isArray(accessPoints) ? accessPoints : [], allowDemoHotspots, demoBuildingId, now,
  });
  const [best, next] = candidates;
  if (best && best.source !== 'demo' && buildingId && buildingId !== best.buildingId) {
    return { ...result, status: 'uncertain', message: 'GPS and Wi-Fi disagree. Choose your location.' };
  }
  if (best) {
    const closeSignals = next && best.level - next.level < SIGNAL_MARGIN;
    if (closeSignals) {
      const sameBuilding = candidates.filter((point) => best.level - point.level < SIGNAL_MARGIN)
        .every((point) => point.buildingId === best.buildingId);
      return { ...result, buildingId: sameBuilding ? best.buildingId : null, source: best.source,
        status: 'uncertain', message: best.source === 'demo' ? 'Demo hotspots overlap. Floor uncertain.' : 'Wi-Fi signals overlap. Floor uncertain.',
        updatedAt: best.timestamp };
    }
    return { buildingId: best.buildingId, floor: best.floor, source: best.source, status: 'located',
      message: best.source === 'demo' ? 'Demo hotspot estimate. Check your actual location.' : 'Estimated from mapped Wi-Fi signals.',
      updatedAt: best.timestamp };
  }
  if (buildingId) {
    return { ...result, buildingId, source: 'gps', status: 'uncertain',
      message: 'Building estimated by GPS. Floor unknown.', updatedAt: reading.gps.timestamp };
  }
  return result;
}
