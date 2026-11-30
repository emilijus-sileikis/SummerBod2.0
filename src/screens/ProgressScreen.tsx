import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../store/useAppStore';
import {
  calc1RM,
  calcWorkoutVolume,
  formatShortDate,
  getExerciseRecords,
  getMuscleVolumeBreakdown,
  toISODate,
} from '../utils/calculations';
import { triggerLightHaptic } from '../utils/haptics';
import { Button, Card, PillTabs, StatTile } from '../components/UI';
import { NumericInput } from '../components/NumericInput';
import { MiniChart, type ChartPoint } from '../components/MiniChart';
import { PlateCalculatorModal } from '../components/PlateCalculatorModal';

type SubTab = 'lifts' | 'body' | 'tools';
type MetricMode = '1rm' | 'weight' | 'volume';

export const ProgressScreen: React.FC = () => {
  const {
    state,
    theme,
    exerciseMap,
    addBodyMetric,
    deleteBodyMetric,
  } = useAppStore();

  const unit = state.settings.unit;
  const hapticsOn = state.settings.vibrateEnabled;

  const [subTab, setSubTab] = useState<SubTab>('lifts');
  const [metricMode, setMetricMode] = useState<MetricMode>('1rm');
  const [exPickerOpen, setExPickerOpen] = useState(false);
  const [plateCalcOpen, setPlateCalcOpen] = useState(false);

  const loggedExercises = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of state.workouts) {
      for (const ex of w.exercises) {
        if (ex.sets.some((s) => s.completed && s.type !== 'warmup')) {
          counts.set(ex.exerciseId, (counts.get(ex.exerciseId) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id, count]) => ({
        id,
        count,
        name: exerciseMap.get(id)?.name || id,
      }));
  }, [state.workouts, exerciseMap]);

  const [selectedExId, setSelectedExId] = useState<string>('');
  const activeExId = selectedExId || loggedExercises[0]?.id || 'ex-bench-bb';
  const activeExName = exerciseMap.get(activeExId)?.name || 'Barbell Bench Press';

  const exerciseChartPoints: ChartPoint[] = useMemo(() => {
    const sorted = [...state.workouts].sort(
      (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );
    const pts: ChartPoint[] = [];

    for (const w of sorted) {
      const ex = w.exercises.find((e) => e.exerciseId === activeExId);
      if (!ex) continue;
      const working = ex.sets.filter((s) => s.completed && s.type !== 'warmup' && s.reps > 0);
      if (working.length === 0) continue;

      let value = 0;
      let sublabel = '';
      if (metricMode === '1rm') {
        let best = 0;
        let bestSet = working[0];
        for (const s of working) {
          const e1 = calc1RM(s.weight, s.reps);
          if (e1 > best) {
            best = e1;
            bestSet = s;
          }
        }
        value = best;
        sublabel = `${bestSet.weight}${unit} × ${bestSet.reps}`;
      } else if (metricMode === 'weight') {
        const bestSet = working.reduce((a, b) => (b.weight > a.weight ? b : a), working[0]);
        value = bestSet.weight;
        sublabel = `${bestSet.reps} reps`;
      } else {
        value = working.reduce((sum, s) => sum + s.weight * s.reps, 0);
        sublabel = `${working.length} sets`;
      }

      pts.push({ label: formatShortDate(w.startedAt), value, sublabel });
    }
    return pts;
  }, [state.workouts, activeExId, metricMode, unit]);

  const activeRecords = useMemo(
    () => getExerciseRecords(activeExId, state.workouts),
    [activeExId, state.workouts]
  );

  // 12-week clean monochrome heatmap
  const heatmapWeeks = useMemo(() => {
    const volByDate = new Map<string, number>();
    for (const w of state.workouts) {
      const key = toISODate(new Date(w.startedAt));
      volByDate.set(key, (volByDate.get(key) || 0) + Math.max(1, calcWorkoutVolume(w)));
    }
    const maxVol = Math.max(1, ...Array.from(volByDate.values()));

    const numWeeks = 12;
    const totalDays = numWeeks * 7;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weeks: Array<Array<{ date: string; level: 0 | 1 | 2 | 3 }>> = [];
    for (let w = 0; w < numWeeks; w++) {
      const col: Array<{ date: string; level: 0 | 1 | 2 | 3 }> = [];
      for (let d = 0; d < 7; d++) {
        const offset = totalDays - 1 - (w * 7 + d);
        const dt = new Date(today);
        dt.setDate(today.getDate() - offset);
        const iso = toISODate(dt);
        const v = volByDate.get(iso) || 0;
        let level: 0 | 1 | 2 | 3 = 0;
        if (v > 0) {
          const r = v / maxVol;
          level = r > 0.66 ? 3 : r > 0.33 ? 2 : 1;
        }
        col.push({ date: iso, level });
      }
      weeks.push(col);
    }
    return weeks;
  }, [state.workouts]);

  const muscleBreakdown = useMemo(
    () => getMuscleVolumeBreakdown(state.workouts, state.exercises, 7),
    [state.workouts, state.exercises]
  );
  const maxMuscleSets = Math.max(1, ...muscleBreakdown.map((m) => m.sets));

  // Simple bodyweight quick log (uses glitch-free NumericInput!)
  const [bmWeight, setBmWeight] = useState<number>(0);
  const [bmWaist, setBmWaist] = useState<number>(0);

  const handleLogBody = () => {
    if (bmWeight <= 0 && bmWaist <= 0) return;
    addBodyMetric({
      date: toISODate(),
      weight: bmWeight > 0 ? bmWeight : undefined,
      waist: bmWaist > 0 ? bmWaist : undefined,
    });
    triggerLightHaptic(hapticsOn);
    setBmWeight(0);
    setBmWaist(0);
  };

  const weightChartPoints: ChartPoint[] = useMemo(
    () =>
      state.bodyMetrics
        .filter((m) => m.weight !== undefined)
        .map((m) => ({
          label: formatShortDate(m.date),
          value: m.weight!,
        })),
    [state.bodyMetrics]
  );

  // 1RM Calculator
  const [calcWeight, setCalcWeight] = useState<number>(unit === 'kg' ? 80 : 185);
  const [calcReps, setCalcReps] = useState<number>(8);
  const est1RM = calc1RM(calcWeight, calcReps);
  const barW = unit === 'kg' ? state.settings.barbellWeightKg : state.settings.barbellWeightLb;
  const roundPlate = (v: number) => {
    const inc = unit === 'kg' ? 2.5 : 5;
    return Math.max(barW, Math.round(v / inc) * inc);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Progress</Text>
        <PillTabs
          value={subTab}
          onChange={setSubTab}
          options={[
            { value: 'lifts', label: 'Lifts' },
            { value: 'body', label: 'Body' },
            { value: 'tools', label: '1RM' },
          ]}
        />
      </View>

      {/* LIFTS */}
      {subTab === 'lifts' && (
        <View style={{ gap: 16 }}>
          {/* Exercise Progression */}
          <Card style={{ padding: 18, gap: 14 }}>
            <View style={styles.rowBetween}>
              <Pressable
                onPress={() => setExPickerOpen(true)}
                style={styles.exDropdown}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                  {activeExName}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.textMuted} />
              </Pressable>

              <PillTabs
                value={metricMode}
                onChange={setMetricMode}
                options={[
                  { value: '1rm', label: '1RM' },
                  { value: 'weight', label: 'Max' },
                  { value: 'volume', label: 'Vol' },
                ]}
              />
            </View>

            <MiniChart
              data={exerciseChartPoints}
              unit={unit}
              emptyText="Log 2+ sessions to plot progress."
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <StatTile
                label="Best 1RM"
                value={activeRecords.best1RM > 0 ? `${activeRecords.best1RM}${unit}` : '—'}
                sub={
                  activeRecords.best1RM > 0 && state.profile.bodyweight && state.profile.bodyweight > 0
                    ? `${(activeRecords.best1RM / state.profile.bodyweight).toFixed(2)}× BW`
                    : undefined
                }
              />
              <StatTile label="Best Set" value={activeRecords.bestSetLabel} />
            </View>
          </Card>

          {/* Consistency Heatmap */}
          <Card style={{ padding: 18, gap: 12 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Consistency</Text>
              <Text style={{ fontSize: 12, color: theme.textDim }}>
                {state.workouts.length} total
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {heatmapWeeks.map((week, wIdx) => (
                  <View key={wIdx} style={{ gap: 5 }}>
                    {week.map((cell) => {
                      const bg =
                        cell.level === 3
                          ? theme.accent
                          : cell.level === 2
                          ? theme.textMuted
                          : cell.level === 1
                          ? theme.textDim
                          : theme.bgSubtle;
                      return (
                        <View
                          key={cell.date}
                          style={[
                            styles.heatCell,
                            {
                              backgroundColor: bg,
                              borderColor: cell.level === 0 ? theme.border : bg,
                              opacity: cell.level === 1 ? 0.5 : cell.level === 2 ? 0.78 : 1,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>

          {/* 7-Day Muscle Sets */}
          {muscleBreakdown.length > 0 && (
            <Card style={{ padding: 18, gap: 12 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Weekly Sets</Text>
              <View style={{ gap: 10 }}>
                {muscleBreakdown.slice(0, 6).map((item) => (
                  <View key={item.muscle}>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>
                        {item.muscle}
                      </Text>
                      <Text style={[styles.monoSm, { color: theme.textMuted }]}>
                        {item.sets}
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: theme.bgSubtle }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            backgroundColor: theme.accent,
                            width: `${Math.min(100, (item.sets / maxMuscleSets) * 100)}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          )}
        </View>
      )}

      {/* BODY */}
      {subTab === 'body' && (
        <View style={{ gap: 16 }}>
          <Card style={{ padding: 18, gap: 12 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Bodyweight</Text>
            <MiniChart
              data={weightChartPoints}
              unit={unit}
              emptyText="Log 2+ weigh-ins to plot your trend."
            />
          </Card>

          <Card style={{ padding: 18, gap: 14 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Log Today</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tinyLabel, { color: theme.textDim }]}>
                  Weight ({unit})
                </Text>
                <NumericInput
                  value={bmWeight}
                  onChangeValue={setBmWeight}
                  allowDecimal
                  allowEmpty
                  min={0}
                  max={400}
                  placeholder="80.0"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tinyLabel, { color: theme.textDim }]}>
                  Waist (cm)
                </Text>
                <NumericInput
                  value={bmWaist}
                  onChangeValue={setBmWaist}
                  allowDecimal
                  allowEmpty
                  min={0}
                  max={200}
                  placeholder="Optional"
                />
              </View>
            </View>
            <Button
              label="Save"
              fullWidth
              disabled={bmWeight <= 0 && bmWaist <= 0}
              onPress={handleLogBody}
            />
          </Card>

          {state.bodyMetrics.length > 0 && (
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {[...state.bodyMetrics].reverse().slice(0, 10).map((m, idx) => (
                <View
                  key={m.id}
                  style={[
                    styles.bodyRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <Text style={[styles.monoSm, { color: theme.textMuted }]}>{m.date}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Text style={[styles.bodyVal, { color: theme.text }]}>
                      {m.weight !== undefined ? `${m.weight} ${unit}` : ''}
                      {m.waist !== undefined ? `  ·  ${m.waist}cm` : ''}
                    </Text>
                    <Pressable onPress={() => deleteBodyMetric(m.id)} style={{ padding: 4 }}>
                      <Ionicons name="close" size={16} color={theme.textDim} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </Card>
          )}
        </View>
      )}

      {/* 1RM & TOOLS */}
      {subTab === 'tools' && (
        <View style={{ gap: 16 }}>
          <Card style={{ padding: 18, gap: 14 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>1RM Estimator</Text>
              <Button
                label="Plates"
                size="xs"
                variant="secondary"
                onPress={() => setPlateCalcOpen(true)}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tinyLabel, { color: theme.textDim }]}>Weight ({unit})</Text>
                <NumericInput
                  value={calcWeight}
                  onChangeValue={setCalcWeight}
                  allowDecimal
                  min={0}
                  max={600}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tinyLabel, { color: theme.textDim }]}>Reps</Text>
                <NumericInput
                  value={calcReps}
                  onChangeValue={setCalcReps}
                  allowDecimal={false}
                  min={1}
                  max={30}
                />
              </View>
            </View>

            <View style={[styles.rmHero, { backgroundColor: theme.bgSubtle }]}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textMuted }}>
                Estimated 1RM
              </Text>
              <Text style={[styles.rmBig, { color: theme.text }]}>
                {est1RM} {unit}
              </Text>
            </View>

            <View style={styles.pctGrid}>
              {[95, 90, 85, 80, 75, 70].map((pct) => (
                <View
                  key={pct}
                  style={[
                    styles.pctTile,
                    { backgroundColor: theme.bgSubtle, borderColor: theme.border },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textDim }}>
                    {pct}%
                  </Text>
                  <Text style={[styles.pctVal, { color: theme.text }]}>
                    {Math.round(est1RM * (pct / 100) * 10) / 10}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <Card style={{ padding: 18, gap: 10 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Warmup Ramp</Text>
            {[
              { label: 'Bar', weight: barW, reps: '10' },
              { label: '50%', weight: roundPlate(calcWeight * 0.5), reps: '6' },
              { label: '70%', weight: roundPlate(calcWeight * 0.7), reps: '4' },
              { label: '85%', weight: roundPlate(calcWeight * 0.85), reps: '2' },
              { label: 'Work', weight: calcWeight, reps: String(calcReps) },
            ].map((step, i) => (
              <View
                key={step.label}
                style={[
                  styles.rampRow,
                  { backgroundColor: i === 4 ? theme.accent : theme.bgSubtle },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: i === 4 ? theme.accentFg : theme.textMuted,
                  }}
                >
                  {step.label}
                </Text>
                <Text
                  style={[
                    styles.monoSm,
                    { color: i === 4 ? theme.accentFg : theme.text },
                  ]}
                >
                  {step.weight} {unit} × {step.reps}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      )}

      {/* Exercise Picker Modal */}
      <Modal
        visible={exPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setExPickerOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.overlay }]}
          onPress={() => setExPickerOpen(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Select Exercise</Text>
              <Pressable onPress={() => setExPickerOpen(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 400 }} contentContainerStyle={{ padding: 12, gap: 6 }}>
              {loggedExercises.map((ex) => (
                <Pressable
                  key={ex.id}
                  onPress={() => {
                    setSelectedExId(ex.id);
                    setExPickerOpen(false);
                  }}
                  style={[
                    styles.pickRow,
                    { backgroundColor: activeExId === ex.id ? theme.accent : theme.bgSubtle },
                  ]}
                >
                  <Text
                    style={{
                      fontWeight: '700',
                      fontSize: 14,
                      color: activeExId === ex.id ? theme.accentFg : theme.text,
                    }}
                  >
                    {ex.name}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      color: activeExId === ex.id ? theme.accentFg : theme.textMuted,
                    }}
                  >
                    {ex.count}×
                  </Text>
                </Pressable>
              ))}
              {state.exercises
                .filter((e) => !loggedExercises.some((l) => l.id === e.id))
                .map((ex) => (
                  <Pressable
                    key={ex.id}
                    onPress={() => {
                      setSelectedExId(ex.id);
                      setExPickerOpen(false);
                    }}
                    style={[
                      styles.pickRow,
                      { backgroundColor: activeExId === ex.id ? theme.accent : theme.bgSubtle },
                    ]}
                  >
                    <Text
                      style={{
                        fontWeight: '600',
                        fontSize: 14,
                        color: activeExId === ex.id ? theme.accentFg : theme.text,
                      }}
                    >
                      {ex.name}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <PlateCalculatorModal
        visible={plateCalcOpen}
        initialWeight={calcWeight}
        onClose={() => setPlateCalcOpen(false)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 110, gap: 18 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -0.8 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  exDropdown: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  monoSm: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heatCell: { width: 18, height: 18, borderRadius: 4, borderWidth: 1 },
  barTrack: { height: 7, borderRadius: 99, overflow: 'hidden', marginTop: 6 },
  barFill: { height: '100%', borderRadius: 99 },
  tinyLabel: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bodyVal: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  rmHero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
  },
  rmBig: { fontSize: 28, fontWeight: '900', fontVariant: ['tabular-nums'] },
  pctGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pctTile: {
    width: '30%',
    flexGrow: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  pctVal: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 },
  rampRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  backdrop: { flex: 1, justifyContent: 'center', padding: 18 },
  modalCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  pickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
  },
});
