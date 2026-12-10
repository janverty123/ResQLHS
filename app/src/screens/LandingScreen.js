import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius, type } from '../theme';
import { AppButton, BrandMark } from '../ui';

const FEATURES = [
  { icon: 'account-check-outline', title: 'Safety check-in', text: 'Saves on your phone and reaches school when connected.' },
  { icon: 'map-marker-path', title: 'Campus map', text: 'Explore buildings and floors offline.' },
  { icon: 'weather-partly-rainy', title: 'Weather reports', text: 'Local rain outlook and PAGASA advisories.' },
];

export default function LandingScreen({ onSignIn }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]} bounces={false}>
      <View style={styles.brandRow}>
        <BrandMark size={44} />
        <View style={styles.brandText}>
          <Text style={styles.brand}>ResQLHS</Text>
          <Text style={styles.school}>Lagro High School</Text>
        </View>
      </View>
      <View style={styles.hero}>
        <Text style={styles.headline} accessibilityRole="header">School alerts and safety check-ins</Text>
        <AppButton title="Sign in to ResQLHS" icon="arrow-right" onPress={onSignIn} style={styles.cta} />
      </View>
      <View style={styles.features}>
        {FEATURES.map((feature) => (
          <View key={feature.title} style={styles.feature}>
            <Icon name={feature.icon} size={27} color={colors.primary} />
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Text style={styles.featureBody}>{feature.text}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.footer}>
        <Icon name="information-outline" size={19} color={colors.muted} />
        <Text style={styles.footerText}>New school alerts need internet. Campus maps remain available offline in the installed app.</Text>
      </View>
      <Text style={styles.prototype}>Research prototype - Safety content pending DRRM approval</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandText: { marginLeft: spacing.md },
  brand: { ...type.heading, color: colors.ink },
  school: { ...type.small, color: colors.muted },
  hero: { paddingTop: spacing.xxxl, paddingBottom: spacing.xxl },
  headline: { fontSize: 43, lineHeight: 49, fontWeight: '700', color: colors.ink },
  cta: { marginTop: spacing.xl },
  features: { backgroundColor: colors.primarySoft, borderRadius: radius.xl, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  feature: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: spacing.lg },
  featureText: { flex: 1, marginLeft: spacing.lg },
  featureTitle: { ...type.heading, color: colors.ink },
  featureBody: { ...type.small, color: colors.muted, marginTop: spacing.xs },
  footer: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.xl, gap: spacing.sm },
  footerText: { ...type.small, color: colors.muted, flex: 1 },
  prototype: { ...type.caption, color: colors.muted, marginTop: spacing.xl },
});
