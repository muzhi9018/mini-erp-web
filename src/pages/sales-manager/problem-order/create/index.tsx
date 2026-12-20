import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import ProblemForm from '../ProblemForm';

export default function ProblemCreatePage() {
  const scopeKey = useUserScopeKey();
  const initialOrderId =
    new URLSearchParams(window.location.search).get('orderId') ?? undefined;
  return (
    <ProblemForm
      key={`${scopeKey}:${initialOrderId ?? 'new'}`}
      initialOrderId={initialOrderId}
    />
  );
}
