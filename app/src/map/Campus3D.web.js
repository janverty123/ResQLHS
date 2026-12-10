// Campus3D (web version): draws the 3D campus in a normal browser canvas with three.js.
// Mouse: drag = turn, right-drag or Shift+drag = move, wheel = zoom, double-click = reset.
// Touch screens: one finger turns, two fingers pinch and move.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as THREE from 'three';
import { CampusEngine } from './CampusEngine';
import { SKY } from './campusScene';
import Labels3D from './Labels3D';

export default function Campus3D({ compact = false, onError, onSelectModel, resetSignal = 0, selectedBuildingId, selectedFloor }) {
  const hostRef = useRef(null);
  const engineRef = useRef(null);
  const errRef = useRef(onError);
  const selectionRef = useRef(onSelectModel);
  const buildingRef = useRef({ id: selectedBuildingId, floor: selectedFloor });
  const [labels, setLabels] = useState([]);
  errRef.current = onError;
  selectionRef.current = onSelectModel;
  buildingRef.current = { id: selectedBuildingId, floor: selectedFloor };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let engine = null;
    let ro = null;
    const cleanups = [];
    try {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;outline:none';
      host.appendChild(canvas);
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // cap for speed
      renderer.setClearColor(SKY);
      const w = host.clientWidth || 400;
      const h = host.clientHeight || 300;
      renderer.setSize(w, h, false);
      engine = new CampusEngine({ renderer, width: w, height: h, compact, onLabels: setLabels });
      engineRef.current = engine;
      if (!compact) engine.selectBuilding(buildingRef.current.id, buildingRef.current.floor);
      engine.start();
      cleanups.push(() => {
        canvas.remove();
      });

      ro = new ResizeObserver(() => {
        const cw = host.clientWidth;
        const ch = host.clientHeight;
        if (cw > 10 && ch > 10) {
          renderer.setSize(cw, ch, false);
          engine.resize(cw, ch);
        }
      });
      ro.observe(host);

      if (!compact) {
        const pointers = new Map();
        let tap = null;
        const local = (e) => {
          const r = canvas.getBoundingClientRect();
          return [e.clientX - r.left, e.clientY - r.top];
        };
        const spread = () => {
          const p = [...pointers.values()];
          return Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
        };
        const mid = () => {
          const p = [...pointers.values()];
          return [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
        };
        const down = (e) => {
          canvas.setPointerCapture(e.pointerId);
          const position = local(e);
          pointers.set(e.pointerId, position);
          tap = pointers.size === 1 && e.button === 0 && !e.shiftKey ? { pointerId: e.pointerId, position } : null;
          engine.wake();
        };
        const move = (e) => {
          if (!pointers.has(e.pointerId)) return;
          const prev = pointers.get(e.pointerId);
          const cur = local(e);
          if (tap && Math.hypot(cur[0] - tap.position[0], cur[1] - tap.position[1]) > 8) tap = null;
          if (pointers.size === 1) {
            const dx = cur[0] - prev[0];
            const dy = cur[1] - prev[1];
            if (e.shiftKey || (e.buttons & 2)) engine.pan(dx, dy);
            else engine.rotate(dx, dy);
            pointers.set(e.pointerId, cur);
          } else if (pointers.size === 2) {
            const d0 = spread();
            const m0 = mid();
            pointers.set(e.pointerId, cur);
            const d1 = spread();
            const m1 = mid();
            if (d0 > 5) engine.zoomBy(d1 / d0);
            engine.pan(m1[0] - m0[0], m1[1] - m0[1]);
          }
        };
        const up = (e) => {
          pointers.delete(e.pointerId);
          if (tap?.pointerId !== e.pointerId) return;
          tap = null;
          if (e.type === 'pointerup') selectionRef.current?.(engine.selectAt(...local(e)));
        };
        const wheel = (e) => {
          e.preventDefault();
          engine.zoomBy(Math.exp(-e.deltaY * 0.0015));
        };
        const dbl = () => engine.reset();
        const ctx = (e) => e.preventDefault();
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        canvas.addEventListener('wheel', wheel, { passive: false });
        canvas.addEventListener('dblclick', dbl);
        canvas.addEventListener('contextmenu', ctx);
      }
    } catch (e) {
      if (engine) engine.dispose();
      if (errRef.current) errRef.current(e);
      return undefined;
    }
    return () => {
      if (ro) ro.disconnect();
      if (engine) engine.dispose();
      engineRef.current = null;
      cleanups.forEach((f) => f());
    };
  }, [compact]);

  useEffect(() => {
    if (resetSignal && engineRef.current) engineRef.current.reset();
  }, [resetSignal]);

  useEffect(() => {
    if (!compact) engineRef.current?.selectBuilding(selectedBuildingId, selectedFloor);
  }, [compact, selectedBuildingId, selectedFloor]);

  return (
    <View style={compact ? { width: '100%', aspectRatio: 1.8, borderRadius: 8, backgroundColor: SKY, overflow: 'hidden', pointerEvents: 'none' } : { flex: 1, minHeight: 240, backgroundColor: SKY, overflow: 'hidden' }}>
      <div ref={hostRef} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      {compact ? null : <Labels3D labels={labels} />}
    </View>
  );
}
