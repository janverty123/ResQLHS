// Offline campus geometry and route diagram with optional foreground device location.
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import CampusMap from './CampusMap';
import CampusMap3D from './CampusMap3D';
import NeighborhoodMap from './NeighborhoodMap';
import accessPoints from '../../../shared/campus-access-points.json';
import { getBuilding, getBuildings, getRouteSummary, loadMyBuilding, saveMyBuilding } from './mapData';
import { cancelCampusLocation, requestCampusLocation } from './deviceLocation';
import { estimateCampusLocation } from './deviceLocationLogic';
import { hasCampusModel } from './campusScene';
import { colors, pressedStyle, radius, spacing, type } from '../theme';

const MAP_VIEWS = [
  { id: '3d', label: '3D campus', icon: 'cube-outline' },
  { id: '2d', label: 'Routes', icon: 'map-outline' },
  { id: 'nearby', label: 'Nearby', icon: 'globe-outline' },
];

export default function MapScreen({ initialBuildingId, initialFloor, preferEvacuation = false, enableLocation = false, onSetMyBuilding, onClose, hideHeader = false }) {
  const navigation = useContext(NavigationContext);
  const [mode, setMode] = useState(onClose ? '2d' : '3d');
  const [chosenId, setChosenId] = useState(initialBuildingId || null);
  const [chosenFloor, setChosenFloor] = useState(initialFloor || null);
  const [chosenModel, setChosenModel] = useState(null);
  const [myId, setMyId] = useState(initialBuildingId || null);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [mapStatus, setMapStatus] = useState('');
  const [locating, setLocating] = useState(false);
  const [following, setFollowing] = useState(false);
  const [detection, setDetection] = useState(null);
  const [demo, setDemo] = useState(false);
  const [demoBuildingId, setDemoBuildingId] = useState(null);
  const activeScan = useRef(null);
  const mounted = useRef(true);
  const scanEnabled = useRef(false);
  scanEnabled.current = enableLocation && mode !== 'nearby';

  const stopReading = useCallback(() => {
    if (activeScan.current) {
      activeScan.current = null;
      cancelCampusLocation();
    }
    if (mounted.current) {
      setLocating(false);
      setDetection(null);
    }
  }, []);

  const stopFollowing = useCallback(() => {
    stopReading();
    setFollowing(false);
  }, [stopReading]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stopReading(); };
  }, [stopReading]);

  useEffect(() => {
    if (!enableLocation || mode === 'nearby') stopFollowing();
  }, [enableLocation, mode, stopFollowing]);

  useEffect(() => {
    setChosenId(initialBuildingId || null);
    setChosenFloor(initialFloor || null);
    setChosenModel(null);
    setMyId(initialBuildingId || null);
    if (onSetMyBuilding) return undefined;
    let alive = true;
    loadMyBuilding().then((id) => {
      if (!alive) return;
      setMyId(id);
      if (!initialBuildingId) setChosenId(id);
    });
    return () => { alive = false; };
  }, [initialBuildingId, initialFloor, onSetMyBuilding]);

  const buildings = useMemo(() => getBuildings().sort((a, b) => a.name.localeCompare(b.name)), []);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return buildings.filter((item) => !q || item.name.toLowerCase().includes(q)).slice(0, 6);
  }, [buildings, query]);
  const autoId = scanEnabled.current ? detection?.buildingId : null;
  const selectedId = autoId || chosenId;
  const floor = autoId ? detection.floor : chosenFloor;
  const selectedModel = autoId ? null : chosenModel;
  const building = getBuilding(selectedId);
  const summary = getRouteSummary(selectedId);
  const displayedName = building?.name || selectedModel?.name || 'Choose a building';
  const floors = building?.floors || selectedModel?.floors || 0;

  const chooseBuilding = useCallback((id, model = null) => {
    stopFollowing();
    setChosenId(id);
    setChosenModel(model);
    setChosenFloor(id === initialBuildingId ? initialFloor || null : null);
    setStepsOpen(false);
    setSearching(false);
    setQuery('');
  }, [initialBuildingId, initialFloor, stopFollowing]);

  const scan = useCallback(async () => {
    if (activeScan.current || !scanEnabled.current) return;
    const scanId = Symbol();
    activeScan.current = scanId;
    const isCurrent = () => activeScan.current === scanId && scanEnabled.current &&
      mounted.current && (!navigation || navigation.isFocused());
    setLocating(true);
    try {
      const reading = await requestCampusLocation();
      if (!isCurrent() || (AppState.currentState && AppState.currentState !== 'active')) return;
      const estimate = estimateCampusLocation(reading, { accessPoints, demoBuildingId, allowDemoHotspots: demo });
      setDetection(estimate);
      if (reading.status !== 'ok') setFollowing(false);
    } catch {
      if (isCurrent()) {
        setDetection({ status: 'unknown', message: 'Could not read location. You can choose your building below.' });
        setFollowing(false);
      }
    } finally {
      if (activeScan.current === scanId) {
        activeScan.current = null;
        if (mounted.current) setLocating(false);
      }
    }
  }, [demo, demoBuildingId, navigation]);

  useEffect(() => {
    if (!following || !enableLocation || mode === 'nearby') return undefined;
    const timer = setInterval(() => {
      if (AppState.currentState && AppState.currentState !== 'active') return;
      if (navigation && !navigation.isFocused()) return;
      scan();
    }, 35000);
    return () => clearInterval(timer);
  }, [enableLocation, following, mode, navigation, scan]);

  useEffect(() => {
    if (!navigation) return undefined;
    const blur = navigation.addListener('blur', stopReading);
    const focus = navigation.addListener('focus', () => { if (following) scan(); });
    return () => { blur(); focus(); };
  }, [following, navigation, scan, stopReading]);

  useEffect(() => {
    if (!detection?.updatedAt) return undefined;
    const delay = Math.max(0, detection.updatedAt + 45000 - Date.now());
    const timer = setTimeout(() => setDetection({
      status: 'unknown', message: 'Location reading expired. Choose a building or wait for the next scan.',
    }), delay);
    return () => clearTimeout(timer);
  }, [detection]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') stopReading();
      if (state === 'active' && following && (!navigation || navigation.isFocused())) scan();
    });
    return () => listener.remove();
  }, [following, navigation, scan, stopReading]);

  const setAsMine = async () => {
    if (!selectedId) return;
    const save = onSetMyBuilding || saveMyBuilding;
    if (await save(selectedId)) setMyId(selectedId);
    else setMapStatus('Could not save your building. Try again.');
  };

  const showRoute = () => { setMode('2d'); setStepsOpen(false); };
  const handleUnavailable = useCallback(() => {
    setMode('2d');
    setMapStatus('3D could not load. The offline route diagram is open.');
  }, []);

  return (
    <View style={styles.screen}>
      {!hideHeader ? <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">Campus map</Text>
        {onClose ? <Pressable onPress={onClose} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Close campus map">
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable> : null}
      </View> : null}
      <View style={styles.controls}>
        <View style={styles.segment}>
          {MAP_VIEWS.map((view) => <Pressable key={view.id} onPress={() => { setMode(view.id); setSearching(false); }}
            style={({ pressed }) => [styles.segmentButton, mode === view.id && styles.segmentActive, pressed && pressedStyle]}
            accessibilityRole="button" accessibilityState={{ selected: mode === view.id }}>
            <Ionicons name={view.icon} size={17} color={mode === view.id ? colors.onInk : colors.muted} />
            <Text style={[styles.segmentText, mode === view.id && styles.segmentActiveText]}>{view.label}</Text>
          </Pressable>)}
        </View>
        {enableLocation && mode !== 'nearby' ? <View style={styles.location}>
          <View style={styles.locationCopy}>
            <Text style={styles.locationTitle}>{demo ? 'Test hotspot location' : following ? 'Automatic location on' : 'Find my building & floor'}</Text>
            <Text style={styles.caption} accessibilityLiveRegion="polite">{detection?.message || 'GPS and mapped Wi-Fi signals. Location stays on this phone.'}</Text>
          </View>
          <Pressable disabled={locating} onPress={() => {
            if (following) { stopFollowing(); return; }
            setFollowing(true);
            scan();
          }} style={({ pressed }) => [styles.locateButton, locating && styles.disabled, pressed && pressedStyle]} accessibilityRole="button"
            accessibilityLabel={following ? 'Pause automatic location' : 'Find my location'} accessibilityState={{ disabled: locating }}>
            <Ionicons name={following ? 'pause' : 'locate'} size={22} color={colors.primaryText} />
            <Text style={styles.smallStrong}>{locating ? 'Reading' : following ? 'Pause' : 'Locate'}</Text>
          </Pressable>
        </View> : null}
        {mapStatus ? <Text style={styles.notice} accessibilityLiveRegion="polite">{mapStatus}</Text> : null}
      </View>

      <View style={styles.mapArea}>
        {mode === '3d' ? <CampusMap3D resetSignal={resetSignal} selectedBuildingId={selectedId} selectedFloor={floor}
          onSelectModel={(model) => chooseBuilding(model?.buildingId || null, model)} onUnavailable={handleUnavailable} />
          : mode === '2d' ? <CampusMap selectedBuildingId={selectedId} onSelectBuilding={chooseBuilding} showLegend={false} /> : <NeighborhoodMap />}
        {mode !== 'nearby' ? <>
          <View style={styles.searchWrap}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={20} color={colors.muted} />
              <TextInput value={query} onChangeText={(value) => { setQuery(value); setSearching(true); }} onFocus={() => setSearching(true)}
                placeholder="Find a building" placeholderTextColor={colors.subtle} style={styles.searchInput} autoCorrect={false}
                accessibilityLabel="Search campus buildings" returnKeyType="search" />
              {searching ? <Pressable onPress={() => { setSearching(false); setQuery(''); }} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Close building search">
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable> : null}
            </View>
            {searching ? <View style={styles.results}>
              {results.length === 0 ? <Text style={styles.emptySearch}>No building found.</Text> : null}
              {results.map((item) => <Pressable key={item.id} onPress={() => chooseBuilding(item.id)} style={styles.result} accessibilityRole="button">
                <Text style={styles.resultText}>{item.name}</Text><Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>)}
            </View> : null}
          </View>
          {mode === '3d' ? <Pressable onPress={() => setResetSignal((value) => value + 1)} style={styles.reset} accessibilityRole="button" accessibilityLabel="Show whole campus">
            <Ionicons name="expand" size={20} color={colors.text} /><Text style={styles.smallStrong}>Whole campus</Text>
          </Pressable> : null}
          <Text style={styles.credit} accessibilityRole="link" onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}>
            {mode === '3d' ? 'Offline campus' : 'School route diagram'} · © OpenStreetMap
          </Text>
        </> : null}
      </View>

      {mode !== 'nearby' ? <ScrollView style={styles.details} contentContainerStyle={styles.detailContent} keyboardShouldPersistTaps="handled">
        <View style={styles.buildingHeading}>
          <View style={styles.buildingCopy}><Text style={styles.buildingTitle}>{displayedName}</Text>
            <Text style={styles.caption}>{floors ? `${floors} floors${floor ? ` · Viewing floor ${floor}` : ' · Choose a floor'}${!autoId && selectedId === initialBuildingId && initialBuildingId ? ' · Saved building' : ''}`
              : selectedModel ? 'Campus landmark' : 'Tap the map or search above'}</Text></View>
          {mode === '3d' && summary ? <Pressable onPress={showRoute} style={styles.routeButton} accessibilityRole="button">
            <Ionicons name="arrow-forward" size={20} color={colors.onInk} /><Text style={styles.routeText}>Route</Text>
          </Pressable> : null}
        </View>
        {floors ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.floorRow}>
          {Array.from({ length: floors }, (_, index) => index + 1).map((level) => <Pressable key={level} onPress={() => {
            setChosenId(selectedId); setChosenModel(selectedModel); setChosenFloor(level); stopFollowing();
          }}
            style={({ pressed }) => [styles.floor, floor === level && styles.floorSelected, pressed && pressedStyle]} accessibilityRole="button"
            accessibilityLabel={`View floor ${level}`} accessibilityState={{ selected: floor === level }}>
            <Text style={[styles.floorText, floor === level && styles.floorSelectedText]}>{level === 1 ? '1 · Ground' : `${level}`}</Text>
          </Pressable>)}
        </ScrollView> : null}
        {floor ? <Text style={styles.caption}>Floor plan unavailable. Rooms, stairs, and indoor routes need the school's verified floor plan.</Text> : null}
        {mode === '3d' && selectedId && !hasCampusModel(selectedId) ? <Text style={styles.caption}>This building's 3D position needs verification. Use Routes to find it on the school diagram.</Text> : null}
        {mode === '2d' && summary ? <>
          <Text style={styles.routeSummary}>{summary.gateName} → Ascension Road</Text>
          <Text style={styles.notice}>Route pending DRRM approval{summary.approximate ? ' · Approximate route' : ''}</Text>
          {stepsOpen ? <View style={styles.steps}>{summary.steps.map((step, index) => <Text key={step} style={styles.caption}>{index + 1}. {step}</Text>)}</View> : null}
          <View style={styles.actionRow}>
            <Pressable onPress={() => setStepsOpen((value) => !value)} style={styles.textButton} accessibilityRole="button"><Text style={styles.smallStrong}>{stepsOpen ? 'Hide route details' : 'Route details'}</Text></Pressable>
            <Pressable onPress={setAsMine} disabled={myId === selectedId} style={styles.textButton} accessibilityRole="button" accessibilityState={{ disabled: myId === selectedId }}>
              <Text style={styles.smallStrong}>{myId === selectedId ? 'Saved building' : 'Save building'}</Text>
            </Pressable>
          </View>
        </> : null}
        {enableLocation ? <View style={styles.demo}>
          <View style={styles.demoHeading}>
            <Text style={styles.smallStrong}>Test hotspots</Text>
            <Switch value={demo} disabled={!selectedId && !demo} onValueChange={(value) => {
              setDemo(value); setDemoBuildingId(value ? selectedId : null); stopFollowing();
            }} accessibilityLabel="Enable test hotspots for the selected building" trackColor={{ true: colors.primary }} />
          </View>
          {demo ? <Text style={styles.caption}>Demo building · {getBuilding(demoBuildingId)?.name}. Place ResQ-Floor-1 and ResQ-Floor-2 hotspots on floors 1 and 2, then tap Locate.</Text>
            : <Text style={styles.caption}>Choose a building to test two phone hotspots. School Wi-Fi floor mappings still need calibration.</Text>}
        </View> : null}
      </ScrollView> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 56, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...type.heading, color: colors.text },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  controls: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm, gap: spacing.sm },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  segmentButton: { flex: 1, minHeight: 44, borderRadius: radius.sm, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { ...type.caption, color: colors.muted },
  segmentActiveText: { color: colors.onInk },
  location: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  locationCopy: { flex: 1, gap: 2 },
  locationTitle: { ...type.caption, color: colors.text },
  caption: { ...type.caption, fontWeight: '400', color: colors.muted },
  locateButton: { minHeight: 48, paddingHorizontal: spacing.md, backgroundColor: colors.primarySoft, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
  smallStrong: { ...type.caption, color: colors.primaryText },
  disabled: { opacity: 0.5 },
  notice: { ...type.caption, color: colors.orangeText },
  mapArea: { flex: 1, minHeight: 220, overflow: 'hidden' },
  searchWrap: { position: 'absolute', left: 12, top: 12, right: 12 },
  searchBox: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, minHeight: 48, fontSize: 16, color: colors.text },
  results: { marginTop: 4, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  result: { minHeight: 48, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  resultText: { flex: 1, ...type.small, color: colors.text },
  emptySearch: { ...type.small, color: colors.muted, padding: spacing.md },
  reset: { position: 'absolute', bottom: 30, right: 12, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  credit: { position: 'absolute', bottom: 6, left: 12, ...type.caption, fontSize: 10, color: colors.muted, backgroundColor: colors.surface },
  details: { flexGrow: 0, maxHeight: 292, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  detailContent: { padding: spacing.lg, gap: spacing.sm },
  buildingHeading: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  buildingCopy: { flex: 1, gap: 2 },
  buildingTitle: { ...type.heading, color: colors.text },
  routeButton: { minHeight: 48, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.md, backgroundColor: colors.ink },
  routeText: { ...type.caption, color: colors.onInk },
  floorRow: { gap: 8 },
  floor: { minHeight: 48, minWidth: 48, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  floorSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  floorText: { ...type.bodyStrong, color: colors.muted },
  floorSelectedText: { color: colors.primaryText },
  routeSummary: { ...type.bodyStrong, color: colors.text },
  steps: { gap: 4 },
  actionRow: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  textButton: { minHeight: 44, justifyContent: 'center' },
  demo: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  demoHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
