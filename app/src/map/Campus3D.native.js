// Campus3D (Android/iOS version): draws the 3D campus with three.js on an expo-gl surface.
// We talk to three.js directly (no react-three-fiber) so we need no extra packages.
// One finger turns the model, two fingers zoom and move, and double-tap resets.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, PixelRatio, StyleSheet, View } from 'react-native';
import { GLView } from 'expo-gl';
import * as THREE from 'three';
import { CampusEngine } from './CampusEngine';
import { SKY } from './campusScene';
import Labels3D from './Labels3D';

// three.js sometimes looks for `self`; make sure it exists in React Native.
if (typeof self === 'undefined') globalThis.self = globalThis;

const MAX_RATIO = 2; // draw at most 2 pixels per point (3x phones would be slow)

function touchesOf(e) {
  return e.nativeEvent.touches.map((t) => [t.pageX, t.pageY]);
}

export default function Campus3D({ compact = false, onError, onSelectModel, resetSignal = 0, selectedBuildingId, selectedFloor }) {
  const [layout, setLayout] = useState(null); // { w, h } in points
  const [labels, setLabels] = useState([]);
  const engineRef = useRef(null);
  const glRef = useRef(null);
  const layoutRef = useRef(null);
  const errRef = useRef(onError);
  const selectionRef = useRef(onSelectModel);
  const buildingRef = useRef({ id: selectedBuildingId, floor: selectedFloor });
  errRef.current = onError;
  selectionRef.current = onSelectModel;
  buildingRef.current = { id: selectedBuildingId, floor: selectedFloor };

  const ratio = PixelRatio.get();
  const shrink = Math.min(1, MAX_RATIO / ratio); // GLView is drawn smaller, then scaled up

  const tryCreate = useCallback(() => {
    const gl = glRef.current;
    const size = layoutRef.current;
    if (!gl || !size || engineRef.current) return;
    try {
      if (!gl.supportsWebGL2) throw new Error('The 3D campus map requires WebGL 2.');
      const bw = gl.drawingBufferWidth;
      const bh = gl.drawingBufferHeight;
      // A tiny fake "canvas" so three.js can use the expo-gl context.
      const canvas = {
        width: bw,
        height: bh,
        style: {},
        clientWidth: bw,
        clientHeight: bh,
        addEventListener() {},
        removeEventListener() {},
        getContext: (type) => (type === 'webgl2' ? gl : null),
        setAttribute() {},
      };
      // Older Expo Go builds can misclassify a WebGL 2 context as WebGL 1 when passed directly.
      const three = new THREE.WebGLRenderer({
        canvas,
        alpha: gl.getContextAttributes().alpha,
        antialias: false,
        powerPreference: 'low-power',
      });
      three.setPixelRatio(1);
      three.setClearColor(SKY);
      three.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight, false);
      // The engine works in points; the renderer needs the real buffer size. endFrameEXP shows the picture.
      const renderer = {
        render: (s, c) => three.render(s, c),
        setSize: () => three.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight, false),
        dispose: () => three.dispose(),
      };
      const engine = new CampusEngine({
        renderer,
        width: size.w,
        height: size.h,
        compact,
        afterRender: () => gl.endFrameEXP(),
        onLabels: setLabels,
      });
      engineRef.current = engine;
      if (!compact) engine.selectBuilding(buildingRef.current.id, buildingRef.current.floor);
      engine.start();
    } catch (e) {
      if (errRef.current) errRef.current(e);
    }
  }, [compact]);

  const onContextCreate = useCallback(
    (gl) => {
      glRef.current = gl;
      tryCreate();
    },
    [tryCreate]
  );

  const onLayout = useCallback(
    (e) => {
      const { width, height } = e.nativeEvent.layout;
      if (width < 10 || height < 10) return;
      layoutRef.current = { w: width, h: height };
      setLayout({ w: width, h: height });
      if (engineRef.current) engineRef.current.resize(width, height);
      else tryCreate();
    },
    [tryCreate]
  );

  useEffect(
    () => () => {
      if (engineRef.current) engineRef.current.dispose();
      engineRef.current = null;
    },
    []
  );

  useEffect(() => {
    if (resetSignal && engineRef.current) engineRef.current.reset();
  }, [resetSignal]);

  useEffect(() => {
    if (!compact) engineRef.current?.selectBuilding(selectedBuildingId, selectedFloor);
  }, [compact, selectedBuildingId, selectedFloor]);

  // ----- touches -----
  const pan = useMemo(() => {
    const s = { last: [], start: null, t0: 0, moved: 0, multi: false, lastTap: 0, lastTapPos: null };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false, // do not let a parent scroll view steal the touch
      onPanResponderGrant: (e) => {
        s.last = touchesOf(e);
        s.start = [e.nativeEvent.locationX, e.nativeEvent.locationY];
        s.t0 = Date.now();
        s.moved = 0;
        s.multi = s.last.length > 1;
        if (engineRef.current) engineRef.current.wake();
      },
      onPanResponderMove: (e) => {
        const eng = engineRef.current;
        if (!eng) return;
        const now = touchesOf(e);
        const prev = s.last;
        if (now.length !== prev.length) {
          // a finger was added or lifted: start measuring again so the view does not jump
          s.last = now;
          if (now.length > 1) s.multi = true;
          return;
        }
        if (now.length === 1) {
          const dx = now[0][0] - prev[0][0];
          const dy = now[0][1] - prev[0][1];
          s.moved += Math.abs(dx) + Math.abs(dy);
          eng.rotate(dx, dy);
        } else if (now.length >= 2) {
          const d0 = Math.hypot(prev[0][0] - prev[1][0], prev[0][1] - prev[1][1]);
          const d1 = Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]);
          const m0 = [(prev[0][0] + prev[1][0]) / 2, (prev[0][1] + prev[1][1]) / 2];
          const m1 = [(now[0][0] + now[1][0]) / 2, (now[0][1] + now[1][1]) / 2];
          if (d0 > 8) eng.zoomBy(d1 / d0);
          eng.pan(m1[0] - m0[0], m1[1] - m0[1]);
          s.moved += 99;
        }
        s.last = now;
      },
      onPanResponderRelease: () => {
        const eng = engineRef.current;
        if (!eng || s.multi || s.moved > 10 || Date.now() - s.t0 > 450) return;
        const pos = s.start;
        const now = Date.now();
        // double tap = reset the view
        if (s.lastTapPos && now - s.lastTap < 320 && Math.hypot(pos[0] - s.lastTapPos[0], pos[1] - s.lastTapPos[1]) < 40) {
          s.lastTap = 0;
          eng.reset();
          return;
        }
        s.lastTap = now;
        s.lastTapPos = pos;
        selectionRef.current?.(eng.selectAt(pos[0], pos[1]));
      },
    });
  }, []);

  const glStyle = layout
    ? { position: 'absolute', left: 0, top: 0, width: layout.w * shrink, height: layout.h * shrink, transformOrigin: 'top left', transform: [{ scale: 1 / shrink }] }
    : styles.hidden;

  return (
    <View style={[styles.root, compact && styles.compact]} onLayout={onLayout}>
      {layout ? <GLView pointerEvents="none" style={glStyle} onContextCreate={onContextCreate} /> : null}
      {compact ? null : <Labels3D labels={labels} />}
      {/* invisible layer on top that receives the touches */}
      <View style={StyleSheet.absoluteFill} {...(compact ? { pointerEvents: 'none' } : pan.panHandlers)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 240, backgroundColor: SKY, overflow: 'hidden' },
  compact: { flex: 0, width: '100%', aspectRatio: 1.8, minHeight: 0, borderRadius: 8 },
  hidden: { width: 1, height: 1 },
});
