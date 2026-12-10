// NeighborhoodMap (web version): the same Leaflet page, shown inside an <iframe>
// (react-native-webview does not work in a browser). Needs internet.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { buildNeighborhoodHtml } from './neighborhoodHtml';

const OFFLINE_TEXT = 'Needs internet. Use the Campus map (works offline).';

export default function NeighborhoodMap() {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const frameRef = useRef(null);
  const done = useRef(false);
  const html = useMemo(buildNeighborhoodHtml, []);

  useEffect(() => {
    const onMsg = (e) => {
      if (!frameRef.current || e.source !== frameRef.current.contentWindow) return;
      if (e.data === 'resq-map:ok') done.current = true;
      if (e.data === 'resq-map:error' && !done.current) setFailed(true);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  if (failed) {
    return (
      <View style={styles.fallback}>
        <Ionicons name="cloud-offline" size={48} color="#555555" />
        <Text style={styles.fallbackText}>{OFFLINE_TEXT}</Text>
        <Pressable
          onPress={() => {
            done.current = false;
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
          style={styles.retry}
          accessibilityRole="button"
        >
          <Ionicons name="refresh" size={20} color="#FFFFFF" />
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {React.createElement('iframe', {
        key: attempt,
        ref: frameRef,
        srcDoc: html,
        title: 'Neighborhood map',
        sandbox: 'allow-scripts allow-same-origin',
        style: { border: 0, width: '100%', height: '100%', flex: 1 },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 240 },
  fallback: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#F4F6F8' },
  fallbackText: { fontSize: 18, fontWeight: '700', color: '#111111', textAlign: 'center' },
  retry: { minHeight: 56, paddingHorizontal: 24, borderRadius: 28, backgroundColor: '#0B5FFF', flexDirection: 'row', alignItems: 'center', gap: 8 },
  retryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
