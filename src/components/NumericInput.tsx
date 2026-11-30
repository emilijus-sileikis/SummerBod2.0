import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../store/useAppStore';
import { triggerLightHaptic } from '../utils/haptics';

interface NumericInputProps {
  value: number | undefined;
  onChangeValue: (val: number) => void;
  allowDecimal?: boolean;
  allowEmpty?: boolean;
  onEmpty?: () => void;
  min?: number;
  max?: number;
  placeholder?: string;
  style?: StyleProp<TextStyle>;
  selectTextOnFocus?: boolean;
}

/**
 * Glitch-free numeric input for React Native:
 * Keeps a local string draft while typing so backspacing to "" or typing "82."
 * never resets or fights the user. Clamps/normalizes cleanly on blur.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChangeValue,
  allowDecimal = true,
  allowEmpty = false,
  onEmpty,
  min = 0,
  max,
  placeholder = '0',
  style,
  selectTextOnFocus = false,
}) => {
  const { theme } = useAppStore();
  const formatVal = (v: number | undefined) => {
    if (v === undefined || (allowEmpty && v === 0)) return '';
    return String(v);
  };

  const [draft, setDraft] = useState<string>(() => formatVal(value));
  const [focused, setFocused] = useState(false);

  // Sync external updates only when not actively editing
  useEffect(() => {
    if (!focused) {
      setDraft(formatVal(value));
    }
  }, [value, focused, allowEmpty]);

  const handleChangeText = (raw: string) => {
    // Normalize comma decimal keyboards (common on Android)
    const cleaned = allowDecimal
      ? raw.replace(',', '.').replace(/[^0-9.]/g, '')
      : raw.replace(/[^0-9]/g, '');

    // Prevent multiple decimal points
    const parts = cleaned.split('.');
    const normalized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;

    setDraft(normalized);

    if (normalized === '') {
      if (onEmpty) {
        onEmpty();
      } else {
        onChangeValue(0);
      }
      return;
    }

    // Don't overwrite trailing decimal while typing (e.g. "82.")
    if (normalized.endsWith('.')) return;

    const parsed = allowDecimal ? parseFloat(normalized) : parseInt(normalized, 10);
    if (!Number.isNaN(parsed)) {
      // Don't prematurely clamp upward to `min` while the user is mid-typing
      // (e.g. typing "1" -> "18" -> "180" in a height field with min=80).
      if (parsed < min) return;
      const bounded = max !== undefined ? Math.min(max, parsed) : parsed;
      onChangeValue(bounded);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    if (draft === '' || draft === '.') {
      if (allowEmpty) {
        setDraft('');
        if (onEmpty) onEmpty();
        else onChangeValue(0);
      } else {
        const fallback = Math.max(min, 0);
        onChangeValue(fallback);
        setDraft(String(fallback));
      }
      return;
    }
    const parsed = allowDecimal ? parseFloat(draft) : parseInt(draft, 10);
    if (Number.isNaN(parsed)) {
      setDraft(formatVal(value));
      return;
    }
    const bounded =
      max !== undefined ? Math.min(max, Math.max(min, parsed)) : Math.max(min, parsed);
    onChangeValue(bounded);
    setDraft(allowEmpty && bounded === 0 ? '' : String(bounded));
  };

  return (
    <TextInput
      keyboardType={allowDecimal ? 'decimal-pad' : 'number-pad'}
      value={draft}
      onChangeText={handleChangeText}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      placeholder={placeholder}
      placeholderTextColor={theme.textDim}
      selectTextOnFocus={selectTextOnFocus}
      style={[
        styles.input,
        {
          backgroundColor: theme.bgSubtle,
          borderColor: focused ? theme.accent : theme.border,
          color: theme.text,
        },
        style,
      ]}
    />
  );
};

interface StepperProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * One-tap +/- stepper control — zero keyboard friction for settings & sets.
 */
export const Stepper: React.FC<StepperProps> = ({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  suffix = '',
  style,
}) => {
  const { state, theme } = useAppStore();
  const hapticsOn = state.settings.vibrateEnabled;

  const dec = () => {
    const next = Math.max(min, Math.round((value - step) * 100) / 100);
    if (next !== value) {
      triggerLightHaptic(hapticsOn);
      onChange(next);
    }
  };

  const inc = () => {
    const next = Math.min(max, Math.round((value + step) * 100) / 100);
    if (next !== value) {
      triggerLightHaptic(hapticsOn);
      onChange(next);
    }
  };

  return (
    <View
      style={[
        styles.stepperWrap,
        { backgroundColor: theme.bgSubtle, borderColor: theme.border },
        style,
      ]}
    >
      <Pressable
        onPress={dec}
        disabled={value <= min}
        style={({ pressed }) => [
          styles.stepBtn,
          { opacity: value <= min ? 0.3 : pressed ? 0.6 : 1 },
        ]}
        accessibilityLabel={`Decrease by ${step}`}
      >
        <Ionicons name="remove" size={16} color={theme.text} />
      </Pressable>

      <Text style={[styles.stepValue, { color: theme.text }]}>
        {value}
        {suffix}
      </Text>

      <Pressable
        onPress={inc}
        disabled={value >= max}
        style={({ pressed }) => [
          styles.stepBtn,
          { opacity: value >= max ? 0.3 : pressed ? 0.6 : 1 },
        ]}
        accessibilityLabel={`Increase by ${step}`}
      >
        <Ionicons name="add" size={16} color={theme.text} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 8,
    paddingVertical: 0,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    height: 38,
    overflow: 'hidden',
  },
  stepBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 44,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
