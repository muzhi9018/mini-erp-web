import { Alert, App, Button, Descriptions, Form, Modal } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { getCompanyAccountDetail } from '@/services/finance/companyAccount';
import { confirmCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { errorMessage } from '@/utils/error';
import {
  amountErrorKey,
  isUncertainError,
  parseAmountResult,
  useFinanceText,
} from '../shared';
import { OpeningFormItems } from './OpeningFields';

const purposeKeys = {
  RECEIPT: 'purposeReceipt',
  PAYMENT: 'purposePayment',
  BOTH: 'purposeBoth',
} as const;

export function ConfirmOpeningModal({
  account,
  onClose,
  onSaved,
}: {
  account: Finance.CompanyAccount;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    openingBalance: string;
    cutoffAt: Dayjs;
    remark?: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  useRestoreFocus();
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  const submit = async () => {
    if (inFlight.current || submitting) return;
    let values: {
      openingBalance: string;
      cutoffAt: Dayjs;
      remark?: string;
    };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedOpening = parseAmountResult(values.openingBalance, {
      allowZero: true,
    });
    if (parsedOpening.value === undefined) {
      setError(f(amountErrorKey(parsedOpening.reason, 'amountNonNegative')));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await confirmCompanyAccountOpening({
        accountId: account.id,
        cutoffAt: values.cutoffAt.toISOString(),
        openingBalance: parsedOpening.value,
        remark: values.remark?.trim() || null,
      });
      message.success(f('accountOpened'));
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
  const verifyOpening = async () => {
    try {
      const latest = await getCompanyAccountDetail(account.id);
      if (latest.opened) {
        message.success(f('accountOpened'));
        setUncertain(false);
        allowNavigation();
        onSaved();
        onClose();
      } else {
        setUncertain(false);
        message.info(f('openingNotApplied'));
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  return (
    <Modal
      open
      width={560}
      title={f('confirmOpeningForAccount')}
      onCancel={close}
      onOk={() => void submit()}
      okText={f('confirmOpening')}
      cancelText={f('cancel')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {f('confirmOpeningReviewHint')}
        </div>
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, md: 2 }}
          items={[
            {
              key: 'title',
              label: f('companyAccountName'),
              children: account.title,
            },
            {
              key: 'accountNo',
              label: f('accountNo'),
              children: <span className="font-mono">{account.accountNo}</span>,
            },
            {
              key: 'accountName',
              label: f('accountName'),
              children: account.accountName,
            },
            {
              key: 'bank',
              label: f('bankName'),
              children: `${account.bankName}${
                account.branchName ? ` · ${account.branchName}` : ''
              }`,
            },
            {
              key: 'purpose',
              label: f('purpose'),
              children: f(purposeKeys[account.purpose] ?? 'purposeBoth'),
            },
            {
              key: 'status',
              label: f('status'),
              children: f(
                account.status === 'ENABLED' ? 'enabled' : 'disabled',
              ),
            },
            {
              key: 'currency',
              label: f('currency'),
              children: 'CNY',
            },
            {
              key: 'opened',
              label: f('opened'),
              children: f('notOpened'),
            },
          ]}
        />
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {f('openingZeroHint')}
        </div>
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('confirmOpeningUncertain')}
            action={
              <Button onClick={() => void verifyOpening()}>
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
            openingBalance: '0',
            cutoffAt: dayjs().subtract(1, 'minute'),
          }}
          onValuesChange={() => setDirty(true)}
        >
          <OpeningFormItems />
        </Form>
      </div>
    </Modal>
  );
}
