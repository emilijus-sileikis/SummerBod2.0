import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { calculatePlates } from '../utils/calculations';
import { useAppStore } from '../store/useAppStore';
import { Badge, Button } from './UI';
import { NumericInput } from './NumericInput';
import { triggerLightHaptic } from '../utils/haptics';

interface PlateCalculatorModalProps {
  visible: boolean;
  initialWeight?: number;
  onClose: () => void;
  onApply?: (weight: number) => void;
}

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  visible,
  initialWeight = 60,
  onClose,
  onApply,
}) => {
  const { state, theme } = useAppStore();
  const unit = state.settings.unit;
  const defaultBar = unit === 'kg' ? state.settings.barbellWeightKg : state.settings.barbellWeightLb;
  const step = unit === 'kg' ? 2.5 : 5;

  const [target, setTarget] = useState<number>(initialWeight || defaultBar);

  useEffect(() => {
    if (visible) {
      setTarget(initialWeight && initialWeight >= defaultBar ? initialWeight : defaultBar);
    }
  }, [visible, initialWeight, defaultBar]);

  const breakdown = calculatePlates(target, unit, defaultBar);

  const visualPlates: number[] = [];
  for (const item of breakdown.perSide) {
    for (let i = 0; i < item.count; i++) {
      visualPlates.push(item.plate);
    }
  }

  const plateHeight = (p: number) => {
    const maxP = unit === 'kg' ? 25 : 45;
    const ratio = Math.min(1, Math.max(0.38, p / maxP));
    return Math.round(32 + ratio * 48);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Pressable style={[styles.backdrop, { backgroundColor: theme.overlay }]} onPress={onClose}>
        <Pressable
          style={[
            styles.card,
            { backgroundColor: theme.bgElevated, borderColor: theme.borderStrong },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.title, { color: theme.text }]}>Plate Calculator</Text>
            <Pressable onPress={onClose} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>

          <View style={styles.body}>
            <View style={styles.stepperRow}>
              <Button
                label={`-${step}`}
                variant="secondary"
                onPress={() => {
                  triggerLightHaptic(state.settings.vibrateEnabled);
                  setTarget((t) => Math.max(defaultBar, Math.round((t - step) * 10) / 10));
                }}
              />
              <View style={{ flex: 1, alignItems: 'center' }}>
                <NumericInput
                  value={target}
                  onChangeValue={setTarget}
                  allowDecimal
                  min={0}
                  max={600}
                  style={styles.weightInput}
                />
                <Text style={[styles.meta, { color: theme.textDim }]}>
                  Bar {defaultBar} {unit}
                </Text>
              </View>
              <Button
                label={`+${step}`}
                variant="secondary"
                onPress={() => {
                  triggerLightHaptic(state.settings.vibrateEnabled);
                  setTarget((t) => Math.round((t + step) * 10) / 10);
                }}
              />
            </View>

            {/* Monochrome Barbell Visual */}
            <View
              style={[
                styles.schematicBox,
                { backgroundColor: theme.bgSubtle, borderColor: theme.border },
              ]}
            >
              <View style={styles.barbellRow}>
                <View style={[styles.sleeve, { backgroundColor: theme.textDim }]} />
                {[...visualPlates].reverse().map((p, idx) => (
                  <View
                    key={`l-${idx}`}
                    style={[
                      styles.plate,
                      {
                        width: p >= (unit === 'kg' ? 15 : 25) ? 12 : 8,
                        height: plateHeight(p),
                        backgroundColor: theme.accent,
                        borderColor: theme.bg,
                      },
                    ]}
                  />
                ))}
                <View style={[styles.collar, { backgroundColor: theme.textMuted }]} />
                <View style={[styles.shaft, { backgroundColor: theme.textDim }]} />
                <View style={[styles.collar, { backgroundColor: theme.textMuted }]} />
                {visualPlates.map((p, idx) => (
                  <View
                    key={`r-${idx}`}
                    style={[
                      styles.plate,
                      {
                        width: p >= (unit === 'kg' ? 15 : 25) ? 12 : 8,
                        height: plateHeight(p),
                        backgroundColor: theme.accent,
                        borderColor: theme.bg,
                      },
                    ]}
                  />
                ))}
                <View style={[styles.sleeve, { backgroundColor: theme.textDim }]} />
              </View>
            </View>

            <View style={styles.breakdownHeader}>
              <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>PER SIDE</Text>
              <Text style={[styles.totalText, { color: theme.text }]}>
                {breakdown.achievableTotal} {unit}
              </Text>
            </View>

            {breakdown.perSide.length === 0 ? (
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                Empty bar ({defaultBar} {unit})
              </Text>
            ) : (
              <View style={styles.plateBadges}>
                {breakdown.perSide.map((item) => (
                  <Badge
                    key={item.plate}
                    solid
                    label={`${item.count} × ${item.plate} ${unit}`}
                    style={{ paddingHorizontal: 11, paddingVertical: 6 }}
                  />
                ))}
              </View>
            )}
          </View>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Button label="Done" variant="secondary" size="sm" onPress={onClose} />
            {onApply && (
              <Button
                label={`Use ${breakdown.achievableTotal} ${unit}`}
                size="sm"
                onPress={() => {
                  onApply(breakdown.achievableTotal);
                  onClose();
                }}
              />
            )}
          </View>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 18 },
  card: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 16, fontWeight: '800' },
  body: { padding: 16, gap: 14 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  weightInput: {
    width: '100%',
    height: 48,
    fontSize: 22,
    fontWeight: '800',
  },
  meta: { fontSize: 11, marginTop: 4 },
  schematicBox: {
    height: 106,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  barbellRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sleeve: { width: 14, height: 8, borderRadius: 2 },
  plate: { borderRadius: 3, borderWidth: 1 },
  collar: { width: 5, height: 20, borderRadius: 2 },
  shaft: { width: 72, height: 7 },
  breakdownHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  totalText: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  plateBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
  },
});
