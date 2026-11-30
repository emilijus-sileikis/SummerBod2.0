import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../store/useAppStore';
import {
  calcWorkoutVolume,
  formatDurationCompact,
  formatShortDate,
  formatVolume,
} from '../utils/calculations';
import { triggerMediumHaptic } from '../utils/haptics';
import { Badge, Button, Card } from '../components/UI';

export const HistoryScreen: React.FC = () => {
  const { state, theme, exerciseMap, deleteWorkout, startRepeatWorkout } = useAppStore();
  const unit = state.settings.unit;
  const hapticsOn = state.settings.vibrateEnabled;

  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...state.workouts].sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
    if (!q) return sorted;
    return sorted.filter((w) => {
      if (w.name.toLowerCase().includes(q)) return true;
      return w.exercises.some((ex) =>
        (exerciseMap.get(ex.exerciseId)?.name || '').toLowerCase().includes(q)
      );
    });
  }, [state.workouts, search, exerciseMap]);

  const confirmDelete = (workoutId: string) => {
    if (Platform.OS === 'web') {
      deleteWorkout(workoutId);
      return;
    }
    Alert.alert('Delete Workout?', 'Remove this session from history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteWorkout(workoutId) },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>History</Text>
        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textDim }}>
          {state.workouts.length}
        </Text>
      </View>

      {state.workouts.length > 0 && (
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: theme.bgCard, borderColor: theme.border },
          ]}
        >
          <Ionicons name="search" size={16} color={theme.textDim} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search workouts or exercises..."
            placeholderTextColor={theme.textDim}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={theme.textDim} />
            </Pressable>
          )}
        </View>
      )}

      {filtered.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: theme.textMuted }]}>
            {state.workouts.length === 0 ? 'No workouts logged yet' : 'No matches'}
          </Text>
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {filtered.map((w) => {
            const isExpanded = expandedId === w.id;
            const vol = calcWorkoutVolume(w);
            const prCount = w.exercises.reduce(
              (s, e) => s + e.sets.filter((st) => st.prTypes && st.prTypes.length > 0).length,
              0
            );

            return (
              <Card key={w.id} style={styles.card}>
                <Pressable
                  onPress={() => setExpandedId(isExpanded ? null : w.id)}
                  style={styles.cardTop}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={[styles.wName, { color: theme.text }]}>{w.name}</Text>
                      {prCount > 0 && <Badge solid label={`${prCount} PR`} />}
                    </View>
                    <Text style={[styles.wMeta, { color: theme.textDim }]}>
                      {formatShortDate(w.startedAt)} · {formatDurationCompact(w.durationSeconds)} ·{' '}
                      {formatVolume(vol, unit)}
                    </Text>
                  </View>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={theme.textDim}
                  />
                </Pressable>

                {isExpanded && (
                  <View style={[styles.expandedBox, { borderTopColor: theme.border }]}>
                    {w.notes ? (
                      <Text style={{ fontSize: 13, color: theme.textMuted }}>{w.notes}</Text>
                    ) : null}

                    {w.exercises.map((ex) => {
                      const info = exerciseMap.get(ex.exerciseId);
                      const doneSets = ex.sets.filter((s) => s.completed);
                      return (
                        <View key={ex.id} style={{ gap: 4 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>
                            {info?.name || 'Exercise'}
                          </Text>
                          {doneSets.map((s, idx) => (
                            <View key={s.id} style={styles.setLine}>
                              <Text style={[styles.setText, { color: theme.textMuted }]}>
                                {idx + 1}.  {s.weight} {unit} × {s.reps}
                              </Text>
                              {s.prTypes && s.prTypes.length > 0 && <Badge solid label="PR" />}
                            </View>
                          ))}
                        </View>
                      );
                    })}

                    <View style={styles.cardFooter}>
                      <Button
                        label="Repeat"
                        size="xs"
                        variant="secondary"
                        onPress={() => {
                          triggerMediumHaptic(hapticsOn);
                          startRepeatWorkout(w);
                        }}
                      />
                      <Button
                        label="Delete"
                        size="xs"
                        variant="danger"
                        onPress={() => confirmDelete(w.id)}
                      />
                    </View>
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 110, gap: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -0.8 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  emptyCard: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 14, fontWeight: '600' },
  card: { padding: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  wName: { fontSize: 16, fontWeight: '800' },
  wMeta: { fontSize: 12, marginTop: 3, fontVariant: ['tabular-nums'] },
  expandedBox: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, gap: 12 },
  setLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  setText: { fontSize: 13, fontVariant: ['tabular-nums'] },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
