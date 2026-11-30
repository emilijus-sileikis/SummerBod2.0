import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NavTab, SplitDay } from '../types';
import { WEEKDAY_LABELS } from '../types';
import { useAppStore } from '../store/useAppStore';
import {
  calculateWeeklyStreak,
  formatDurationCompact,
  formatShortDate,
  getMondayWeekdayIndex,
  startOfWeekMonday,
  toISODate,
} from '../utils/calculations';
import { Button, Card } from '../components/UI';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics';

interface HomeScreenProps {
  onNavigate: (tab: NavTab) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigate }) => {
  const {
    state,
    theme,
    activeProgram,
    exerciseMap,
    startWorkoutFromSplitDay,
    startEmptyWorkout,
    setWorkoutModalOpen,
    toggleTheme,
  } = useAppStore();

  const hapticsOn = state.settings.vibrateEnabled;
  const todayIndex = getMondayWeekdayIndex(new Date());

  // Smart default split day
  const recommendedDay: SplitDay | null = useMemo(() => {
    if (!activeProgram || activeProgram.days.length === 0) return null;
    const sorted = [...state.workouts].sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
    const lastFromProg = sorted.find((w) => w.programId === activeProgram.id && w.splitDayId);
    if (lastFromProg) {
      const lastIdx = activeProgram.days.findIndex((d) => d.id === lastFromProg.splitDayId);
      if (lastIdx >= 0) {
        return activeProgram.days[(lastIdx + 1) % activeProgram.days.length];
      }
    }
    const byWeekday = activeProgram.days.find((d) => d.weekday === todayIndex);
    return byWeekday || activeProgram.days[0];
  }, [activeProgram, state.workouts, todayIndex]);

  const [pickedDayId, setPickedDayId] = useState<string | null>(null);
  const selectedDay =
    activeProgram.days.find((d) => d.id === pickedDayId) || recommendedDay;

  const weekStats = useMemo(() => {
    const monday = startOfWeekMonday(new Date());
    const mondayMs = monday.getTime();
    const daysDone = new Set<string>();
    let count = 0;

    for (const w of state.workouts) {
      if (new Date(w.startedAt).getTime() >= mondayMs) {
        count++;
        daysDone.add(toISODate(new Date(w.startedAt)));
      }
    }

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = toISODate(d);
      return {
        label: WEEKDAY_LABELS[i][0],
        iso,
        done: daysDone.has(iso),
        isToday: i === todayIndex,
      };
    });

    return { count, days };
  }, [state.workouts, todayIndex]);

  const weeklyStreak = useMemo(
    () => calculateWeeklyStreak(state.workouts, state.settings.weeklyGoal),
    [state.workouts, state.settings.weeklyGoal]
  );

  const recentWorkouts = useMemo(
    () =>
      [...state.workouts]
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
        .slice(0, 3),
    [state.workouts]
  );

  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Clean Minimal Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.dateText, { color: theme.textDim }]}>{dateLabel}</Text>
          <Text style={[styles.title, { color: theme.text }]}>Today</Text>
        </View>
        <Pressable
          onPress={() => {
            triggerLightHaptic(hapticsOn);
            toggleTheme();
          }}
          style={[styles.iconCircle, { backgroundColor: theme.bgCard, borderColor: theme.border }]}
          accessibilityLabel="Toggle theme"
        >
          <Ionicons
            name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
            size={18}
            color={theme.text}
          />
        </Pressable>
      </View>

      {/* Single Bold Focus Card */}
      <Card hero style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <Text style={[styles.programLabel, { color: theme.textDim }]}>
            {activeProgram.name}
          </Text>
          <Pressable onPress={() => onNavigate('programs')}>
            <Text style={[styles.editLink, { color: theme.textMuted }]}>Edit</Text>
          </Pressable>
        </View>

        {selectedDay ? (
          <>
            <Text style={[styles.heroTitle, { color: theme.text }]}>{selectedDay.name}</Text>
            <Text style={[styles.heroSubtitle, { color: theme.textMuted }]}>
              {selectedDay.exercises.length} exercises
              {selectedDay.focus ? ` · ${selectedDay.focus}` : ''}
            </Text>

            {/* Clean minimal exercise preview list (max 4 lines, no badge clutter) */}
            {selectedDay.exercises.length > 0 && (
              <View style={styles.previewList}>
                {selectedDay.exercises.slice(0, 4).map((tpl) => {
                  const ex = exerciseMap.get(tpl.exerciseId);
                  return (
                    <View key={tpl.id} style={styles.previewRow}>
                      <Text style={[styles.previewName, { color: theme.text }]} numberOfLines={1}>
                        {ex?.name || 'Exercise'}
                      </Text>
                      <Text style={[styles.previewSets, { color: theme.textDim }]}>
                        {tpl.targetWeight && tpl.targetWeight > 0
                          ? `${tpl.targetWeight}${state.settings.unit} · `
                          : ''}
                        {tpl.targetSets} × {tpl.targetReps}
                      </Text>
                    </View>
                  );
                })}
                {selectedDay.exercises.length > 4 && (
                  <Text style={[styles.moreText, { color: theme.textDim }]}>
                    +{selectedDay.exercises.length - 4} more
                  </Text>
                )}
              </View>
            )}

            <Button
              label={state.activeWorkout ? 'Resume Workout' : `Start ${selectedDay.name}`}
              size="lg"
              fullWidth
              style={{ marginTop: 20 }}
              icon={<Ionicons name="play" size={16} color={theme.accentFg} />}
              onPress={() => {
                triggerMediumHaptic(hapticsOn);
                if (state.activeWorkout) {
                  setWorkoutModalOpen(true);
                } else {
                  startWorkoutFromSplitDay(activeProgram, selectedDay);
                }
              }}
            />
          </>
        ) : (
          <View style={{ gap: 14, marginTop: 12 }}>
            <Text style={{ color: theme.textMuted, fontSize: 14 }}>
              No split days in this program yet.
            </Text>
            <Button label="Create Split" size="lg" fullWidth onPress={() => onNavigate('programs')} />
          </View>
        )}
      </Card>

      {/* Clean Horizontal Split Day Switcher + Freestyle */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayStrip}
      >
        {activeProgram.days.map((day) => {
          const active = selectedDay?.id === day.id;
          return (
            <Pressable
              key={day.id}
              onPress={() => {
                triggerLightHaptic(hapticsOn);
                setPickedDayId(day.id);
              }}
              style={[
                styles.dayChip,
                {
                  backgroundColor: active ? theme.accent : theme.bgCard,
                  borderColor: active ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.dayChipText,
                  { color: active ? theme.accentFg : theme.text },
                ]}
              >
                {day.name}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          onPress={() => {
            triggerLightHaptic(hapticsOn);
            startEmptyWorkout();
          }}
          style={[
            styles.dayChip,
            { backgroundColor: theme.bgCard, borderColor: theme.border },
          ]}
        >
          <Ionicons name="add" size={14} color={theme.textMuted} />
          <Text style={[styles.dayChipText, { color: theme.textMuted }]}>Freestyle</Text>
        </Pressable>
      </ScrollView>

      {/* Clean Week Progress Card */}
      <Card style={styles.weekCard}>
        <View style={styles.weekTop}>
          <View>
            <Text style={[styles.weekBig, { color: theme.text }]}>
              {weekStats.count}
              <Text style={{ color: theme.textDim, fontWeight: '600' }}>
                {' '}
                / {state.settings.weeklyGoal}
              </Text>
            </Text>
            <Text style={[styles.weekLabel, { color: theme.textDim }]}>This week</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.weekBig, { color: theme.text }]}>{weeklyStreak}w</Text>
            <Text style={[styles.weekLabel, { color: theme.textDim }]}>Streak</Text>
          </View>
        </View>

        <View style={styles.dotRow}>
          {weekStats.days.map((d) => (
            <View key={d.iso} style={styles.dotItem}>
              <View
                style={[
                  styles.dotCircle,
                  {
                    backgroundColor: d.done ? theme.accent : 'transparent',
                    borderColor: d.done
                      ? theme.accent
                      : d.isToday
                      ? theme.text
                      : theme.borderStrong,
                  },
                ]}
              >
                {d.done && <Ionicons name="checkmark" size={14} color={theme.accentFg} />}
              </View>
              <Text
                style={[
                  styles.dotDayText,
                  { color: d.isToday ? theme.text : theme.textDim },
                ]}
              >
                {d.label}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Minimal Recent History */}
      {recentWorkouts.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={styles.recentHeader}>
            <Text style={[styles.recentTitle, { color: theme.textMuted }]}>Recent</Text>
            <Pressable onPress={() => onNavigate('history')}>
              <Text style={[styles.editLink, { color: theme.textDim }]}>See all</Text>
            </Pressable>
          </View>

          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {recentWorkouts.map((w, idx) => (
              <Pressable
                key={w.id}
                onPress={() => onNavigate('history')}
                style={[
                  styles.recentRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <View>
                  <Text style={[styles.recentName, { color: theme.text }]}>{w.name}</Text>
                  <Text style={[styles.recentMeta, { color: theme.textDim }]}>
                    {formatShortDate(w.startedAt)}
                  </Text>
                </View>
                <Text style={[styles.recentDur, { color: theme.textMuted }]}>
                  {formatDurationCompact(w.durationSeconds)}
                </Text>
              </Pressable>
            ))}
          </Card>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 110, gap: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  dateText: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -0.8 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: { padding: 22 },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  programLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  editLink: { fontSize: 13, fontWeight: '600' },
  heroTitle: { fontSize: 28, fontWeight: '900', letterSpacing: -0.6 },
  heroSubtitle: { fontSize: 14, marginTop: 4 },
  previewList: { marginTop: 18, gap: 8 },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  previewName: { fontSize: 14, fontWeight: '600', flex: 1 },
  previewSets: { fontSize: 13, fontVariant: ['tabular-nums'] },
  moreText: { fontSize: 12, marginTop: 2 },
  dayStrip: { gap: 8 },
  dayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  dayChipText: { fontSize: 13, fontWeight: '700' },
  weekCard: { padding: 18, gap: 18 },
  weekTop: { flexDirection: 'row', justifyContent: 'space-between' },
  weekBig: { fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] },
  weekLabel: { fontSize: 12, marginTop: 2 },
  dotRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dotItem: { alignItems: 'center', gap: 6 },
  dotCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDayText: { fontSize: 11, fontWeight: '700' },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  recentTitle: { fontSize: 13, fontWeight: '700' },
  recentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  recentName: { fontSize: 15, fontWeight: '700' },
  recentMeta: { fontSize: 12, marginTop: 2 },
  recentDur: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
