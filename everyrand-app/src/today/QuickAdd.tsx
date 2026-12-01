import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { formatRand, parseRand } from '@/core/rand';
import { CATEGORIES, type Category, type Spend } from '@/core/types';
import { Card, Chip, T } from '@/ui/kit';
import { fonts, useTheme } from '@/ui/theme';
import { showToast } from '@/ui/Toast';

/** Type an amount, tap what it was for. */
export function QuickAdd({ onAdd, onUndo }: { onAdd: (amount: number, category: Category) => Promise<Spend>; onUndo: (id: string) => void }) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const add = async (category: Category) => {
    const amount = parseRand(text);
    if (!amount) return setErr('Type an amount first, then tap the category.');
    setErr(null);
    setText('');
    const s = await onAdd(amount, category);
    showToast(`Added ${formatRand(amount)} ${category}`, () => onUndo(s.id));
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: err ? c.red : c.line, borderRadius: 12, backgroundColor: c.bg, paddingHorizontal: 12 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 26, color: c.muted }}>R</Text>
        <TextInput
          accessibilityLabel="Amount spent"
          value={text}
          onChangeText={(t) => {
            setText(t);
            if (err) setErr(null);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={c.muted}
          style={{ flex: 1, fontFamily: fonts.display, fontSize: 30, color: c.ink, paddingVertical: 8, paddingLeft: 6 }}
        />
      </View>
      {err ? <T kind="small" style={{ color: c.red }}>{err}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CATEGORIES.map((k) => (
          <Chip key={k} label={k} onPress={() => add(k)} />
        ))}
      </View>
      <T kind="small">Type the amount, then tap what it was for.</T>
    </Card>
  );
}
