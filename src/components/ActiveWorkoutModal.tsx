import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import type { Exercise, LoggedExercise, SetType } from '../types';
import { useAppStore } from '../store/useAppStore';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import {
  calcCompletedWorkingSets,
  calcWorkoutVolume,
  findExistingExerciseTemplate,
  formatDuration,
  formatVolume,
  getLastExerciseSets,
  parseNumericReps,
  uid,
} from '../utils/calculations';
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSuccessHaptic,
} from '../utils/haptics';
import { Badge, Button, Card, StatTile } from './UI';
import { NumericInput } from './NumericInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { PlateCalculatorModal } from './PlateCalculatorModal';

const SET_TYPE_CYCLE: SetType[] = ['normal', 'warmup', 'drop', 'failure'];
const REST_PRESETS = [45, 60, 90, 120, 150, 180];

export const ActiveWorkoutModal: React.FC = () => {
  const {
    state,
    theme,
    exerciseMap,
    workoutModalOpen,
    setWorkoutModalOpen,
    restTimer,
    startRestTimer,
    adjustRestTimer,
    stopRestTimer,
    updateActiveWorkout,
    toggleSetCompleted,
    finishActiveWorkout,
    discardActiveWorkout,
    updateExercisePinnedNote,
  } = useAppStore();

  const workout = state.activeWorkout;
  const unit = state.settings.unit;
  const showRPE = state.settings.showRPE;
  const hapticsOn = state.settings.vibrateEnabled;

  const [elapsedSec, setElapsedSec] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [plateCalc, setPlateCalc] = useState<{ open: boolean; weight: number }>({
    open: false,
    weight: unit === 'kg' ? 60 : 135,
  });
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [finishNotes, setFinishNotes] = useState('');
  const [syncTemplate, setSyncTemplate] = useState(false);
  const [menuExId, setMenuExId] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const keyboardOpen = keyboardHeight > 0;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (workout && workoutModalOpen) {
      activateKeepAwakeAsync('active-workout').catch(() => {});
      return () => {
        deactivateKeepAwake('active-workout').catch(() => {});
      };
    }
  }, [workout, workoutModalOpen]);

  useEffect(() => {
    if (!workout) return;
    const tick = () => {
      setElapsedSec(
        Math.max(0, Math.floor((Date.now() - new Date(workout.startedAt).getTime()) / 1000))
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [workout]);

  const totalVolume = useMemo(() => (workout ? calcWorkoutVolume(workout) : 0), [workout]);
  const completedSets = useMemo(
    () => (workout ? calcCompletedWorkingSets(workout) : 0),
    [workout]
  );
  const prCount = useMemo(() => {
    if (!workout) return 0;
    return workout.exercises.reduce(
      (sum, ex) =>
        sum + ex.sets.filter((s) => s.completed && s.prTypes && s.prTypes.length > 0).length,
      0
    );
  }, [workout]);

  if (!workout) return null;

  const menuExercise = workout.exercises.find((e) => e.id === menuExId) || null;
  const menuExerciseIdx = menuExercise
    ? workout.exercises.findIndex((e) => e.id === menuExercise.id)
    : -1;
  const menuExerciseInfo = menuExercise ? exerciseMap.get(menuExercise.exerciseId) : null;

  const handleAddExercise = (exercise: Exercise) => {
    const existingTpl = findExistingExerciseTemplate(
      exercise.id,
      state.programs,
      workout.programId || state.activeProgramId
    );
    const lastSets = getLastExerciseSets(exercise.id, state.workouts);
    const seed = lastSets[0];

    const setCount = existingTpl ? Math.max(1, existingTpl.targetSets) : 3;
    const defaultReps = existingTpl
      ? parseNumericReps(existingTpl.targetReps, 12)
      : seed
      ? seed.reps
      : 12;
    const defaultWeight =
      existingTpl?.targetWeight && existingTpl.targetWeight > 0
        ? existingTpl.targetWeight
        : seed
        ? seed.weight
        : 0;
    const defaultRest =
      existingTpl?.restSeconds || exercise.defaultRestSeconds || state.settings.defaultRestSeconds;

    const newLogged: LoggedExercise = {
      id: uid('le'),
      exerciseId: exercise.id,
      restSeconds: defaultRest,
      sets: Array.from({ length: setCount }, () => ({
        id: uid('set'),
        type: 'normal' as SetType,
        weight: defaultWeight,
        reps: defaultReps,
        completed: false,
      })),
    };
    updateActiveWorkout((w) => ({
      ...w,
      exercises: [...w.exercises, newLogged],
    }));
  };

  const handleAddSet = (loggedExId: string) => {
    triggerLightHaptic(hapticsOn);
    updateActiveWorkout((w) => ({
      ...w,
      exercises: w.exercises.map((ex) => {
        if (ex.id !== loggedExId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: uid('set'),
              type: 'normal',
              weight: last ? last.weight : 0,
              reps: last ? last.reps : 12,
              completed: false,
            },
          ],
        };
      }),
    }));
  };

  const handleRemoveLastSet = (loggedExId: string) => {
    updateActiveWorkout((w) => ({
      ...w,
      exercises: w.exercises.map((ex) => {
        if (ex.id !== loggedExId || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.slice(0, -1) };
      }),
    }));
  };

  const handleUpdateSet = (
    loggedExId: string,
    setId: string,
    patch: { weight?: number; reps?: number; rpe?: number | undefined; type?: SetType }
  ) => {
    updateActiveWorkout((w) => ({
      ...w,
      exercises: w.exercises.map((ex) =>
        ex.id !== loggedExId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
      ),
    }));
  };

  const handleToggleCheck = (loggedExId: string, setId: string) => {
    const res = toggleSetCompleted(loggedExId, setId);
    if (!res) return;
    if (res.completed) {
      if (res.prTypes.length > 0) {
        triggerSuccessHaptic(hapticsOn);
      } else {
        triggerMediumHaptic(hapticsOn);
      }
      startRestTimer(res.restSeconds, res.exerciseName);
    } else {
      triggerLightHaptic(hapticsOn);
    }
  };

  const handleMoveExercise = (index: number, dir: -1 | 1) => {
    updateActiveWorkout((w) => {
      const next = index + dir;
      if (next < 0 || next >= w.exercises.length) return w;
      const arr = [...w.exercises];
      const [item] = arr.splice(index, 1);
      arr.splice(next, 0, item);
      return { ...w, exercises: arr };
    });
  };

  const handleRemoveExercise = (loggedExId: string) => {
    setMenuExId(null);
    updateActiveWorkout((w) => ({
      ...w,
      exercises: w.exercises.filter((e) => e.id !== loggedExId),
    }));
  };

  const handleCycleSetType = (loggedExId: string, setId: string, current: SetType) => {
    triggerLightHaptic(hapticsOn);
    const next = SET_TYPE_CYCLE[(SET_TYPE_CYCLE.indexOf(current) + 1) % SET_TYPE_CYCLE.length];
    handleUpdateSet(loggedExId, setId, { type: next });
  };

  const getSetBadgeLabel = (sets: LoggedExercise['sets'], idx: number) => {
    const set = sets[idx];
    if (set.type === 'warmup') return 'W';
    if (set.type === 'drop') return 'D';
    if (set.type === 'failure') return 'F';
    let count = 0;
    for (let i = 0; i <= idx; i++) {
      if (sets[i].type !== 'warmup') count++;
    }
    return String(count);
  };

  const confirmDiscard = () => {
    if (Platform.OS === 'web') {
      discardActiveWorkout();
      return;
    }
    Alert.alert('Discard Workout?', 'Your logged sets from this session will be lost.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: discardActiveWorkout },
    ]);
  };

  const restPct =
    restTimer.totalSeconds > 0
      ? Math.max(0, Math.min(100, (restTimer.remainingSeconds / restTimer.totalSeconds) * 100))
      : 0;

  return (
    <Modal
      visible={workoutModalOpen}
      animationType="slide"
      onRequestClose={() => setWorkoutModalOpen(false)}
    >
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        {/* Clean Minimal Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: theme.bgElevated, borderBottomColor: theme.border },
          ]}
        >
          <Pressable
            onPress={() => setWorkoutModalOpen(false)}
            style={styles.iconBtn}
            accessibilityLabel="Minimize"
          >
            <Ionicons name="chevron-down" size={22} color={theme.text} />
          </Pressable>

          <View style={{ flex: 1, marginHorizontal: 8 }}>
            <TextInput
              value={workout.name}
              onChangeText={(txt) => updateActiveWorkout((w) => ({ ...w, name: txt }))}
              style={[styles.titleInput, { color: theme.text }]}
              placeholder="Workout"
              placeholderTextColor={theme.textDim}
            />
            <Text style={[styles.timerText, { color: theme.textMuted }]}>
              {formatDuration(elapsedSec)} · {completedSets} sets
              {prCount > 0 ? ` · ${prCount} PR` : ''}
            </Text>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              onPress={() =>
                setPlateCalc({ open: true, weight: unit === 'kg' ? 60 : 135 })
              }
              style={styles.iconBtn}
              accessibilityLabel="Plate calculator"
            >
              <Ionicons name="calculator-outline" size={20} color={theme.textMuted} />
            </Pressable>
            <Button
              label="Finish"
              size="sm"
              onPress={() => {
                setFinishNotes(workout.notes || '');
                setFinishModalOpen(true);
              }}
            />
          </View>
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollBody,
              {
                paddingBottom: keyboardOpen
                  ? keyboardHeight + 56
                  : restTimer.active
                  ? 150 + insets.bottom
                  : 60 + insets.bottom,
              },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {workout.exercises.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>Empty Workout</Text>
                <Button
                  label="Add Exercise"
                  onPress={() => setPickerOpen(true)}
                  icon={<Ionicons name="add" size={16} color={theme.accentFg} />}
                />
              </Card>
            ) : (
              workout.exercises.map((loggedEx) => {
                const info = exerciseMap.get(loggedEx.exerciseId);
                const lastSets = getLastExerciseSets(loggedEx.exerciseId, state.workouts);
                const pinnedNote = info?.pinnedNote || loggedEx.note || '';

                return (
                  <Card key={loggedEx.id} style={styles.exCard}>
                    {/* Clean Exercise Header — just Title + Rest + Single ··· Menu */}
                    <View style={styles.exHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.exName, { color: theme.text }]}>
                          {info?.name || 'Exercise'}
                        </Text>
                        {pinnedNote ? (
                          <Text
                            style={[styles.cueText, { color: theme.textDim }]}
                            numberOfLines={1}
                          >
                            {pinnedNote}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => setMenuExId(loggedEx.id)}
                        style={styles.moreBtn}
                        accessibilityLabel="Exercise options"
                      >
                        <Ionicons name="ellipsis-horizontal" size={20} color={theme.textMuted} />
                      </Pressable>
                    </View>

                    {/* Spacious Set Grid Header */}
                    <View style={styles.setRow}>
                      <Text style={[styles.colHeader, styles.colSet, { color: theme.textDim }]}>
                        SET
                      </Text>
                      <Text style={[styles.colHeader, styles.colPrev, { color: theme.textDim }]}>
                        PREV
                      </Text>
                      <Text style={[styles.colHeader, styles.colNumHeader, { color: theme.textDim }]}>
                        {unit.toUpperCase()}
                      </Text>
                      <Text style={[styles.colHeader, styles.colNumHeader, { color: theme.textDim }]}>
                        REPS
                      </Text>
                      {showRPE && (
                        <Text style={[styles.colHeader, styles.colRpeHeader, { color: theme.textDim }]}>
                          RPE
                        </Text>
                      )}
                      <View style={styles.colDone} />
                    </View>

                    {/* Set Rows */}
                    {loggedEx.sets.map((set, sIdx) => {
                      const prevSet = lastSets[sIdx];
                      const hasPR = set.completed && set.prTypes && set.prTypes.length > 0;
                      const isFailure = set.type === 'failure';
                      const isWarmup = set.type === 'warmup';

                      return (
                        <View key={set.id} style={{ marginTop: 6 }}>
                          <View
                            style={[
                              styles.setRow,
                              styles.setDataRow,
                              set.completed && { backgroundColor: theme.completedBg },
                            ]}
                          >
                            <Pressable
                              onPress={() => handleCycleSetType(loggedEx.id, set.id, set.type)}
                              style={[
                                styles.setBadgeBtn,
                                {
                                  backgroundColor: isFailure ? theme.accent : theme.bgSubtle,
                                  borderColor: isFailure
                                    ? theme.accent
                                    : isWarmup
                                    ? theme.border
                                    : theme.borderStrong,
                                  borderStyle: isWarmup ? 'dashed' : 'solid',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.setBadgeText,
                                  {
                                    color: isFailure
                                      ? theme.accentFg
                                      : isWarmup
                                      ? theme.textDim
                                      : theme.text,
                                  },
                                ]}
                              >
                                {getSetBadgeLabel(loggedEx.sets, sIdx)}
                              </Text>
                            </Pressable>

                            <Pressable
                              style={styles.colPrev}
                              disabled={!prevSet}
                              onPress={() => {
                                if (!prevSet) return;
                                triggerLightHaptic(hapticsOn);
                                handleUpdateSet(loggedEx.id, set.id, {
                                  weight: prevSet.weight,
                                  reps: prevSet.reps,
                                });
                              }}
                            >
                              <Text
                                style={[
                                  styles.prevText,
                                  { color: prevSet ? theme.textMuted : theme.textDim },
                                ]}
                                numberOfLines={1}
                              >
                                {prevSet ? `${prevSet.weight}×${prevSet.reps}` : '—'}
                              </Text>
                            </Pressable>

                            <NumericInput
                              value={set.weight}
                              allowDecimal
                              allowEmpty
                              min={0}
                              max={999}
                              placeholder="0"
                              style={styles.colNum}
                              onChangeValue={(val) =>
                                handleUpdateSet(loggedEx.id, set.id, { weight: val })
                              }
                            />

                            <NumericInput
                              value={set.reps}
                              allowDecimal={false}
                              allowEmpty
                              min={0}
                              max={200}
                              placeholder="0"
                              style={styles.colNum}
                              onChangeValue={(val) =>
                                handleUpdateSet(loggedEx.id, set.id, { reps: val })
                              }
                            />

                            {showRPE && (
                              <NumericInput
                                value={set.rpe}
                                allowDecimal
                                allowEmpty
                                min={5}
                                max={10}
                                placeholder="—"
                                style={styles.colRpe}
                                onEmpty={() =>
                                  handleUpdateSet(loggedEx.id, set.id, { rpe: undefined })
                                }
                                onChangeValue={(val) =>
                                  handleUpdateSet(loggedEx.id, set.id, { rpe: val })
                                }
                              />
                            )}

                            <Pressable
                              onPress={() => handleToggleCheck(loggedEx.id, set.id)}
                              style={[
                                styles.checkBtn,
                                {
                                  backgroundColor: set.completed ? theme.accent : theme.bgSubtle,
                                  borderColor: set.completed ? theme.accent : theme.borderStrong,
                                },
                              ]}
                              accessibilityLabel="Complete set"
                            >
                              <Ionicons
                                name="checkmark"
                                size={18}
                                color={set.completed ? theme.accentFg : theme.textDim}
                              />
                            </Pressable>
                          </View>

                          {hasPR && (
                            <View style={styles.prRow}>
                              <Badge solid label="★ NEW PR" />
                            </View>
                          )}
                        </View>
                      );
                    })}

                    <Pressable
                      onPress={() => handleAddSet(loggedEx.id)}
                      style={[
                        styles.addSetBtn,
                        { backgroundColor: theme.bgSubtle },
                      ]}
                    >
                      <Ionicons name="add" size={15} color={theme.text} />
                      <Text style={[styles.addSetText, { color: theme.text }]}>Add Set</Text>
                    </Pressable>
                  </Card>
                );
              })
            )}

            <View style={styles.bottomActions}>
              <Button
                label="Add Exercise"
                variant="secondary"
                onPress={() => setPickerOpen(true)}
                style={{ flex: 1 }}
                icon={<Ionicons name="add" size={16} color={theme.text} />}
              />
              <Button label="Discard" variant="danger" onPress={confirmDiscard} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Floating Rest Timer Bar — clears Android 3-button / gesture nav bar cleanly */}
        {restTimer.active && !keyboardOpen && (
          <View
            style={[
              styles.restBar,
              {
                backgroundColor: theme.accent,
                bottom: Math.max(insets.bottom, 16) + 14,
              },
            ]}
          >
            <View style={styles.restTopRow}>
              <View style={styles.restLeft}>
                <Text style={[styles.restCountdown, { color: theme.accentFg }]}>
                  {formatDuration(restTimer.remainingSeconds)}
                </Text>
                <Text style={[styles.restSub, { color: theme.accentFg }]} numberOfLines={1}>
                  {restTimer.exerciseName}
                </Text>
              </View>

              <View style={styles.restControls}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic(hapticsOn);
                    adjustRestTimer(-15);
                  }}
                  style={styles.restCtrlBtn}
                >
                  <Text style={[styles.restCtrlText, { color: theme.accentFg }]}>-15s</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic(hapticsOn);
                    adjustRestTimer(15);
                  }}
                  style={styles.restCtrlBtn}
                >
                  <Text style={[styles.restCtrlText, { color: theme.accentFg }]}>+15s</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic(hapticsOn);
                    stopRestTimer();
                  }}
                  style={[styles.restCtrlBtn, { backgroundColor: 'rgba(128,128,128,0.34)' }]}
                >
                  <Text style={[styles.restCtrlText, { color: theme.accentFg }]}>Skip</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.restTrack}>
              <View
                style={[
                  styles.restFill,
                  { width: `${restPct}%`, backgroundColor: theme.accentFg },
                ]}
              />
            </View>
          </View>
        )}

        {/* Clean Exercise Options Sheet (replaces 6 tiny icons per card) */}
        <Modal
          visible={menuExercise !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuExId(null)}
        >
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            <Pressable
              style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}
              onPress={() => setMenuExId(null)}
            >
            {menuExercise && (
              <Pressable
                style={[
                  styles.modalCard,
                  { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
                ]}
                onPress={() => {}}
              >
                <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.modalTitle, { color: theme.text }]} numberOfLines={1}>
                    {menuExerciseInfo?.name || 'Exercise'}
                  </Text>
                  <Pressable onPress={() => setMenuExId(null)}>
                    <Ionicons name="close" size={22} color={theme.text} />
                  </Pressable>
                </View>

                <View style={styles.modalBody}>
                  <View>
                    <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Rest Timer</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {REST_PRESETS.map((sec) => {
                        const active = menuExercise.restSeconds === sec;
                        return (
                          <Pressable
                            key={sec}
                            onPress={() => {
                              triggerLightHaptic(hapticsOn);
                              updateActiveWorkout((w) => ({
                                ...w,
                                exercises: w.exercises.map((e) =>
                                  e.id === menuExercise.id ? { ...e, restSeconds: sec } : e
                                ),
                              }));
                            }}
                            style={[
                              styles.restChip,
                              {
                                backgroundColor: active ? theme.accent : theme.bgSubtle,
                                borderColor: active ? theme.accent : theme.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.restChipText,
                                { color: active ? theme.accentFg : theme.text },
                              ]}
                            >
                              {sec}s
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View>
                    <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                      Pinned Note
                    </Text>
                    <TextInput
                      style={[
                        styles.noteInput,
                        {
                          backgroundColor: theme.bgSubtle,
                          borderColor: theme.border,
                          color: theme.text,
                        },
                      ]}
                      placeholder="Seat height, grip, cue..."
                      placeholderTextColor={theme.textDim}
                      value={menuExerciseInfo?.pinnedNote || menuExercise.note || ''}
                      onChangeText={(txt) => {
                        if (menuExerciseInfo) updateExercisePinnedNote(menuExerciseInfo.id, txt);
                        updateActiveWorkout((w) => ({
                          ...w,
                          exercises: w.exercises.map((ex) =>
                            ex.id === menuExercise.id ? { ...ex, note: txt } : ex
                          ),
                        }));
                      }}
                    />
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {menuExercise.sets.length > 1 && (
                      <Button
                        label="Remove Last Set"
                        size="sm"
                        variant="secondary"
                        onPress={() => handleRemoveLastSet(menuExercise.id)}
                      />
                    )}
                    {menuExerciseInfo?.equipment === 'Barbell' && (
                      <Button
                        label="Plates"
                        size="sm"
                        variant="secondary"
                        onPress={() => {
                          const w =
                            menuExercise.sets[menuExercise.sets.length - 1]?.weight ||
                            (unit === 'kg' ? 60 : 135);
                          setMenuExId(null);
                          setPlateCalc({ open: true, weight: w });
                        }}
                      />
                    )}
                    {menuExerciseIdx > 0 && (
                      <Button
                        label="Move Up"
                        size="sm"
                        variant="secondary"
                        onPress={() => handleMoveExercise(menuExerciseIdx, -1)}
                      />
                    )}
                    {menuExerciseIdx < workout.exercises.length - 1 && (
                      <Button
                        label="Move Down"
                        size="sm"
                        variant="secondary"
                        onPress={() => handleMoveExercise(menuExerciseIdx, 1)}
                      />
                    )}
                  </View>

                  <Button
                    label="Remove Exercise"
                    size="sm"
                    variant="danger"
                    fullWidth
                    onPress={() => handleRemoveExercise(menuExercise.id)}
                  />
                </View>
              </Pressable>
            )}
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>

        <ExercisePickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={handleAddExercise}
        />

        <PlateCalculatorModal
          visible={plateCalc.open}
          initialWeight={plateCalc.weight}
          onClose={() => setPlateCalc((p) => ({ ...p, open: false }))}
        />

        {/* Finish Modal */}
        <Modal
          visible={finishModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setFinishModalOpen(false)}
        >
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            <Pressable
              style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}
              onPress={() => setFinishModalOpen(false)}
            >
            <Pressable
              style={[
                styles.modalCard,
                { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
              ]}
              onPress={() => {}}
            >
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Finish Workout</Text>
                <Pressable onPress={() => setFinishModalOpen(false)}>
                  <Ionicons name="close" size={22} color={theme.text} />
                </Pressable>
              </View>

              <View style={styles.modalBody}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <StatTile label="Time" value={formatDuration(elapsedSec)} />
                  <StatTile label="Volume" value={formatVolume(totalVolume, unit)} />
                  <StatTile label="Sets" value={String(completedSets)} />
                </View>

                <TextInput
                  multiline
                  numberOfLines={3}
                  style={[
                    styles.notesArea,
                    {
                      backgroundColor: theme.bgSubtle,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="Session notes (optional)..."
                  placeholderTextColor={theme.textDim}
                  value={finishNotes}
                  onChangeText={setFinishNotes}
                />

                {workout.programId && workout.splitDayId && (
                  <Pressable
                    onPress={() => setSyncTemplate((v) => !v)}
                    style={styles.checkboxRow}
                  >
                    <View
                      style={[
                        styles.checkboxBox,
                        {
                          backgroundColor: syncTemplate ? theme.accent : 'transparent',
                          borderColor: syncTemplate ? theme.accent : theme.borderStrong,
                        },
                      ]}
                    >
                      {syncTemplate && (
                        <Ionicons name="checkmark" size={14} color={theme.accentFg} />
                      )}
                    </View>
                    <Text style={{ fontSize: 13, color: theme.text, flex: 1 }}>
                      Update split template
                    </Text>
                  </Pressable>
                )}
              </View>

              <View style={[styles.modalFooter, { borderTopColor: theme.border }]}>
                <Button
                  label="Cancel"
                  variant="secondary"
                  size="sm"
                  onPress={() => setFinishModalOpen(false)}
                />
                <Button
                  label="Save"
                  size="sm"
                  onPress={() => {
                    triggerSuccessHaptic(hapticsOn);
                    finishActiveWorkout({
                      updateTemplate: syncTemplate,
                      notes: finishNotes.trim() || undefined,
                    });
                    setFinishModalOpen(false);
                  }}
                />
              </View>
            </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleInput: { fontSize: 17, fontWeight: '800', padding: 0 },
  timerText: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scrollBody: { padding: 16, gap: 16 },
  emptyCard: { alignItems: 'center', paddingVertical: 40, gap: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  exCard: { padding: 16, gap: 10 },
  exHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  exName: { fontSize: 16, fontWeight: '800' },
  cueText: { fontSize: 12, marginTop: 2 },
  moreBtn: { padding: 6 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  setDataRow: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 10 },
  colHeader: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6, textAlign: 'center' },
  colSet: { width: 34 },
  colPrev: { flex: 1, alignItems: 'flex-start', paddingLeft: 2 },
  colNumHeader: { width: 66 },
  colRpeHeader: { width: 46 },
  colNum: { width: 66, height: 40 },
  colRpe: { width: 46, height: 40 },
  colDone: { width: 40 },
  setBadgeBtn: {
    width: 34,
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  prevText: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  checkBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prRow: { marginTop: 4, paddingLeft: 42 },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 38,
    borderRadius: 10,
    marginTop: 4,
  },
  addSetText: { fontSize: 13, fontWeight: '700' },
  bottomActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  restBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    elevation: 10,
  },
  restTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  restLeft: { flex: 1 },
  restCountdown: { fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  restSub: { fontSize: 11, opacity: 0.75 },
  restControls: { flexDirection: 'row', gap: 6 },
  restCtrlBtn: {
    backgroundColor: 'rgba(128,128,128,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  restCtrlText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  restTrack: {
    height: 3,
    width: '100%',
    borderRadius: 99,
    backgroundColor: 'rgba(128,128,128,0.3)',
    overflow: 'hidden',
  },
  restFill: { height: '100%' },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 18 },
  modalCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', flex: 1, marginRight: 8 },
  modalBody: { padding: 16, gap: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
  restChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  restChipText: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  noteInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  notesArea: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
  },
});
