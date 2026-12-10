// The small Leaflet (OpenStreetMap) page used by the Neighborhood map.
// The same page is used in a WebView on phones and in an <iframe> on the web.
// No GPS and no location permission. School position is APPROXIMATE.
import { school } from './mapData';

export function buildNeighborhoodHtml() {
  const lat = Number(school.latitude);
  const lng = Number(school.longitude);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { height: 100%; margin: 0; padding: 0; }
  .note { background: #fff; border: 2px solid #1B7F3B; border-radius: 8px; padding: 6px 10px;
          font: 700 13px sans-serif; color: #111; max-width: 230px; }
  .note small { font-weight: 400; color: #444; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  // Tell the app what happened: WebView (phone) or parent window (iframe on web).
  function send(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(msg);
    else if (window.parent && window.parent !== window) window.parent.postMessage('resq-map:' + msg, '*');
  }
  if (typeof L === 'undefined') {
    send('error');
  } else {
    var map = L.map('map', { zoomControl: true }).setView([${lat}, ${lng}], 17);
    var loaded = false;
    var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    tiles.on('tileload', function () { if (!loaded) { loaded = true; send('ok'); } });
    setTimeout(function () { if (!loaded) send('error'); }, 10000);

    L.marker([${lat}, ${lng}]).addTo(map).bindPopup('Lagro High School').openPopup();

    var label = L.control({ position: 'topleft' });
    label.onAdd = function () {
      var div = L.DomUtil.create('div', 'note');
      div.innerHTML = 'Evacuation area: Ascension Road<br><small>See the Campus map for the exact spot. PENDING DRRM APPROVAL. School marker is approximate.</small>';
      return div;
    };
    label.addTo(map);
  }
</script>
</body>
</html>`;
}
