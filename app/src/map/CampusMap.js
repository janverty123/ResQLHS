// CampusMap: our own offline campus map, drawn with react-native-svg from
// shared/campus-map.json (traced from the school's SDRRMC evacuation map).
//
// Features (interactive mode):
//  - pinch to zoom, drag to pan, double-tap to zoom in/out, "Reset" button
//  - tap a building -> it is highlighted and its route to the gate and the
//    evacuation area (Ascension Road) is drawn with arrows
//  - tap empty space -> clears the selection
// Compact mode: small, non-interactive preview for cards.
//
// ALL ROUTES ARE PENDING DRRM APPROVAL. They only follow the red arrows of the official map.
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { campus, getRoute } from './mapData';

const [VB_X, VB_Y, VB_W, VB_H] = campus.viewBox;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const ROUTE_COLOR = '#D50000';
const EVAC_COLOR = '#1B7F3B';
const AVOID_COLOR = '#B71C1C';

// Which buildings can be selected (the ones that have a route).
const SELECTABLE = new Set(campus.routes.map((r) => r.buildingId));

// ---------- small geometry helpers (plain JS) ----------

// Is point (x, y) inside the polygon? (ray casting)
function pointInPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Which selectable building is at map position (x, y)? Returns id or null.
function hitTest(x, y) {
  const list = campus.buildings.filter((b) => SELECTABLE.has(b.id));
  for (const b of list) if (pointInPolygon(x, y, b.points)) return b.id;
  // Small buildings are hard to hit: accept a few pixels around them.
  const PAD = 7;
  for (const b of list) {
    const xs = b.points.map((p) => p[0]);
    const ys = b.points.map((p) => p[1]);
    if (x >= Math.min(...xs) - PAD && x <= Math.max(...xs) + PAD && y >= Math.min(...ys) - PAD && y <= Math.max(...ys) + PAD) {
      return b.id;
    }
  }
  return null;
}

const toPoints = (pts) => pts.map((p) => p[0] + ',' + p[1]).join(' ');
const toPath = (pts) => pts.map((p, i) => (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1]).join(' ');

// Little triangles placed along a route so you can see which way it goes.
function arrowHeads(pts) {
  const heads = [];
  const make = (cx, cy, dx, dy) => {
    const px = -dy, py = dx; // perpendicular
    const tip = [cx + dx * 11, cy + dy * 11];
    const a = [cx - dx * 8 + px * 10, cy - dy * 8 + py * 10];
    const b = [cx - dx * 8 - px * 10, cy - dy * 8 - py * 10];
    return toPoints([tip, a, b]);
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 70) continue;
    const dx = (x2 - x1) / len, dy = (y2 - y1) / len;
    heads.push(make((x1 + x2) / 2, (y1 + y2) / 2, dx, dy));
  }
  // Always one arrow at the very end of the route.
  const n = pts.length;
  const [x1, y1] = pts[n - 2];
  const [x2, y2] = pts[n - 1];
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  heads.push(make(x2 - ((x2 - x1) / len) * 22, y2 - ((y2 - y1) / len) * 22, (x2 - x1) / len, (y2 - y1) / len));
  return heads;
}

// Text drawn inside the SVG (several lines, optional rotation).
function Label({ label, color, bold, anchor = 'middle' }) {
  const { x, y, lines, size, rotate = 0 } = label;
  return (
    <G transform={`rotate(${rotate} ${x} ${y})`}>
      {lines.map((line, i) => (
        <SvgText
          key={i}
          x={x}
          y={y + (i - (lines.length - 1) / 2) * size * 1.1 + size * 0.35}
          fontSize={size}
          fontWeight={bold ? '900' : '700'}
          fill={color}
          textAnchor={anchor}
        >
          {line}
        </SvgText>
      ))}
    </G>
  );
}

// ---------- static drawing (streets, buildings, gates, evacuation area) ----------

const GATE_LABEL = {
  'gate-west': { dx: 22, dy: 0, anchor: 'start' },
  'gate-east': { dx: -20, dy: -48, anchor: 'end' },
};

const BaseLayer = memo(function BaseLayer({ selectedId }) {
  const dimOthers = !!selectedId;
  const evac = campus.evacuationArea;
  return (
    <G>
      {/* Streets */}
      <Rect x={VB_X} y={VB_Y} width={VB_W} height={VB_H} fill="#E3E8EE" />
      {campus.streets.map((s) => (
        <G key={s.id}>
          <Rect x={s.rect[0]} y={s.rect[1]} width={s.rect[2]} height={s.rect[3]} fill="#CFD6DE" />
          <Label label={{ ...s.label, lines: [s.name.toUpperCase()] }} color="#37474F" />
        </G>
      ))}
      <Path d={toPath(campus.ascensionRoad.points)} stroke="#8E99A5" strokeWidth={campus.ascensionRoad.width} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {/* Campus walls */}
      <Polygon points={toPoints(campus.campusOutline)} fill="#FFFFFF" stroke="#37474F" strokeWidth={3} />
      {/* Buildings */}
      {campus.buildings.map((b) => {
        const selected = b.id === selectedId;
        const faded = dimOthers && !selected;
        return (
          <G key={b.id} opacity={faded ? 0.4 : 1}>
            <Polygon
              points={toPoints(b.points)}
              fill={b.color}
              stroke={selected ? '#000000' : '#37474F'}
              strokeWidth={selected ? 6 : 1.5}
            />
            <Label label={b.label} color={b.textColor} bold={selected} />
          </G>
        );
      })}
      {/* Avoid areas (none on the official map yet; shown with "AVOID" text when added) */}
      {campus.avoidAreas.map((a) => (
        <G key={a.id}>
          <Polygon points={toPoints(a.points)} fill={AVOID_COLOR} fillOpacity={0.35} stroke={AVOID_COLOR} strokeWidth={4} strokeDasharray="10 6" />
          <Label label={{ x: a.label ? a.label.x : a.points[0][0], y: a.label ? a.label.y : a.points[0][1], lines: ['! AVOID'], size: 20 }} color={AVOID_COLOR} bold />
        </G>
      ))}
      {/* Evacuation area: green + icon + text */}
      <Polygon points={toPoints(evac.points)} fill={EVAC_COLOR} fillOpacity={0.27} stroke="#0B4F22" strokeWidth={3} strokeDasharray="10 6" />
      <EvacIcon x={400} y={evac.label.y} />
      <Label label={{ x: evac.label.x, y: evac.label.y, lines: ['ASCENSION ROAD (EVACUATION AREA)'], size: evac.label.size }} color="#092C16" bold />
      {/* Gates: circle icon + text */}
      {campus.gates.map((g) => {
        const l = GATE_LABEL[g.id] || { dx: 22, dy: 0, anchor: 'start' };
        const text = g.name.toUpperCase();
        const w = text.length * 9 + 16;
        const px = l.anchor === 'start' ? g.x + l.dx : g.x + l.dx - w;
        return (
          <G key={g.id}>
            <Rect x={px} y={g.y + l.dy - 12} width={w} height={24} rx={6} fill="#FFFFFF" stroke="#111111" strokeWidth={2} />
            <SvgText x={px + w / 2} y={g.y + l.dy + 6} fontSize={15} fontWeight="900" fill="#111111" textAnchor="middle">
              {text}
            </SvgText>
            <Circle cx={g.x} cy={g.y} r={14} fill="#FFFFFF" stroke="#111111" strokeWidth={3} />
            {/* simple door icon */}
            <Path d={`M${g.x - 6} ${g.y + 8} V${g.y - 7} H${g.x + 6} V${g.y + 8} M${g.x - 9} ${g.y + 8} H${g.x + 9}`} stroke="#111111" strokeWidth={3} fill="none" />
          </G>
        );
      })}
    </G>
  );
});

// Evacuation icon: white ring with four small arrows pointing in.
function EvacIcon({ x, y }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={17} fill="#FFFFFF" />
      <Circle cx={x} cy={y} r={5} fill={EVAC_COLOR} />
      <Polygon points={`${x},${y - 14} ${x - 5},${y - 8} ${x + 5},${y - 8}`} fill={EVAC_COLOR} />
      <Polygon points={`${x},${y + 14} ${x - 5},${y + 8} ${x + 5},${y + 8}`} fill={EVAC_COLOR} />
      <Polygon points={`${x - 14},${y} ${x - 8},${y - 5} ${x - 8},${y + 5}`} fill={EVAC_COLOR} />
      <Polygon points={`${x + 14},${y} ${x + 8},${y - 5} ${x + 8},${y + 5}`} fill={EVAC_COLOR} />
    </G>
  );
}

// ---------- the route (thick, dashed and moving, with arrowheads) ----------

const RouteLayer = memo(function RouteLayer({ route, animate }) {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (!animate) return undefined;
    const timer = setInterval(() => setOffset((o) => (o - 4) % 28), 100);
    return () => clearInterval(timer);
  }, [animate, route]);
  const heads = useMemo(() => arrowHeads(route.points), [route]);
  const d = toPath(route.points);
  const start = route.points[0];
  const end = route.points[route.points.length - 1];
  return (
    <G>
      <Path d={d} stroke="#FFFFFF" strokeWidth={14} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Path
        d={d}
        stroke={ROUTE_COLOR}
        strokeWidth={8}
        fill="none"
        strokeLinejoin="round"
        strokeDasharray="18 10"
        strokeDashoffset={offset}
      />
      {heads.map((h, i) => (
        <Polygon key={i} points={h} fill={ROUTE_COLOR} stroke="#FFFFFF" strokeWidth={2} />
      ))}
      <Circle cx={start[0]} cy={start[1]} r={9} fill={ROUTE_COLOR} stroke="#FFFFFF" strokeWidth={3} />
      <Circle cx={end[0]} cy={end[1]} r={9} fill="#FFFFFF" stroke={ROUTE_COLOR} strokeWidth={4} />
    </G>
  );
});

// The whole SVG picture (shared by compact and interactive modes).
function MapDrawing({ width, height, selectedId, animate, compact = false }) {
  const route = selectedId ? getRoute(selectedId) : null;
  return (
    <Svg width={width} height={height} viewBox={`${VB_X} ${VB_Y} ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet">
      <BaseLayer selectedId={selectedId} />
      {route ? <RouteLayer route={route} animate={animate} /> : null}
      {compact ? <SvgText x={VB_X + 18} y={VB_Y + VB_H - 18} fontSize={37} fill="#37474F">© OpenStreetMap contributors · ODbL</SvgText> : null}
    </Svg>
  );
}

// ---------- legend ----------

function Legend() {
  const chips = [
    { icon: 'footsteps', color: ROUTE_COLOR, text: 'Route (red arrows)' },
    { icon: 'enter-outline', color: '#111111', text: 'Gate' },
    { icon: 'shield-checkmark', color: EVAC_COLOR, text: 'Evacuation area' },
  ];
  if (campus.avoidAreas.length > 0) chips.push({ icon: 'warning', color: AVOID_COLOR, text: 'Avoid' });
  return (
    <View style={styles.legend}>
      {chips.map((c) => (
        <View key={c.text} style={styles.chip}>
          <Ionicons name={c.icon} size={16} color={c.color} />
          <Text style={styles.chipText}>{c.text}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------- main component ----------

const clamp = (v, lo, hi) => {
  'worklet';
  return Math.min(Math.max(v, lo), hi);
};

export default function CampusMap({ selectedBuildingId, onSelectBuilding, compact = false, showLegend = true }) {
  // Works controlled (parent passes selectedBuildingId) or on its own.
  const controlled = selectedBuildingId !== undefined;
  const [innerSelected, setInnerSelected] = useState(null);
  const selectedId = controlled ? selectedBuildingId : innerSelected;

  const select = useCallback(
    (id) => {
      if (!controlled) setInnerSelected(id);
      if (onSelectBuilding) onSelectBuilding(id);
    },
    [controlled, onSelectBuilding]
  );

  // ----- compact: small static picture -----
  if (compact) {
    return (
      <View style={[styles.compact, { aspectRatio: VB_W / VB_H, pointerEvents: 'none' }]}>
        <MapDrawing width="100%" height="100%" selectedId={selectedId} animate={false} compact />
      </View>
    );
  }

  return <InteractiveMap selectedId={selectedId} onTapBuilding={select} showLegend={showLegend} />;
}

function InteractiveMap({ selectedId, onTapBuilding, showLegend }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Zoom (scale) and pan (tx, ty). Kept in shared values so gestures run smoothly.
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const W = useSharedValue(0);
  const H = useSharedValue(0);
  // values remembered at the start of a gesture
  const s0 = useSharedValue(1);
  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const qx = useSharedValue(0);
  const qy = useSharedValue(0);

  const onLayout = (e) => {
    const { width, height } = e.nativeEvent.layout;
    W.value = width;
    H.value = height;
    setSize({ w: width, h: height });
  };

  // Called from the gesture (JS thread) with a position in map units.
  const handleTapAt = useCallback(
    (mx, my) => {
      onTapBuilding(hitTest(mx, my));
    },
    [onTapBuilding]
  );

  const reset = useCallback(() => {
    scale.value = withTiming(1, { duration: 250 });
    tx.value = withTiming(0, { duration: 250 });
    ty.value = withTiming(0, { duration: 250 });
  }, [scale, tx, ty]);

  const gesture = useMemo(() => {
    // Keep the picture from being dragged completely away.
    const limitX = (s) => {
      'worklet';
      return (W.value * (s - 1)) / 2 + 40;
    };
    const limitY = (s) => {
      'worklet';
      return (H.value * (s - 1)) / 2 + 40;
    };

    const pinch = Gesture.Pinch()
      .onStart((e) => {
        s0.value = scale.value;
        // the spot under the fingers (relative to the centre, before zoom)
        qx.value = (e.focalX - W.value / 2 - tx.value) / scale.value;
        qy.value = (e.focalY - H.value / 2 - ty.value) / scale.value;
      })
      .onUpdate((e) => {
        const ns = clamp(s0.value * e.scale, MIN_ZOOM, MAX_ZOOM);
        scale.value = ns;
        tx.value = clamp(e.focalX - W.value / 2 - qx.value * ns, -limitX(ns), limitX(ns));
        ty.value = clamp(e.focalY - H.value / 2 - qy.value * ns, -limitY(ns), limitY(ns));
      });

    const pan = Gesture.Pan()
      .maxPointers(1)
      .minDistance(6)
      .onStart(() => {
        x0.value = tx.value;
        y0.value = ty.value;
      })
      .onUpdate((e) => {
        tx.value = clamp(x0.value + e.translationX, -limitX(scale.value), limitX(scale.value));
        ty.value = clamp(y0.value + e.translationY, -limitY(scale.value), limitY(scale.value));
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDistance(20)
      .onEnd((e, success) => {
        if (!success) return;
        if (scale.value > 1.2) {
          scale.value = withTiming(1, { duration: 250 });
          tx.value = withTiming(0, { duration: 250 });
          ty.value = withTiming(0, { duration: 250 });
        } else {
          const ns = 2.5;
          const px = (e.x - W.value / 2 - tx.value) / scale.value;
          const py = (e.y - H.value / 2 - ty.value) / scale.value;
          scale.value = withTiming(ns, { duration: 250 });
          tx.value = withTiming(clamp(e.x - W.value / 2 - px * ns, -limitX(ns), limitX(ns)), { duration: 250 });
          ty.value = withTiming(clamp(e.y - H.value / 2 - py * ns, -limitY(ns), limitY(ns)), { duration: 250 });
        }
      });

    const singleTap = Gesture.Tap()
      .maxDistance(15)
      .onEnd((e, success) => {
        if (!success) return;
        // screen point -> point inside the zoomed picture -> map units
        const k = Math.min(W.value / VB_W, H.value / VB_H);
        const ox = (W.value - VB_W * k) / 2;
        const oy = (H.value - VB_H * k) / 2;
        const lx = (e.x - W.value / 2 - tx.value) / scale.value + W.value / 2;
        const ly = (e.y - H.value / 2 - ty.value) / scale.value + H.value / 2;
        runOnJS(handleTapAt)(VB_X + (lx - ox) / k, VB_Y + (ly - oy) / k);
      });

    return Gesture.Race(Gesture.Simultaneous(pinch, pan), Gesture.Exclusive(doubleTap, singleTap));
  }, [handleTapAt, scale, tx, ty, W, H, s0, x0, y0, qx, qy]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.canvas} onLayout={onLayout}>
        <GestureDetector gesture={gesture}>
          <View style={StyleSheet.absoluteFill} collapsable={false}>
            <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
              {size.w > 0 ? <MapDrawing width={size.w} height={size.h} selectedId={selectedId} animate /> : null}
            </Animated.View>
          </View>
        </GestureDetector>
        <Pressable
          onPress={reset}
          accessibilityRole="button"
          accessibilityLabel="Reset map zoom"
          style={styles.resetBtn}
          hitSlop={6}
        >
          <Ionicons name="scan" size={20} color="#111111" />
          <Text style={styles.resetText}>Reset</Text>
        </Pressable>
      </View>
      {showLegend ? <Legend /> : null}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  canvas: { flex: 1, minHeight: 200, overflow: 'hidden', backgroundColor: '#E3E8EE' },
  compact: { width: '100%', overflow: 'hidden', borderRadius: 8, backgroundColor: '#E3E8EE' },
  resetBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#111111',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resetText: { fontWeight: '700', color: '#111111' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 8, backgroundColor: '#FFFFFF' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#999999',
    backgroundColor: '#F4F6F8',
  },
  chipText: { fontSize: 13, color: '#111111' },
});
