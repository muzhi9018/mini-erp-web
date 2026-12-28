import { Alert, Input, Radio } from 'antd';
import { Field } from '@/components/Field';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import { currencySymbol } from '@/utils/money';

export function CompensationFields({
  lossCents,
  compSourcesVerified,
  effectiveMaxCompensableCents,
  needCompensation,
  onNeedCompensationChange,
  compensationAmountRaw,
  onCompensationAmountChange,
  compensationRemark,
  onCompensationRemarkChange,
}: {
  lossCents: bigint | null;
  compSourcesVerified: boolean;
  effectiveMaxCompensableCents: bigint;
  needCompensation: boolean;
  onNeedCompensationChange: (value: boolean) => void;
  compensationAmountRaw: string;
  onCompensationAmountChange: (value: string) => void;
  compensationRemark: string;
  onCompensationRemarkChange: (value: string) => void;
}) {
  const t = useI18n();
  return (
    <>
      {lossCents != null &&
        lossCents > 0n &&
        compSourcesVerified &&
        effectiveMaxCompensableCents === 0n && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'problem.compZeroCompensableNotice',
              '当前损失明细均为已赔付、已结算或不可重复赔付的同源费用，本次实际可赔付上限为 {amount}，不能再次发起赔付。',
              { amount: cny(0) },
            )}
          />
        )}
      <Field label={t('problem.fieldNeedCompensation', '是否需要人民币赔付')}>
        {() => (
          <Radio.Group
            value={needCompensation}
            disabled={lossCents === 0n}
            onChange={(event) =>
              onNeedCompensationChange(Boolean(event.target.value))
            }
          >
            <Radio value={false}>
              {t('problem.needCompensationNo', '否（无需赔付）')}
            </Radio>
            <Radio
              value={true}
              disabled={
                lossCents === 0n ||
                (compSourcesVerified &&
                  lossCents != null &&
                  lossCents > 0n &&
                  effectiveMaxCompensableCents === 0n)
              }
            >
              {t('problem.needCompensationYes', '是（需要人民币赔付）')}
            </Radio>
          </Radio.Group>
        )}
      </Field>
      {needCompensation && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t(
              'problem.fieldCompensationAmount',
              '确认人民币赔付总额（CNY）',
            )}
            required
          >
            {(id) => (
              <Input
                id={id}
                prefix={currencySymbol('CNY')}
                inputMode="decimal"
                value={compensationAmountRaw}
                onChange={(event) =>
                  onCompensationAmountChange(event.target.value)
                }
              />
            )}
          </Field>
          <Field label={t('problem.fieldCompensationRemark', '赔付说明')}>
            {(id) => (
              <Input
                id={id}
                maxLength={1024}
                placeholder={t(
                  'problem.fieldCompensationRemarkPlaceholder',
                  '说明赔付对象、协商依据或分笔安排',
                )}
                value={compensationRemark}
                onChange={(event) =>
                  onCompensationRemarkChange(event.target.value)
                }
              />
            )}
          </Field>
        </div>
      )}
    </>
  );
}
