import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet } from 'react-native';
import { theme } from '@/theme/colors';
import { HomeScreen } from '@/screens/HomeScreen';
import { TimelineScreen } from '@/screens/TimelineScreen';
import { AddMemoryScreen } from '@/screens/AddMemoryScreen';
import { ChatScreen } from '@/screens/ChatScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';

export type TabParamList = {
  Home: undefined;
  Timeline: undefined;
  Add: undefined;
  Chat: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

const iconFor = (name: keyof TabParamList, focused: boolean) => {
  const color = focused ? theme.primary : theme.textFaint;
  const size = 22;
  switch (name) {
    case 'Home':
      return <Ionicons name={focused ? 'home' : 'home-outline'} color={color} size={size} />;
    case 'Timeline':
      return <Ionicons name={focused ? 'book' : 'book-outline'} color={color} size={size} />;
    case 'Add':
      return <Ionicons name={focused ? 'add-circle' : 'add-circle-outline'} color={color} size={28} />;
    case 'Chat':
      return <Ionicons name={focused ? 'chatbubble' : 'chatbubble-outline'} color={color} size={size} />;
    case 'Settings':
      return <Ionicons name={focused ? 'settings' : 'settings-outline'} color={color} size={size} />;
  }
};

export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.bar,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textFaint,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: { height: 54 },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home', tabBarIcon: ({ focused }) => iconFor('Home', focused) }} />
      <Tab.Screen name="Timeline" component={TimelineScreen} options={{ title: 'Timeline', tabBarIcon: ({ focused }) => iconFor('Timeline', focused) }} />
      <Tab.Screen name="Add" component={AddMemoryScreen} options={{ title: 'Add', tabBarIcon: ({ focused }) => iconFor('Add', focused) }} />
      <Tab.Screen name="Chat" component={ChatScreen} options={{ title: 'Ask AI', tabBarIcon: ({ focused }) => iconFor('Chat', focused) }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings', tabBarIcon: ({ focused }) => iconFor('Settings', focused) }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: theme.surface,
    borderTopColor: theme.borderSoft,
    borderTopWidth: 1,
    height: Platform.OS === 'ios' ? 84 : 60,
    paddingBottom: Platform.OS === 'ios' ? 28 : 6,
    paddingTop: 6,
    paddingHorizontal: 4,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
});
