// After sign-in, find out WHO this account is:
//   staff/{uid} with canSendAlarm == true -> staff screens
//   students/{uid}                        -> student screens
//   neither                               -> "This account is not set up"
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { loadRole, saveRole } from '../storage';
import { SessionContext } from '../session';
import { colors, spacing, type } from '../theme';
import { AppButton, BrandMark, IconTile } from '../ui';
import StudentApp from '../student/StudentApp';
import StaffApp from '../staff/StaffApp';

export default function AccountGate({ user }) {
  const uid = user.uid;
  const [state, setState] = useState({ status: 'checking' }); // checking | student | staff | notSetUp | error
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const done = (s) => !cancelled && setState(s);
    (async () => {
      try {
        const staffSnap = await getDoc(doc(db, 'staff', uid));
        if (staffSnap.exists() && staffSnap.data().canSendAlarm === true) {
          const profile = staffSnap.data();
          await saveRole(uid, { role: 'staff', profile });
          return done({ status: 'staff', profile });
        }
        const stuSnap = await getDoc(doc(db, 'students', uid));
        if (stuSnap.exists()) {
          const profile = stuSnap.data();
          await saveRole(uid, { role: 'student', profile });
          return done({ status: 'student', profile });
        }
        done({ status: 'notSetUp' });
      } catch (e) {
        if (e && e.code === 'permission-denied') return done({ status: 'notSetUp' });
        // No connection: trust the role we saved earlier, if any.
        const cached = await loadRole(uid);
        if (cached && cached.profile) return done({ status: cached.role, profile: cached.profile });
        done({ status: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, retry]);

  if (state.status === 'checking') {
    return (
      <View style={styles.center} accessibilityLiveRegion="polite">
        <BrandMark size={72} />
        <Text style={styles.brand}>ResQLHS</Text>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.text}>Checking your account...</Text>
      </View>
    );
  }

  if (state.status === 'student' || state.status === 'staff') {
    const session = { uid, role: state.status, profile: state.profile };
    return (
      <SessionContext.Provider value={session}>
        {state.status === 'staff' ? <StaffApp /> : <StudentApp />}
      </SessionContext.Provider>
    );
  }

  const notSetUp = state.status === 'notSetUp';
  return (
    <View style={styles.center}>
      <IconTile
        icon={notSetUp ? 'account-alert' : 'wifi-off'}
        size={80}
        round
        bg={colors.warningSoft}
        fg={colors.warningText}
      />
      <Text style={styles.title}>{notSetUp ? 'This account is not set up' : 'Cannot check your account'}</Text>
      <Text style={styles.text}>
        {notSetUp ? 'Ask your school for help.' : 'No connection? Check your internet and try again.'}
      </Text>
      {!notSetUp ? (
        <AppButton
          title="Try again"
          icon="refresh"
          variant="primary"
          onPress={() => {
            setState({ status: 'checking' });
            setRetry((n) => n + 1);
          }}
          style={{ alignSelf: 'stretch', marginTop: spacing.xl }}
        />
      ) : null}
      <AppButton
        title="Sign out"
        icon="logout"
        variant="ghost"
        onPress={() => signOut(auth)}
        style={{ alignSelf: 'stretch', marginTop: spacing.md }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background },
  brand: { ...type.display, color: colors.ink, marginVertical: spacing.md },
  title: { ...type.title, color: colors.ink, textAlign: 'center', marginTop: spacing.xl },
  text: { ...type.body, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },
});
