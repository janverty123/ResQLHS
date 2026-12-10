// Map data helpers (no UI here). Reads the traced campus map in shared/campus-map.json
// and the saved "my building" choice. All routes are PENDING DRRM APPROVAL.
import AsyncStorage from '@react-native-async-storage/async-storage';
import campus from '../../../shared/campus-map.json';
import school from '../../../shared/school.json';

export const MY_BUILDING_KEY = 'resq.myBuilding';
export { campus, school };

// Only buildings that have a route are listed (covered court, waste area etc. are landmarks).
const routedIds = new Set(campus.routes.map((r) => r.buildingId));

export function getBuildings() {
  return campus.buildings.filter((b) => routedIds.has(b.id)).map((b) => ({ id: b.id, name: b.name }));
}

export function getBuilding(id) {
  return campus.buildings.find((b) => b.id === id) || null;
}

export function getRoute(buildingId) {
  return campus.routes.find((r) => r.buildingId === buildingId) || null;
}

export function getGate(gateId) {
  return campus.gates.find((g) => g.id === gateId) || null;
}

// Plain-language summary of a building's route. Steps only describe the red arrows on the
// official map; the wording is not an instruction from the DRRM Coordinator.
export function getRouteSummary(buildingId) {
  const building = getBuilding(buildingId);
  const route = getRoute(buildingId);
  if (!building || !route) return null;
  const gate = getGate(route.gateId);
  const steps = [
    'Start at ' + building.name,
    'Follow the red arrows to the ' + gate.name + ' (' + gate.detail + ')',
    gate.exitVia
      ? 'Go out of the gate and along ' + gate.exitVia + ' to Ascension Road'
      : 'Go out of the gate to Ascension Road',
    'Ascension Road is the evacuation area',
  ];
  return {
    buildingName: building.name,
    gateName: gate.name,
    steps,
    approximate: !!route.approximate,
    approved: false,
  };
}

export async function loadMyBuilding() {
  try {
    const id = await AsyncStorage.getItem(MY_BUILDING_KEY);
    return id && getBuilding(id) ? id : null;
  } catch (e) {
    return null;
  }
}

export async function saveMyBuilding(id) {
  try {
    await AsyncStorage.setItem(MY_BUILDING_KEY, id);
    return true;
  } catch (e) {
    return false;
  }
}
