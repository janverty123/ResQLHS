// The active check-in can open the same floor-aware map used by Home.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSession } from '../session';
import { navTheme, tabOptions } from '../navigation';
import { flushQueue, hasPending } from '../checkin';
import { setupNotifications } from '../notify';
import { saveStudentId } from '../storage';
import { MapScreen } from '../map';
import StudentMapSetup from './StudentMapSetup';
import { loadStudentMapPreferences, saveStudentMapPreferences } from './studentMapPreferences';
import { StudentContext, useStudent } from './StudentContext';
import { useStudentAlert } from './useStudentAlert';
import AlertScreen from '../screens/AlertScreen';
import HomeTab from './HomeTab';
import AlertsTab from './AlertsTab';
import GuideTab from './GuideTab';
import ProfileTab from './ProfileTab';
import WeatherScreen from '../screens/WeatherScreen';

const Tab = createBottomTabNavigator();

const TABS = {
  Home: ['home-variant', 'home-variant-outline'],
  Map: ['map', 'map-outline'],
  Alerts: ['bell', 'bell-outline'],
  Guide: ['book-open-variant', 'book-open-outline'],
  Weather: ['weather-partly-rainy', 'weather-partly-cloudy'],
  Profile: ['account', 'account-outline'],
};

// The Map tab: opens the map module at my building.
function MapTab() {
  const { myBuildingId, myFloor, chooseBuilding, shownAlert } = useStudent();
  return <MapScreen initialBuildingId={myBuildingId} initialFloor={myFloor} onSetMyBuilding={chooseBuilding} enableLocation={!shownAlert} hideHeader />;
}

export default function StudentApp() {
  const { uid, profile } = useSession();
  const studentId = profile.studentId;
  const alertState = useStudentAlert();
  const [mapPreferences, setMapPreferences] = useState(null);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [editingMap, setEditingMap] = useState(false);
  const [showMap, setShowMap] = useState(false); // map opened from the alert screen
  const myBuildingId = mapPreferences?.uid === uid ? mapPreferences.buildingId : null;
  const myFloor = mapPreferences?.uid === uid ? mapPreferences.floor : null;

  // Once: ask for notification permission and save the student id for offline use.
  useEffect(() => {
    setupNotifications();
    if (studentId) saveStudentId(uid, studentId);
    let alive = true;
    setPreferencesReady(false);
    setEditingMap(false);
    loadStudentMapPreferences(uid).then((saved) => {
      if (alive) setMapPreferences(saved ? { ...saved, uid } : null);
    }).catch(() => {
      if (alive) setMapPreferences(null);
    }).finally(() => {
      if (alive) setPreferencesReady(true);
    });
    return () => { alive = false; };
  }, [uid, studentId]);

  // Upload any saved "I'm safe" taps: on start, then every 15 s while waiting.
  useEffect(() => {
    flushQueue(uid);
    const timer = setInterval(async () => {
      if (await hasPending(uid)) flushQueue(uid);
    }, 15000);
    return () => clearInterval(timer);
  }, [uid]);

  const saveMapPreferences = useCallback(async (value) => {
    const saved = await saveStudentMapPreferences(uid, value);
    setMapPreferences({ ...saved, uid });
    setEditingMap(false);
  }, [uid]);

  const chooseBuilding = useCallback(async (id) => {
    try {
      await saveMapPreferences({ buildingId: id, floor: id === myBuildingId ? myFloor : null });
      return true;
    } catch {
      return false;
    }
  }, [saveMapPreferences, myBuildingId, myFloor]);

  const editMapPreferences = useCallback(() => setEditingMap(true), []);

  const ctx = useMemo(
    () => ({ ...alertState, uid, studentId, myBuildingId, myFloor, chooseBuilding, editMapPreferences }),
    [alertState, uid, studentId, myBuildingId, myFloor, chooseBuilding, editMapPreferences]
  );

  const alert = alertState.shownAlert;

  // When the alert ends, forget that the map was open on top of it.
  useEffect(() => {
    if (!alert) setShowMap(false);
  }, [alert]);

  return (
    <StudentContext.Provider value={ctx}>
      <View style={styles.flex}>
        <NavigationContainer theme={navTheme}>
          <Tab.Navigator
            screenOptions={tabOptions(TABS)}
          >
            <Tab.Screen name="Home" component={HomeTab} options={{ title: 'ResQLHS', tabBarLabel: 'Home' }} />
            <Tab.Screen name="Map" component={MapTab} options={{ title: 'Campus map', tabBarLabel: 'Map' }} />
            <Tab.Screen name="Weather" component={WeatherScreen} options={{ title: 'Weather', tabBarLabel: 'Weather' }} />
            <Tab.Screen name="Profile" component={ProfileTab} options={{ title: 'Profile' }} />
            <Tab.Screen name="Alerts" component={AlertsTab} options={{ title: 'Alert history', tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
            <Tab.Screen name="Guide" component={GuideTab} options={{ title: 'Safety guide', tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
          </Tab.Navigator>
        </NavigationContainer>

        {preferencesReady && (editingMap || !mapPreferences?.completed) && !alert ? (
          <View style={StyleSheet.absoluteFill}>
            <StudentMapSetup
              key={uid}
              initialBuildingId={myBuildingId}
              initialFloor={myFloor}
              editing={editingMap}
              onSave={saveMapPreferences}
              onCancel={() => setEditingMap(false)}
            />
          </View>
        ) : null}

        {/* Full-screen alert covers everything (tabs included). */}
        {alert ? (
          <View style={StyleSheet.absoluteFill}>
            {showMap ? (
              <MapScreen initialBuildingId={myBuildingId} initialFloor={myFloor} preferEvacuation={Boolean(myBuildingId)} onSetMyBuilding={chooseBuilding} enableLocation onClose={() => setShowMap(false)} />
            ) : (
              <AlertScreen
                alert={alert}
                uid={uid}
                studentId={studentId}
                offline={alertState.offline}
                myBuildingId={myBuildingId}
                onMap={() => setShowMap(true)}
              />
            )}
          </View>
        ) : null}
      </View>
    </StudentContext.Provider>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
