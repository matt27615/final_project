// App.js
// Entry component. Sets up the login gate and navigation:
//   Not logged in:  Login / Register screen
//   Logged in:      bottom tabs  Home | Lines | Props | Entries | Board | Chat
//     Home    stack: Home -> Account
//     Lines   stack: games -> game detail
//     Props   stack: players -> player detail
//     Entries stack: my entries -> entry detail -> edit entry, and the Log form
//     Board   stack: leaderboard -> a user's entries -> entry detail
//     Chat    stack: rooms -> chat room -> shared entry

import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import HomeScreen from './screens/HomeScreen';
import AccountScreen from './screens/AccountScreen';
import LoginScreen from './screens/LoginScreen';
import LinesScreen from './screens/LinesScreen';
import GameDetailScreen from './screens/GameDetailScreen';
import PropsScreen from './screens/PropsScreen';
import PropDetailScreen from './screens/PropDetailScreen';
import EntriesScreen from './screens/EntriesScreen';
import EntryDetailScreen from './screens/EntryDetailScreen';
import EditEntryScreen from './screens/EditEntryScreen';
import LogScreen from './screens/LogScreen';
import LeaderboardScreen from './screens/LeaderboardScreen';
import UserEntriesScreen from './screens/UserEntriesScreen';
import RoomsScreen from './screens/RoomsScreen';
import ChatRoomScreen from './screens/ChatRoomScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { colors } from './theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Dark theme using our own palette
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.card,
    text: colors.text,
    border: colors.border,
    primary: colors.accent,
  },
};

const stackOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.text,
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};

// The Entry detail screen is reachable from three stacks (mine, leaderboard, chat).
const entryDetail = (
  <Stack.Screen name="EntryDetail" component={EntryDetailScreen} options={{ title: 'Entry' }} />
);

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="HomeMain" component={HomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Account' }} />
    </Stack.Navigator>
  );
}

function LinesStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="LinesList" component={LinesScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="GameDetail"
        component={GameDetailScreen}
        options={({ route }) => ({ title: `${route.params.game.away.abbr} @ ${route.params.game.home.abbr}` })}
      />
    </Stack.Navigator>
  );
}

function PropsStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="PropsList" component={PropsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="PropDetail" component={PropDetailScreen} options={({ route }) => ({ title: route.params.player.name })} />
    </Stack.Navigator>
  );
}

function EntriesStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="EntriesList" component={EntriesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="LogForm" component={LogScreen} options={{ title: 'Log a Line' }} />
      {entryDetail}
      <Stack.Screen name="EditEntry" component={EditEntryScreen} options={{ title: 'Edit entry' }} />
    </Stack.Navigator>
  );
}

function BoardStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="BoardMain" component={LeaderboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="UserEntries" component={UserEntriesScreen} options={{ title: 'Entries' }} />
      {entryDetail}
    </Stack.Navigator>
  );
}

function ChatStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="RoomsList" component={RoomsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ChatRoom" component={ChatRoomScreen} options={{ title: 'Chat' }} />
      {entryDetail}
    </Stack.Navigator>
  );
}

// Icon for each tab
const TAB_ICONS = {
  Home: ['home', 'home-outline'],
  Lines: ['swap-horizontal', 'swap-horizontal-outline'],
  Props: ['person', 'person-outline'],
  Entries: ['list', 'list-outline'],
  Board: ['trophy', 'trophy-outline'],
  Chat: ['chatbubbles', 'chatbubbles-outline'],
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11 },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={TAB_ICONS[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Lines" component={LinesStack} />
      <Tab.Screen name="Props" component={PropsStack} />
      <Tab.Screen name="Entries" component={EntriesStack} />
      <Tab.Screen name="Board" component={BoardStack} />
      <Tab.Screen name="Chat" component={ChatStack} />
    </Tab.Navigator>
  );
}

// Decides between the splash spinner, the login screen and the main app.
function Root() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }
  return user ? <MainTabs /> : <LoginScreen />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer theme={navTheme}>
          <StatusBar style="light" />
          <Root />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
