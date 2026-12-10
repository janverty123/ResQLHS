// Student profile: ID, my building, saved check-ins, notification test, privacy, sign out.
import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { getBuildings } from '../map';
import { useStudent } from './StudentContext';
import { loadQueue } from '../storage';
import { flushQueue, onQueueChange } from '../checkin';
import { postLocalAlert } from '../notify';
import { colors, spacing, type } from '../theme';
import { Screen, Card, SectionTitle, AppButton, Chip, IconTile, Reveal, Banner } from '../ui';

export default function ProfileTab() {
  const { uid, studentId, myBuildingId, myFloor, editMapPreferences } = useStudent();
  const [queue, setQueue] = useState({ waiting: 0, sent: 0 });
  const [sending, setSending] = useState(false);
  const [testSent, setTestSent] = useState(false);
  const [queueError, setQueueError] = useState(false);

  const refreshQueue = useCallback(async () => {
    try {
      const q = (await loadQueue()).filter((i) => i.uid === uid);
      setQueue({ waiting: q.filter((i) => !i.synced).length, sent: q.filter((i) => i.synced).length });
      setQueueError(false);
    } catch {
      setQueueError(true);
    }
  }, [uid]);

  useEffect(() => {
    refreshQueue();
    return onQueueChange(refreshQueue);
  }, [refreshQueue]);

  async function sendNow() {
    setSending(true);
    await flushQueue(uid);
    await refreshQueue();
    setSending(false);
  }

  const buildings = getBuildings() || [];
  const mine = buildings.find((b) => b.id === myBuildingId);

  return (
    <Screen>
      {queueError ? <Banner tone="warning" text="Could not read saved check-ins on this phone." /> : null}
      <Reveal index={0}>
        <Card>
          <View style={styles.idRow}>
            <IconTile icon="account" size={64} round />
            <View style={styles.idText}>
              <Text style={styles.small}>Student ID</Text>
              <Text style={styles.id} numberOfLines={1}>{studentId || 'Unknown'}</Text>
            </View>
          </View>
        </Card>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <SectionTitle icon="office-building-marker">Saved map starting point</SectionTitle>
          <Text style={styles.body} numberOfLines={2}>{mine ? mine.name : 'Not chosen yet'}</Text>
          {mine ? <Text style={styles.body}>{myFloor ? `Floor ${myFloor}` : 'Floor not chosen'}</Text> : null}
          <AppButton
            title={mine ? 'Change building or floor' : 'Set up campus map'}
            icon="pencil-outline"
            variant="soft"
            onPress={editMapPreferences}
            style={{ marginTop: spacing.md }}
          />
          <Text style={[styles.body, { marginTop: spacing.md }]}>These choices are saved on this device and can be cleared in map setup.</Text>
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Card>
          <SectionTitle icon="cloud-upload-outline">Check-ins</SectionTitle>
          <View style={styles.chips}>
            <Chip
              icon={queue.waiting ? 'cellphone' : 'check-circle'}
              text={queue.waiting ? `${queue.waiting} saved on phone, waiting` : 'Nothing waiting'}
              tone={queue.waiting ? 'warning' : 'success'}
            />
            <Chip icon="check-all" text={`${queue.sent} sent`} tone="neutral" />
          </View>
          {queue.waiting ? (
            <AppButton title="Send now" icon="send" loading={sending} onPress={sendNow} style={{ marginTop: spacing.md }} />
          ) : null}
        </Card>
      </Reveal>

      {Platform.OS !== 'web' ? (
        <Reveal index={3}>
          <Card>
            <SectionTitle icon="bell-ring-outline">Notifications</SectionTitle>
            <Text style={styles.body}>Test a local notification on this device. Its appearance and sound depend on phone settings.</Text>
            <AppButton
              title={testSent ? 'Test requested' : 'Try a local notification'}
              icon="bell-ring"
              variant="soft"
              onPress={() => {
                postLocalAlert('ResQLHS test', 'This is only a test. No real alert.');
                setTestSent(true);
              }}
              style={{ marginTop: spacing.md }}
            />
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={4}>
        <Card>
          <SectionTitle icon="shield-lock-outline">Privacy</SectionTitle>
          <Text style={styles.body}>School check-ins use your student ID and check-in times. Your chosen building and floor stay on this device. Optional map detection uses GPS and nearby Wi-Fi on this phone. Location is excluded from school check-ins.</Text>
        </Card>
        <AppButton title="Sign out" icon="logout" variant="outline" onPress={() => signOut(auth)} />
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  idRow: { flexDirection: 'row', alignItems: 'center' },
  idText: { marginLeft: spacing.lg, flex: 1 },
  small: { ...type.small, color: colors.muted },
  id: { ...type.title, color: colors.text },
  body: { ...type.body, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
