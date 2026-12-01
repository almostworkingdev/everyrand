import { Onboarding } from '@/onboarding/Onboarding';
import { useBudget } from '@/state/budget';

export default function OnboardingRoute() {
  const finish = useBudget((s) => s.finishOnboarding);
  return <Onboarding now={Date.now()} onFinish={finish} />;
}
