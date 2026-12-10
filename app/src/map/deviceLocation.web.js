// Native GPS and Wi-Fi scanning are available in the installed Android app.
export async function requestCampusLocation() {
  return { status: 'unavailable', gps: null, wifi: [], wifiStatus: 'unavailable', capturedAt: Date.now() };
}

export function cancelCampusLocation() {}
