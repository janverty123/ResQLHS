// CampusEngine: the "player" for the 3D campus. No React in here.
//  - owns the camera (orbit, zoom, pan, and reset)
//  - skips drawing while the map is idle
//  - projects the school and street labels (React Native draws the text)
// The platform files (Campus3D.native.js / Campus3D.web.js) create the renderer and send touches.
import * as THREE from 'three';
import { buildCampusScene } from './campusScene';

const MIN_DIST = 35;
const MAX_DIST = 900;
const MIN_PITCH = 0.25; // radians above the ground
const MAX_PITCH = 1.35;
const FOV = 40;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class CampusEngine {
  // renderer: any object with render(scene, camera), setSize(w, h) and dispose()
  constructor({ renderer, width, height, compact = false, afterRender, onLabels }) {
    this.renderer = renderer;
    this.compact = compact;
    this.afterRender = afterRender;
    this.onLabels = onLabels;
    this.world = buildCampusScene();
    this.width = width;
    this.height = height;
    this.camera = new THREE.PerspectiveCamera(FOV, width / height, 4, 2000);
    this.flying = false;
    this.lastInput = performance.now();
    this.lastRender = 0;
    this.lastLabels = 0;
    this.labelsDirty = true;
    this.disposed = false;
    this.last = this.lastInput;
    this.raycaster = new THREE.Raycaster();
    this.selection = null;
    this.floorHighlight = null;

    this.home = this.homeView();
    this.cur = { ...this.home };
    this.goal = { ...this.home };
    this.applyCamera();
  }

  // Frame the campus and both bends in Ascension Road.
  homeView() {
    const aspect = this.width / Math.max(1, this.height);
    const tanV = Math.tan((FOV * Math.PI) / 360);
    const tanH = tanV * aspect;
    const pitch = 1.05;
    const yaw = 0;
    const { minX, maxX, minZ, maxZ } = this.world.frame;
    const tx = (minX + maxX) / 2;
    const tz = (minZ + maxZ) / 2;
    const sinPitch = Math.sin(pitch);
    const cosPitch = Math.cos(pitch);
    let dist = 120;
    // A corner closer to the camera needs more clearance than the map center.
    for (const x of [minX - tx, maxX - tx]) {
      for (const z of [minZ - tz, maxZ - tz]) {
        for (const y of [0, 14]) {
          const up = y * cosPitch - z * sinPitch;
          const depth = z * cosPitch + y * sinPitch;
          dist = Math.max(dist, depth + Math.abs(x) / (tanH * 0.92), depth + Math.abs(up) / (tanV * 0.92));
        }
      }
    }
    return { yaw, pitch, dist: Math.min(dist, MAX_DIST), tx, tz };
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.labelsDirty = true;
    this.wake();
  }

  wake() {
    this.lastInput = performance.now();
  }

  // ----- camera moves (called by the touch code) -----
  rotate(dx, dy) {
    this.goal.yaw -= dx * 0.008;
    this.goal.pitch = clamp(this.goal.pitch + dy * 0.006, MIN_PITCH, MAX_PITCH);
    this.flying = false;
    this.wake();
  }

  zoomBy(factor) {
    this.goal.dist = clamp(this.goal.dist / factor, MIN_DIST, MAX_DIST);
    this.flying = false;
    this.wake();
  }

  pan(dx, dy) {
    const k = (2 * this.cur.dist * Math.tan((FOV * Math.PI) / 360)) / this.height;
    const rx = Math.cos(this.cur.yaw);
    const rz = -Math.sin(this.cur.yaw);
    const fx = -Math.sin(this.cur.yaw);
    const fz = -Math.cos(this.cur.yaw);
    this.goal.tx = clamp(this.goal.tx - rx * dx * k + fx * dy * k, -150, 150);
    this.goal.tz = clamp(this.goal.tz - rz * dx * k + fz * dy * k, -100, 110);
    this.flying = false;
    this.wake();
  }

  reset() {
    this.goal = { ...this.homeView() };
    this.flying = true;
    this.wake();
  }

  selectAt(x, y) {
    const pointer = new THREE.Vector2(2 * x / this.width - 1, 1 - 2 * y / this.height);
    this.raycaster.setFromCamera(pointer, this.camera);
    const model = this.raycaster.intersectObjects(this.world.pickables, false)[0]?.object ?? null;
    this.setSelection(model);
    this.wake();
    return model?.userData ?? null;
  }

  setSelection(model, floor = null) {
    this.selection?.material.emissive.setHex(0);
    model?.material.emissive.setHex(0x123a33);
    this.selection = model;
    if (this.floorHighlight) {
      this.world.scene.remove(this.floorHighlight);
      this.floorHighlight.geometry.dispose();
      this.floorHighlight.material.dispose();
      this.floorHighlight = null;
    }
    const data = model?.userData;
    if (data?.floors && Number.isInteger(floor) && floor >= 1 && floor <= data.floors) {
      const shape = new THREE.Shape();
      data.points.forEach(([x, z], index) => index ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
      shape.closePath();
      const levelHeight = data.height / data.floors;
      const center = model.geometry.boundingBox.getCenter(new THREE.Vector3());
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: levelHeight * 0.96, bevelEnabled: false });
      geometry.rotateX(-Math.PI / 2).translate(-center.x, 0, -center.z).scale(1.035, 1, 1.035)
        .translate(center.x, 0.18 + (floor - 1) * levelHeight, center.z);
      this.floorHighlight = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#e47d33', transparent: true, opacity: 0.75, depthWrite: false }));
      this.world.scene.add(this.floorHighlight);
    }
    this.labelsDirty = true;
    this.wake();
  }

  selectBuilding(buildingId, floor) {
    const model = this.world.pickables.find((item) => item.userData.buildingId === buildingId) ?? null;
    const changed = model !== this.selection;
    this.setSelection(model, floor);
    if (model && changed) {
      const center = model.geometry.boundingBox.getCenter(new THREE.Vector3());
      const size = model.geometry.boundingBox.getSize(new THREE.Vector3());
      const aspect = this.width / Math.max(1, this.height);
      this.goal = { ...this.goal, tx: center.x, tz: center.z, pitch: 0.8,
        dist: clamp(Math.max(size.x / Math.max(aspect, 0.5), size.z, 25) * 2.7, 65, 300) };
      this.flying = true;
    }
  }

  applyCamera() {
    const c = this.cur;
    const cp = Math.cos(c.pitch);
    this.camera.position.set(c.tx + c.dist * Math.sin(c.yaw) * cp, c.dist * Math.sin(c.pitch), c.tz + c.dist * Math.cos(c.yaw) * cp);
    this.camera.lookAt(c.tx, 0, c.tz);
    this.camera.updateMatrixWorld();
  }

  // ----- the loop -----
  start() {
    this.last = performance.now();
    const tick = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(tick);
      this.frame(performance.now());
    };
    this.raf = requestAnimationFrame(tick);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    const busy = now - this.lastInput < 2500;
    // The exterior is static once the camera settles.
    if (!this.compact && !busy && !this.flying && !this.labelsDirty && this.lastRender) return;
    const gap = this.compact ? 40 : 0;
    if (now - this.lastRender < gap) return;
    this.last = now;
    this.lastRender = now;

    if (this.compact) this.goal.yaw += dt * 0.12; // slow turntable for the small preview
    const k = 1 - Math.exp(-dt * (this.flying ? 3.6 : 13));
    const c = this.cur;
    const g = this.goal;
    c.yaw += (g.yaw - c.yaw) * k;
    c.pitch += (g.pitch - c.pitch) * k;
    c.dist += (g.dist - c.dist) * k;
    c.tx += (g.tx - c.tx) * k;
    c.tz += (g.tz - c.tz) * k;
    const moving = Math.abs(g.yaw - c.yaw) + Math.abs(g.pitch - c.pitch) + Math.abs(g.dist - c.dist) / 50 + Math.abs(g.tx - c.tx) + Math.abs(g.tz - c.tz) > 0.002;
    if (this.flying && !moving) this.flying = false;
    if (moving) {
      this.lastInput = Math.max(this.lastInput, now - 1500); // keep drawing smoothly while the camera moves
      this.labelsDirty = true;
    }
    this.applyCamera();
    this.renderer.render(this.world.scene, this.camera);
    if (this.afterRender) this.afterRender();
    if (!this.compact && this.onLabels && this.labelsDirty &&now - this.lastLabels > 70) {
      this.lastLabels = now;
      this.labelsDirty = false;
      this.onLabels(this.computeLabels());
    }
  }

  // Which text labels to show, and where on the screen.
  computeLabels() {
    const out = [];
    const v = new THREE.Vector3();
    const project = (pos) => {
      // skip points behind the camera (project() alone would mirror them onto the screen)
      v.copy(pos).applyMatrix4(this.camera.matrixWorldInverse);
      if (v.z > -2) return null;
      v.copy(pos).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * this.width;
      const y = (-v.y * 0.5 + 0.5) * this.height;
      if (x < -40 || y < -20 || x > this.width + 40 || y > this.height + 20) return null;
      return [x, y];
    };
    const labels = [];
    for (const anchor of this.world.anchors) {
      const point = project(anchor.pos);
      if (!point) continue;
      const width = Math.min(this.width, anchor.text.length * 6.5 + 20);
      const x = clamp(point[0], width / 2 + 4, Math.max(width / 2 + 4, this.width - width / 2 - 4));
      const y = clamp(point[1], 28, this.height - 32);
      if (labels.some((label) => Math.abs(label.x - x) < (width + label.width) / 2 && Math.abs(label.y - y) < 24)) continue;
      labels.push({ key: anchor.key, kind: anchor.kind, text: anchor.text, x: Math.round(x), y: Math.round(y), width });
    }
    return labels;
  }

  dispose() {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.setSelection(null);
    this.world.dispose();
    this.renderer.dispose();
  }
}
