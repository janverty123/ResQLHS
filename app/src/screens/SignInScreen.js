// Sign-in screen. Students type STU-0001, staff type STAFF-01, plus a password.
// Firebase Auth needs an email, so we turn the ID into a fake email address.
import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { colors, spacing, type } from '../theme';
import { AppButton, Banner, BrandMark, Header, Reveal, TextField } from '../ui';

// "STU-0001" -> "stu-0001@resqlhs.test"
function idToEmail(id) {
  return `${id.trim().toLowerCase()}@resqlhs.test`;
}

// Turn Firebase error codes into short, friendly messages.
function friendlyError(error) {
  switch (error.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Wrong ID or password. Please try again.';
    case 'auth/network-request-failed':
      return 'No internet connection. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many tries. Please wait a moment.';
    default:
      return 'Could not sign in. Please try again.';
  }
}

export default function SignInScreen({ onBack }) {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    if (loading) return;
    if (!userId.trim() || !password) {
      setError('Enter your ID and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, idToEmail(userId), password);
      // App.js notices the new user and opens the right screens.
    } catch (e) {
      setError(friendlyError(e));
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header onBack={onBack} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <BrandMark size={56} />
          <Text style={styles.title} accessibilityRole="header">Your school account</Text>
          <Text style={styles.sub}>Sign in with the ID your school gave you.</Text>
        </View>

        <Reveal>
          <View style={styles.card}>
            <TextField
              label="Student or staff ID"
              icon="account-outline"
              value={userId}
              onChangeText={setUserId}
              placeholder="STU-0001 or STAFF-01"
              autoCapitalize="characters"
              textContentType="username"
              autoComplete="username"
              autoCorrect={false}
              maxLength={32}
              returnKeyType="next"
              style={{ marginBottom: spacing.lg }}
            />
            <TextField
              label="Password"
              icon="lock-outline"
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              secureTextEntry={!showPw}
              textContentType="password"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleSignIn}
              style={{ marginBottom: spacing.lg }}
              right={
                <Pressable onPress={() => setShowPw((s) => !s)} style={{ minHeight: 48, minWidth: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel={showPw ? 'Hide password' : 'Show password'}>
                  <Icon name={showPw ? 'eye-off-outline' : 'eye-outline'} size={24} color={colors.muted} />
                </Pressable>
              }
            />
            {error ? <Banner tone="danger" text={error} style={{ marginBottom: spacing.lg }} /> : null}
            <AppButton title="Sign in" icon="login" loading={loading} onPress={handleSignIn} />
          </View>
        </Reveal>

        <Text style={styles.footer}>Prototype · safety content pending DRRM approval</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  page: { flexGrow: 1, padding: spacing.xl, paddingTop: spacing.md },
  top: { alignItems: 'flex-start', marginBottom: spacing.xxl },
  title: { ...type.display, color: colors.ink, marginTop: spacing.lg, textAlign: 'left' },
  sub: { ...type.body, color: colors.muted, marginTop: spacing.xs, textAlign: 'left' },
  card: { paddingVertical: spacing.sm },
  footer: { ...type.small, color: colors.muted, textAlign: 'left', marginTop: spacing.xl },
});
