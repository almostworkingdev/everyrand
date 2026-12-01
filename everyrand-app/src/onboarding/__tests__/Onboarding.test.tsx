import { fireEvent, render, screen } from '@testing-library/react-native';

import { Onboarding } from '../Onboarding';

jest.mock('expo-notifications', () => ({ requestPermissionsAsync: jest.fn(async () => ({ granted: true })) }));

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

test('pay is required, then the flow finishes with the typed pay', async () => {
  const onFinish = jest.fn();
  await render(<Onboarding now={at(2026, 12, 1, 10)} onFinish={onFinish} />);

  await fireEvent.press(screen.getByRole('button', { name: 'Get started' }));
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

  await fireEvent.changeText(screen.getByLabelText('Usual take-home pay (R)'), '14500');
  expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Next' })); // -> when
  await fireEvent.press(screen.getByRole('button', { name: 'Next' })); // -> weekend rule
  await fireEvent.press(screen.getByRole('button', { name: 'Next' })); // -> out first
  await fireEvent.press(screen.getByRole('button', { name: 'Next' })); // -> goal
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' })); // -> reminders
  await fireEvent.press(screen.getByRole('button', { name: 'Next' })); // -> your number

  expect(screen.getByText(/You can spend R\d/)).toBeTruthy();
  expect(screen.getByText(/until Thu 24 Dec/)).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
  expect(onFinish).toHaveBeenCalledTimes(1);
  const draft = onFinish.mock.calls[0][0];
  expect(draft.settings).toMatchObject({ usualPay: 1450000, freq: 'monthly', monthDay: 25, landTime: '15:00', shift: 'before' });
  expect(draft.goal).toBeNull();
  expect(Object.values(draft.notifPrefs.on).every((v) => v === false)).toBe(true);
});

test('back returns to the previous step', async () => {
  await render(<Onboarding now={at(2026, 12, 1, 10)} onFinish={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Get started' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('button', { name: 'Get started' })).toBeTruthy();
});
