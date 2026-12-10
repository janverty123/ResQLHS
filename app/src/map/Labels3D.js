// Labels3D: text pills drawn on top of the 3D view. The engine tells us where (screen x, y).
import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

function Labels3D({ labels }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {labels.map((l) => {
        const school = l.kind === 'school';
        return (
          <View key={l.key} pointerEvents="none" style={[styles.slot, { left: l.x - 110, top: l.y - 16 }]}>
            <View style={[styles.pill, school && styles.schoolPill]}>
              <Text style={[styles.text, school && styles.schoolText]} numberOfLines={1}>
                {l.text}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default memo(Labels3D);

const styles = StyleSheet.create({
  slot: { position: 'absolute', width: 220, alignItems: 'center' },
  pill: { backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  schoolPill: { backgroundColor: '#263840', paddingHorizontal: 8, paddingVertical: 4 },
  text: { color: '#28373C', fontSize: 11, fontWeight: '700' },
  schoolText: { color: '#FFFFFF', fontSize: 12 },
});
