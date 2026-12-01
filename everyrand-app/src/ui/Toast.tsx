import { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { create } from 'zustand';

import { fonts, useTheme } from './theme';

interface ToastState {
  message: string | null;
  undo: (() => void) | null;
  show(message: string, undo?: () => void): void;
  hide(): void;
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  undo: null,
  show: (message, undo) => set({ message, undo: undo ?? null }),
  hide: () => set({ message: null, undo: null }),
}));

export const showToast = (message: string, undo?: () => void) => useToast.getState().show(message, undo);

/** Bottom toast, hides after 4 seconds. Mount once near the root. */
export function ToastHost() {
  const { c } = useTheme();
  const { message, undo, hide } = useToast();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!message) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(hide, 4000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [message, hide]);
  if (!message) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 16, right: 16, bottom: 90, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.ink, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Text style={{ color: c.bg, fontFamily: fonts.body, fontSize: 15 }}>{message}</Text>
        {undo ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              undo();
              hide();
            }}>
            <Text style={{ color: c.bg, fontFamily: fonts.bodyBold, textDecorationLine: 'underline' }}>Undo</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
