import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Category } from '@/core/types';
import { useToast } from '@/ui/Toast';
import { QuickAdd } from '../QuickAdd';

beforeEach(() => useToast.getState().hide());

test('amount then category adds the spend and offers undo', async () => {
  const onAdd = jest.fn(async (amount: number, category: Category) => ({ id: 's1', amount, category, at: 0 }));
  const onUndo = jest.fn();
  await render(<QuickAdd onAdd={onAdd} onUndo={onUndo} />);
  await fireEvent.changeText(screen.getByLabelText('Amount spent'), '60');
  await fireEvent.press(screen.getByRole('button', { name: 'Takeaways' }));
  expect(onAdd).toHaveBeenCalledWith(6000, 'Takeaways');
  expect(useToast.getState().message).toBe('Added R60 Takeaways');
  useToast.getState().undo?.();
  expect(onUndo).toHaveBeenCalledWith('s1');
});

test('category without an amount shows a hint and adds nothing', async () => {
  const onAdd = jest.fn();
  await render(<QuickAdd onAdd={onAdd} onUndo={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
  expect(onAdd).not.toHaveBeenCalled();
  expect(screen.getByText('Type an amount first, then tap the category.')).toBeTruthy();
});
