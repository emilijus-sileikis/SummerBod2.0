import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Gender } from '../types';
import { useAppStore } from '../store/useAppStore';
import { exportStateJSON, exportWorkoutsCSV } from '../utils/storage';
import { calcBMI, calcMaintenanceCalories } from '../utils/calculations';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { Button, Card, PillTabs } from '../components/UI';
import { NumericInput, Stepper } from '../components/NumericInput';

export const SettingsScreen: React.FC = () => {
  const {
    state,
    theme,
    exerciseMap,
    updateSettings,
    updateProfile,
    importBackupJSON,
    resetAllData,
  } = useAppStore();

  const s = state.settings;
  const p = state.profile;
  const [toast, setToast] = useState<string | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const bmi = useMemo(
    () => calcBMI(p.bodyweight, p.heightCm, s.unit),
    [p.bodyweight, p.heightCm, s.unit]
  );

  const calories = useMemo(
    () =>
      calcMaintenanceCalories(
        p.bodyweight,
        p.heightCm,
        p.age,
        p.gender,
        s.unit,
        s.weeklyGoal
      ),
    [p.bodyweight, p.heightCm, p.age, p.gender, s.unit, s.weeklyGoal]
  );

  const handleShareJSON = async () => {
    try {
      await Share.share({
        title: 'SUMMERBOD Backup',
        message: exportStateJSON(state),
      });
    } catch {
      setToast('Could not open share menu.');
    }
  };

  const handleShareCSV = async () => {
    try {
      const nameMap = new Map(Array.from(exerciseMap.entries()).map(([id, ex]) => [id, ex.name]));
      await Share.share({
        title: 'SUMMERBOD Workouts CSV',
        message: exportWorkoutsCSV(state.workouts, nameMap, s.unit),
      });
    } catch {
      setToast('Could not open share menu.');
    }
  };

  const handleRestoreImport = () => {
    try {
      importBackupJSON(importText);
      triggerSuccessHaptic(s.vibrateEnabled);
      setImportText('');
      setImportModalOpen(false);
      setToast('Backup restored.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Invalid backup JSON.');
    }
  };

  const confirmReset = () => {
    setResetModalOpen(true);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: theme.text }]}>Settings</Text>

      {toast && (
        <Card style={[styles.toast, { borderColor: theme.accent }]}>
          <Text style={{ fontSize: 13, color: theme.text, flex: 1 }}>{toast}</Text>
          <Pressable onPress={() => setToast(null)}>
            <Ionicons name="close" size={18} color={theme.textMuted} />
          </Pressable>
        </Card>
      )}

      {/* Profile: Bodyweight, Height, Age, Gender */}
      <View style={{ gap: 8 }}>
        <Text style={[styles.sectionLabel, { color: theme.textDim }]}>PROFILE</Text>
        <Card style={styles.group}>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>
              Bodyweight ({s.unit})
            </Text>
            <NumericInput
              value={p.bodyweight}
              allowDecimal
              allowEmpty
              min={20}
              max={500}
              placeholder="—"
              style={styles.compactNum}
              onEmpty={() => updateProfile({ bodyweight: undefined })}
              onChangeValue={(val) => updateProfile({ bodyweight: val > 0 ? val : undefined })}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Height (cm)</Text>
            <NumericInput
              value={p.heightCm}
              allowDecimal={false}
              allowEmpty
              min={80}
              max={260}
              placeholder="—"
              style={styles.compactNum}
              onEmpty={() => updateProfile({ heightCm: undefined })}
              onChangeValue={(val) => updateProfile({ heightCm: val > 0 ? val : undefined })}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Age</Text>
            <NumericInput
              value={p.age}
              allowDecimal={false}
              allowEmpty
              min={10}
              max={120}
              placeholder="—"
              style={styles.compactNum}
              onEmpty={() => updateProfile({ age: undefined })}
              onChangeValue={(val) => updateProfile({ age: val > 0 ? val : undefined })}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Gender</Text>
            <PillTabs<Gender>
              value={p.gender || 'male'}
              onChange={(val) => {
                triggerLightHaptic(s.vibrateEnabled);
                updateProfile({ gender: val });
              }}
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
            />
          </View>

          {(bmi !== null || calories !== null) && (
            <View
              style={[
                styles.statsFooter,
                { borderTopColor: theme.border, backgroundColor: theme.bgSubtle },
              ]}
            >
              {bmi !== null && (
                <Text style={[styles.statText, { color: theme.textMuted }]}>
                  BMI <Text style={{ color: theme.text, fontWeight: '800' }}>{bmi}</Text>
                </Text>
              )}
              {calories !== null && (
                <Text style={[styles.statText, { color: theme.textMuted }]}>
                  Est. Maint{' '}
                  <Text style={{ color: theme.text, fontWeight: '800' }}>
                    {calories.tdee.toLocaleString()} kcal
                  </Text>
                </Text>
              )}
            </View>
          )}
        </Card>
      </View>

      {/* Appearance & Units */}
      <View style={{ gap: 8 }}>
        <Text style={[styles.sectionLabel, { color: theme.textDim }]}>PREFERENCES</Text>
        <Card style={styles.group}>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Theme</Text>
            <PillTabs
              value={s.theme}
              onChange={(val) => {
                triggerLightHaptic(s.vibrateEnabled);
                updateSettings({ theme: val });
              }}
              options={[
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
              ]}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Units</Text>
            <PillTabs
              value={s.unit}
              onChange={(val) => {
                triggerLightHaptic(s.vibrateEnabled);
                updateSettings({ unit: val });
              }}
              options={[
                { value: 'kg', label: 'KG' },
                { value: 'lb', label: 'LB' },
              ]}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Weekly Goal</Text>
            <Stepper
              value={s.weeklyGoal}
              min={1}
              max={7}
              step={1}
              suffix="d"
              onChange={(val) => updateSettings({ weeklyGoal: val })}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Default Rest</Text>
            <Stepper
              value={s.defaultRestSeconds}
              min={15}
              max={300}
              step={15}
              suffix="s"
              onChange={(val) => updateSettings({ defaultRestSeconds: val })}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Barbell Weight</Text>
            <Stepper
              value={s.unit === 'kg' ? s.barbellWeightKg : s.barbellWeightLb}
              min={5}
              max={60}
              step={s.unit === 'kg' ? 2.5 : 5}
              suffix={s.unit}
              onChange={(val) =>
                updateSettings(
                  s.unit === 'kg' ? { barbellWeightKg: val } : { barbellWeightLb: val }
                )
              }
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Track RPE</Text>
            <Switch
              value={s.showRPE}
              onValueChange={(v) => updateSettings({ showRPE: v })}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor={s.showRPE ? theme.accentFg : theme.textMuted}
            />
          </View>

          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Haptics</Text>
            <Switch
              value={s.vibrateEnabled}
              onValueChange={(v) => updateSettings({ vibrateEnabled: v })}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor={s.vibrateEnabled ? theme.accentFg : theme.textMuted}
            />
          </View>
        </Card>
      </View>

      {/* Local Data */}
      <View style={{ gap: 8 }}>
        <Text style={[styles.sectionLabel, { color: theme.textDim }]}>DATA</Text>
        <Card style={styles.group}>
          <Pressable onPress={handleShareJSON} style={styles.row}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Export Backup (JSON)</Text>
            <Ionicons name="share-outline" size={18} color={theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => setImportModalOpen(true)}
            style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}
          >
            <Text style={[styles.rowLabel, { color: theme.text }]}>Import Backup (JSON)</Text>
            <Ionicons name="download-outline" size={18} color={theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={handleShareCSV}
            disabled={state.workouts.length === 0}
            style={[
              styles.row,
              {
                borderTopWidth: 1,
                borderTopColor: theme.border,
                opacity: state.workouts.length === 0 ? 0.35 : 1,
              },
            ]}
          >
            <Text style={[styles.rowLabel, { color: theme.text }]}>Export CSV</Text>
            <Ionicons name="document-text-outline" size={18} color={theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={confirmReset}
            style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}
          >
            <Text style={[styles.rowLabel, { color: theme.danger }]}>Reset All Data</Text>
            <Ionicons name="trash-outline" size={18} color={theme.danger} />
          </Pressable>
        </Card>
      </View>

      <Text style={[styles.footerNote, { color: theme.textDim }]}>
        100% offline · Saved locally on this device
      </Text>

      {/* Import Modal */}
      <Modal
        visible={importModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImportModalOpen(false)}
      >
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.overlay }]}
          onPress={() => setImportModalOpen(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Import Backup</Text>
              <Pressable onPress={() => setImportModalOpen(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <View style={{ padding: 16 }}>
              <TextInput
                multiline
                style={[
                  styles.jsonInput,
                  { backgroundColor: theme.bgSubtle, borderColor: theme.border, color: theme.text },
                ]}
                placeholder="Paste backup JSON..."
                placeholderTextColor={theme.textDim}
                value={importText}
                onChangeText={setImportText}
              />
            </View>
            <View style={[styles.modalFooter, { borderTopColor: theme.border }]}>
              <Button
                label="Cancel"
                size="sm"
                variant="secondary"
                onPress={() => setImportModalOpen(false)}
              />
              <Button
                label="Restore"
                size="sm"
                disabled={!importText.trim()}
                onPress={handleRestoreImport}
              />
            </View>
          </Pressable>
        </Pressable>
        </KeyboardAvoidingView>
      </Modal>
      {/* Reset Confirmation Modal (works cleanly on Android, iOS & Web) */}
      <Modal
        visible={resetModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setResetModalOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.overlay }]}
          onPress={() => setResetModalOpen(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Reset All Data?</Text>
              <Pressable onPress={() => setResetModalOpen(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <View style={{ padding: 16 }}>
              <Text style={{ fontSize: 14, color: theme.textMuted }}>
                This permanently erases all logged workouts, bodyweight history, profile data, and custom splits on this device.
              </Text>
            </View>
            <View style={[styles.modalFooter, { borderTopColor: theme.border }]}>
              <Button
                label="Cancel"
                size="sm"
                variant="secondary"
                onPress={() => setResetModalOpen(false)}
              />
              <Button
                label="Wipe All"
                size="sm"
                variant="danger"
                onPress={() => {
                  resetAllData();
                  setResetModalOpen(false);
                  setToast('All data reset.');
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 110, gap: 20 },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -0.8, marginTop: 4 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginLeft: 4 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  group: { padding: 0, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 56,
    gap: 12,
  },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  compactNum: { width: 88, height: 38 },
  statsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
  statText: { fontSize: 12, fontVariant: ['tabular-nums'] },
  footerNote: { fontSize: 12, textAlign: 'center', marginTop: 2 },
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
  jsonInput: {
    height: 150,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
  },
});
