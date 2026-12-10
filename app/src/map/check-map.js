// Quick data check (plain Node, no dependencies):  node app/src/map/check-map.js
// Every building (type "building") needs a route, and every route must end inside the evacuation area.
const path = require('path');
const fs = require('fs');
const map = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../shared/campus-map.json'), 'utf8'));
function inside(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
let bad = 0;
const fail = (m) => { console.log('FAIL', m); bad++; };
const gates = new Set(map.gates.map((g) => g.id));
const routed = new Set(map.routes.map((r) => r.buildingId));
for (const b of map.buildings.filter((x) => x.type === 'building')) if (!routed.has(b.id)) fail('no route: ' + b.id);
for (const r of map.routes) {
  if (!map.buildings.find((b) => b.id === r.buildingId)) fail('unknown building ' + r.buildingId);
  if (!gates.has(r.gateId)) fail('unknown gate ' + r.gateId);
  const end = r.points[r.points.length - 1];
  if (!inside(end[0], end[1], map.evacuationArea.points)) fail('route does not end in evacuation area: ' + r.buildingId);
  const g = map.gates.find((x) => x.id === r.gateId);
  if (!r.points.some((p) => Math.abs(p[0] - g.x) < 60 && Math.abs(p[1] - g.y) < 60)) fail('route passes nowhere near its gate: ' + r.buildingId);
}
for (const b of map.buildings) {
  const hasFloors = Number.isInteger(b.floors) && b.floors > 0;
  if (!hasFloors && !(b.type === 'landmark' && b.floors === null)) fail('invalid floor count: ' + b.id);
  if (typeof b.approximateFloors !== 'boolean') fail('missing floor-count status: ' + b.id);
}
for (const g of map.gates) if (!['west', 'south'].includes(g.facing)) fail('gate needs facing west|south: ' + g.id);
if (map.approved !== false) fail('approved must be false');
console.log('buildings(routable):', map.buildings.filter((b) => b.type === 'building').length, 'routes:', map.routes.length,
  'approximate:', map.routes.filter((r) => r.approximate).map((r) => r.buildingId).join(', '));
console.log(bad ? bad + ' problem(s)' : 'OK');
process.exit(bad ? 1 : 0);
