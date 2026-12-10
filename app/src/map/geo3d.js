// Small helpers to build ONE merged 3D mesh from many simple shapes.
// Why: every separate mesh costs a "draw call", and low-end phones are slow at that.
// A "bucket" collects triangles (position, normal, colour); bucketToGeometry() turns it into one geometry.
import * as THREE from 'three';

export function makeBucket() {
  return { pos: [], nor: [], col: [] };
}

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

// Add a copy of `geo` (moved by `matrix`) to the bucket with one flat colour.
export function addGeo(bucket, geo, hex, matrix) {
  let g = geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  _c.set(hex);
  for (let i = 0; i < p.length; i++) {
    bucket.pos.push(p[i]);
    bucket.nor.push(n[i]);
  }
  for (let i = 0; i < p.length; i += 3) bucket.col.push(_c.r, _c.g, _c.b);
  g.dispose();
}


const unitBox = new THREE.BoxGeometry(1, 1, 1);

// A box centred at (x, y, z) with size (sx, sy, sz), turned around the vertical axis by rotY.
export function addBox(bucket, x, y, z, sx, sy, sz, hex, rotY = 0) {
  _e.set(0, rotY, 0);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  addGeo(bucket, unitBox, hex, _m);
}


export function bucketToGeometry(b) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.col), 3));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

