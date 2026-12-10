import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { getBuildings } from '../map';
import { getStudentFloorLimit } from './studentMapPreferences';
import { AppButton, Screen } from '../ui';
import { colors, MIN_TOUCH, radius, spacing, type, webCursor } from '../theme';

export default function StudentMapSetup({ initialBuildingId, initialFloor, onSave, onCancel, editing = false }) {
  const insets = useSafeAreaInsets();
  const [buildingId, setBuildingId] = useState(initialBuildingId || null);
  const [floor, setFloor] = useState(initialFloor ? String(initialFloor) : '');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const buildings = useMemo(() => getBuildings().sort((a, b) => a.name.localeCompare(b.name)), []);
  const selected = buildings.find((building) => building.id === buildingId);
  const floorLimit = getStudentFloorLimit(buildingId);
  const options = buildings.filter((building) => building.name.toLowerCase().includes(query.trim().toLowerCase()));
  const showFullList = showAll || Boolean(query.trim());
  const visibleOptions = showFullList ? options : options.slice(0, 4);

  async function save(clear = false) {
    if (busy) return;
    const floorNumber = floor.trim() ? Number(floor) : null;
    if (!clear && floorNumber !== null && (!Number.isInteger(floorNumber) || floorNumber < 1 || floorNumber > floorLimit)) {
      setError(floorLimit === 1 ? 'Enter floor 1, or leave it blank.' : `Enter a floor from 1 to ${floorLimit}, or leave it blank.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave({ buildingId: clear ? null : buildingId, floor: clear || !buildingId ? null : floorNumber });
    } catch {
      setError('Could not save on this device. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={[styles.page, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        <View style={styles.intro}>
          <Icon name="map-marker-radius-outline" size={36} color={colors.primary} />
          <Text style={styles.title} accessibilityRole="header">{editing ? 'Building and floor' : 'Choose a map starting point'}</Text>
          <Text style={styles.body}>Choose your usual classroom building as a fallback when location detection is unavailable.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Building</Text>
          {selected ? <Text style={styles.selection}>{selected.name}</Text> : null}
          <TextInput
            accessibilityLabel="Search school buildings"
            placeholder="Search buildings"
            placeholderTextColor={colors.subtle}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            style={styles.input}
          />
          {!selected || query.trim() ? <View accessibilityRole="radiogroup">
            {visibleOptions.map((building) => {
              const checked = building.id === buildingId;
              return (
                <Pressable
                  key={building.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked, disabled: busy }}
                  disabled={busy}
                  onPress={() => { setBuildingId(building.id); if (!checked) setFloor(''); setQuery(''); setShowAll(false); setError(''); }}
                  style={({ pressed }) => [styles.option, checked && styles.optionSelected, webCursor, pressed && styles.pressed]}
                >
                  <Icon name={checked ? 'radiobox-marked' : 'radiobox-blank'} size={24} color={checked ? colors.primary : colors.muted} />
                  <Text style={styles.optionText}>{building.name}</Text>
                </Pressable>
              );
            })}
            {!options.length ? <Text style={styles.note}>No building found.</Text> : null}
          </View> : null}
          {!selected && !showFullList && options.length > visibleOptions.length ? (
            <AppButton title="Show all buildings" variant="ghost" onPress={() => setShowAll(true)} />
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>{floorLimit === 99 ? 'Floor' : floorLimit === 1 ? 'Floor (1)' : `Floor (1–${floorLimit})`}</Text>
          <TextInput
            accessibilityLabel="Your floor, optional"
            placeholder={floorLimit === 1 ? 'Optional, for example 1' : 'Optional, for example 2'}
            placeholderTextColor={colors.subtle}
            value={floor}
            onChangeText={(value) => { setFloor(value); setError(''); }}
            keyboardType="number-pad"
            maxLength={2}
            editable={!busy && !!buildingId}
            style={[styles.input, !buildingId && styles.inputDisabled]}
          />
          <Text style={styles.note}>Leave blank if you are unsure. Indoor floor routes are awaiting the school’s floor plans.</Text>
        </View>

        <Text style={styles.note}>Saved for your account on this device. Change or clear it in Profile.</Text>
        {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
        <AppButton title={editing ? 'Save changes' : 'Save and continue'} icon="check" onPress={() => save()} disabled={!buildingId} loading={busy} />
        <AppButton title={editing ? 'Clear saved building and floor' : 'Set up later'} variant="ghost" onPress={() => save(true)} disabled={busy} />
        {editing ? <AppButton title="Cancel" variant="outline" onPress={onCancel} disabled={busy} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  intro: { gap: spacing.md, paddingVertical: spacing.lg },
  title: { ...type.title, color: colors.text },
  body: { ...type.body, color: colors.muted },
  section: { gap: spacing.sm, marginBottom: spacing.xl },
  label: { ...type.heading, color: colors.text },
  selection: { ...type.bodyStrong, color: colors.primaryText },
  input: { ...type.body, color: colors.text, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.lg, minHeight: MIN_TOUCH },
  inputDisabled: { opacity: 0.55 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  optionSelected: { backgroundColor: colors.primarySoft },
  optionText: { ...type.body, flex: 1, color: colors.text, paddingVertical: spacing.md },
  note: { ...type.small, color: colors.muted },
  error: { ...type.small, color: colors.danger },
  pressed: { opacity: 0.75 },
});
