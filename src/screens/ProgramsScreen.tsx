import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import type { Exercise, Program, ProgramExerciseTemplate, SplitDay } from '../types';
import { WEEKDAY_LABELS } from '../types';
import { useAppStore } from '../store/useAppStore';
import {
  findExistingExerciseTemplate,
  parseNumericReps,
  uid,
} from '../utils/calculations';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics';
import { Button, Card } from '../components/UI';
import { NumericInput, Stepper } from '../components/NumericInput';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { SwipeableDraggableList } from '../components/SwipeableDraggableList';

export const ProgramsScreen: React.FC = () => {
  const {
    state,
    theme,
    activeProgram,
    exerciseMap,
    setActiveProgram,
    createProgram,
    generateStarterProgram,
    updateProgram,
    duplicateProgram,
    deleteProgram,
    startWorkoutFromSplitDay,
    setWorkoutModalOpen,
  } = useAppStore();

  const unit = state.settings.unit;
  const hapticsOn = state.settings.vibrateEnabled;

  const [selectedProgramId, setSelectedProgramId] = useState<string>(activeProgram.id);
  const [creatingModal, setCreatingModal] = useState(false);
  const [newProgName, setNewProgName] = useState('');
  const [progMenuOpen, setProgMenuOpen] = useState(false);

  const [expandedDayId, setExpandedDayId] = useState<string | null>(null);
  const [pickerForDayId, setPickerForDayId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const selectedProgram: Program =
    state.programs.find((p) => p.id === selectedProgramId) || activeProgram;

  const isSelectedActive = selectedProgram.id === state.activeProgramId;

  const handleCreateProgram = () => {
    if (!newProgName.trim()) return;
    const created = createProgram(newProgName, '');
    setSelectedProgramId(created.id);
    setExpandedDayId(created.days[0]?.id || null);
    setNewProgName('');
    setCreatingModal(false);
    triggerMediumHaptic(hapticsOn);
  };

  const handleGenerateStarter = (templateId: 'ppl' | 'ul' | 'fb') => {
    const created = generateStarterProgram(templateId);
    setSelectedProgramId(created.id);
    setExpandedDayId(null);
    setCreatingModal(false);
    triggerMediumHaptic(hapticsOn);
  };

  const handleAddSplitDay = () => {
    const newDay: SplitDay = {
      id: uid('day'),
      name: `Day ${selectedProgram.days.length + 1}`,
      focus: '',
      weekday: null,
      exercises: [],
    };
    updateProgram({ ...selectedProgram, days: [...selectedProgram.days, newDay] });
    setExpandedDayId(newDay.id);
    triggerLightHaptic(hapticsOn);
  };

  const handleUpdateDay = (dayId: string, patch: Partial<SplitDay>) => {
    updateProgram({
      ...selectedProgram,
      days: selectedProgram.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d)),
    });
  };

  const handleReorderDays = (nextDays: SplitDay[]) => {
    updateProgram({ ...selectedProgram, days: nextDays });
  };

  const handleDeleteDay = (dayId: string) => {
    if (expandedDayId === dayId) setExpandedDayId(null);
    updateProgram({
      ...selectedProgram,
      days: selectedProgram.days.filter((d) => d.id !== dayId),
    });
  };

  const handleStartDay = (day: SplitDay) => {
    triggerMediumHaptic(hapticsOn);
    if (state.activeWorkout && Platform.OS !== 'web') {
      Alert.alert(
        'Workout in Progress',
        `You already have "${state.activeWorkout.name}" running. Replace it with ${day.name}?`,
        [
          { text: 'Resume Current', onPress: () => setWorkoutModalOpen(true) },
          {
            text: `Start ${day.name}`,
            style: 'destructive',
            onPress: () => startWorkoutFromSplitDay(selectedProgram, day),
          },
        ]
      );
      return;
    }
    startWorkoutFromSplitDay(selectedProgram, day);
  };

  const handleAddExerciseToDay = (exercise: Exercise) => {
    if (!pickerForDayId) return;
    const existing = findExistingExerciseTemplate(
      exercise.id,
      state.programs,
      selectedProgram.id
    );
    const tpl: ProgramExerciseTemplate = {
      id: uid('tpl'),
      exerciseId: exercise.id,
      targetSets: existing ? existing.targetSets : 3,
      targetReps: String(existing ? parseNumericReps(existing.targetReps, 12) : 12),
      targetWeight: existing?.targetWeight,
      restSeconds:
        existing?.restSeconds || exercise.defaultRestSeconds || state.settings.defaultRestSeconds,
    };
    updateProgram({
      ...selectedProgram,
      days: selectedProgram.days.map((d) =>
        d.id === pickerForDayId ? { ...d, exercises: [...d.exercises, tpl] } : d
      ),
    });
  };

  const handleUpdateTemplate = (
    dayId: string,
    tplId: string,
    patch: Partial<ProgramExerciseTemplate>
  ) => {
    updateProgram({
      ...selectedProgram,
      days: selectedProgram.days.map((d) =>
        d.id !== dayId
          ? d
          : {
              ...d,
              exercises: d.exercises.map((e) => (e.id === tplId ? { ...e, ...patch } : e)),
            }
      ),
    });
  };

  const handleReorderExercises = (dayId: string, nextExercises: ProgramExerciseTemplate[]) => {
    updateProgram({
      ...selectedProgram,
      days: selectedProgram.days.map((d) =>
        d.id === dayId ? { ...d, exercises: nextExercises } : d
      ),
    });
  };

  const handleRemoveExercise = (dayId: string, tplId: string) => {
    updateProgram({
      ...selectedProgram,
      days: selectedProgram.days.map((d) =>
        d.id !== dayId ? d : { ...d, exercises: d.exercises.filter((e) => e.id !== tplId) }
      ),
    });
  };

  return (
    <ScrollView
      scrollEnabled={!isDragging}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Splits</Text>
        <Button label="+ New" size="sm" onPress={() => setCreatingModal(true)} />
      </View>

      {/* Program Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.progStrip}
      >
        {state.programs.map((prog) => {
          const selected = prog.id === selectedProgram.id;
          const active = prog.id === state.activeProgramId;
          return (
            <Pressable
              key={prog.id}
              onPress={() => {
                triggerLightHaptic(hapticsOn);
                setSelectedProgramId(prog.id);
                setExpandedDayId(null);
              }}
              style={[
                styles.progChip,
                {
                  backgroundColor: selected ? theme.accent : theme.bgCard,
                  borderColor: selected ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.progChipText,
                  { color: selected ? theme.accentFg : theme.text },
                ]}
              >
                {prog.name}
                {active ? ' ●' : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Active Program Row */}
      <View style={styles.progBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.progName, { color: theme.text }]}>{selectedProgram.name}</Text>
          <Text style={{ fontSize: 12, color: theme.textDim }}>
            Hold to reorder · Swipe left to delete
          </Text>
        </View>
        {!isSelectedActive && (
          <Button
            label="Set Active"
            size="xs"
            onPress={() => {
              triggerLightHaptic(hapticsOn);
              setActiveProgram(selectedProgram.id);
            }}
          />
        )}
        <Pressable
          onPress={() => setProgMenuOpen(true)}
          style={[styles.iconCircle, { backgroundColor: theme.bgCard, borderColor: theme.border }]}
          accessibilityLabel="Program options"
        >
          <Ionicons name="ellipsis-horizontal" size={18} color={theme.text} />
        </Pressable>
      </View>

      {/* Swipe-to-Delete & Long-Press Drag-to-Reorder Split Days */}
      <SwipeableDraggableList
        items={selectedProgram.days}
        onReorder={handleReorderDays}
        onDelete={handleDeleteDay}
        onDragStateChange={setIsDragging}
        canSwipeItem={(day) => expandedDayId !== day.id}
        canDragItem={(day) => expandedDayId !== day.id}
        gap={12}
        renderItem={(
          day,
          _idx,
          { isDragging: rowDragging, shouldIgnorePress }
        ) => {
          const isExpanded = expandedDayId === day.id;
          return (
            <Card
              style={[
                styles.dayCard,
                rowDragging && { borderColor: theme.accent, borderWidth: 1.5 },
              ]}
            >
              <View style={styles.dayHeader}>
                <Pressable
                  style={styles.dayHeaderMain}
                  onPress={() => {
                    if (!shouldIgnorePress()) setExpandedDayId(isExpanded ? null : day.id);
                  }}
                >
                  <Ionicons
                    name="reorder-two-outline"
                    size={18}
                    color={rowDragging ? theme.text : theme.textDim}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.dayName, { color: theme.text }]}>{day.name}</Text>
                    <Text style={[styles.dayMeta, { color: theme.textDim }]}>
                      {day.exercises.length} exercises
                      {day.weekday !== null && day.weekday !== undefined
                        ? ` · ${WEEKDAY_LABELS[day.weekday]}`
                        : ''}
                    </Text>
                  </View>
                </Pressable>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Button
                    label="Start"
                    size="xs"
                    onPress={() => handleStartDay(day)}
                  />
                  <Pressable
                    onPress={() => setExpandedDayId(isExpanded ? null : day.id)}
                    style={{ padding: 6 }}
                    accessibilityLabel={isExpanded ? 'Collapse split day' : 'Expand split day'}
                  >
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={theme.textMuted}
                    />
                  </Pressable>
                </View>
              </View>

              {isExpanded && (
                <View style={[styles.dayBody, { borderTopColor: theme.border }]}>
                  <TextInput
                    style={[
                      styles.nameInput,
                      {
                        backgroundColor: theme.bgSubtle,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                    value={day.name}
                    onChangeText={(txt) => handleUpdateDay(day.id, { name: txt })}
                    placeholder="Day Name"
                    placeholderTextColor={theme.textDim}
                  />

                  {/* Weekday Row */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    <Pressable
                      onPress={() => handleUpdateDay(day.id, { weekday: null })}
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor:
                            day.weekday === null || day.weekday === undefined
                              ? theme.accent
                              : theme.bgSubtle,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniChipText,
                          {
                            color:
                              day.weekday === null || day.weekday === undefined
                                ? theme.accentFg
                                : theme.textMuted,
                          },
                        ]}
                      >
                        Auto
                      </Text>
                    </Pressable>
                    {WEEKDAY_LABELS.map((lbl, idx) => {
                      const active = day.weekday === idx;
                      return (
                        <Pressable
                          key={lbl}
                          onPress={() => handleUpdateDay(day.id, { weekday: idx })}
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active ? theme.accent : theme.bgSubtle,
                              borderColor: active ? theme.accent : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniChipText,
                              { color: active ? theme.accentFg : theme.textMuted },
                            ]}
                          >
                            {lbl}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Exercises inside Split Day — also swipe-left to delete & long-press drag to reorder! */}
                  <SwipeableDraggableList
                    items={day.exercises}
                    onReorder={(next) => handleReorderExercises(day.id, next)}
                    onDelete={(tplId) => handleRemoveExercise(day.id, tplId)}
                    onDragStateChange={setIsDragging}
                    gap={10}
                    renderItem={(tpl, _eIdx, { isDragging: exDragging }) => {
                      const ex = exerciseMap.get(tpl.exerciseId);
                      return (
                        <View
                          style={[
                            styles.exBox,
                            {
                              backgroundColor: theme.bgSubtle,
                              borderColor: exDragging ? theme.accent : theme.border,
                              borderWidth: exDragging ? 1.5 : 1,
                            },
                          ]}
                        >
                          <View style={styles.exTop}>
                            <Ionicons
                              name="reorder-two-outline"
                              size={16}
                              color={exDragging ? theme.text : theme.textDim}
                            />
                            <Text
                              style={[styles.exTitle, { color: theme.text }]}
                              numberOfLines={1}
                            >
                              {ex?.name || 'Exercise'}
                            </Text>
                          </View>

                          <View style={styles.exControlsRow}>
                            <View>
                              <Text style={[styles.tinyLabel, { color: theme.textDim }]}>
                                Sets
                              </Text>
                              <Stepper
                                value={tpl.targetSets}
                                min={1}
                                max={12}
                                step={1}
                                onChange={(val) =>
                                  handleUpdateTemplate(day.id, tpl.id, { targetSets: val })
                                }
                              />
                            </View>

                            <View style={{ flex: 1 }}>
                              <Text style={[styles.tinyLabel, { color: theme.textDim }]}>
                                {unit.toUpperCase()}
                              </Text>
                              <NumericInput
                                value={tpl.targetWeight ?? 0}
                                allowDecimal
                                allowEmpty
                                min={0}
                                max={999}
                                placeholder="—"
                                style={{ height: 38, backgroundColor: theme.bgCard }}
                                onEmpty={() =>
                                  handleUpdateTemplate(day.id, tpl.id, {
                                    targetWeight: undefined,
                                  })
                                }
                                onChangeValue={(val) =>
                                  handleUpdateTemplate(day.id, tpl.id, {
                                    targetWeight: val > 0 ? val : undefined,
                                  })
                                }
                              />
                            </View>

                            <View style={{ width: 68 }}>
                              <Text style={[styles.tinyLabel, { color: theme.textDim }]}>
                                Reps
                              </Text>
                              <NumericInput
                                value={parseNumericReps(tpl.targetReps, 12)}
                                allowDecimal={false}
                                min={1}
                                max={200}
                                placeholder="12"
                                style={{ height: 38, backgroundColor: theme.bgCard }}
                                onChangeValue={(val) =>
                                  handleUpdateTemplate(day.id, tpl.id, {
                                    targetReps: String(val),
                                  })
                                }
                              />
                            </View>
                          </View>
                        </View>
                      );
                    }}
                  />

                  <Button
                    label="+ Add Exercise"
                    size="sm"
                    variant="secondary"
                    fullWidth
                    onPress={() => setPickerForDayId(day.id)}
                  />
                </View>
              )}
            </Card>
          );
        }}
      />

      <Button
        label="+ Add Split Day"
        variant="secondary"
        fullWidth
        onPress={handleAddSplitDay}
      />

      {/* Program Options Modal */}
      <Modal
        visible={progMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setProgMenuOpen(false)}
      >
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.overlay }]}
            onPress={() => setProgMenuOpen(false)}
          >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Program Options</Text>
              <Pressable onPress={() => setProgMenuOpen(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <TextInput
                style={[
                  styles.nameInput,
                  { backgroundColor: theme.bgSubtle, borderColor: theme.border, color: theme.text },
                ]}
                value={selectedProgram.name}
                onChangeText={(txt) => updateProgram({ ...selectedProgram, name: txt })}
                placeholder="Program name"
                placeholderTextColor={theme.textDim}
              />
              <Button
                label="Duplicate Program"
                variant="secondary"
                fullWidth
                onPress={() => {
                  duplicateProgram(selectedProgram.id);
                  setProgMenuOpen(false);
                }}
              />
              {state.programs.length > 1 && (
                <Button
                  label="Delete Program"
                  variant="danger"
                  fullWidth
                  onPress={() => {
                    deleteProgram(selectedProgram.id);
                    setProgMenuOpen(false);
                  }}
                />
              )}
            </View>
          </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create New Program Modal */}
      <Modal
        visible={creatingModal}
        transparent
        animationType="fade"
        onRequestClose={() => setCreatingModal(false)}
      >
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.overlay }]}
            onPress={() => setCreatingModal(false)}
          >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>New Program</Text>
              <Pressable onPress={() => setCreatingModal(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <View style={{ padding: 16, gap: 14 }}>
              <View style={{ gap: 6 }}>
                <Text style={[styles.tinyLabel, { color: theme.textDim }]}>CUSTOM PROGRAM</Text>
                <TextInput
                  style={[
                    styles.nameInput,
                    { backgroundColor: theme.bgSubtle, borderColor: theme.border, color: theme.text },
                  ]}
                  placeholder="e.g. Summer Shred, Arnold Split"
                  placeholderTextColor={theme.textDim}
                  value={newProgName}
                  onChangeText={setNewProgName}
                />
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[styles.tinyLabel, { color: theme.textDim }]}>
                  OR GENERATE STARTER SPLIT
                </Text>
                <Pressable
                  onPress={() => handleGenerateStarter('ppl')}
                  style={[
                    styles.starterOption,
                    { backgroundColor: theme.bgSubtle, borderColor: theme.border },
                  ]}
                >
                  <View>
                    <Text style={[styles.exTitle, { color: theme.text }]}>Push / Pull / Legs</Text>
                    <Text style={{ fontSize: 12, color: theme.textDim }}>
                      3-day or 6-day hypertrophy rotation
                    </Text>
                  </View>
                  <Ionicons name="add" size={18} color={theme.textMuted} />
                </Pressable>

                <Pressable
                  onPress={() => handleGenerateStarter('ul')}
                  style={[
                    styles.starterOption,
                    { backgroundColor: theme.bgSubtle, borderColor: theme.border },
                  ]}
                >
                  <View>
                    <Text style={[styles.exTitle, { color: theme.text }]}>Upper / Lower 4-Day</Text>
                    <Text style={{ fontSize: 12, color: theme.textDim }}>
                      Balanced strength &amp; aesthetics
                    </Text>
                  </View>
                  <Ionicons name="add" size={18} color={theme.textMuted} />
                </Pressable>

                <Pressable
                  onPress={() => handleGenerateStarter('fb')}
                  style={[
                    styles.starterOption,
                    { backgroundColor: theme.bgSubtle, borderColor: theme.border },
                  ]}
                >
                  <View>
                    <Text style={[styles.exTitle, { color: theme.text }]}>Full Body 3x</Text>
                    <Text style={{ fontSize: 12, color: theme.textDim }}>
                      Compound-focused 3-day split
                    </Text>
                  </View>
                  <Ionicons name="add" size={18} color={theme.textMuted} />
                </Pressable>
              </View>
            </View>
            <View style={[styles.modalFooter, { borderTopColor: theme.border }]}>
              <Button
                label="Cancel"
                size="sm"
                variant="secondary"
                onPress={() => setCreatingModal(false)}
              />
              <Button
                label="Create"
                size="sm"
                disabled={!newProgName.trim()}
                onPress={handleCreateProgram}
              />
            </View>
          </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      <ExercisePickerModal
        visible={pickerForDayId !== null}
        onClose={() => setPickerForDayId(null)}
        onSelect={handleAddExerciseToDay}
        title="Add Exercise"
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
  progStrip: { gap: 8 },
  progChip: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  progChipText: { fontSize: 13, fontWeight: '700' },
  progBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progName: { fontSize: 18, fontWeight: '800' },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCard: { padding: 16, gap: 12 },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dayHeaderMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayName: { fontSize: 17, fontWeight: '800' },
  dayMeta: { fontSize: 12, marginTop: 2 },
  dayBody: { paddingTop: 14, borderTopWidth: 1, gap: 14 },
  nameInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  miniChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  miniChipText: { fontSize: 12, fontWeight: '700' },
  exBox: { borderRadius: 12, padding: 12, gap: 10 },
  exTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exTitle: { fontSize: 14, fontWeight: '700', flex: 1 },
  exControlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  tinyLabel: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  repsInput: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    padding: 0,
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
  modalTitle: { fontSize: 16, fontWeight: '800' },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
  },
  starterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
});
