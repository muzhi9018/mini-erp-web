import { Alert, Button, DatePicker, Input, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import { Field } from '@/components/Field';
import { useI18n } from '@/hooks/useI18n';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import { CompletionCostsTable } from './completionShared';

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
  const t = useI18n();
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">
        {t('order.revisionCostsTitle', '人工成本调整')}
      </h3>
      <Alert
        showIcon
        type="info"
        title={t(
          'order.revisionPurchaseCost',
          '采购成本（只读，回采购来源处理）（CNY）',
        )}
      />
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
            title={t(
              'order.revisionNoManualCostsPermission',
              '当前账号无成本项查询/维护权限，仅可修订结算与账户资料，人工成本保持不变。',
            )}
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
            <Alert
              showIcon
              type="warning"
              title={t(
                'order.noCostItems',
                '暂无启用人工成本项，请由财务在「成本项配置」中维护。',
              )}
            />
          )}
          {costItemsError && (
            <Alert
              showIcon
              type="error"
              title={errorMessage(
                costItemsError,
                t('order.actionFailed', '操作失败，请重试。'),
              )}
              action={
                <Button size="small" onClick={onRetryCostItems}>
                  {t('order.reloadLatest', '读取最新资料')}
                </Button>
              }
            />
          )}
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="grid gap-3 rounded-lg border border-solid border-current/10 p-3 sm:grid-cols-2"
            >
              <Field
                label={`${index + 1}. ${t('order.costItem', '成本项')}`}
                required
              >
                {(id) => (
                  <Select
                    id={id}
                    value={row.costItemId}
                    disabled={disabled}
                    placeholder={t('order.selectCostItem', '请选择成本项')}
                    options={costItemOptions}
                    onChange={(value) =>
                      onUpdateCost(row.key, { costItemId: value })
                    }
                  />
                )}
              </Field>
              <Field label={t('order.costAmountCny', '金额（CNY）')} required>
                {(id) => (
                  <Input
                    id={id}
                    inputMode="decimal"
                    prefix={currencySymbol('CNY')}
                    disabled={disabled}
                    value={row.amount}
                    onChange={(event) =>
                      onUpdateCost(row.key, { amount: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('order.occurredAt', '发生时间')}>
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
              <Field label={t('order.costRemark', '成本备注')}>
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
                      {t('order.revisionRemoveCost', '移除成本')}
                    </Button>
                  </div>
                )}
              </Field>
            </div>
          ))}
          <div>
            <Button disabled={disabled} onClick={onAddCost}>
              {t('order.revisionAddCost', '添加人工成本')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
