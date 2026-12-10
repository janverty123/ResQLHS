// Staff profile: staff ID, role, sign out.
import { View, Text, StyleSheet } from 'react-native';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useSession } from '../session';
import { colors, spacing, type } from '../theme';
import { Screen, Card, SectionTitle, AppButton, Chip, IconTile, Reveal } from '../ui';

export default function StaffProfileTab() {
  const { profile } = useSession();
  return (
    <Screen>
      <Reveal index={0}>
        <Card>
          <View style={styles.row}>
            <IconTile icon="account-tie" size={64} round />
            <View style={styles.text}>
              <Text style={styles.small}>Staff ID</Text>
              <Text style={styles.id} numberOfLines={1}>{profile.staffId}</Text>
            </View>
          </View>
          <View style={styles.chips}>
            <Chip icon="badge-account-horizontal-outline" text={`Role: ${profile.role || 'staff'}`} tone="info" />
            <Chip icon="bell-check" text="Can send alerts" tone="success" />
          </View>
        </Card>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <SectionTitle icon="shield-lock-outline">Reminder</SectionTitle>
          <Text style={styles.body}>
            Alerts go to every student phone. Suggestions are post-event information; staff decide. Safety wording is
            pending DRRM Coordinator approval.
          </Text>
        </Card>
        <AppButton title="Sign out" icon="logout" variant="outline" onPress={() => signOut(auth)} />
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { marginLeft: spacing.lg, flex: 1 },
  small: { ...type.small, color: colors.muted },
  id: { ...type.title, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  body: { ...type.body, color: colors.text },
});
