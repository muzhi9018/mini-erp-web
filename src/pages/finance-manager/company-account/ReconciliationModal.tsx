import { useQuery } from '@tanstack/react-query';
import { Alert, App, Button, DatePicker, Form, Input, Modal } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  listAllCompanyAccountReconciliations,
  previewCompanyAccountReconciliation,
  saveCompanyAccountReconciliation,
} from '@/services/finance/companyAccountReconciliation';
import { errorMessage } from '@/utils/error';
import {
  amountErrorKey,
  cny,
  isUncertainError,
  parseAmount,
  parseAmountResult,
  toCents,
  useFinanceText,
} from '../shared';

export function ReconciliationModal({
  accountId,
  canSave,
  onClose,
  onSaved,
}: {
  accountId: Finance.Id;
  canSave: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    checkedAt: Dayjs;
    bankBalance: string;
    remark: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const [previewParams, setPreviewParams] = useState<{
    checkedAt: string;
    bankBalance?: number;
  }>();
  const submitted = useRef<
    | {
        checkedAt: string;
        bankBalance: number;
        remark: string;
      }
    | undefined
  >(undefined);
  const inFlight = useRef(false);
  const checkedAt = Form.useWatch('checkedAt', form);
  const bankText = Form.useWatch('bankBalance', form);
  const currentCheckedAt = checkedAt?.toISOString();
  const parsedBank = bankText?.trim()
    ? parseAmount(bankText, { allowZero: true })
    : undefined;
  const previewAligned =
    Boolean(previewParams) &&
    previewParams?.checkedAt === currentCheckedAt &&
    previewParams?.bankBalance === parsedBank;
  useRestoreFocus();
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!checkedAt) {
        setPreviewParams(undefined);
        return;
      }
      const bankBalance =
        bankText?.trim() &&
        parseAmount(bankText, { allowZero: true }) !== undefined
          ? parseAmount(bankText, { allowZero: true })
          : undefined;
      setPreviewParams({ checkedAt: checkedAt.toISOString(), bankBalance });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [checkedAt, bankText]);
  const preview = useQuery({
    queryKey: ['reconciliation-preview', accountId, previewParams],
    queryFn: () => {
      if (!previewParams) throw new Error('Missing preview parameters');
      return previewCompanyAccountReconciliation({
        accountId,
        checkedAt: previewParams.checkedAt,
        bankBalance: previewParams.bankBalance,
      });
    },
    enabled: Boolean(previewParams),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const submit = async () => {
    if (!canSave || inFlight.current || submitting || uncertain) return;
    let values: { checkedAt: Dayjs; bankBalance: string; remark: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedBank = parseAmountResult(values.bankBalance, {
      allowZero: true,
    });
    if (parsedBank.value === undefined) {
      setError(f(amountErrorKey(parsedBank.reason, 'amountNonNegative')));
      return;
    }
    const bankBalance = parsedBank.value;
    if (!preview.data || preview.isError || !previewAligned) {
      setError(f('reconciliationPreviewRequired'));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    const body = {
      accountId,
      checkedAt: values.checkedAt.toISOString(),
      bankBalance,
      remark: values.remark.trim(),
    };
    submitted.current = body;
    try {
      await saveCompanyAccountReconciliation(body);
      message.success(f('reconciliationSaved'));
      allowNavigation();
      onSaved();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  const verifyReconciliation = async () => {
    const pending = submitted.current;
    if (!pending) return;
    try {
      const records = await listAllCompanyAccountReconciliations(accountId);
      const found = records.some(
        (item) =>
          new Date(item.checkedAt).getTime() ===
            new Date(pending.checkedAt).getTime() &&
          toCents(item.bankBalance) === toCents(pending.bankBalance) &&
          (item.remark ?? '') === pending.remark,
      );
      if (found) {
        message.success(f('reconciliationSaved'));
        setUncertain(false);
        allowNavigation();
        onSaved();
        onClose();
      } else {
        setUncertain(false);
        message.info(f('verifyResultNotFound'));
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  return (
    <Modal
      open
      width={640}
      title={f('reconciliationTitle')}
      onCancel={close}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          {canSave && (
            <Button
              type="primary"
              loading={submitting}
              disabled={
                uncertain ||
                !preview.data ||
                preview.isFetching ||
                !previewAligned
              }
              onClick={() => void submit()}
            >
              {f('saveReconciliation')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {f('reconciliationHint')}
        </div>
        {!canSave && (
          <Alert showIcon type="warning" title={f('reconciliationReadOnly')} />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('saveResultUncertain')}
            action={
              <Button onClick={() => void verifyReconciliation()}>
                {f('verifyOriginalResult')}
              </Button>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          className={styles.fields}
          disabled={submitting || uncertain}
          initialValues={{
            checkedAt: dayjs(),
            bankBalance: '',
            remark: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={f('checkedAt')}
            name="checkedAt"
            rules={[
              { required: true, message: f('required') },
              {
                validator: (_, value?: Dayjs) =>
                  value?.isAfter(dayjs())
                    ? Promise.reject(new Error(f('checkedAtFuture')))
                    : Promise.resolve(),
              },
            ]}
          >
            <DatePicker showTime className="w-full" />
          </Form.Item>
          <Form.Item
            label={f('bankBalance')}
            name="bankBalance"
            rules={[
              { required: true, message: f('required') },
              {
                validator: (_, value?: string) => {
                  const parsed = parseAmountResult(value ?? '', {
                    allowZero: true,
                  });
                  return parsed.value === undefined
                    ? Promise.reject(
                        new Error(
                          f(amountErrorKey(parsed.reason, 'amountNonNegative')),
                        ),
                      )
                    : Promise.resolve();
                },
              },
            ]}
          >
            <Input inputMode="decimal" prefix="¥" />
          </Form.Item>
          <div className="col-span-2 grid gap-2 rounded border border-current/10 p-3 sm:grid-cols-3">
            <div>
              <div className={styles.muted}>{f('periodBookBalance')}</div>
              <strong>{cny(preview.data?.bookBalance)}</strong>
            </div>
            <div>
              <div className={styles.muted}>{f('accountSequence')}</div>
              <strong>{preview.data?.accountSequence ?? '—'}</strong>
            </div>
            <div>
              <div className={styles.muted}>{f('differenceAmount')}</div>
              <strong>{cny(preview.data?.differenceAmount)}</strong>
            </div>
          </div>
          {previewParams && (
            <div className="col-span-2">
              <QueryStatus
                pending={preview.isPending}
                error={preview.error}
                retry={() => preview.refetch()}
              />
            </div>
          )}
          <Form.Item
            className="col-span-2"
            label={f('reconciliationRemark')}
            name="remark"
            rules={[
              { required: true, message: f('required') },
              { max: 1024, message: f('tooLong') },
            ]}
          >
            <Input.TextArea rows={3} maxLength={1024} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
