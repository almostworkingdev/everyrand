import { useState } from 'react';

import { Onboarding } from '@/onboarding/Onboarding';
import { useBudget } from '@/state/budget';

export default function OnboardingRoute() {
  const finish = useBudget((s) => s.finishOnboarding);
  const [now] = useState(() => Date.now());
  return <Onboarding now={now} onFinish={finish} />;
}
