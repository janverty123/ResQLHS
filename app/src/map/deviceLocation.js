import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const bridge = Platform.OS === 'android' ? requireOptionalNativeModule('CampusLocation') : null;

const emptyReading = (status) => ({
  status, gps: null, wifi: [], wifiStatus: 'unavailable', capturedAt: Date.now(),
});

// Called only after the user enables location in the map. Results stay in memory.
export async function requestCampusLocation() {
  if (!bridge || AppState.currentState !== 'active') return emptyReading('unavailable');
  try {
    const permission = PermissionsAndroid.PERMISSIONS;
    const grants = await PermissionsAndroid.requestMultiple([
      permission.ACCESS_COARSE_LOCATION, permission.ACCESS_FINE_LOCATION,
    ]);
    if (grants[permission.ACCESS_FINE_LOCATION] !== PermissionsAndroid.RESULTS.GRANTED) {
      return emptyReading('permission');
    }
    if (AppState.currentState !== 'active') return emptyReading('unavailable');
    return await bridge.readLocation();
  } catch {
    return emptyReading('error');
  }
}

export function cancelCampusLocation() {
  bridge?.cancelReading();
}
