import React, { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Equipment, Exercise, MuscleGroup } from '../types';
import { EQUIPMENT_LIST, MUSCLE_GROUPS } from '../types';
import { useAppStore } from '../store/useAppStore';
import { Button } from './UI';
import { triggerLightHaptic } from '../utils/haptics';

interface ExercisePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  title?: string;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  visible,
  onClose,
  onSelect,
  title = 'Add Exercise',
}) => {
  const { state, theme, addCustomExercise } = useAppStore();
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');
  const [creating, setCreating] = useState(false);

  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState<MuscleGroup>('Chest');
  const [newEquipment, setNewEquipment] = useState<Equipment>('Dumbbell');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.exercises.filter((ex) => {
      if (muscleFilter !== 'All' && ex.muscleGroup !== muscleFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [state.exercises, query, muscleFilter]);

  const handleCreate = () => {
    if (!newName.trim()) return;
    const created = addCustomExercise({
      name: newName.trim(),
      muscleGroup: newMuscle,
      equipment: newEquipment,
      defaultRestSeconds: state.settings.defaultRestSeconds,
    });
    triggerLightHaptic(state.settings.vibrateEnabled);
    setNewName('');
    setCreating(false);
    onSelect(created);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.bgElevated }]}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          <View style={styles.headerActions}>
            <Button
              label={creating ? 'Library' : '+ Custom'}
              size="xs"
              variant={creating ? 'primary' : 'secondary'}
              onPress={() => setCreating((v) => !v)}
            />
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>
        </View>

        {creating ? (
          <ScrollView contentContainerStyle={styles.createBody} keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: theme.textMuted }]}>Exercise Name</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.bgSubtle, borderColor: theme.border, color: theme.text },
              ]}
              placeholder="e.g. Pendulum Squat, Seal Row..."
              placeholderTextColor={theme.textDim}
              value={newName}
              onChangeText={setNewName}
              autoFocus
            />

            <Text style={[styles.label, { color: theme.textMuted, marginTop: 16 }]}>Primary Muscle</Text>
            <View style={styles.chipWrap}>
              {MUSCLE_GROUPS.map((m) => {
                const active = newMuscle === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setNewMuscle(m)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.accent : theme.bgSubtle,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? theme.accentFg : theme.text }]}>
                      {m}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: theme.textMuted, marginTop: 16 }]}>Equipment</Text>
            <View style={styles.chipWrap}>
              {EQUIPMENT_LIST.map((eq) => {
                const active = newEquipment === eq;
                return (
                  <Pressable
                    key={eq}
                    onPress={() => setNewEquipment(eq)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.accent : theme.bgSubtle,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? theme.accentFg : theme.text }]}>
                      {eq}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ marginTop: 24 }}>
              <Button
                label="Create & Add Exercise"
                size="lg"
                fullWidth
                disabled={!newName.trim()}
                onPress={handleCreate}
              />
            </View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={styles.searchSection}>
              <View
                style={[
                  styles.searchWrap,
                  { backgroundColor: theme.bgSubtle, borderColor: theme.border },
                ]}
              >
                <Ionicons name="search" size={16} color={theme.textDim} />
                <TextInput
                  style={[styles.searchInput, { color: theme.text }]}
                  placeholder="Search 65+ exercises..."
                  placeholderTextColor={theme.textDim}
                  value={query}
                  onChangeText={setQuery}
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery('')}>
                    <Ionicons name="close-circle" size={18} color={theme.textDim} />
                  </Pressable>
                )}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterStrip}
              >
                {(['All', ...MUSCLE_GROUPS] as const).map((m) => {
                  const active = muscleFilter === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMuscleFilter(m)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.accent : theme.bgSubtle,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? theme.accentFg : theme.textMuted }]}>
                        {m}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={[styles.emptyCard, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>
                  <Text style={{ color: theme.textMuted, marginBottom: 12 }}>
                    No exercise matched &ldquo;{query}&rdquo;.
                  </Text>
                  <Button
                    label={`Create "${query || 'Custom Exercise'}"`}
                    size="sm"
                    onPress={() => {
                      setNewName(query);
                      setCreating(true);
                    }}
                  />
                </View>
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic(state.settings.vibrateEnabled);
                    onSelect(item);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.exRow,
                    {
                      backgroundColor: pressed ? theme.bgSubtle : theme.bgCard,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.exName, { color: theme.text }]}>{item.name}</Text>
                    <Text style={[styles.exMeta, { color: theme.textDim }]}>
                      {item.muscleGroup} · {item.equipment}
                      {item.isCustom ? ' · Custom' : ''}
                    </Text>
                  </View>
                  <Ionicons name="add" size={20} color={theme.textMuted} />
                </Pressable>
              )}
            />
          </View>
        )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: '800' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  closeBtn: { padding: 4 },
  searchSection: { paddingTop: 12 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterStrip: { paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: '700' },
  listContent: { padding: 16, paddingTop: 4, gap: 8 },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  exName: { fontSize: 14, fontWeight: '700' },
  exMeta: { fontSize: 12, marginTop: 2 },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
  },
  createBody: { padding: 16 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
  input: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
});
