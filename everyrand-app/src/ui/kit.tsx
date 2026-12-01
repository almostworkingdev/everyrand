import { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatRand } from '@/core/rand';
import type { Cents } from '@/core/types';
import { fonts, useTheme } from './theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

type TextKind = 'body' | 'muted' | 'small' | 'title' | 'heading' | 'label';

export function T({ kind = 'body', style, children, ...rest }: { kind?: TextKind; style?: TextStyle | TextStyle[]; children: ReactNode; numberOfLines?: number }) {
  const { c } = useTheme();
  const base: Record<TextKind, TextStyle> = {
    body: { fontFamily: fonts.body, fontSize: 16, color: c.ink, lineHeight: 22 },
    muted: { fontFamily: fonts.body, fontSize: 15, color: c.muted, lineHeight: 21 },
    small: { fontFamily: fonts.body, fontSize: 13, color: c.muted, lineHeight: 18 },
    label: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.ink },
    heading: { fontFamily: fonts.display, fontSize: 20, color: c.ink },
    title: { fontFamily: fonts.display, fontSize: 28, color: c.ink, lineHeight: 32 },
  };
  return (
    <Text style={[base[kind], style]} {...rest}>
      {children}
    </Text>
  );
}

export function Money({ cents, size = 16, tone }: { cents: Cents; size?: number; tone?: 'red' | 'green' }) {
  const { c } = useTheme();
  const color = tone === 'red' ? c.red : tone === 'green' ? c.green : c.ink;
  return <Text style={{ fontFamily: size >= 24 ? fonts.display : fonts.bodyBold, fontSize: size, color, fontVariant: ['tabular-nums'] }}>{formatRand(cents)}</Text>;
}

export function Button({ title, onPress, kind = 'primary', disabled, style }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'quiet'; disabled?: boolean; style?: ViewStyle }) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.green : 'transparent';
  const fg = kind === 'primary' ? c.onGreen : kind === 'ghost' ? c.green : c.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'ghost' ? c.line : 'transparent', opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: fg }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, onPress, selected }: { label: string; onPress: () => void; selected?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: selected ? c.green : c.line, backgroundColor: selected ? c.greenSoft : c.bg, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 15, color: selected ? c.green : c.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, tone, style }: { children: ReactNode; tone?: 'amber' | 'green' | 'red'; style?: ViewStyle }) {
  const { c } = useTheme();
  const toneBg = tone === 'amber' ? c.amberSoft : tone === 'green' ? c.greenSoft : tone === 'red' ? c.redSoft : c.surface;
  return <View style={[styles.card, { backgroundColor: toneBg, borderColor: tone ? 'transparent' : c.line }, style]}>{children}</View>;
}

export function Field({ label, error, ...input }: { label: string; error?: string | null } & TextInputProps) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T kind="label">{label}</T>
      <TextInput
        placeholderTextColor={c.muted}
        style={[styles.input, { borderColor: error ? c.red : c.line, color: c.ink, backgroundColor: c.bg }]}
        accessibilityLabel={label}
        {...input}
      />
      {error ? <T kind="small" style={{ color: c.red }}>{error}</T> : null}
    </View>
  );
}

export function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggle} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="label">{label}</T>
        {hint ? <T kind="small">{hint}</T> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.green, false: c.line }} thumbColor={c.surface} />
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>;
}

export const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 48, gap: 16 },
  button: { borderRadius: 10, paddingVertical: 11, paddingHorizontal: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 99, paddingVertical: 9, paddingHorizontal: 14, borderWidth: 1 },
  card: { borderRadius: 14, padding: 14, gap: 10, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontFamily: fonts.body },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
