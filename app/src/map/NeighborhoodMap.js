// NeighborhoodMap: OpenStreetMap view around the school (needs internet).
// It is a WebView showing a small Leaflet page. No GPS and no location permission is used.
// If the page or the map tiles cannot load, we show a message that points to the offline Campus map.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { buildNeighborhoodHtml } from './neighborhoodHtml';

const OFFLINE_TEXT = 'Needs internet. Use the Campus map (works offline).';

export default function NeighborhoodMap() {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0); // changing this reloads the WebView
  const html = useMemo(buildNeighborhoodHtml, []);
  const done = useRef(false);

  const onMessage = useCallback((e) => {
    const msg = e.nativeEvent.data;
    if (msg === 'ok') done.current = true;
    if (msg === 'error' && !done.current) setFailed(true);
  }, []);

  const retry = () => {
    done.current = false;
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  if (failed) {
    return (
      <View style={styles.fallback}>
        <Ionicons name="cloud-offline" size={48} color="#555555" />
        <Text style={styles.fallbackText}>{OFFLINE_TEXT}</Text>
        <Pressable onPress={retry} style={styles.retry} accessibilityRole="button">
          <Ionicons name="refresh" size={20} color="#FFFFFF" />
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        key={attempt}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost/' }}
        onMessage={onMessage}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        javaScriptEnabled
        geolocationEnabled={false}
        setSupportMultipleWindows={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 240 },
  web: { flex: 1 },
  fallback: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#F4F6F8' },
  fallbackText: { fontSize: 18, fontWeight: '700', color: '#111111', textAlign: 'center' },
  retry: {
    minHeight: 56,
    paddingHorizontal: 24,
    borderRadius: 28,
    backgroundColor: '#0B5FFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
