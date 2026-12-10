// Staff screens: bottom tabs (Command, Students, Suggestions, Map, Profile).
// The Command tab shows a red badge while an alert is active.
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MapScreen } from '../map';
import { navTheme, tabOptions } from '../navigation';
import { StaffProvider, useStaff } from './StaffData';
import CommandTab from './CommandTab';
import StudentsTab from './StudentsTab';
import SuggestionsTab from './SuggestionsTab';
import StaffProfileTab from './StaffProfileTab';
import WeatherScreen from '../screens/WeatherScreen';

const Tab = createBottomTabNavigator();

const TABS = {
  Command: ['bell-alert', 'bell-alert-outline'],
  Students: ['account-group', 'account-group-outline'],
  Suggestions: ['lightbulb-on', 'lightbulb-on-outline'],
  Map: ['map', 'map-outline'],
  Profile: ['account', 'account-outline'],
  Weather: ['weather-partly-rainy', 'weather-partly-cloudy'],
};

function MapTab() {
  return <MapScreen hideHeader />;
}

// Inside the provider so it can read the live alert for the badge.
function StaffTabs() {
  const { alert } = useStaff();
  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator screenOptions={tabOptions(TABS)}>
        <Tab.Screen name="Command" component={CommandTab} options={{ title: 'Response', tabBarBadge: alert ? '!' : undefined }} />
        <Tab.Screen name="Students" component={StudentsTab} options={{ title: 'Roster' }} />
        <Tab.Screen name="Suggestions" component={SuggestionsTab} options={{ title: 'Earthquake reports', tabBarLabel: 'Reports' }} />
        <Tab.Screen name="Map" component={MapTab} options={{ title: 'Campus map', tabBarLabel: 'Map' }} />
        <Tab.Screen name="Profile" component={StaffProfileTab} options={{ title: 'Profile' }} />
        <Tab.Screen name="Weather" component={WeatherScreen} options={{ title: 'Weather', tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function StaffApp() {
  return (
    <StaffProvider>
      <StaffTabs />
    </StaffProvider>
  );
}
