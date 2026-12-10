// The offline exterior uses OpenStreetMap coordinates. One world unit is one metre.
import * as THREE from 'three';
import geography from '../../../shared/campus-geography.json';
import campus from '../../../shared/campus-map.json';
import { addBox, addGeo, bucketToGeometry, makeBucket } from './geo3d';

export const SKY = '#dceaf2';

const CAMPUS_ROOFS = ['#5081aa', '#a46551', '#648c7c', '#b29254'];

// Footprints matched against the Quezon City site plan and the school's SDRRMC map.
const campusIdByFootprint = new Map([
  [771051030, 'simon'],
  [771051033, 'covered-court'],
  [771051034, 'vargas'],
  [771051035, 'sonny'],
  [771051036, 'mathay'],
]);

export function hasCampusModel(buildingId) {
  return [...campusIdByFootprint.values()].includes(buildingId);
}

const [west, south, east, north] = geography.bounds;
const originLon = (west + east) / 2;
const originLat = (south + north) / 2;
const metresPerDegree = 111195;
const lonScale = metresPerDegree * Math.cos(originLat * Math.PI / 180);

function project([lon, lat]) {
  return [(lon - originLon) * lonScale, (originLat - lat) * metresPerDegree];
}

function outline(points) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], index) => {
    if (index === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  return shape;
}

function withinSchool([x, z], points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < xi + (xj - xi) * (z - zi) / (zj - zi)) inside = !inside;
  }
  return inside;
}

function addRoad(bucket, points, width, y, color) {
  const endCap = new THREE.CircleGeometry(width / 2, 10).rotateX(-Math.PI / 2);
  const transform = new THREE.Matrix4();
  points.forEach(([x, z], index) => {
    addGeo(bucket, endCap, color, transform.makeTranslation(x, y + 0.002, z));
    if (index === 0) return;
    const [previousX, previousZ] = points[index - 1];
    const dx = x - previousX;
    const dz = z - previousZ;
    addBox(bucket, x - dx / 2, y - 0.015, z - dz / 2, Math.hypot(dx, dz), 0.03, width, color, -Math.atan2(dz, dx));
  });
  endCap.dispose();
}

function edgeBetween([x1, z1], [x2, z2]) {
  return {
    x: (x1 + x2) / 2,
    z: (z1 + z2) / 2,
    angle: -Math.atan2(z2 - z1, x2 - x1),
    length: Math.hypot(x2 - x1, z2 - z1),
  };
}

function addCourt(bucket, footprint, points, [x, z], height) {
  const first = edgeBetween(points[0], points[1]);
  const second = edgeBetween(points[1], points[2]);
  const [short, long] = first.length < second.length ? [first, second] : [second, first];
  const deck = new THREE.ExtrudeGeometry(footprint, { depth: 0.15, bevelEnabled: false });
  deck.rotateX(-Math.PI / 2).translate(0, 0.07, 0);
  addGeo(bucket, deck, '#b5b2a8');
  deck.dispose();

  const halfWidth = short.length / 2;
  const eave = height + 0.16;
  const gable = new THREE.Shape();
  gable.moveTo(-halfWidth - 0.3, 0);
  gable.lineTo(0, 2.2);
  gable.lineTo(halfWidth + 0.3, 0);
  gable.closePath();
  const depth = long.length + 0.6;
  const roof = new THREE.ExtrudeGeometry(gable, { depth, bevelEnabled: false });
  roof.translate(0, 0, -depth / 2).rotateY(short.angle).translate(x, eave, z);
  addGeo(bucket, roof, '#235a91');
  roof.dispose();

  const cos = Math.cos(short.angle);
  const sin = Math.sin(short.angle);
  const columnWidth = 0.52;
  for (const across of [-(halfWidth - columnWidth), halfWidth - columnWidth]) {
    for (const along of [-0.47, -0.16, 0.16, 0.47]) {
      const offset = along * long.length;
      addBox(bucket, x + across * cos + offset * sin, eave / 2, z - across * sin + offset * cos,
        columnWidth, eave, columnWidth, '#416b9b', short.angle);
    }
  }
}

function addFacade(bucket, points, [cx, cz], [campusX, campusZ], height, floors, campusId) {
  const edges = points.map((point, index) => edgeBetween(point, points[(index + 1) % points.length]));
  const longest = Math.max(...edges.map((edge) => edge.length));
  const distance = ({ x, z }) => Math.hypot(x - campusX, z - campusZ);
  const [{ x, z, angle: edgeAngle, length }] = edges.filter((edge) => edge.length > longest * 0.95)
    .sort((left, right) => distance(left) - distance(right));
  const facesOut = (x - cx) * Math.sin(edgeAngle) + (z - cz) * Math.cos(edgeAngle) > 0;
  const angle = facesOut ? edgeAngle : edgeAngle + Math.PI;
  const offsetX = Math.cos(angle);
  const offsetZ = -Math.sin(angle);
  const panel = (along, y, width, panelHeight, color, offset = 0) => {
    addBox(bucket, x + along * offsetX + offset * Math.sin(angle), y,
      z + along * offsetZ + offset * Math.cos(angle), width, panelHeight, 0.16, color, angle);
  };

  if (campusId === 'sonny') {
    panel(0, height / 2 + 0.16, 6.6, height, '#b97965');
    const arch = new THREE.Shape();
    arch.moveTo(-2.25, 2.1);
    arch.lineTo(2.25, 2.1);
    arch.lineTo(2.25, height - 2.1);
    arch.quadraticCurveTo(0, height + 0.55, -2.25, height - 2.1);
    arch.closePath();
    const glass = new THREE.ShapeGeometry(arch);
    glass.rotateY(angle).translate(x + 0.12 * Math.sin(angle), 0, z + 0.12 * Math.cos(angle));
    addGeo(bucket, glass, '#243446');
    glass.dispose();
    for (let floor = 1; floor < floors; floor++) {
      panel(0, 0.16 + height * floor / floors, 4.5, 0.18, '#dfd4c0', 0.09);
    }
    return;
  }

  const levelHeight = height / floors;
  const bays = Math.max(2, Math.round(length / 8));
  for (let floor = 0; floor < floors; floor++) {
    for (let bay = 0; bay < bays; bay++) {
      const along = length * ((bay + 0.5) / bays - 0.5);
      const y = 0.16 + levelHeight * (floor + 0.58);
      panel(along, y, length / bays * (floor < 2 ? 0.65 : 0.84), levelHeight * 0.42,
        floor < 2 ? '#344956' : '#657d68');
    }
  }
}

export function buildCampusScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a09a88', 1.65));
  const sun = new THREE.DirectionalLight('#fff8ed', 1.35);
  sun.position.set(-70, 150, -90);
  scene.add(sun);

  const ground = makeBucket();
  const roads = makeBucket();
  const nearbyBuildings = makeBucket();
  const pickables = [];
  const [minX, minZ] = project([west, north]);
  const [maxX, maxZ] = project([east, south]);
  addBox(ground, (minX + maxX) / 2, -0.08, (minZ + maxZ) / 2, maxX - minX, 0.16, maxZ - minZ, '#c9d9ba');

  const school = geography.school.points.map(project);
  const schoolSurface = new THREE.ShapeGeometry(outline(school)).rotateX(-Math.PI / 2).translate(0, 0.025, 0);
  addGeo(ground, schoolSurface, '#f2ead8');
  schoolSurface.dispose();
  addRoad(ground, [...school, school[0]], 0.55, 0.045, '#a49a87');

  const xs = school.map(([x]) => x);
  const zs = school.map(([, z]) => z);
  const frame = {
    minX: Math.min(...xs) - 22,
    maxX: Math.max(...xs) + 25,
    minZ: Math.min(...zs) - 45,
    maxZ: Math.max(...zs) + 21,
  };
  const schoolCenter = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const anchors = [{ text: geography.school.name, kind: 'school', key: 'school', pos: new THREE.Vector3(schoolCenter[0], 1.5, schoolCenter[1]) }];
  const roadLabels = new Map([
    ['Ascencion Avenue', 'Ascension Avenue'],
    ['Flores de Mayo Street', 'Flores de Mayo Street'],
    ['Misa de Gallo Street', 'Misa de Gallo Street'],
    ['Bota Flores Street', 'Bota Flores Street'],
    ['La Naval Street', 'La Naval Street'],
  ]);
  const nearestLabelPoints = new Map();

  for (const road of geography.roads) {
    const points = road.points.map(project);
    const mappedStreet = roadLabels.has(road.name);
    const campusDrive = road.type === 'service' && points.some((point) => withinSchool(point, school));
    if (!mappedStreet && !campusDrive) continue;
    // The extract has centerlines. These widths are for display.
    const width = road.type === 'tertiary' ? 8 : road.type === 'service' ? 3 : 5.5;
    addRoad(roads, points, width + 0.8, 0.07, '#b0aaa0');
    addRoad(roads, points, width, 0.12, campusDrive ? '#b6aea0' : '#5b6269');
    if (!mappedStreet) continue;
    for (let i = 1; i < points.length; i++) {
      const [x, z] = [(points[i][0] + points[i - 1][0]) / 2, (points[i][1] + points[i - 1][1]) / 2];
      const distance = Math.hypot(x - schoolCenter[0], z - schoolCenter[1]);
      if (distance < (nearestLabelPoints.get(road.name)?.distance ?? Infinity)) {
        nearestLabelPoints.set(road.name, { x, z, distance });
      }
    }
  }
  for (const [name, { x, z }] of nearestLabelPoints) {
    anchors.push({ key: name, kind: 'street', text: roadLabels.get(name), pos: new THREE.Vector3(x, 0.5, z) });
  }

  let roofIndex = 0;
  for (const building of geography.buildings) {
    const points = building.points.map(project);
    const center = points.reduce(([x, z], [px, pz]) => [x + px / points.length, z + pz / points.length], [0, 0]);
    const onCampus = withinSchool(center, school);
    const campusId = campusIdByFootprint.get(building.id);
    const namedBuilding = campusId ? campus.buildings.find((item) => item.id === campusId) : null;
    const floors = namedBuilding ? namedBuilding.floors : building.levels ?? null;
    const height = building.height ?? (floors ? floors * 3.2 : onCampus ? 6 : 3.5);
    const footprint = outline(points);
    const buildings = onCampus ? makeBucket() : nearbyBuildings;
    if (campusId === 'covered-court') {
      addCourt(buildings, footprint, points, center, height);
    } else {
      const walls = new THREE.ExtrudeGeometry(footprint, { depth: height, bevelEnabled: false });
      walls.rotateX(-Math.PI / 2).translate(0, 0.16, 0);
      const wallColor = campusId === 'vargas' ? '#e5cfaa' : '#dfd4c0';
      addGeo(buildings, walls, onCampus ? wallColor : '#b9bcb2');
      walls.dispose();
    }
    if (!onCampus) continue;

    if (floors > 1) {
      const [cx, cz] = center;
      const band = new THREE.ExtrudeGeometry(footprint, { depth: 0.13, bevelEnabled: false });
      band.rotateX(-Math.PI / 2).translate(-cx, 0, -cz).scale(1.008, 1, 1.008).translate(cx, 0, cz);
      const transform = new THREE.Matrix4();
      for (let floor = 1; floor < floors; floor++) {
        addGeo(buildings, band, '#9b927e', transform.makeTranslation(0, 0.16 + height * floor / floors, 0));
      }
      band.dispose();
    }

    if (campusId !== 'covered-court') {
      const roof = new THREE.ExtrudeGeometry(footprint, { depth: 0.35, bevelEnabled: false });
      roof.rotateX(-Math.PI / 2).translate(0, height + 0.16, 0);
      const roofColor = campusId === 'vargas' ? '#486653' : CAMPUS_ROOFS[roofIndex % CAMPUS_ROOFS.length];
      addGeo(buildings, roof, roofColor);
      roof.dispose();
    }
    if (campusId === 'sonny' || campusId === 'vargas') {
      addFacade(buildings, points, center, schoolCenter, height, floors, campusId);
    }
    roofIndex++;

    const model = new THREE.Mesh(bucketToGeometry(buildings), new THREE.MeshLambertMaterial({ vertexColors: true }));
    model.userData = { id: building.id, buildingId: campusId ?? null, name: namedBuilding?.name ?? null, floors, points, height };
    pickables.push(model);
  }

  const surfaces = new THREE.Mesh(bucketToGeometry(ground), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const streetMesh = new THREE.Mesh(bucketToGeometry(roads), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const background = new THREE.Mesh(bucketToGeometry(nearbyBuildings), new THREE.MeshLambertMaterial({ vertexColors: true }));
  background.name = 'Nearby buildings';
  const meshes = [surfaces, streetMesh, background, ...pickables];
  scene.add(...meshes);

  return {
    scene,
    anchors,
    frame,
    pickables,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
