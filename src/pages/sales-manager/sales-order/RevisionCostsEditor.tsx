import { Alert, Button, DatePicker, Input, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import { Field } from '@/components/Field';
import { errorMessage } from '@/utils/error';
import { CompletionCostsTable } from './completionShared';
import { useOrderText } from './shared';

export type RevisionCostRow = {
  key: string;
  id?: string;
  costItemId?: string;
  amount: string;
  occurredAt: Dayjs;
  remark: string;
};

export function RevisionCostsEditor({
  costs,
  canReadCostItems,
  costItemOptions,
  costItemsPending,
  costItemsError,
  onRetryCostItems,
  rows,
  disabled,
  onUpdateCost,
  onRemoveCost,
  onAddCost,
}: {
  costs: (Finance.SalesOrderCost | Finance.CompletionCostSnapshot)[];
  canReadCostItems: boolean;
  costItemOptions: { value: string; label: string }[];
  costItemsPending: boolean;
  costItemsError: Error | null;
  onRetryCostItems: () => void;
  rows: RevisionCostRow[];
  disabled: boolean;
  onUpdateCost: (
    key: string,
    patch: Partial<Omit<RevisionCostRow, 'key'>>,
  ) => void;
  onRemoveCost: (key: string) => void;
  onAddCost: () => void;
}) {
  const t = useOrderText();
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">{t('revisionCostsTitle')}</h3>
      <Alert showIcon type="info" title={t('revisionPurchaseCost')} />
      {costs.filter((cost) => cost.source === 'PURCHASE').length > 0 && (
        <CompletionCostsTable
          costs={costs.filter((cost) => cost.source === 'PURCHASE')}
        />
      )}
      {!canReadCostItems ? (
        <>
          <Alert
            showIcon
            type="warning"
            title={t('revisionNoManualCostsPermission')}
          />
          {costs.filter((cost) => cost.source === 'MANUAL').length > 0 && (
            <CompletionCostsTable
              costs={costs.filter((cost) => cost.source === 'MANUAL')}
            />
          )}
        </>
      ) : (
        <div className="grid gap-3">
          {costItemOptions.length === 0 && !costItemsPending && (
            <Alert showIcon type="warning" title={t('noCostItems')} />
          )}
          {costItemsError && (
            <Alert
              showIcon
              type="error"
              title={errorMessage(costItemsError, t('actionFailed'))}
              action={
                <Button size="small" onClick={onRetryCostItems}>
                  {t('reloadLatest')}
                </Button>
              }
            />
          )}
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="grid gap-3 rounded-lg border border-solid border-current/10 p-3 sm:grid-cols-2"
            >
              <Field label={`${index + 1}. ${t('costItem')}`} required>
                {(id) => (
                  <Select
                    id={id}
                    value={row.costItemId}
                    disabled={disabled}
                    placeholder={t('selectCostItem')}
                    options={costItemOptions}
                    onChange={(value) =>
                      onUpdateCost(row.key, { costItemId: value })
                    }
                  />
                )}
              </Field>
              <Field label={t('costAmountCny')} required>
                {(id) => (
                  <Input
                    id={id}
                    inputMode="decimal"
                    prefix="¥"
                    disabled={disabled}
                    value={row.amount}
                    onChange={(event) =>
                      onUpdateCost(row.key, { amount: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('occurredAt')}>
                {(id) => (
                  <DatePicker
                    id={id}
                    showTime
                    className="w-full"
                    disabled={disabled}
                    value={row.occurredAt}
                    onChange={(value) =>
                      value && onUpdateCost(row.key, { occurredAt: value })
                    }
                  />
                )}
              </Field>
              <Field label={t('costRemark')}>
                {(id) => (
                  <div className="flex gap-2">
                    <Input
                      id={id}
                      maxLength={1024}
                      disabled={disabled}
                      value={row.remark}
                      onChange={(event) =>
                        onUpdateCost(row.key, { remark: event.target.value })
                      }
                    />
                    <Button
                      danger
                      type="link"
                      disabled={disabled}
                      onClick={() => onRemoveCost(row.key)}
                    >
                      {t('revisionRemoveCost')}
                    </Button>
                  </div>
                )}
              </Field>
            </div>
          ))}
          <div>
            <Button disabled={disabled} onClick={onAddCost}>
              {t('revisionAddCost')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
