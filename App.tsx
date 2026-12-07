import React, { useEffect, useRef, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, useNavigationContainerRef, type ParamListBase } from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PostHogProvider, usePostHog } from 'posthog-react-native';

import TodayScreen from './src/screens/TodayScreen';
import PlanningScreen from './src/screens/PlanningScreen';
import TasksScreen from './src/screens/TasksScreen';
import FoodScreen from './src/screens/FoodScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import { getSavedUrl } from './src/services/storage';
import { useThemeColors } from './src/theme/colors';
import MailsScreen from './src/screens/MailsScreen';




const Tab = createMaterialTopTabNavigator();


// On sépare la navigation dans un sous-composant pour pouvoir utiliser useSafeAreaInsets()
function MainTabs({ onOpenOnboarding }: { onOpenOnboarding: () => void }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets(); // Récupère la hauteur exacte de la barre système en bas de l'iPhone

  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      screenOptions={({ route }) => ({
        swipeEnabled: route.name !== 'Planning',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIndicatorStyle: {
          backgroundColor: colors.primary,
          height: 3,
          top: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          textTransform: 'none',
          marginTop: 2,
        },
        // C'est ici que la couleur et la hauteur de la barre du bas sont contrôlées :
        tabBarStyle: {
          backgroundColor: colors.card, // Noir sombre (#121214) en mode nuit, blanc en mode jour
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 6,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'today';

          if (route.name === 'Accueil') {
            iconName = focused ? 'flash' : 'flash-outline';
          } else if (route.name === 'Planning') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'Devoirs') {
            iconName = focused ? 'checkbox' : 'checkbox-outline';
          } else if (route.name === 'Midi') {
            iconName = focused ? 'restaurant' : 'restaurant-outline';
          }

          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Accueil">{() => <TodayScreen onOpenOnboarding={onOpenOnboarding} />}</Tab.Screen>
      <Tab.Screen name="Planning" component={PlanningScreen} />
      <Tab.Screen name="Devoirs" component={TasksScreen} />
      <Tab.Screen name="Mails" component={MailsScreen} options={{ title: 'Mails' }}/>
      <Tab.Screen name="Midi" component={FoodScreen} />
    </Tab.Navigator>
  );
}

function AppContent() {
  const posthog = usePostHog();
  const navigationRef = useNavigationContainerRef<ParamListBase>();
  const lastScreenName = useRef<string | undefined>(undefined);
  const scheme = useColorScheme();
  const colors = useThemeColors();
  const [isReady, setIsReady] = useState(false);
  const [hasUrl, setHasUrl] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
  posthog?.register({
    platform_type: Platform.OS === 'web' ? 'pwa' : Platform.OS,
  });
}, [posthog]);

  const captureCurrentScreen = () => {
    const screenName = navigationRef.getCurrentRoute()?.name;
    if (screenName && screenName !== lastScreenName.current) {
      posthog.screen(screenName);
      lastScreenName.current = screenName;
    }
  };

  useEffect(() => {
    getSavedUrl().then((url) => {
      setHasUrl(!!url);
      setIsReady(true);
    });
  }, []);

  useEffect(() => {
    if (isReady && (!hasUrl || showOnboarding)) {
      posthog.screen('Onboarding');
    }
  }, [hasUrl, isReady, posthog, showOnboarding]);

  if (!isReady) return null;

  // Thème global pour éliminer tout fond blanc résiduel derrière les onglets
  const navTheme = scheme === 'dark'
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background, card: colors.card } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.background, card: colors.card } };

  return (
    <SafeAreaProvider style={{ backgroundColor: colors.background }}>
      <StatusBar style="auto" />
      {!hasUrl || showOnboarding ? (
        <OnboardingScreen
          onComplete={() => {
            setHasUrl(true);
            setShowOnboarding(false);
          }}
          onClose={hasUrl ? () => setShowOnboarding(false) : undefined}
        />
      ) : (
        <NavigationContainer
          ref={navigationRef}
          theme={navTheme}
          onReady={captureCurrentScreen}
          onStateChange={captureCurrentScreen}
        >
          <MainTabs onOpenOnboarding={() => setShowOnboarding(true)} />
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <PostHogProvider
      projectToken="phc_pkFvpw8kXLUxMSig4mG5cnHc87dKKNsBgCsinVgNJVSz"
      options={{
        host: 'https://eu.i.posthog.com',
        customStorage: AsyncStorage,
      }}
      autocapture={{ captureScreens: false }}
    >
      <AppContent />
    </PostHogProvider>
  );
}