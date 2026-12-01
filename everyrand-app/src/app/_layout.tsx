import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';

import { scheduleAll, setupNotifications } from '@/notify';
import { onBudgetChange, useBudget } from '@/state/budget';
import { useTheme } from '@/ui/theme';
import { ToastHost } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});
setupNotifications().catch(() => {});
onBudgetChange((l, outPaid) => void scheduleAll(l, outPaid));

export default function RootLayout() {
  const { c, dark } = useTheme();
  const [fontsOk, fontError] = useFonts({ BricolageGrotesque_800ExtraBold, InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold });
  const fontsLoaded = fontsOk || !!fontError; // fall back to system fonts rather than hang
  const ready = useBudget((s) => s.ready);
  const loadError = useBudget((s) => s.loadError);
  const hasLedger = useBudget((s) => s.ledger !== null);

  useEffect(() => {
    useBudget.getState().load();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') useBudget.getState().refresh();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (fontsLoaded && ready) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return null;

  if (loadError) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: 24, justifyContent: 'center', gap: 12 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: c.ink }}>EveryRand couldn&apos;t open your data</Text>
        <Text style={{ fontSize: 16, color: c.muted }}>{`Close the app and open it again. If this keeps happening, free up some space on your phone. (${loadError})`}</Text>
        <Pressable accessibilityRole="button" onPress={() => useBudget.getState().load()} style={{ backgroundColor: c.green, borderRadius: 10, padding: 12, alignItems: 'center' }}>
          <Text style={{ color: c.onGreen, fontWeight: '700' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={hasLedger}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={!hasLedger}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
      </Stack>
      <ToastHost />
    </View>
  );
}
