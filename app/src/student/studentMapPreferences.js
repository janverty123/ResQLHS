import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBuilding, getBuildings } from '../map/mapData';

const keyFor = (uid) => `resq.mapPreferences.${uid}`;

function validBuilding(id) {
  return getBuildings().some((building) => building.id === id);
}

export function getStudentFloorLimit(buildingId) {
  const building = getBuilding(buildingId);
  return building?.approximateFloors === false && building.floors ? building.floors : 99;
}

export function normalizeMapPreferences(value) {
  if (!value || value.completed !== true) return null;
  const buildingId = validBuilding(value.buildingId) ? value.buildingId : null;
  const floor = buildingId && Number.isInteger(value.floor) && value.floor >= 1 && value.floor <= getStudentFloorLimit(buildingId)
    ? value.floor : null;
  return { completed: true, buildingId, floor };
}

export async function loadStudentMapPreferences(uid) {
  const saved = await AsyncStorage.getItem(keyFor(uid));
  if (!saved) return null;
  try {
    return normalizeMapPreferences(JSON.parse(saved));
  } catch {
    return null;
  }
}

export async function saveStudentMapPreferences(uid, value) {
  const preferences = normalizeMapPreferences({ ...value, completed: true });
  await AsyncStorage.setItem(keyFor(uid), JSON.stringify(preferences));
  return preferences;
}
