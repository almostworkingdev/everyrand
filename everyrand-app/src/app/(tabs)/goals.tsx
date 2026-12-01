import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { dayLabel } from '@/core/dates';
import { formatRand } from '@/core/rand';
import type { Goal } from '@/core/types';
import { GoalForm } from '@/forms/fields';
import { milestoneFor, notifyMilestone } from '@/notify';
import { useBudget } from '@/state/budget';
import { todayView } from '@/state/view';
import { useNow } from '@/today/parts';
import { Button, Card, Row, Screen, T } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { showToast } from '@/ui/Toast';

export default function Goals() {
  const { c } = useTheme();
  const now = useNow();
  const s = useBudget();
  const [editing, setEditing] = useState<Partial<Goal> | null>(null);
  const l = s.ledger;
  const v = l ? todayView(l, s.outPaid, now) : null;
  if (!l || !v) return <Screen><T>Loading…</T></Screen>;

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <T kind="title">Savings goals</T>
        <T kind="muted">Each pay, the app works out how much to move to each goal. Move it in your banking app, then tap Done.</T>
      </View>
      {v.plans.length === 0 ? <T kind="muted">No goals yet. Try an emergency fund, December, or January school costs.</T> : null}
      {v.plans.map(({ goal, plan, paysLeft, moved, saved }) => {
        const pct = Math.min(100, (saved / goal.target) * 100);
        const reached = saved >= goal.target;
        return (
          <Card key={goal.id}>
            <Pressable onPress={() => setEditing(goal)} accessibilityRole="button" accessibilityLabel={`Edit ${goal.name}`}>
              <T kind="label">{goal.name}</T>
              <T kind="small">{`${formatRand(saved)} of ${formatRand(goal.target)} · by ${dayLabel(goal.by)}`}</T>
            </Pressable>
            <View style={{ height: 8, borderRadius: 99, backgroundColor: c.line, overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: '100%', backgroundColor: c.green }} />
            </View>
            {moved !== null ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="label" style={{ color: c.green }}>{`Moved ${formatRand(moved)} this pay`}</T>
                <Button title="Undo" kind="quiet" onPress={() => s.undoMove(goal.id)} />
              </Row>
            ) : reached ? (
              <T kind="label" style={{ color: c.green }}>Reached</T>
            ) : plan > 0 ? (
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <T>{`${formatRand(plan)} this pay `}<T kind="small">{`(${paysLeft} pay${paysLeft === 1 ? '' : 's'} left)`}</T></T>
                <Button
                  title="Done, I moved it"
                  onPress={async () => {
                    const r = await s.moveToGoal(goal.id);
                    if (!r) return;
                    const m = milestoneFor(goal, r.before, r.after);
                    showToast(m ?? `Saved ${formatRand(r.after - r.before)} to ${goal.name}`);
                    if (m) notifyMilestone(l, goal, m);
                  }}
                />
              </Row>
            ) : null}
          </Card>
        );
      })}
      {editing ? (
        <Card>
          <T kind="heading">{editing.id ? 'Edit goal' : 'Add a goal'}</T>
          <GoalForm initial={editing} now={now} onSave={(g) => { s.upsertGoal(g); setEditing(null); }} onCancel={() => setEditing(null)} />
          {editing.id ? <Button title="Delete goal" kind="quiet" onPress={() => { s.deleteGoal(editing.id!); setEditing(null); }} /> : null}
        </Card>
      ) : (
        <Button title="Add a goal" kind="ghost" onPress={() => setEditing({})} />
      )}
    </Screen>
  );
}
