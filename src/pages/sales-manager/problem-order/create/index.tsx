import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import ProblemForm from '../ProblemForm';

export default function ProblemCreatePage() {
  const scopeKey = useFinanceScopeKey();
  const initialOrderId =
    new URLSearchParams(window.location.search).get('orderId') ?? undefined;
  return (
    <ProblemForm
      key={`${scopeKey}:${initialOrderId ?? 'new'}`}
      initialOrderId={initialOrderId}
    />
  );
}
