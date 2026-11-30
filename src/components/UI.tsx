import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppStore } from '../store/useAppStore';

export const Card: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  hero?: boolean;
}> = ({ children, style, hero }) => {
  const { theme } = useAppStore();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bgCard,
          borderColor: hero ? theme.borderStrong : theme.border,
          borderRadius: hero ? 18 : 14,
          padding: hero ? 18 : 14,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  icon,
  style,
  fullWidth,
}) => {
  const { theme } = useAppStore();

  const bg =
    variant === 'primary'
      ? theme.accent
      : variant === 'secondary'
      ? theme.bgSubtle
      : variant === 'danger'
      ? theme.dangerBg
      : 'transparent';

  const fg =
    variant === 'primary'
      ? theme.accentFg
      : variant === 'danger'
      ? theme.danger
      : variant === 'ghost'
      ? theme.textMuted
      : theme.text;

  const borderColor =
    variant === 'secondary'
      ? theme.border
      : variant === 'danger'
      ? theme.dangerBorder
      : 'transparent';

  const minHeight = size === 'lg' ? 50 : size === 'md' ? 42 : size === 'sm' ? 34 : 28;
  const paddingHorizontal = size === 'lg' ? 20 : size === 'md' ? 15 : size === 'sm' ? 11 : 8;
  const fontSize = size === 'lg' ? 15 : size === 'md' ? 14 : size === 'sm' ? 12 : 11;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' || variant === 'danger' ? 1 : 0,
          minHeight,
          paddingHorizontal,
          opacity: disabled ? 0.4 : pressed ? 0.78 : 1,
          width: fullWidth ? '100%' : undefined,
        },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.btnText, { color: fg, fontSize }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
};

export const Badge: React.FC<{
  label: string;
  solid?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ label, solid, style }) => {
  const { theme } = useAppStore();
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: solid ? theme.accent : theme.bgSubtle,
          borderColor: solid ? theme.accent : theme.border,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: solid ? theme.accentFg : theme.textMuted },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  right?: React.ReactNode;
}> = ({ title, right }) => {
  const { theme } = useAppStore();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{title}</Text>
      {right}
    </View>
  );
};

export function PillTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  const { theme } = useAppStore();
  return (
    <View
      style={[
        styles.pillContainer,
        { backgroundColor: theme.bgSubtle, borderColor: theme.border },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.pillItem,
              active && { backgroundColor: theme.accent },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                { color: active ? theme.accentFg : theme.textMuted },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const StatTile: React.FC<{
  label: string;
  value: string;
  sub?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ label, value, sub, onPress, style }) => {
  const { theme } = useAppStore();
  const content = (
    <View
      style={[
        styles.statTile,
        { backgroundColor: theme.bgCard, borderColor: theme.border },
        style,
      ]}
    >
      <Text style={[styles.statLabel, { color: theme.textDim }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.statValue, { color: theme.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      {sub ? (
        <Text style={[styles.statSub, { color: theme.textMuted }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.8 : 1 }]}>
        {content}
      </Pressable>
    );
  }
  return <View style={{ flex: 1 }}>{content}</View>;
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
  },
  btnText: {
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  pillContainer: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  pillItem: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 7,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statTile: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statSub: {
    fontSize: 11,
    marginTop: 2,
  },
});
