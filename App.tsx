import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import type { NavTab } from './src/types';
import { AppProvider, useAppStore } from './src/store/useAppStore';
import { useKeyboardHeight } from './src/hooks/useKeyboardHeight';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProgramsScreen } from './src/screens/ProgramsScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ActiveWorkoutModal } from './src/components/ActiveWorkoutModal';
import { formatDuration } from './src/utils/calculations';
import { triggerLightHaptic } from './src/utils/haptics';

const TABS: Array<{
  id: NavTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'home', label: 'Today', icon: 'home-outline', activeIcon: 'home' },
  { id: 'programs', label: 'Splits', icon: 'layers-outline', activeIcon: 'layers' },
  { id: 'progress', label: 'Progress', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { id: 'history', label: 'History', icon: 'time-outline', activeIcon: 'time' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
];

const MobileShell: React.FC = () => {
  const {
    ready,
    state,
    theme,
    workoutModalOpen,
    setWorkoutModalOpen,
    restTimer,
  } = useAppStore();

  const [tab, setTab] = useState<NavTab>('home');
  const [minimizedElapsed, setMinimizedElapsed] = useState(0);
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const keyboardOpen = keyboardHeight > 0;

  useEffect(() => {
    if (!state.activeWorkout) return;
    const tick = () => {
      setMinimizedElapsed(
        Math.max(
          0,
          Math.floor((Date.now() - new Date(state.activeWorkout!.startedAt).getTime()) / 1000)
        )
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [state.activeWorkout]);

  if (!ready) {
    return (
      <View style={[styles.splash, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.accent} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: theme.bg }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />

      {/* Active Screen — deterministic keyboard clearance on Android edge-to-edge & iOS */}
      <KeyboardAvoidingView
        style={[
          styles.content,
          Platform.OS === 'android' && keyboardOpen && { paddingBottom: keyboardHeight },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {tab === 'home' && <HomeScreen onNavigate={setTab} />}
        {tab === 'programs' && <ProgramsScreen />}
        {tab === 'progress' && <ProgressScreen />}
        {tab === 'history' && <HistoryScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </KeyboardAvoidingView>

      {/* Minimized Active Workout Banner (positioned cleanly above tab bar + Android nav buttons) */}
      {state.activeWorkout && !workoutModalOpen && !keyboardOpen && (
        <Pressable
          onPress={() => setWorkoutModalOpen(true)}
          style={[
            styles.resumePill,
            { backgroundColor: theme.accent, bottom: 74 + insets.bottom },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.resumeTitle, { color: theme.accentFg }]} numberOfLines={1}>
              {state.activeWorkout.name}
            </Text>
            <Text style={[styles.resumeSub, { color: theme.accentFg }]}>
              {formatDuration(minimizedElapsed)}
              {restTimer.active
                ? ` · Rest ${formatDuration(restTimer.remainingSeconds)}`
                : ' · In progress'}
            </Text>
          </View>
          <View style={styles.resumeBadge}>
            <Ionicons name="play" size={12} color={theme.accentFg} />
            <Text style={[styles.resumeBadgeText, { color: theme.accentFg }]}>Resume</Text>
          </View>
        </Pressable>
      )}

      {/* Clean Minimal Bottom Tab Bar (hidden while typing so keyboard never clashes with nav) */}
      {!keyboardOpen && (
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.tabBarWrap,
            { backgroundColor: theme.bgElevated, borderTopColor: theme.border },
          ]}
        >
          <View style={styles.tabBar}>
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    triggerLightHaptic(state.settings.vibrateEnabled);
                    setTab(item.id);
                  }}
                  style={styles.tabBtn}
                  accessibilityLabel={item.label}
                >
                  <Ionicons
                    name={active ? item.activeIcon : item.icon}
                    size={22}
                    color={active ? theme.text : theme.textDim}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: active ? theme.text : theme.textDim,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      )}

      <ActiveWorkoutModal />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <MobileShell />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  root: { flex: 1 },
  content: { flex: 1 },
  resumePill: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 78,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    elevation: 8,
  },
  resumeTitle: { fontSize: 15, fontWeight: '800' },
  resumeSub: { fontSize: 12, opacity: 0.78, fontVariant: ['tabular-nums'], marginTop: 1 },
  resumeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(128,128,128,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  resumeBadgeText: { fontSize: 12, fontWeight: '800' },
  tabBarWrap: { borderTopWidth: 1 },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingBottom: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  tabLabel: { fontSize: 10 },
});
