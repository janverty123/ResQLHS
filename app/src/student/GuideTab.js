// Safety guide. Cards come ONLY from shared/actions.json (school wording).
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { listActions, HAZARDS, HAZARD_LABEL, EVAC } from '../hazards';
import { colors, spacing, radius, type } from '../theme';
import { Screen, Card, PendingTag, SectionTitle, Reveal, IconTile, Chip } from '../ui';

const cards = listActions(); // read once; the file does not change while the app runs

export default function GuideTab() {
  return (
    <Screen>
      {cards.map((c, i) => {
        const h = HAZARDS[c.hazard];
        return (
          <Reveal key={c.hazard} index={i}>
            <Card>
              <View style={styles.head}>
                <IconTile icon={c.glyph} size={64} round bg={h ? h.color : colors.primary} fg="#fff" />
                <View style={styles.headText}>
                  <Chip icon={h ? h.icon : 'alert'} text={HAZARD_LABEL[c.hazard] || String(c.hazard)} tone="neutral" />
                  <Text style={styles.label} numberOfLines={2}>{c.label}</Text>
                </View>
              </View>
              {c.detail ? <Text style={styles.detail}>{c.detail}</Text> : null}
              {c.afterShaking ? (
                <View style={styles.after}>
                  <Icon name="run-fast" size={22} color={colors.primaryText} />
                  <Text style={styles.afterText}>{c.afterShaking}</Text>
                </View>
              ) : null}
              {!c.approved ? <PendingTag style={{ marginTop: spacing.md }} /> : null}
            </Card>
          </Reveal>
        );
      })}

      <Reveal index={cards.length}>
        <Card>
          <SectionTitle icon="map-marker-check">Evacuation area</SectionTitle>
          <Text style={styles.detail}>{EVAC.text}</Text>
          <Text style={styles.src}>Source: {EVAC.source}</Text>
          {!EVAC.approved ? <PendingTag style={{ marginTop: spacing.md }} /> : null}
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  headText: { flex: 1, marginLeft: spacing.lg, alignItems: 'flex-start' },
  label: { ...type.title, color: colors.text, marginTop: spacing.xs },
  detail: { ...type.body, color: colors.text, marginTop: spacing.md },
  after: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primarySoft,
    borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md,
  },
  afterText: { ...type.body, color: colors.primaryText, marginLeft: spacing.sm, flex: 1 },
  src: { ...type.small, color: colors.muted, marginTop: spacing.xs },
});
