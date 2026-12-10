// Starts Firebase once and exports `auth` and `db` for the whole app.
import { Platform } from 'react-native';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firebaseConfig } from './firebaseConfig';

// Reuse the app if it already exists (happens on hot reload).
const alreadyStarted = getApps().length > 0;
const app = alreadyStarted ? getApp() : initializeApp(firebaseConfig);

// Auth remembers the signed-in person.
//  - Phone: using AsyncStorage.
//  - Web browser: the browser's own storage (getAuth does that by default).
export const auth =
  alreadyStarted || Platform.OS === 'web'
    ? getAuth(app)
    : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });

// Firestore database for alerts and check-ins.
// On React Native the default streaming connection can hang (screens stuck on
// "Loading"). Long polling is a simpler connection that works reliably on phones.
export const db = alreadyStarted
  ? getFirestore(app)
  : initializeFirestore(app, { experimentalForceLongPolling: true });
