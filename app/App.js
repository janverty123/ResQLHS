// Root of the app. Steps:
//   1. Wait for Firebase to say who is signed in.
//   2. Not signed in -> Landing page -> Sign in.
//   3. Signed in -> AccountGate decides: staff screens or student screens.
// On a wide browser window the app is a centered phone-sized column.
import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './src/firebase';
import { colors, spacing, type, MAX_WIDTH } from './src/theme';
import { BrandMark } from './src/ui';
import AuthFlow from './src/screens/AuthFlow';
import AccountGate from './src/screens/AccountGate';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // true until Firebase tells us

  useEffect(() => {
    // Firebase calls this whenever someone signs in or out.
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setChecking(false);
    });
    return unsubscribe;
  }, []);

  let content;
  if (checking) {
    content = (
      <View style={styles.splash}>
        <BrandMark size={84} inverse />
        <Text style={styles.splashTitle}>ResQLHS</Text>
        <ActivityIndicator color="#fff" />
      </View>
    );
  } else {
    content = user ? <AccountGate user={user} /> : <AuthFlow />;
  }

  return (
    <GestureHandlerRootView style={styles.outer}>
      <SafeAreaProvider>
        <StatusBar style={user && !checking ? 'light' : 'light'} />
        <View style={styles.column}>{content}</View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  // Dark gutters around the phone-sized column (only visible on wide web windows).
  outer: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#050D24' : colors.background },
  column: {
    flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', overflow: 'hidden',
    backgroundColor: colors.background,
  },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  splashTitle: { ...type.display, color: '#fff', marginVertical: spacing.md },
});
