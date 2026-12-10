// Shared look for the bottom tab bars (student and staff apps).
import { DefaultTheme } from '@react-navigation/native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { colors, type } from './theme';

export const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.background, primary: colors.primary, card: colors.surface, border: colors.border },
};

// icons: { RouteName: [filledIcon, outlineIcon] }
export function tabOptions(icons) {
  return ({ route }) => ({
    headerStyle: { backgroundColor: colors.background, shadowOpacity: 0, elevation: 0, borderBottomWidth: 0 },
    headerTintColor: colors.ink,
    headerTitleStyle: { ...type.heading, color: colors.ink },
    headerTitleAlign: 'left',
    tabBarActiveTintColor: colors.ink,
    tabBarInactiveTintColor: colors.muted,
    tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
    tabBarStyle: { minHeight: 68, paddingTop: 9, backgroundColor: colors.surface, borderTopColor: colors.border },
    tabBarBadgeStyle: { backgroundColor: colors.danger, color: '#fff', fontWeight: '800' },
    tabBarIcon: ({ focused, color }) => <Icon name={(icons[route.name] || ['circle', 'circle-outline'])[focused ? 0 : 1]} size={26} color={color} />,
  });
}
